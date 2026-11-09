-- FUREVER 데이터베이스 구조
-- HeidiSQL에서 이 파일을 열고 전체 실행(F9)하면 furever 데이터베이스와 표가 만들어짐
-- 예전 kanu 데이터베이스(mysite)는 건드리지 않음
-- 이미 있는 표는 건너뜀 (IF NOT EXISTS) → 여러 번 실행해도 데이터가 지워지지 않음

CREATE DATABASE IF NOT EXISTS furever
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE furever;

-- ===== 회원 =====
-- 회원가입 화면(Sign.tsx): 아이디, 비밀번호, 이메일, 지역(시·도 / 시·군·구), 약관 동의
CREATE TABLE IF NOT EXISTS users (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  username       VARCHAR(16)  NOT NULL UNIQUE,          -- 아이디 (영문, 숫자 4~16자)
  password       VARCHAR(255) NOT NULL,                 -- bcrypt 암호화된 비밀번호
  email          VARCHAR(100) NOT NULL UNIQUE,          -- 이메일 (아이디·비밀번호 찾기에 씀)
  nickname       VARCHAR(20)  NULL,                     -- 닉네임 (마이페이지 회원정보수정에서 입력, 없으면 아이디로 표시)
  sido_code      VARCHAR(10)  NULL,                     -- 저장한 지역: 시·도 코드 (공공데이터 sido_v2 의 orgCd)
  sido_name      VARCHAR(30)  NULL,
  sigungu_code   VARCHAR(10)  NULL,                     -- 저장한 지역: 시·군·구 코드 (sigungu_v2 의 orgCd)
  sigungu_name   VARCHAR(30)  NULL,
  agree_location TINYINT(1)   NOT NULL DEFAULT 0,       -- 위치정보 이용 동의 (선택) 0/1
  role           VARCHAR(10)  NOT NULL DEFAULT 'user',  -- user / admin
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ===== 로그인 상태 (세션) =====
-- express-mysql-session 이 쓰는 모양 그대로 (서버를 다시 켜도 로그인 유지)
CREATE TABLE IF NOT EXISTS sessions (
  session_id VARCHAR(128) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  expires    INT UNSIGNED NOT NULL,
  data       MEDIUMTEXT COLLATE utf8mb4_bin
);

-- ===== 찜(선호) =====
-- 하트를 누른 동물·보호소·병원 (마이페이지 선호 탭에 보임)
-- 동물·보호소는 공공데이터에 있어서 우리 DB에는 없음 → 누른 순간의 카드 정보(data)를 같이 저장해 두고 그대로 보여줌
CREATE TABLE IF NOT EXISTS favorites (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT          NOT NULL,                     -- 누가 (users.id)
  kind       VARCHAR(10)  NOT NULL,                     -- animal / shelter / hospital
  target_id  VARCHAR(40)  NOT NULL,                     -- 무엇을: 동물 desertionNo / 보호소 careRegNo / 병원 관리번호 MNG_NO (공공데이터 동물병원)
  data       MEDIUMTEXT   NOT NULL,                     -- 카드에 보여줄 정보 (JSON 글자)
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY one_like (user_id, kind, target_id),      -- 같은 것을 두 번 찜하지 않음
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE   -- 회원탈퇴하면 찜도 함께 삭제
);

-- ===== 사진 (반려동물 · 실종) =====
-- 사진 파일을 DB에 저장 (예전에는 server/uploads 폴더 → 다른 PC에서도 같은 사진이 보이도록 DB로 옮김, 사용자 요청 2026-11-06)
-- 수업 DB의 max_allowed_packet 이 1MB라서 사진 내용은 256KB 조각(photo_chunks)으로 나눠 저장
-- pets.photo · lost_posts.photo 에는 이 표의 name 이 들어감, 화면 주소는 /api/uploads/name
CREATE TABLE IF NOT EXISTS photos (
  name       VARCHAR(100) NOT NULL PRIMARY KEY,         -- 사진 이름 (시간-랜덤숫자.확장자)
  mime       VARCHAR(30)  NOT NULL,                     -- image/jpeg · image/png · image/webp
  size       INT          NOT NULL,                     -- 바이트
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS photo_chunks (
  name  VARCHAR(100) NOT NULL,                          -- photos.name
  seq   INT          NOT NULL,                          -- 조각 순서 (0부터)
  data  MEDIUMBLOB   NOT NULL,                          -- 사진 내용 조각 (256KB 이하)
  PRIMARY KEY (name, seq),
  FOREIGN KEY (name) REFERENCES photos(name) ON DELETE CASCADE     -- 사진을 지우면 조각도 함께
);

-- ===== 반려동물 =====
-- 마이페이지 반려동물 (여러 마리 가능), 사진은 위 photos 표에 저장하고 여기에는 사진 이름만 기록
CREATE TABLE IF NOT EXISTS pets (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT          NOT NULL,                    -- 누구의 반려동물 (users.id)
  name        VARCHAR(20)  NOT NULL,                    -- 이름
  species     VARCHAR(10)  NOT NULL,                    -- 강아지 / 고양이 / 기타
  breed       VARCHAR(40)  NULL,                        -- 품종
  birth_date  DATE         NULL,                        -- 생일 (나이 계산)
  sex         CHAR(1)      NOT NULL DEFAULT 'U',        -- M 수컷 / F 암컷 / U 모름
  color       VARCHAR(30)  NULL,                        -- 털색 (실종 등록에 씀)
  feature     VARCHAR(200) NULL,                        -- 특징 (예: 빨간 목줄, 왼쪽 귀 접힘 — 실종 등록에 씀)
  adopt_date  DATE         NULL,                        -- 입양일 (함께한 날 계산)
  status      VARCHAR(10)  NOT NULL DEFAULT 'together', -- plan 입양 예정 / together 함께하는 중 ("사망"은 빼고 삭제 버튼으로, 사용자 결정)
  photo       VARCHAR(100) NULL,                        -- 사진 이름 (photos.name)
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE      -- 회원탈퇴하면 함께 삭제
);

-- ===== 반려동물 기록 (접종 · 병원 방문 · 체중 · 메모) =====
CREATE TABLE IF NOT EXISTS pet_records (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  pet_id      INT          NOT NULL,                    -- 어느 반려동물 (pets.id)
  type        VARCHAR(10)  NOT NULL,                    -- vaccine 접종 / visit 병원 방문 / weight 체중 / memo 메모
  record_date DATE         NOT NULL,                    -- 날짜
  title       VARCHAR(60)  NULL,                        -- 접종명 (접종)
  hospital    VARCHAR(60)  NULL,                        -- 병원 (접종 · 병원 방문)
  content     VARCHAR(500) NULL,                        -- 진료 내용 (병원 방문) · 내용 (메모)
  weight      DECIMAL(5,2) NULL,                        -- 체중 kg (체중)
  next_date   DATE         NULL,                        -- 다음 예정일 (접종)
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE         -- 반려동물을 지우면 기록도 함께 삭제
);

-- ===== 실종 등록 =====
-- 실종정보 목록은 로그인 없이 누구나 봄 (연락처도 공개 — 신고가 중요, 사용자 결정 2026-11-05)
-- 내 반려동물로 등록하면 pet_id 가 있음 → 마이페이지·메인에 "실종되었어요" 표시
CREATE TABLE IF NOT EXISTS lost_posts (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  user_id      INT          NOT NULL,                   -- 등록한 사람 (users.id)
  pet_id       INT          NULL,                       -- 내 반려동물로 등록했으면 pets.id (반려동물을 지우면 NULL)
  species      VARCHAR(10)  NOT NULL,                   -- 강아지 / 고양이 / 기타
  sido_code    VARCHAR(10)  NOT NULL,                   -- 실종 위치 시·도 (구조동물 API 코드)
  sido_name    VARCHAR(30)  NOT NULL,
  sigungu_code VARCHAR(10)  NULL,                       -- 실종 위치 시·군·구
  sigungu_name VARCHAR(30)  NULL,
  place        VARCHAR(100) NULL,                       -- 자세한 위치 (예: OO공원 입구)
  lat          DECIMAL(10,7) NULL,                      -- 지도에서 고른 실종 위치 (안 골랐으면 NULL, 2026-11-09 추가)
  lng          DECIMAL(10,7) NULL,
  lost_date    DATE         NOT NULL,                   -- 실종일
  feature      VARCHAR(300) NOT NULL,                   -- 특징 (품종·털색·목줄 등 직접 입력)
  contact      VARCHAR(20)  NOT NULL,                   -- 연락처 (공개)
  photo        VARCHAR(100) NULL,                       -- 사진 이름 (photos.name)
  status       VARCHAR(10)  NOT NULL DEFAULT 'lost',    -- lost 찾는 중 / found 집으로 돌아왔어요
  found_at     DATETIME     NULL,                       -- 되찾은 때
  created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE SET NULL
);
-- 이미 만든 DB에 좌표 칸 추가 (2026-11-09, 원격 DB에는 반영함 · 두 번 실행해도 됨):
-- ALTER TABLE lost_posts ADD COLUMN IF NOT EXISTS lat DECIMAL(10,7) NULL AFTER place, ADD COLUMN IF NOT EXISTS lng DECIMAL(10,7) NULL AFTER lat;

-- ===== AI상담 대화 =====
-- 로그인한 사람만 (사용자 결정 2026-11-06) · 답의 글만 저장 (AI의 생각 내용은 저장하지 않음)
CREATE TABLE IF NOT EXISTS ai_chats (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT          NOT NULL,                     -- 누구의 대화 (users.id)
  pet_id     INT          NULL,                         -- 어느 반려동물 이야기인지 (반려동물을 지우면 NULL)
  title      VARCHAR(60)  NOT NULL,                     -- 대화 제목 (첫 질문 앞부분)
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,   -- 마지막 메시지 시간 (대화기록 정렬)
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS ai_messages (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  chat_id    INT          NOT NULL,                     -- ai_chats.id
  role       VARCHAR(10)  NOT NULL,                     -- user 질문 / assistant AI 답
  content    MEDIUMTEXT   NOT NULL,
  hospital   TINYINT(1)   NOT NULL DEFAULT 0,           -- AI가 병원 진료를 권했으면 1 (화면에 "근처 병원 보기" 카드)
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (chat_id) REFERENCES ai_chats(id) ON DELETE CASCADE
);
