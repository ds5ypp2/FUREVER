# FUREVER 서버(백엔드) 안내서

> AI 없이도 서버 구조를 이해하고, 켜고, 고치고, 새 기능을 붙일 수 있게 만든 문서입니다.
> 작성: 2026-11-05 · **최종 갱신: 2026-11-06 (지금 코드에 맞춤)**. 더 자세한 전체 설명은 같은 폴더의 `BACKEND_백엔드 상세 설명.txt`. 공공데이터 API 연결은 같은 폴더의 `PUBLIC_API_공공데이터 API 연결 안내.md`, API 약속(주소·요청·응답)은 `docs/API_서버 API 명세서.md`를 보세요.

---

## 1. 큰 그림: 서버 세 개

| 구분 | 무엇 | 코드·파일 위치 | 켜는 방법 | 포트 |
|---|---|---|---|---|
| ① 화면 서버 | Vite 개발 서버 (React 화면) | `FUREVER/` (`src/` …) | FUREVER 폴더에서 `npm run dev` | 5173 |
| ② API 서버 | Express (로그인·회원가입·마이페이지·찜·반려동물·실종·병원 목록·사진·AI상담·아이디/비밀번호 찾기) | `FUREVER/server/` | `server` 폴더에서 `npm run dev` | 4000 |
| ③ 데이터 서버 | MariaDB (실제 데이터) | **수업 서버 `221.166.226.82`** (이 PC가 아님) | 늘 켜져 있음 (HeidiSQL로 접속) | 3306 |

```
브라우저 ──▶ ① localhost:5173 (화면)
              │  fetch("/api/login")
              ▼  vite.config.ts 의 proxy
             ② localhost:4000 (API 서버) ──▶ ③ 221.166.226.82:3306 (MariaDB, furever 데이터베이스)
```

1. **①과 ②는 별개의 프로젝트**입니다. 각자 `package.json`을 갖고 따로 실행되며, 서로의 코드를 직접 불러오지 않고 **API(약속한 주소)로만 대화**합니다. 그래서 화면을 통째로 바꾸거나, 나중에 앱을 만들어도 서버는 그대로 씁니다.
2. 두 프로젝트를 **한 저장소(FUREVER)** 에 넣은 것을 **모노레포**라고 합니다. 저장(push)과 받기(pull)가 한 번에 됩니다.
3. ③은 코드가 아니라 다른 컴퓨터에서 돌아가는 프로그램이라 저장소에 없습니다. 저장소에는 표를 만드는 **설계도 `server/schema.sql`** 만 있습니다.

### 1-1. proxy 규칙 (`FUREVER/vite.config.ts`)
1. `/api/animal/...` → 공공데이터 구조동물 조회 (키는 화면 쪽 `.env.local`)
2. `/api/shelter/...` → 공공데이터 동물보호센터 정보
3. `/api/hospital/...` → 행정안전부 동물병원 조회 (같은 인증키). 병원 목록은 보통 ② API 서버가 받아 둔 것을 쓰고, 서버가 준비 안 됐을 때만 이 규칙으로 직접 부름
4. **그 밖의 `/api/...` → ② API 서버(4000)** — 반드시 맨 마지막 (위에서부터 처음 맞는 규칙을 씀. `/api/hospital`보다 위에 있으면 병원 요청까지 4000으로 가 버림)
5. 브라우저 입장에서는 모두 5173 한 곳이라 **CORS 문제가 없고, 로그인 쿠키도 자연스럽게 같이 갑니다.**

---

## 2. 서버 폴더 구조 (`FUREVER/server/`)

