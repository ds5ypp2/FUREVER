# FUREVER API 명세서

- 서버: `FUREVER/server/server.js` (Express, 포트 **4000**)
- 실행: `server` 폴더에서 `npm run dev` (화면은 FUREVER 폴더에서 따로 `npm run dev`, 5173)
- 최종 갱신: 2026-11-06 (지금 코드에 맞춤)
- 프론트에서 호출: `fetch('/api/...')` → Vite proxy가 `localhost:4000`으로 전달 (`vite.config.ts`, `/api/animal`·`/api/shelter`·`/api/hospital`은 공공데이터로 따로 감)
- 프론트 쪽 호출 함수: `src/api/auth.ts` (Part 1), `src/api/find.ts` (Part 1 찾기), `src/api/pets.ts` (Part 2), `src/api/favorites.ts` (Part 3), `src/api/lost.ts` (Part 4), `src/api/account.ts` (Part 5), `src/api/ai.ts` (Part 6), `src/api/hospital.ts` (Part 7)
- 요청/응답 형식: JSON (`Content-Type: application/json`)
- 로그인 상태는 세션 쿠키 **`furever.sid`** 로 유지 (예전 kanu의 `connect.sid`와 달라서 섞이지 않음). 세션은 DB `sessions` 표에 저장 → 서버를 다시 켜도 로그인 유지, 하루 동안 요청이 없으면 만료. 쿠키는 HttpOnly + SameSite=Lax
- 🔒 표시 API는 로그인 필수 (안 했으면 `401 { "message": "로그인이 필요합니다" }`)
- DB 구조 전체: **schema.sql** (HeidiSQL에서 한 번 실행 → `furever` 데이터베이스 + 표)
- **공통 오류** (server.js 맨 끝의 오류 처리기)
  - 요청 JSON이 깨짐 → `400 { "message": "요청 형식이 올바르지 않습니다" }`
  - 없는 API 주소 → `404 { "message": "없는 API 주소입니다" }`
  - 그 밖의 예상 못 한 오류 → `500 { "message": "서버에 문제가 생겼습니다…" }` (자세한 원인은 서버 터미널에만)
- 입력칸 오류는 `{ "field": "칸 이름", "message": "문구" }` 모양 → 화면이 그 칸 아래에 붉은 글씨로 보여줌

