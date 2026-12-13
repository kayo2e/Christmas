// Vercel 서버리스 함수. /api/* 요청을 모두 Express 앱이 처리한다.
import { createApp, openAtFromEnv } from '../server/app.js';
import { openDb } from '../server/db.js';

let ready;

export default async function handler(req, res) {
  try {
    ready ??= openDb().then((db) => createApp(db, { openAt: openAtFromEnv() }));
    (await ready)(req, res);
  } catch (error) {
    ready = undefined;
    console.error(error);
    res.statusCode = 500;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ error: '서버에 연결하지 못했어요.' }));
  }
}