```
server/
├─ server.js        시작 파일: 설정 → 세션 → routes 연결 → 없는 주소(404) → 오류 처리 → 포트 열기
├─ db.js            MariaDB 연결 (pool, 모든 routes가 같이 씀)
├─ middleware.js    여러 routes가 같이 쓰는 검사 (requireLogin) · 사진 저장(multer → DB photos·photo_chunks 표, 256KB 조각)
├─ userRules.js     회원 입력 규칙 · 세션에 넣을 회원 정보 (auth.js, account.js 가 같이 씀)
├─ hospitalCache.js 동물병원 목록을 하루 한 번 받아 둠 (전국 영업 중 약 5,500곳, 5초) → cache/hospitals.json
├─ routes/          기능별 API 파일
│   ├─ auth.js      회원가입 · 로그인 · 로그아웃 · 내 로그인 상태 · 중복확인
│   ├─ account.js   마이페이지: 지역찾기 · 회원정보수정 · 비밀번호 변경 · 회원탈퇴 (/api/account)
│   ├─ favorites.js 찜(선호): 동물 · 보호소 · 병원 (/api/favorites)
│   ├─ facilities.js 동물병원 목록 (/api/facilities/hospitals?area=서울특별시 강남구, 로그인 필요 없음)
│   ├─ pets.js      반려동물 · 기록 · 사진 (/api/pets)
│   ├─ lost.js      실종 등록 · 실종정보 (/api/lost, 목록은 로그인 없이)
│   ├─ ai.js        AI상담 (/api/ai, Claude Haiku 5.5, 로그인 필요)
│   └─ find.js      아이디 · 비밀번호 찾기 (/api/find, 메일 없이 본인 확인)
├─ schema.sql       furever 데이터베이스와 표를 만드는 SQL (HeidiSQL에서 실행)
├─ package.json     서버용 패키지 목록과 실행 명령
├─ .env             DB 접속 정보·세션 비밀키 (GitHub 제외, PC마다 직접 만듦)
├─ .env.example     .env 설명용 (GitHub에 올라감)
├─ .gitignore       .env, node_modules, uploads(예전 사진 폴더, 이제 안 씀), cache 제외
└─ node_modules/    npm install 결과 (GitHub 제외)
```

### 2-1. 쓰는 패키지
| 패키지 | 하는 일 |
|---|---|
| `express` (5) | 웹 서버. "이 주소로 이런 요청이 오면 이렇게 답한다"를 만듦 |
| `mysql2` | MariaDB에 SQL 보내기 (`db.query('SELECT …', [값])`) |
| `bcryptjs` | 비밀번호를 되돌릴 수 없게 암호화 (`$2b$10$…`, 60자) |
| `express-session` | 로그인 상태(세션) 유지 |
| `express-mysql-session` | 세션을 DB `sessions` 표에 저장 → 서버를 다시 켜도 로그인 유지 |
| `dotenv` | `.env` 파일의 값을 `process.env.이름`으로 읽기 |
| `multer` | 사진(파일) 업로드 받기 — 반려동물·실종 사진. 메모리로 받아 DB `photos`·`photo_chunks` 표에 저장 (한 장 5MB, jpg/png/webp) |
| `proj4` | 좌표 바꾸기 — 동물병원 데이터의 좌표(EPSG:5174)를 지도용 위도·경도로 (`hospitalCache.js`) |
| `@anthropic-ai/sdk` | Claude API 부르기 — AI상담 (`routes/ai.js`, 키는 `.env`의 `ANTHROPIC_API_KEY`) |

- `package.json`의 `overrides`: `express-mysql-session` 안에 들어 있던 예전 mysql2(보안 경고)를 우리 mysql2로 맞춤 → `npm audit` 0개
- 예전 kanu 서버와 같은 도구, 같은 방식입니다. 다른 점은 **한 파일(1,148줄) 대신 기능별 파일로 나눈 것**뿐이고, 동작은 똑같습니다.

---

## 3. 처음 설정 (PC마다 한 번)

1. **패키지 설치:** `server` 폴더에서 `npm install`
2. **데이터베이스:** HeidiSQL에서 맨 위 연결(Unnamed)을 선택 → 파일 → SQL 파일 불러오기 → `server/schema.sql` → F9 → F5로 `furever` 안의 **표 10개** 확인
   - `users`(회원) · `sessions`(로그인 세션) · `favorites`(찜) · `pets`(반려동물) · `pet_records`(반려동물 기록: 접종·병원 방문·체중·메모) · `lost_posts`(실종글) · `photos`(사진 정보) · `photo_chunks`(사진 조각 256KB씩) · `ai_chats`(AI 대화) · `ai_messages`(AI 대화 속 질문·답)
   - 이미 만들어져 있으면 다시 할 필요 없음 (수업 서버에 있어서 PC를 바꿔도 남아 있음). 여러 번 실행해도 데이터는 지워지지 않음 (`IF NOT EXISTS`)
