import express from 'express';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ORNAMENTS, checkCode, displayName, setCode } from './db.js';

const DIST = join(dirname(fileURLToPath(import.meta.url)), '..', 'client', 'dist');

// 같은 IP의 반복 요청 제한 (서버 1대 기준, 메모리 저장)
function limit(max, windowMs) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const recent = (hits.get(req.ip) || []).filter((t) => now - t < windowMs);
    if (recent.length >= max) return res.status(429).json({ error: '잠시 후 다시 시도해 주세요.' });
    hits.set(req.ip, [...recent, now]);
    next();
  };
}

const clean = (value, max) => {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text && [...text].length <= max ? text : null;
};

// 예전에 길게 저장한 말풍선도 10자까지만 보여준다.
const shortBio = (json) => JSON.parse(json).map((line) => [...line].slice(0, 10).join(''));

export function openAtFromEnv() {
  const openAt = new Date(process.env.OPEN_AT || '2026-12-25T00:00:00+09:00');
  if (Number.isNaN(openAt.getTime())) throw new Error('OPEN_AT 날짜 형식이 잘못됐어요.');
  return openAt;
}

export function createApp(db, { openAt = new Date('2026-12-25T00:00:00+09:00'), now = () => new Date() } = {}) {
  const app = express();
  const proxies = process.env.TRUST_PROXY || (process.env.VERCEL && 1);
  if (proxies) app.set('trust proxy', Number(proxies));
  app.use(express.json({ limit: '16kb' }));

  const isOpen = () => now() >= openAt;
  const bad = (res, error, status = 400) => res.status(status).json({ error });

  const findTree = async (req, res, next) => {
    req.tree = await db.get('SELECT id, name, bio FROM trees WHERE id = ?', Number(req.params.id) || 0);
    return req.tree ? next() : bad(res, '없는 트리예요.', 404);
  };

  // 로그인한 사람을 req.me 에 담는다.
  const auth = async (req, res, next) => {
    const token = (req.get('authorization') || '').replace(/^Bearer /, '');
    req.me = await db.get('SELECT t.id, t.name, t.bio FROM sessions s JOIN trees t ON t.id = s.tree_id WHERE s.token = ?', token);
    return req.me ? next() : bad(res, '다시 로그인해 주세요.', 401);
  };

  app.get('/api/config', (req, res) => res.json({ openAt: openAt.toISOString(), isOpen: isOpen() }));

  app.get('/api/trees', async (req, res) => {
    const trees = await db.all('SELECT id, name AS fullName, code_hash IS NOT NULL AS claimed, length(bio) > 2 AS hasBio FROM trees ORDER BY id');
    res.json(trees.map((tree) => ({ ...tree, name: displayName(tree.fullName) })));
  });

  // 공개 정보만 내려준다. 편지는 트리 주인만 /api/me/letters 로 볼 수 있다.
  app.get('/api/trees/:id', auth, findTree, async (req, res) => {
    // 최근 홍보 5개. 같은 사람이 여러 번 남기면 가장 최근 것만 보여준다.
    const promos = await db.all(`
      SELECT id, message, from_id AS fromId FROM promos
      WHERE id IN (SELECT MAX(id) FROM promos WHERE tree_id = ? GROUP BY IFNULL(from_id, -id))
      ORDER BY id DESC LIMIT 5
    `, req.tree.id);
    // 오너먼트 모양만 공개한다. 보낸 사람과 내용은 여기에 담지 않는다.
    const ornaments = (await db.all('SELECT ornament FROM letters WHERE tree_id = ? ORDER BY id', req.tree.id)).map((l) => l.ornament);
    res.json({ id: req.tree.id, name: displayName(req.tree.name), bio: shortBio(req.tree.bio), ornaments, promos });
  });

  app.post('/api/trees/:id/letters', limit(20, 60_000), auth, findTree, async (req, res) => {
    const sender = clean(req.body?.sender, 20);
    const body = clean(req.body?.body, 1000);
    const { ornament } = req.body ?? {};
    if (!ORNAMENTS.includes(ornament)) return bad(res, '편지지를 골라 주세요.');
    if (!sender) return bad(res, '보내는 이름을 20자 안으로 적어 주세요.');
    if (!body) return bad(res, '편지를 1000자 안으로 적어 주세요.');
    await db.run('INSERT INTO letters (tree_id, ornament, sender, body, writer_id) VALUES (?, ?, ?, ?, ?)', req.tree.id, ornament, sender, body, req.me.id);
    res.status(201).json({ ok: true });
  });

  app.post('/api/trees/:id/promos', limit(10, 60_000), auth, findTree, async (req, res) => {
    const message = clean(req.body?.message, 20);
    if (!message) return bad(res, '문구를 20자 안으로 적어 주세요.');
    if (req.me.id === req.tree.id) return bad(res, '내 트리에는 홍보를 남길 수 없어요.');
    await db.run('INSERT INTO promos (tree_id, message, from_id) VALUES (?, ?, ?)', req.tree.id, message, req.me.id);
    res.status(201).json({ ok: true });
  });

  // 4자리 코드는 경우의 수가 적어서, IP와 별개로 이름마다 실패 횟수를 제한한다.
  // 서버가 여러 대여도 통하도록 실패 기록은 DB에 둔다.
  app.post('/api/login', limit(30, 10 * 60_000), async (req, res) => {
    const tree = await db.get('SELECT * FROM trees WHERE name = ?', String(req.body?.name ?? '').trim());
    const code = String(req.body?.code ?? '');
    if (!tree) return bad(res, '이름을 다시 확인해 주세요.', 401);
    if (!/^\d{4}$/.test(code)) return bad(res, '코드는 숫자 4자리예요.');

    const { count } = await db.get('SELECT COUNT(*) AS count FROM login_failures WHERE tree_id = ? AND at > ?', tree.id, Date.now() - 60 * 60_000);
    if (count >= 5) return bad(res, '여러 번 틀렸어요. 1시간 뒤에 다시 시도해 주세요.', 429);

    // 처음 들어온 사람이 입력한 코드가 그 트리의 코드가 된다.
    if (!tree.code_hash) {
      if (req.body?.confirm !== code) return bad(res, '코드를 똑같이 두 번 입력해 주세요.');
      if (!(await setCode(db, tree.id, code))) return bad(res, '방금 코드가 정해졌어요. 다시 입력해 주세요.', 409);
    } else if (!checkCode(tree, code)) {
      await db.run('INSERT INTO login_failures (tree_id, at) VALUES (?, ?)', tree.id, Date.now());
      return bad(res, '코드가 맞지 않아요.', 401);
    }
    const token = randomBytes(24).toString('hex');
    await db.run('INSERT INTO sessions (token, tree_id) VALUES (?, ?)', token, tree.id);
    res.json({ token });
  });

  // 내 정보와 내가 편지를 남긴 트리 번호. 누가 썼는지는 본인에게만 알려준다.
  app.get('/api/me', auth, async (req, res) => {
    const written = (await db.all('SELECT DISTINCT tree_id AS id FROM letters WHERE writer_id = ?', req.me.id)).map((r) => r.id);
    res.json({ id: req.me.id, name: displayName(req.me.name), bio: shortBio(req.me.bio), written });
  });

  app.post('/api/me/bio', auth, async (req, res) => {
    const input = Array.isArray(req.body?.lines) ? req.body.lines.filter((l) => typeof l === 'string' && l.trim()) : [];
    const lines = input.map((l) => clean(l, 10));
    if (!lines.length || lines.length > 3 || lines.includes(null)) return bad(res, '말풍선은 10자 안으로 1~3개 적어 주세요.');
    await db.run('UPDATE trees SET bio = ? WHERE id = ?', JSON.stringify(lines), req.me.id);
    res.json({ ok: true });
  });

  // 타운 카드에 보여줄 말풍선. 로그인한 동아리원만 볼 수 있다.
  app.get('/api/bios', auth, async (req, res) => {
    const rows = await db.all('SELECT id, bio FROM trees WHERE length(bio) > 2');
    res.json(Object.fromEntries(rows.map((row) => [row.id, shortBio(row.bio)])));
  });

  app.get('/api/me/letters', auth, async (req, res) => {
    const { me } = req;
    // 공개일 전에는 편지 내용을 아예 보내지 않는다.
    const letters = isOpen()
      ? await db.all('SELECT id, ornament, sender, body FROM letters WHERE tree_id = ? ORDER BY id', me.id)
      : [];
    res.json({ tree: { id: me.id, name: displayName(me.name) }, isOpen: isOpen(), letters });
  });

  app.use('/api', (req, res) => bad(res, '없는 주소예요.', 404));

  if (existsSync(DIST)) {
    app.use(express.static(DIST));
    app.use((req, res, next) => (req.method === 'GET' ? res.sendFile(join(DIST, 'index.html')) : next()));
  }
  return app;
}
