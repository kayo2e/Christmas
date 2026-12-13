// 코드를 지워서 본인이 다시 정하게 한다. 사용법: npm run reset-code -- 이름
import { openDb } from './db.js';

const db = await openDb();
const tree = await db.get('SELECT id FROM trees WHERE name = ?', process.argv[2] ?? '');
if (!tree) {
  console.error('이름을 확인해 주세요. 예) npm run reset-code -- 이예한');
  process.exit(1);
}
await db.run('UPDATE trees SET code_salt = NULL, code_hash = NULL WHERE id = ?', tree.id);
await db.run('DELETE FROM sessions WHERE tree_id = ?', tree.id);
await db.run('DELETE FROM login_failures WHERE tree_id = ?', tree.id);
console.log('코드를 지웠어요. 본인이 다시 정하면 돼요.');
