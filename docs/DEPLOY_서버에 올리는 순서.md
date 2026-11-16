# FUREVER — 서버에 올리는 방법 (KANU · goin 과 같은 방식)

> 개발용으로 내 PC 에서 켜는 방법은 `docs/SERVER_서버 구조와 실행 방법.md` 3~4번. 이 문서는 **인터넷에 공개(배포)** 하는 방법입니다.
> 작성: 2026-11-16

## 0. 구조 한눈에 보기

```
[브라우저]  https://zoomedia.synology.me/FUREVER/lost/3
     │  화면 파일(index.html, assets, img)은 웹 서버의 /FUREVER/ 폴더에서 받음
     │  /FUREVER/api/... 요청은
     ▼
[웹 서버 /FUREVER/ 폴더]  .htaccess → proxy.php 가 대신 전달
     ▼
[NAS FUREVER 서버 (Express, 포트 4001)]  → MariaDB(furever) / 공공데이터포털 / Claude API
```

- 화면(프론트)과 서버(백엔드)를 **따로** 올립니다: 화면 = 웹 서버 `/FUREVER/` 폴더, 서버 = NAS
- 포트: KANU 3000 · goin 4000 → **FUREVER 4001** (NAS 에서 같이 켜도 안 겹치게)
- 브라우저는 웹 서버하고만 이야기함 → CORS 문제가 없고, 로그인 쿠키(`furever.sid`)도 그대로 오감
- 공공데이터(`/api/animal` · `/api/shelter` · `/api/hospital`)도 NAS 서버가 대신 부름 (`server/routes/publicData.js`) → 웹 서버에 따로 할 일 없음

## 1. 화면(프론트) 올리기

1. FUREVER 폴더에서 빌드
   ```bash
   npm run build
   ```
   → `dist/` 폴더가 생김 (`vite build --base=/FUREVER/` = "/FUREVER/ 폴더 아래에서 동작하는 화면"으로 만듦)
2. `dist/` **안의 파일 전부**를 웹 서버의 `/FUREVER/` 폴더에 올림 (KANU · goin 을 올렸던 것과 같은 방법·같은 웹 서버)
   - `index.html`, `assets/`, `img/`, `favicon.svg`, `icons.svg`, **`.htaccess`**, **`proxy.php`**
   - ⚠️ `.htaccess` 는 이름이 점(.)으로 시작하는 **숨김 파일**이라 탐색기·FTP 프로그램에서 안 보일 수 있음 → 숨김 파일 보기를 켜고 꼭 함께 올릴 것
3. `proxy.php` 맨 위의 서버 주소 확인
   ```php
   $TARGET = 'http://zoomedia.synology.me:4001';
   ```
   NAS 주소·포트가 다르면 여기만 고침 (원본은 `public/proxy.php`, 올린 뒤 웹 서버에서 고쳐도 됨)

> 화면만 고쳤을 때(업데이트): 다시 `npm run build` → `dist/` 안의 파일을 다시 올림. `assets/` 안의 예전 파일(이름 끝 글자가 다른 것)은 지워도 됨
> `.env.local` 의 `DATA_GO_KR_KEY` · `VITE_KAKAO_MAP_KEY` 는 **빌드할 때** 들어가므로 이 PC 에서 빌드할 것

## 2. 서버(백엔드) NAS 에 올리기

1. **Node 버전 확인** (NAS 터미널에서 `node -v`) — 20 이상 (권장 24)
2. `FUREVER/server` 폴더를 NAS 로 복사 — **`node_modules` 폴더는 빼고** (NAS 에서 새로 설치). `cache/` · `uploads/` 도 빼도 됨 (사진은 DB 에 있음, 병원 목록은 서버가 다시 받음)
3. `server/.env` 를 NAS 의 같은 폴더에 넣음 (USB·File Station 등 본인만 보는 방법으로. git·메신저 금지)
   | 이름 | 값 |
   |---|---|
   | `PORT` | **`4001`** (`proxy.php` 의 포트와 같게) |
   | `DB_HOST` / `DB_PORT` / `DB_USER` / `DB_PASSWORD` / `DB_NAME` | 개발 때와 같음 (`DB_NAME=furever`) |
   | `SESSION_SECRET` | 개발 때와 같은 값 또는 새 긴 무작위 값 |
   | `DATA_GO_KR_KEY` | 공공데이터포털 인증키 (동물찾기·보호소·병원) |
   | `ANTHROPIC_API_KEY` | Claude API 키 (AI상담 — 없으면 "AI 키가 없어요") |
4. NAS 의 server 폴더에서 패키지 설치
   ```bash
   npm install --omit=dev
   ```
5. 실행
   ```bash
   npm start
   ```
   성공 표시: `DB 연결 성공 → http://localhost:4001`