3. **`.env` 만들기:** `server/.env.example`을 복사해 `server/.env`로 이름을 바꾸고 채우기
   | 이름 | 값 |
   |---|---|
   | `DB_HOST` | HeidiSQL 세션 관리자의 호스트명/IP → **`221.166.226.82`** (이 PC에 MariaDB가 없음) |
   | `DB_PORT` | 3306 |
   | `DB_USER`, `DB_PASSWORD` | HeidiSQL 접속 계정 (대화창·GitHub에 올리지 않기) |
   | `DB_NAME` | furever |
   | `SESSION_SECRET` | 아무 긴 글자: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
   | `PORT` | 4000 |
   | `ANTHROPIC_API_KEY` | Claude API 키 (AI상담) — https://console.anthropic.com 에서 만듦, 쓴 만큼 요금. 없으면 AI상담이 "AI 키가 없어요" |
   | `DATA_GO_KR_KEY` | 공공데이터포털 인증키 (FUREVER/.env.local 과 같은 값) — 동물병원 목록을 하루 한 번 받아 둠. 없으면 병원 찾기가 정부 API를 직접 불러 느림 |
4. `.env`를 고친 뒤에는 **서버를 껐다 켜야** 합니다 (`--watch`는 코드 파일만 보고 `.env`는 안 봄).

---

## 4. 매번 켜는 법

1. 터미널 1 (`server` 폴더): `npm run dev` → **`DB 연결 성공 → http://localhost:4000`**
2. 터미널 2 (FUREVER 폴더): `npm run dev` → `http://localhost:5173`
3. 브라우저는 **5173**으로 접속 (4000은 API 전용이라 화면이 없음)
4. 서버 코드를 고치면 `node --watch`가 자동으로 다시 켬. 끌 때는 `Ctrl + C`

### 4-1. 서버에 올리기 (배포)
KANU · goin 과 같은 방식: **화면(dist) = 웹 서버 `/FUREVER/` 폴더, 서버(server) = NAS (포트 4001)** → 순서는 `docs/DEPLOY_서버에 올리는 순서.md`
- `npm run build` 는 `/FUREVER/` 폴더 기준으로 빌드함 (내 PC 에서 dist 를 바로 여는 용도가 아님. 개발은 위 1~3번)
- 코드에서 `/api/...` · `/img/...` 주소는 항상 `src/utils/baseUrl.ts` 의 `baseUrl()` 을 거칠 것

---

## 5. 로그인은 어떻게 동작하나 (세션 방식)

### 5-1. 흐름
```
① 로그인 요청   화면 → POST /api/login { username, password }
② 서버 확인     users 표에서 아이디를 찾고, bcrypt.compare 로 비밀번호 비교
③ 세션 만들기   req.session.user = { id, username, nickname, role, sidoName, sigunguName }
                → sessions 표에 한 줄 저장, 브라우저에 쿠키 furever.sid(세션 번호) 전달
④ 이후 요청     브라우저가 쿠키를 자동으로 같이 보냄 → 서버가 sessions 표에서 그 번호를 찾아 req.session.user 를 채움
⑤ 로그아웃      POST /api/logout → 세션 삭제 + 쿠키 지움
```
1. 쿠키에는 **세션 번호만** 들어 있고, 회원 정보는 서버(DB)에 있습니다.
2. 쿠키 설정: `httpOnly`(화면 자바스크립트가 못 읽음), `sameSite: 'lax'`(다른 사이트에서 보낸 요청에는 안 붙음), 이름 **`furever.sid`**(예전 kanu의 `connect.sid`와 달라서 두 사이트 로그인이 섞이지 않음).
3. 하루 동안 요청이 없으면 만료, 만료된 세션은 자동 삭제.

