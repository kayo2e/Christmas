import { createApp, openAtFromEnv } from './app.js';
import { openDb } from './db.js';

const openAt = openAtFromEnv();
const port = Number(process.env.PORT) || 3001;
createApp(await openDb(), { openAt }).listen(port, () => {
  console.log(`http://localhost:${port}  (편지 공개: ${openAt.toISOString()})`);
});
