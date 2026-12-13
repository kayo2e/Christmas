import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from './app.js';
import { openDb, setCode } from './db.js';

async function start(clock) {
  const db = await openDb(':memory:');
  for (let id = 1; id <= 8; id += 1) await setCode(db, id, '1234');
  const names = (await db.all('SELECT name FROM trees ORDER BY id LIMIT 8')).map((r) => r.name);
  const server = createApp(db, { now: () => clock.time }).listen(0);
  const base = `http://localhost:${server.address().port}/api`;
  const call = async (path, body, token) => {
    const res = await fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
    });
    return { status: res.status, data: await res.json() };
  };
  const login = async (id) => (await call('/login', { name: names[id - 1], code: '1234' })).data.token;
  return { call, login, close: () => server.close() };
}

test('편지는 공개일 전에는 주인에게도 보이지 않고, 이후에 보인다', async (t) => {
  const clock = { time: new Date('2026-12-24T23:59:00+09:00') };
  const { call, login, close } = await start(clock);
  t.after(close);
  const letter = { ornament: 'pink', sender: '익명', body: '메리 크리스마스' };

  assert.equal((await call('/trees/1/letters', letter)).status, 401);
  const writer = await login(2);
  assert.equal((await call('/trees/1/letters', letter, writer)).status, 201);
  assert.deepEqual((await call('/me', null, writer)).data.written, [1]);

  // 공개 전에도 오너먼트 모양은 트리에 보이지만, 보낸 사람과 내용은 드러나지 않는다.
  const tree = (await call('/trees/1', null, writer)).data;
  assert.deepEqual(tree.ornaments, ['pink']);
  assert.equal(/익명|메리/.test(JSON.stringify(tree)), false);

  const owner = await login(1);
  assert.deepEqual((await call('/me/letters', null, owner)).data.letters, []);
  assert.deepEqual((await call('/me', null, owner)).data.written, []);
  clock.time = new Date('2026-12-25T00:00:00+09:00');
  assert.equal((await call('/me/letters', null, owner)).data.letters[0].body, '메리 크리스마스');
});

test('잘못된 입력과 코드는 거절한다', async (t) => {
  const { call, login, close } = await start({ time: new Date() });
  t.after(close);
  assert.equal((await call('/login', { name: '임가영', code: '0000' })).status, 401);
  // 처음 쓰는 이름은 두 번 똑같이 입력해야 코드가 정해지고, 이후에는 그 코드만 통한다.
  assert.equal((await call('/login', { name: '최한나', code: '2580', confirm: '2581' })).status, 400);
  assert.equal((await call('/login', { name: '최한나', code: '2580', confirm: '2580' })).status, 200);
  assert.equal((await call('/login', { name: '최한나', code: '1111', confirm: '1111' })).status, 401);
  // 다섯 번 틀리면 맞는 코드도 잠시 막는다.
  for (let i = 0; i < 4; i += 1) await call('/login', { name: '최한나', code: '1111' });
  assert.equal((await call('/login', { name: '최한나', code: '2580' })).status, 429);

  const mine = await login(1);
  assert.equal((await call('/trees/2/letters', { ornament: 'x', sender: 'a', body: 'b' }, mine)).status, 400);
  assert.equal((await call('/trees/2/promos', { message: '가'.repeat(21) }, mine)).status, 400);
  assert.equal((await call('/trees/2/promos', { message: '놀러와' })).status, 401);
  assert.equal((await call('/trees/1/promos', { message: '놀러와' }, mine)).status, 400);
  assert.equal((await call('/trees/99', null, mine)).status, 404);
  assert.equal((await call('/trees/1')).status, 401);
  assert.equal((await call('/me/bio', { lines: ['1', '2', '3', '4'] }, mine)).status, 400);
  assert.equal((await call('/me/bio', { lines: ['프론트 파트', '', ''] }, mine)).status, 200);
  assert.equal((await call('/bios')).status, 401);
  assert.deepEqual((await call('/bios', null, mine)).data, { 1: ['프론트 파트'] });
  assert.deepEqual((await call('/trees/1', null, mine)).data.bio, ['프론트 파트']);

  // 같은 사람은 최신 것 하나만, 전체는 최근 5개만 남는다.
  for (const id of [2, 3, 4, 5, 6, 7, 2]) await call('/trees/1/promos', { message: `안녕${id}` }, await login(id));
  assert.deepEqual((await call('/trees/1', null, mine)).data.promos.map((p) => p.fromId), [2, 7, 6, 5, 4]);
});