### 5-2. 화면 쪽 (React)
| 파일 | 하는 일 |
|---|---|
| `src/api/auth.ts` | 서버 부르기: `login`, `signup`, `logout`, `getMe` (오류는 `ApiError { message, field, status }`) · `checkId`, `checkEmail`도 있지만 지금 화면에서는 쓰지 않음 (가입할 때 겹치면 서버가 409로 알려 줌) |
| `src/context/authContext.ts` | 로그인 상태 보관함과 꺼내는 함수 `useAuth()` |
| `src/context/AuthProvider.tsx` | 사이트를 처음 열 때 `/api/me`를 한 번 물어보고 결과를 보관 (`main.tsx`에서 앱 전체를 감쌈) |
| `src/components/RequireLogin.tsx` | 로그인이 필요한 페이지 감싸기 → 안 했으면 `/sign?next=원래주소` |
| `src/Pages/mypage/Sign.tsx` | 로그인 성공 시 `setUser()`로 보관함에 넣고 `next` 주소(없으면 메인)로 |

```tsx
const { user, loading, setUser, logout } = useAuth()
user        // null(로그인 안 함) 또는 { id, username, nickname, role, sidoName, sigunguName }
loading     // 처음 /api/me 응답을 기다리는 중이면 true
```

1. **화면에서 막는 것(RequireLogin, 버튼 숨기기)은 보기 편하게 하는 것뿐**입니다. 화면 코드는 누구나 바꿀 수 있어서, **진짜 보호는 서버의 `requireLogin`** 이 합니다. 로그인이 필요한 API에는 반드시 `requireLogin`을 붙이세요.

---

## 6. 새 기능(API) 붙이는 순서

예: "찜" 기능 (2026-11-05 실제로 만듦 → 완성본은 `server/routes/favorites.js`, 아래는 처음 만들 때의 간단한 틀)

1. **표 만들기:** `schema.sql`에 `CREATE TABLE IF NOT EXISTS favorites (...)` 추가 → HeidiSQL에서 그 부분 실행
2. **routes 파일 만들기:** `server/routes/favorites.js`
   ```js
   const express = require('express');
   const db = require('../db');
   const { requireLogin } = require('../middleware');

   const router = express.Router();

   // 내 찜 목록: GET /api/favorites (로그인 필수)
   router.get('/', requireLogin, async (req, res) => {
     const [rows] = await db.query(
       'SELECT * FROM favorites WHERE user_id = ? ORDER BY id DESC',
       [req.session.user.id]          // 로그인한 사람 번호 (화면이 보낸 값이 아니라 세션에서 꺼냄)
     );
     res.json(rows);
   });

   module.exports = router;
   ```
3. **server.js에 연결:** `app.use('/api/favorites', require('./routes/favorites'));` — 반드시 "없는 API 주소(404)" 줄보다 **위**에
4. **API 명세서(`docs/API_서버 API 명세서.md`)에 약속 적기:** 주소, 요청, 성공·실패 응답
5. **화면 쪽:** `src/api/`에 부르는 함수 추가 → 페이지에서 사용

### 6-1. 꼭 지킬 것
1. **SQL에 값을 직접 이어 붙이지 않기:** `'... WHERE id = ' + id` ✗ → `'... WHERE id = ?', [id]` ✓ (SQL 인젝션 방지)
2. **누구의 데이터인지는 세션에서:** `req.session.user.id`를 쓰고, 화면이 보낸 회원 번호는 믿지 않기
3. **본인 것만 수정·삭제:** `WHERE id = ? AND user_id = ?` 처럼 주인을 같이 확인
4. **입력값은 서버에서도 검사:** 화면에서 막아도 서버가 한 번 더 (예: `userRules.js`의 `RULES`, 화면은 `src/utils/rules.ts` — 둘을 같게 맞춤)
5. **주소 순서:** `/mine`처럼 글자 주소는 `/:id`보다 **위에** (아래 있으면 `mine`을 번호로 알아들음)
6. **오류 처리기는 server.js 맨 마지막:** 예상 못 한 오류는 화면에 짧은 문구만, 자세한 내용은 서버 터미널에만
7. **비밀 정보는 `.env`에만:** 코드·GitHub·대화창에 쓰지 않기