6. **계속 켜 두기**: 터미널을 닫아도 꺼지지 않게 — KANU · goin 서버를 켜 둔 방법과 같게 (예: 작업 스케줄러 "부팅 시 실행", pm2, Docker)
7. **포트 4001 열기**: 웹 서버가 NAS 의 4001번에 접속할 수 있어야 함 — KANU 3000 · goin 4000 을 열어 둔 것과 같게 (공유기 포트포워딩 + NAS 방화벽)

> 서버만 고쳤을 때(업데이트): 바뀐 파일만 교체 → 서버 다시 시작. `package.json` 이 바뀌었으면 `npm install --omit=dev` 도 다시

## 3. 올린 뒤 확인

| 확인 | 주소 | 정상 |
|---|---|---|
| 서버 | `http://NAS주소:4001/api/me` | `null` (로그인 안 함) |
| 전달(proxy) | `https://웹서버주소/FUREVER/api/me` | `null` |
| 화면 | `https://웹서버주소/FUREVER/` | 메인 화면 + 사진·아이콘 |
| 새로고침 | `https://웹서버주소/FUREVER/lost/7` 에서 F5 | 404 없이 실종 세부정보 |
| 공공데이터 | 동물찾기 | 보호 동물 목록 (샘플이 아닌 실제 데이터) |
| 로그인 | 로그인 후 새로고침 | 로그인 유지 |
| 사진 | 마이페이지 → 반려동물 사진 등록 | 올린 사진이 보임 |
| AI | AI상담에서 질문 1개 | 답이 한 줄씩 나옴 |
| 지도 | 보호소·병원 세부 | 카카오맵 (안 나오면 4번 표) |

## 4. 잘 안 될 때

| 증상 | 원인·해결 |
|---|---|
| 화면이 하얗고 아무것도 안 나옴 | 폴더 이름과 빌드 기준이 다름 → 웹 서버 폴더가 `/FUREVER/` 인지 확인 (대소문자도 같게, 아래 5번) |
| 하위 주소에서 새로고침하면 404 | `.htaccess` 를 안 올렸음(숨김 파일) 또는 웹 서버에서 `.htaccess`(mod_rewrite) 사용이 꺼져 있음 |
| "FUREVER 서버에 연결할 수 없습니다" (502) | NAS 서버가 꺼졌거나 포트 4001 이 막힘, 또는 `proxy.php` 의 `$TARGET` 주소·포트가 다름 |
| 화면은 나오는데 로그인·찜·실종이 500 | NAS 서버의 DB 연결 실패 → 서버 터미널 로그와 `.env` 의 `DB_*` 확인 |
| 동물찾기가 샘플 데이터 / 공공데이터 오류 | NAS `.env` 에 `DATA_GO_KR_KEY` 없음 → 넣고 서버 다시 시작 |
| AI 상담이 "AI 키가 없어요" | NAS `.env` 에 `ANTHROPIC_API_KEY` 없음 → 넣고 서버 다시 시작 |
| AI 답이 한 줄씩이 아니라 한 번에 나옴 | 웹 서버가 응답을 모아서 보냄(압축·버퍼) — 답은 정상, 보이는 방식만 다름 |
| 지도가 안 나옴 | 카카오 개발자 사이트 → 내 애플리케이션 → 플랫폼 → Web 에 `https://zoomedia.synology.me` 도메인 추가 |

## 5. 폴더 이름을 `/FUREVER/` 말고 다르게 쓰려면

세 곳을 같이 바꾸고 다시 빌드합니다.
1. `package.json` 의 `build` · `watch` 스크립트: `--base=/새이름/`
2. `public/.htaccess` 의 `RewriteBase /새이름/`
3. (`proxy.php` 는 폴더 이름을 스스로 알아내므로 그대로)

(개발 중 `npm run dev` 는 항상 `/` 기준이라 영향 없음)

## 6. 주의

- `server/.env` 는 **절대 git·웹 서버 폴더에 올리지 않기** (DB 비밀번호·API 키). 웹 서버에는 `dist/` 안의 파일만
- 코드에서 서버·이미지를 부를 때는 항상 `src/utils/baseUrl.ts` 의 `baseUrl()` 을 거칠 것 — `fetch("/api/...")` · `src="/img/..."` 를 바로 쓰면 배포 후 `/FUREVER/` 가 빠져 웹 서버 맨 위로 요청이 가서 실패함 (CSS 의 `url("/img/...")` 는 빌드가 알아서 바꿔 줌)
- 서버가 주는 사진 주소(`/api/uploads/…`)는 `src/api/pets.ts` · `src/api/lost.ts` 의 `withPhoto` 가 앞에 폴더를 붙임
