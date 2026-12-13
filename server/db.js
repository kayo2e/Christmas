import { createClient } from '@libsql/client';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DATA_DIR = process.env.DATA_DIR || join(dirname(fileURLToPath(import.meta.url)), 'data');

// [성까지 적은 이름(로그인용), 트리에 보이는 이름]
// 첫 값(성까지)을 나중에 고쳐도, 성 없이 저장돼 있던 트리는 서버를 켤 때 데이터를 유지한 채 이름이 바뀐다.
export const MEMBERS = [
  ['임가영', '가영'], ['강승혜', '승혜'], ['강영훈', '영훈'], ['곽용진', '용진'], ['권아영', '아영'], ['임도협', '도협'],
  ['기도연', '도연'], ['김경태', '경태'], ['김관훈', '관훈'], ['김민지', '민지'], ['김성휘', '성휘'], ['김혜원', '혜원'],
  ['나향희', '향희'], ['문효재', '효재'], ['박상준', '상준'], ['박소정', '소정'], ['손동민', '동민'],
  ['심재현', '심재현'], ['원하람', '하람'], ['유가은', '가은'], ['이민우', '민우'], ['이예한', '예한'], ['이태민', '태민'],
  ['전민규', '민규'], ['정재현', '정재현'], ['조상윤', '상윤'], ['조한결', '한결'], ['차승우', '승우'], ['최민석', '민석'], ['최한나', '한나'],
];

const DISPLAY = new Map(MEMBERS);
export const displayName = (fullName) => DISPLAY.get(fullName) ?? fullName;

// 명단에 맞춰 트리를 만들고 이름을 갱신한다. 코드·편지·홍보가 있는 트리는 지우지 않는다.
async function syncMembers(db) {
  const have = new Set((await db.all('SELECT name FROM trees')).map((t) => t.name));
  for (const [full, given] of MEMBERS) {
    if (have.has(full)) continue;
    if (have.has(given)) await db.run('UPDATE trees SET name = ? WHERE name = ?', full, given);
    else await db.run('INSERT OR IGNORE INTO trees (name) VALUES (?)', full);
  }
  const names = MEMBERS.map(([full]) => full);
  await db.run(`
    DELETE FROM trees WHERE name NOT IN (${names.map(() => '?').join(',')})
      AND code_hash IS NULL
      AND id NOT IN (SELECT tree_id FROM letters)
      AND id NOT IN (SELECT tree_id FROM promos)
      AND id NOT IN (SELECT from_id FROM promos WHERE from_id IS NOT NULL)
  `, ...names);
}
export const ORNAMENTS = ['pink', 'hood', 'holly', 'tree', 'orange', 'startree'];

const hash = (code, salt) => scryptSync(code, salt, 32).toString('hex');

// 아직 코드가 없는 트리에만 정한다. 두 사람이 동시에 정하면 먼저 한 사람만 성공한다.
export async function setCode(db, treeId, code) {
  const salt = randomBytes(16).toString('hex');
  const changed = await db.run('UPDATE trees SET code_salt = ?, code_hash = ? WHERE id = ? AND code_hash IS NULL', salt, hash(code, salt), treeId);
  return changed === 1;
}

export function checkCode(tree, code) {
  if (!tree?.code_hash) return false;
  return timingSafeEqual(Buffer.from(hash(code, tree.code_salt), 'hex'), Buffer.from(tree.code_hash, 'hex'));
}

// 배포 환경에서는 Turso(클라우드 SQLite), 내 컴퓨터에서는 server/data/christmas.db 파일을 쓴다.
export async function openDb(file) {
  let url = file === ':memory:' ? file : file && `file:${file}`;
  if (!url) url = process.env.TURSO_DATABASE_URL;
  if (!url) {
    // Vercel 의 파일은 사라지므로, DB 주소가 없으면 편지를 받지 않고 멈춘다.
    if (process.env.VERCEL) throw new Error('TURSO_DATABASE_URL 환경 변수가 없어요.');
    mkdirSync(DATA_DIR, { recursive: true });
    url = `file:${join(DATA_DIR, 'christmas.db').replaceAll('\\', '/')}`;
  }
  const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  const query = (sql, args) => client.execute({ sql, args });
  const db = {
    all: async (sql, ...args) => (await query(sql, args)).rows.map((row) => ({ ...row })),
    get: async (sql, ...args) => (await db.all(sql, ...args))[0],
    run: async (sql, ...args) => (await query(sql, args)).rowsAffected,
    close: () => client.close(),
  };

  await client.executeMultiple(`
    CREATE TABLE IF NOT EXISTS trees (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      code_salt TEXT,
      code_hash TEXT
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      tree_id INTEGER NOT NULL REFERENCES trees(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS letters (
      id INTEGER PRIMARY KEY,
      tree_id INTEGER NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
      ornament TEXT NOT NULL,
      sender TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS promos (
      id INTEGER PRIMARY KEY,
      tree_id INTEGER NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS login_failures (
      tree_id INTEGER NOT NULL,
      at INTEGER NOT NULL
    );
  `);
  // 예전 DB에 없는 칸을 추가한다.
  const missing = async (table, column) => !(await db.all(`SELECT name FROM pragma_table_info('${table}')`)).some((c) => c.name === column);
  if (await missing('promos', 'from_id')) await db.run('ALTER TABLE promos ADD COLUMN from_id INTEGER REFERENCES trees(id) ON DELETE SET NULL');
  if (await missing('letters', 'writer_id')) await db.run('ALTER TABLE letters ADD COLUMN writer_id INTEGER REFERENCES trees(id) ON DELETE SET NULL');
  if (await missing('trees', 'bio')) await db.run("ALTER TABLE trees ADD COLUMN bio TEXT NOT NULL DEFAULT '[]'");
  await syncMembers(db);
  return db;
}
