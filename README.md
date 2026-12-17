# 멋사 크리스마스 트리 마을

동아리원 트리에 편지를 남기면 12월 17일 저녁 8시에 트리 주인만 읽을 수 있는 웹사이트.

- 프론트: React + Vite (`client/`)
- 백엔드: Express + libSQL (`server/`, `api/`). 내 컴퓨터에서는 SQLite 파일, 배포하면 Turso

## 화면

| 겨울 초대장 | 멋사 타운 | 친구의 트리 |
|---|---|---|
| <img src="docs/screens/01-invite.png" width="240" alt="겨울 초대장"> | <img src="docs/screens/02-town.png" width="240" alt="멋사 타운"> | <img src="docs/screens/03-tree.png" width="240" alt="친구의 트리"> |

| 편지 쓰기 | 홍보 완료 | 12월 17일 저녁 8시 오픈 |
|---|---|---|
| <img src="docs/screens/04-letter.png" width="240" alt="편지 쓰기"> | <img src="docs/screens/05-promoted.png" width="240" alt="홍보 완료"> | <img src="docs/screens/06-open.png" width="240" alt="12월 17일 저녁 8시 오픈"> |

## 실행

```sh
npm run setup   # 처음 한 번: 패키지 설치
npm run build
npm start       # http://localhost:3001
```

개발할 때는 터미널 두 개에서 `npm run dev:server`, `npm run dev:client` (http://localhost:5173).

테스트: `npm test`

## 설정 (환경 변수)

| 이름 | 기본값 | 설명 |
|---|---|---|
| `PORT` | `3001` | 서버 포트 |
| `OPEN_AT` | `2026-12-17T20:00:00+09:00` | 편지 공개 시각 |
| `DATA_DIR` | `server/data` | DB 위치 |
| `TRUST_PROXY` | 없음 (Vercel은 자동) | 프록시 뒤에 배포하면 `1` |
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | 없음 | 클라우드 DB 주소와 토큰. 배포에는 반드시 필요 |

공개 화면을 미리 보려면 `OPEN_AT`에 지난 날짜를 넣고 서버를 다시 켠다.

## 개인 코드

부원이 처음 '내 트리 열기'를 할 때 4자리 코드를 직접 정한다. 먼저 들어온 사람이 그 이름의 주인이 되므로, 배포하면 각자 바로 코드를 정하게 안내한다.
코드를 잊었거나 다른 사람이 먼저 정했다면 `npm run reset-code -- 이름`으로 지운다.

## 부원 바꾸기

`server/db.js`의 `MEMBERS`를 고치고 서버를 다시 켠다. 이미 만든 트리는 지워지지 않는다.

## Vercel 배포

1. `npx vercel login`
2. `npx vercel link` (새 프로젝트 만들기)
3. Vercel 대시보드의 프로젝트 → Storage → Turso 를 만들어 프로젝트에 연결한다. 환경 변수 `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` 이 있는지 확인한다.
4. `npx vercel --prod`

테이블과 명단은 처음 접속할 때 자동으로 만들어진다. 내 컴퓨터의 테스트 데이터(`server/data`)는 올라가지 않는다.

배포한 DB의 코드를 초기화하려면:

```sh
npx vercel env pull .env.local
node --env-file=.env.local server/reset-code.js 이름
```

편지는 DB에 암호화 없이 저장된다. DB 관리 권한이 있는 사람은 볼 수 있으므로 토큰을 공유하지 않는다.