---

## 7. 자주 나는 문제

| 증상 (서버 터미널 / 화면) | 원인 | 해결 |
|---|---|---|
| `DB 연결 실패: ECONNREFUSED` | `DB_HOST`가 틀림 (이 PC에는 MariaDB가 없음) | `.env`의 `DB_HOST=221.166.226.82` 확인 후 서버 다시 켜기 |
| `DB 연결 실패: ER_ACCESS_DENIED_ERROR` | `DB_USER`·`DB_PASSWORD` 틀림 | HeidiSQL 세션 관리자 값과 맞추기 |
| `DB 연결 실패: ER_BAD_DB_ERROR` | `furever` 데이터베이스가 없음 | `schema.sql` 실행 |
| `secret option required for sessions` | `SESSION_SECRET` 비어 있음 | 3번 표 참고 |
| `EADDRINUSE ... 4000` | 서버를 두 번 켬 / 다른 프로그램이 4000 사용 | 켜진 서버 끄기, 또는 `PORT` 바꾸기 (바꾸면 `vite.config.ts`의 4000도) |
| 화면: "API 서버가 켜져 있는지 확인해 주세요" | ② 서버가 꺼져 있음 | `server`에서 `npm run dev` |
| `.env`를 고쳤는데 그대로 | 서버가 예전 값을 들고 있음 | `Ctrl + C` 후 다시 `npm run dev` |
| 로그인했는데 새로고침하면 풀림 | 쿠키가 안 감 | 브라우저 주소가 **5173**인지 확인 (4000으로 직접 열면 화면이 없음) |
| 수업 밖(집)에서 DB 연결 안 됨 | 수업 서버가 외부 접속을 막을 수 있음 | HeidiSQL로 먼저 접속되는지 확인 |

---

## 8. 데이터베이스 주의 (수업 서버)

1. `furever` 데이터베이스는 **수업 서버(221.166.226.82)** 에 있습니다. PC를 포맷해도 데이터는 남고, 다른 PC에서도 같은 `.env`면 같은 데이터를 씁니다.
2. 다른 사람과 같이 쓰는 서버일 수 있으니 **실제 개인정보는 넣지 말고 시험용 계정만** 쓰세요.
3. 서버 관리자가 지우거나 끄면 데이터가 사라질 수 있습니다 → 중요한 데이터는 HeidiSQL "데이터베이스를 SQL로 내보내기"로 백업. 표 구조는 `schema.sql`로 언제든 다시 만들 수 있습니다.
4. 예전 kanu의 `mysite` 데이터베이스는 건드리지 않습니다.

---

## 9. 나중에 (배포할 때)

1. 지금은 개발용 구조입니다 (화면 5173 + 서버 4000 + Vite proxy).
2. 배포할 때는 화면을 `npm run build`로 만든 `dist`를 **API 서버가 직접 보여주게** 바꿀 수 있습니다 (예전 kanu 마지막 방식, "모놀리식"). 그러면 서버 하나만 켜면 됩니다.
3. 공공데이터 키도 그때 화면 쪽 proxy(`.env.local`)에서 **서버 `.env`로 옮겨**, 서버가 공공데이터를 대신 부르게 합니다 (`vite.config.ts`의 TODO). 동물병원은 이미 서버가 받아 둡니다 (`hospitalCache.js`).
4. 카카오맵 키(`.env.local`의 `VITE_KAKAO_MAP_KEY`)는 화면에서 쓰는 키라 그대로 두고, 카카오 개발자 사이트에 **배포 주소를 사이트 도메인으로 추가 등록**해야 지도가 나옵니다.
5. AI(Claude API) 키는 처음부터 서버 `.env`에만 둡니다.