**목차**
- [Part 1. 회원가입 · 로그인](#part-1-회원가입--로그인) (`routes/auth.js`) — check-id / check-email / signup / login / me / logout
- [Part 5. 내 정보 (마이페이지 계정 관리)](#part-5-내-정보-마이페이지-계정-관리) (`routes/account.js`) — 내 정보 / 지역 설정 / 회원정보수정 / 비밀번호 변경 / 회원탈퇴
- [Part 3. 찜(선호)](#part-3-찜선호) (`routes/favorites.js`) — 목록 / 찜하기 / 해제
- [Part 7. 동물병원 목록](#part-7-동물병원-목록) (`routes/facilities.js`, `hospitalCache.js`)
- [Part 2. 반려동물 · 기록](#part-2-반려동물--기록) (`routes/pets.js`)
- [Part 4. 실종 등록 · 실종정보](#part-4-실종-등록--실종정보) (`routes/lost.js`)
- [Part 6. AI상담](#part-6-ai상담) (`routes/ai.js`)

---

# Part 1. 회원가입 · 로그인

## DB: `users` 표

| 칸 | 타입 | 설명 |
|---|---|---|
| id | INT, PK, 자동증가 | 회원 번호 |
| username | VARCHAR(16), UNIQUE | 아이디 (영문, 숫자 4~16자) |
| password | VARCHAR(255) | bcrypt 암호화된 비밀번호 |
| email | VARCHAR(100), UNIQUE | 이메일 |
| nickname | VARCHAR(20), NULL 허용 | 닉네임 (없으면 아이디로 표시) |
| sido_code / sido_name | VARCHAR, NULL 허용 | 저장한 지역 시·도 (공공데이터 sido_v2 코드·이름) |
| sigungu_code / sigungu_name | VARCHAR, NULL 허용 | 저장한 지역 시·군·구 |
| agree_location | TINYINT(1), 기본 0 | 위치정보 이용 동의 (선택) |
| role | VARCHAR(10), 기본 'user' | user / admin |
| created_at | DATETIME | 가입일 (자동) |

## GET `/api/check-id?username=hong`
- 응답: `{ "exists": true }` / `{ "exists": false }`
- ※ 지금 화면에서는 부르지 않음 (가입할 때 겹치면 signup 이 409 로 알려 줌). 중복확인 버튼을 다시 만들 때 쓰려고 남겨 둠

## GET `/api/check-email?email=a@b.com`
- 응답: `{ "exists": true }` / `{ "exists": false }`
- ※ check-id 와 같이 지금은 쓰지 않음

## POST `/api/signup`
- 요청
  ```json
  {
    "username": "hong12", "password": "abcd123!", "email": "a@b.com",
    "sidoCode": "6110000", "sidoName": "서울특별시", "sigunguCode": "3220000", "sigunguName": "강남구",
    "agreeTerms": true, "agreePrivacy": true, "agreeLocation": false
  }
  ```
  - 지역 4칸은 선택 (안 보내면 비워 둠)
- 성공: `201 { "ok": true }`
- 실패
  - `400 { "field": "agree", ... }` 필수 약관 미동의
  - `400 { "field": "username" | "password" | "email", ... }` 형식 오류 (비밀번호: 8자 이상 + 영문·숫자·특수문자 모두)
  - `409 { "field": "username" | "email", "message": "이미 있는 아이디입니다" | "이미 가입된 이메일입니다" }`

## POST `/api/login`
- 요청: `{ "username": "hong12", "password": "abcd123!" }`
- 성공: `200 { "id": 1, "username": "hong12", "nickname": "hong12", "role": "user", "sidoName": "서울특별시", "sigunguName": "강남구" }` + 로그인 쿠키
  - 이 모양을 아래에서 **로그인 정보(User)** 라고 부름 (닉네임이 없으면 아이디, 지역이 없으면 null)
- 실패: `401 { "message": "아이디 또는 비밀번호가 틀렸습니다" }`

## GET `/api/me`
- 응답: 로그인했으면 위와 같은 회원 정보, 안 했으면 `null`

## POST `/api/logout`
- 응답: `{ "ok": true }` (세션 삭제 + 쿠키 지움)

## 아이디 · 비밀번호 찾기 (`routes/find.js`, 메일 없이 본인 확인 — 사용자 결정 2026-11-06)
- POST `/api/find/id` `{ email }` → `200 { username: "zz****01" }` (앞 2·뒤 2글자만) / `404 "이 이메일로 가입한 아이디가 없습니다."`
- POST `/api/find/password/check` `{ username, email }` ("인증메일 보내기" 버튼) → 모두 맞으면 `200 { ok, minutes: 10 }` + 세션에 변경 허락 기록 / 아니면 `400 "아이디 혹은 이메일이 일치하지 않습니다."`
- POST `/api/find/password/reset` `{ newPassword }` → check 를 통과한 **같은 브라우저에서 10분 안에 한 번만** · 비밀번호 규칙 검사
- 틀린 시도(없는 이메일·불일치) 10번이면 10분 동안 429

---

# Part 5. 내 정보 (마이페이지 계정 관리)

- 파일: `routes/account.js` (server.js 에서 `app.use('/api/account', ...)`)
- 모두 🔒 로그인 필수. 바꾸는 대상은 항상 **로그인한 나**(세션의 id) — 요청에 id를 보내도 쓰지 않음
- 화면: 마이페이지 왼쪽 메뉴 → `src/Pages/mypage/MypageAccount.tsx` (`/mypage?tab=edit` · `?tab=leave` — 2026-11-06 부터 "지역찾기" 메뉴는 없고 지역 설정은 회원정보수정 맨 위, 예전 `?tab=region` 은 회원정보수정으로 열림)

## 🔒 GET `/api/account`
- 회원정보수정(지역 설정 포함) 칸에 처음 채울 값
- 응답: `{ "username", "nickname" (없으면 null), "email", "sidoCode", "sidoName", "sigunguCode", "sigunguName" }`

## 🔒 PATCH `/api/account/region` — 지역 설정 (회원정보수정 맨 위 상자)
- 요청: `{ "sidoCode": "6110000", "sidoName": "서울특별시", "sigunguCode": "3220000", "sigunguName": "강남구" }`
  - 시·군·구는 빼도 됨, 전부 빼면 저장한 지역을 지움
- 성공: `200` 바뀐 로그인 정보(User) → 화면은 `setUser` 로 넣어 프로필·메인 "[지역] 기준"을 바로 바꿈
- 실패: `400 { "message": "시·도를 먼저 골라 주세요" }` (시·도 없이 시·군·구만 보냄)

## 🔒 PATCH `/api/account/profile` — 회원정보수정 (닉네임 · 이메일)
- 요청: `{ "nickname": "콩이엄마", "email": "a@b.com" }`
  - 닉네임: 20자까지, 앞뒤 공백 제거, 비우면 null(아이디로 보임), 다른 사람과 같아도 됨
- 성공: `200` 바뀐 로그인 정보(User) → 헤더 "[닉네임]님"이 바로 바뀜
- 실패
  - `400 { "field": "nickname" | "email", ... }` 형식 오류
  - `409 { "field": "email", "message": "이미 가입된 이메일입니다" }`

## 🔒 PATCH `/api/account/password` — 비밀번호 변경
- 요청: `{ "currentPassword": "abcd123!", "newPassword": "efgh456@" }`
- 성공: `200 { "ok": true }` (로그인은 그대로 유지)
- 실패: `400 { "field": "currentPassword", "message": "지금 비밀번호가 틀렸어요" }` · `400 { "field": "newPassword", ... }` (규칙 위반 또는 지금과 같은 비밀번호)

## 🔒 DELETE `/api/account` — 회원탈퇴
- 요청: `{ "password": "abcd123!", "agree": true }`
- 성공: `200 { "ok": true }` (회원 삭제 + 세션 삭제 + 쿠키 지움 = 로그아웃)
- 실패: `400 { "field": "agree", ... }` 안내 미동의 · `400 { "field": "password", "message": "비밀번호가 틀렸어요" }`
- 함께 지워지는 것 (`ON DELETE CASCADE`): 찜(favorites) · 반려동물(pets) → 기록(pet_records) · 실종글(lost_posts) · AI 대화(ai_chats) → 메시지(ai_messages)
- 사진: 지우기 전에 반려동물·실종글의 사진 이름을 모아 두었다가 `photos` 표에서 삭제 (조각 `photo_chunks` 도 CASCADE)
- 다른 기기에 남은 세션은 지워지지 않음 (수업 과제 규모라 보완하지 않기로 결정, 2026-11-06)

---

# Part 3. 찜(선호)

- 파일: `routes/favorites.js` (server.js 에서 `app.use('/api/favorites', ...)`), 모두 🔒 로그인 필수
- 화면: 하트 버튼 `src/components/LikeButton.tsx` (동물 카드·동물세부·보호소별 탭·보호소 카드/패널·보호소세부·병원 카드/패널), 찜 보관함 `src/context/FavoritesProvider.tsx`, 마이페이지 선호 탭 `src/Pages/mypage/MypageLikes.tsx`
- 로그인 안 하고 하트를 누르면 `/sign?next=지금 주소` (로그인 후 돌아옴)

## DB: `favorites` 표
| 칸 | 타입 | 설명 |
|---|---|---|
| id | INT, PK | 번호 |
| user_id | INT, FK → users.id (ON DELETE CASCADE) | 누가 |
| kind | VARCHAR(10) | `animal` / `shelter` / `hospital` |
| target_id | VARCHAR(40) | 동물 desertionNo / 보호소 careRegNo / 병원 관리번호 `MNG_NO` (공공데이터 동물병원, 예: `322000001020260008`) |
| data | MEDIUMTEXT (JSON 글자) | 카드에 보여줄 정보 — 동물·보호소는 공공데이터라 찜한 순간의 값을 저장 |
| created_at | DATETIME | 찜한 때 |
- `UNIQUE (user_id, kind, target_id)` → 같은 것을 두 번 찜하지 않음

## 🔒 GET `/api/favorites`
- 응답: `[{ "kind": "animal", "targetId": "448123", "data": { ...공고 데이터 }, "createdAt": "2026-11-05 15:09:32" }]` (최근 것부터)
  - data 모양: 동물 = 공고 데이터 전체(AnimalItem), 보호소·병원 = `{ "name", "area", "address"?, "tel"? }`

## 🔒 POST `/api/favorites`
- 요청: `{ "kind": "shelter", "targetId": "311322200900001", "data": { "name": "…", "area": "…" } }`
- 성공: `201 { "ok": true }` (이미 찜했으면 data만 새로 고침)
- 실패: `400 { "message": "찜할 수 없는 종류예요" | "찜할 대상이 올바르지 않아요" | "카드 정보가 너무 커요" }`

## 🔒 DELETE `/api/favorites/:kind/:targetId`
- 예: `DELETE /api/favorites/animal/448123` → `200 { "ok": true }` (찜하지 않은 것을 지워도 ok)

---

# Part 7. 동물병원 목록

- 왜: 행정안전부 동물병원 API는 한 번 부르는 데 2.5~5.5초 → 서버가 **하루 한 번** 영업 중인 병원 전부(약 5,500곳)를 받아 두고 바로 돌려줌 (약 0.01초)
- 받는 곳: `hospitalCache.js` — 서버를 켤 때 `cache/hospitals.json` 이 하루 안이면 그것을 쓰고, 아니면 새로 받음 (100곳씩 5개 동시에, 약 5초) + 하루마다 새로 받음
- 필요: `server/.env` 의 `DATA_GO_KR_KEY` (공공데이터포털에서 "행정안전부_동물_동물병원 조회서비스" 활용신청)
- 로그인 필요 없음 · 주소가 `/api/hospital…` 로 시작하지 않는 이유: vite.config.ts 의 `/api/hospital`(정부 API 직접) 규칙에 먼저 걸림

## GET `/api/facilities/hospitals?area=서울특별시 강남구`
- `area`: 주소 앞부분 (빼면 전국)
- 성공: `200 { "ready": true, "updatedAt": 1762326000000, "items": [{ "id", "name", "address", "area", "tel", "lat", "lng" }] }`
  - `lat`·`lng`: EPSG:5174 좌표를 위도·경도로 바꾼 값 · `tel`: 없으면 "" · (24시·영업 중 표시는 영업 정보가 없어서 쓰지 않음, 2026-11-06)
- 준비 전(키 없음·받는 중·실패): `503 { "ready": false }` → 화면(`src/api/hospital.ts`)은 정부 API를 직접 부름
- 지금 화면은 항상 지역을 넣어 부름 (`area`를 빼면 전국 약 5,500곳을 한 번에 보냄)

## GET `/api/facilities/where?lat=37.5&lng=127.0` — 내 위치의 지역
- 쓰는 곳: 병원 찾기·보호소 찾기·메인의 "내 위치: 서울특별시 강남구 근처" (위도·경도는 화면이 브라우저에서 받음, 서버에 저장하지 않음)
- 방법: 받아 둔 병원 중 **가장 가까운 병원의 주소**에서 시·도와 시·군·구를 꺼냄 (주소로 바꿔 주는 지도 키 없이 — 병원이 전국에 촘촘해서 거의 내 지역)
- 성공: `200 { "sidoName": "서울특별시", "sigunguName": "강남구" }` · 가장 가까운 병원이 20km 넘게 멀면 `200 null` (모름)
- 실패: `400 { "message": "위치가 올바르지 않아요" }` (숫자가 아님) · `503` 병원 목록 준비 전

---

# Part 2. 반려동물 · 기록

- 파일: `routes/pets.js` (server.js 에서 `app.use('/api/pets', ...)`), 모두 🔒 로그인 필수 · 내 반려동물만 (남의 번호는 404)
- 화면: 마이페이지 `src/Pages/mypage/MypagePets.tsx`, 실종 등록 "내 반려동물로 바로 채우기" `src/Pages/mypage/Lost.tsx`
- 사진: `multipart/form-data` 의 `photo` 칸 1장 (jpg·png·webp, 5MB · 화면에서 긴 쪽 1280px로 줄여 보냄 `src/utils/image.ts`) → **DB `photos` + `photo_chunks` 표에 저장** (2026-11-06, 예전 server/uploads 폴더 대신 — 다른 PC에서도 같은 사진). 수업 DB `max_allowed_packet` 이 1MB라 256KB 조각으로 나눔. 화면 주소 `GET /api/uploads/사진이름` (server.js, 브라우저 1년 캐시)
- 삭제하면 기록(`pet_records`)은 ON DELETE CASCADE, 사진(`photos`)도 지움 · 회원탈퇴하면 반려동물·기록·사진 모두 삭제

## DB
- `pets`: id, user_id(FK), name(20자), species(강아지/고양이/기타), breed, birth_date, sex(M/F/U), color, feature(200자), adopt_date, status(`plan` 입양 예정 / `together` 함께하는 중 — "사망"은 빼고 삭제 버튼으로, 사용자 결정), photo(사진 이름 = photos.name), created_at
- `pet_records`: id, pet_id(FK), type(`vaccine`/`visit`/`weight`/`memo`), record_date, title(접종명), hospital, content, weight(kg), next_date(다음 접종 예정일), created_at

## 반려동물
| 주소 | 요청 | 응답 |
|---|---|---|
| 🔒 GET `/api/pets` | | `[{ id, name, species, breed, birthDate, sex, color, feature, adoptDate, status, photo }]` (먼저 등록한 순) |
| 🔒 POST `/api/pets` | form-data: name*, species*, breed, birthDate, sex, color, feature, adoptDate, status, photo(파일) | `201` 반려동물 1마리 |
| 🔒 PUT `/api/pets/:id` | POST와 같음 + `removePhoto=1`(사진 삭제) · 새 photo를 보내면 교체 (순서: 새 사진 저장 → 수정 → 예전 사진 삭제, 2026-11-06) | 반려동물 1마리 |
| 🔒 PATCH `/api/pets/:id/status` | `{ "status": "plan" | "together" }` | `{ ok: true }` |
| 🔒 DELETE `/api/pets/:id` | | `{ ok: true }` (기록·사진도 삭제) |

- 실패: `400 { field, message }` (이름 없음·20자 넘음, 종, 날짜 모양) · `400 { message: "사진은 5MB까지…" }` · `404` 남의 반려동물

## 기록
| 주소 | 요청 | 응답 |
|---|---|---|
| 🔒 GET `/api/pets/:id/records` | | `[{ id, type, date, title, hospital, content, weight, nextDate }]` (최근 날짜부터) |
| 🔒 POST `/api/pets/:id/records` | `{ type, date, ... }` 종류별 필수: 접종 title · 병원 방문 hospital · 체중 weight(숫자) · 메모 content | `201` 기록 1개 |
| 🔒 DELETE `/api/pets/:id/records/:recordId` | | `{ ok: true }` |

---

# Part 4. 실종 등록 · 실종정보

- 파일: `routes/lost.js` · 화면: `src/Pages/mypage/Lost.tsx` (실종정보 · 실종등록), `src/Pages/mypage/LostDetail.tsx` (실종 세부정보 `/lost/:id`, 2026-11-09), 메인 "최근 실종정보", 마이페이지 실종 상자
- **목록은 로그인 없이 누구나**, 연락처도 공개 (로그인보다 신고가 중요 — 사용자 결정, 연락처 공개 범위 칸은 뺌)
- 품종·털색 칸은 없음 → 특징에 직접 (사용자 결정)
- 내 반려동물로 등록하면 `pet_id` 저장 → `GET /api/pets` 의 `lost: true` → 마이페이지·메인에 "OO가 실종되었어요. 금방 찾으실 수 있을 거예요"

## DB: `lost_posts`
id, user_id(FK CASCADE), pet_id(FK SET NULL), species, sido_code·sido_name, sigungu_code·sigungu_name, place, lat·lng(지도에서 고른 좌표, NULL 가능 — 2026-11-09 추가), lost_date, feature(300자), contact, photo, status(`lost` 찾는 중 / `found` 집으로 돌아왔어요), found_at, created_at

| 주소 | 요청 | 응답 |
|---|---|---|
| GET `/api/lost` | `?sido=&sigungu=&species=&mine=1(🔒)&status=all` (기본: 찾는 중만, 최근 실종일 순, 최대 200) | `[{ id, petId, species, sidoName, sigunguName, place, lat, lng, lostDate, feature, contact, photo, status, mine, … }]` |
| GET `/api/lost/:id` — 실종 세부정보 (2026-11-09) | 로그인 없이 누구나 · 되찾은 글도 | 1건 (목록과 같은 모양, `mine` 포함) · `404 { message: "실종정보를 찾을 수 없어요" }` |
| 🔒 POST `/api/lost` | form-data: species*, sidoCode*·sidoName*, sigunguCode·sigunguName, place, lat·lng(둘 다 있고 우리나라 범위일 때만 저장, 아니면 NULL), lostDate*, feature*, contact*, petId, usePetPhoto=1(반려동물 사진 복사), photo(파일) | `201` 1건 |
| 🔒 PUT `/api/lost/:id` — 실종글 수정 (실종등록 "내 실종 등록"의 "수정", 실종 세부정보의 "정보수정" → `/lost?tab=register&edit=번호`) | form-data: POST와 같은 칸 (petId·usePetPhoto는 수정에서 안 씀) + `removePhoto=1`(사진 삭제) · 새 photo를 보내면 교체 (순서는 반려동물 수정과 같음) | 바뀐 1건 · `400 { field, message }` 입력 오류 · `404` 남의 글 |
| 🔒 PATCH `/api/lost/:id/status` | `{ "status": "found" | "lost" }` | `{ ok: true }` |
| 🔒 DELETE `/api/lost/:id` | | `{ ok: true }` (사진도 삭제) |

---

# Part 6. AI상담

- 파일: `routes/ai.js` · 화면: `src/Pages/ai/Ai.tsx`, 헤더 AI 검색창(`/ai?q=질문`) · 모두 🔒 로그인 필요 (사용자 결정)
- 모델 **Claude Haiku 5.5** (`claude-haiku-5-5`, 사용자 결정) · effort `low` · max_tokens 8000 · 키는 `server/.env` 의 `ANTHROPIC_API_KEY` (브라우저로 보내지 않음, 없으면 503)
- 하루 질문 100번까지(요금 보호) · 앞 대화는 최근 20개 메시지만 같이 보냄 · 답의 글만 저장 (생각 내용은 저장 안 함)
- AI 지침(`RULES`): 해요체 3~6문장, 수의사 아님(진단·약 용량 X), 응급 신호면 병원 먼저, 진료를 권하면 답 끝에 `[[병원]]` → 서버가 지우고 `hospital: true` (화면에 "근처 동물병원 보기" 카드)
- 반려동물을 고르면 이름·종·생일·성별·특징·상태 + 최근 기록 15개를 system 두 번째 블록으로 보냄
- Haiku 5.5는 거절 시 다른 모델로 넘기는 기능(fallback)이 없음 → `stop_reason: "refusal"` 이면 안내 문구로 바꿔 저장

## DB
- `ai_chats`: id, user_id(FK CASCADE), pet_id(FK SET NULL), title(첫 질문 60자), created_at, updated_at
- `ai_messages`: id, chat_id(FK CASCADE), role(`user`/`assistant`), content, hospital(0/1), created_at

| 주소 | 요청 | 응답 |
|---|---|---|
| 🔒 GET `/api/ai/chats` | | `[{ id, petId, title, updatedAt }]` (최근 것부터) |
| 🔒 GET `/api/ai/chats/:id` | | `{ id, petId, title, messages: [{ id, role, text, hospital }] }` |
| 🔒 DELETE `/api/ai/chats/:id` | | `{ ok: true }` |
| 🔒 POST `/api/ai/chat` | `{ chatId?, petId?, message }` (1000자) | `text/event-stream`: `start {chatId}` → `delta {text}` … → `done {hospital, text}` / `error {message}` (거절이면 `replace {text}`) |

- 실패: 400 빈 질문·1000자 넘음 · 404 남의 대화 · 429 하루 제한 · 503 키 없음 · AI 쪽 오류로 답을 못 받으면 방금 저장한 질문을 지움(새 대화면 대화째)
- 답을 받는 중에 화면을 닫아도 서버는 답을 끝까지 받아 저장함 → 대화기록에서 볼 수 있음 (2026-11-06)
- "하루"는 한국 시간 0시 기준 (DB 서버 시간대와 상관없이, 2026-11-06)
- 시험: 가짜 Claude 서버를 `ANTHROPIC_BASE_URL` 로 지정하면 요금 없이 스트리밍을 시험할 수 있음
