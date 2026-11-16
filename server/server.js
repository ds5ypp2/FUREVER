// ===== FUREVER API 서버 (시작 파일) =====
// 설정 → 로그인 상태(세션) → 기능별 routes 연결 → 오류 처리 순서
// 실행 방법 두 가지
//   ① 개발: server 폴더에서 npm run dev + FUREVER 폴더에서 npm run dev → 브라우저 5173 (Vite proxy가 /api 를 이 서버로 넘김)
//   ② 배포(KANU · goin 방식): 이 server 폴더 = NAS 에서 npm start (포트 4001)
//      화면(dist)은 웹 서버의 /FUREVER/ 폴더 → 그 안의 proxy.php 가 /FUREVER/api/... 를 이 서버로 넘김 (docs/DEPLOY_서버에 올리는 순서.md)
require('dotenv').config();
const express = require('express');
const session = require('express-session');                  // 로그인 상태 유지
const MySQLStore = require('express-mysql-session')(session);  // 로그인 정보를 DB(sessions 표)에 저장
const db = require('./db');
const { readPhoto, multer } = require('./middleware');

const PORT = Number(process.env.PORT) || 4000;   // 개발 4000 (Vite proxy 와 같게) · NAS 배포는 .env 에서 4001 (4000 = goin, 3000 = KANU)

const app = express();
app.use(express.json());            // 요청 본문(JSON)을 읽기 위해

// 공공데이터포털 API 대신 부르기: /api/animal · /api/shelter · /api/hospital (개발 때는 Vite proxy가 먼저 처리해서 여기까지 안 옴)
// 로그인과 상관없으므로 세션보다 먼저
app.use('/api', require('./routes/publicData'));

// 로그인 정보(세션)를 서버 메모리 대신 DB(sessions 표)에 저장 → 서버를 다시 켜도 로그인 유지
const sessionStore = new MySQLStore({
  createDatabaseTable: false,              // 표는 HeidiSQL(schema.sql)로 미리 만듦
  expiration: 24 * 60 * 60 * 1000,         // 하루 동안 아무 요청이 없으면 만료
  clearExpired: true,                      // 만료된 세션은 자동 삭제
}, db);

app.use(session({
  name: 'furever.sid',     // 쿠키 이름 (예전 kanu의 기본 이름 connect.sid 와 달라서 두 사이트 로그인이 섞이지 않음)
  secret: process.env.SESSION_SECRET,
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,         // 화면의 자바스크립트가 로그인 쿠키를 읽지 못하게 (해킹 방지)
    sameSite: 'lax',        // 다른 사이트에서 보낸 요청에는 쿠키를 붙이지 않음
  },
}));

// 올린 사진 보여주기: /api/uploads/사진이름 (DB의 photos 표에서 꺼냄 · 화면 주소가 /api 로 시작해야 Vite proxy가 이 서버로 보냄)
// 사진 이름은 겹치지 않고 바뀌지 않으므로 브라우저가 오래 저장해 둬도 됨 (다시 받지 않아 빠름)
app.get('/api/uploads/:name', async (req, res) => {
  const photo = await readPhoto(req.params.name);
  if (!photo) return res.status(404).json({ message: '사진을 찾을 수 없어요' });
  res.set({ 'Content-Type': photo.mime, 'Cache-Control': 'public, max-age=31536000, immutable' });
  res.send(photo.data);
});

// ===== 기능별 routes =====
app.use('/api', require('./routes/auth'));          // 회원가입, 로그인, 로그아웃, 내 로그인 상태
app.use('/api/account', require('./routes/account'));    // 마이페이지: 지역 설정, 회원정보수정, 비밀번호 변경, 회원탈퇴
app.use('/api/favorites', require('./routes/favorites')); // 찜(선호): 동물 · 보호소 · 병원
app.use('/api/facilities', require('./routes/facilities')); // 동물병원 목록 (서버가 하루 한 번 받아 둔 것)
app.use('/api/pets', require('./routes/pets'));             // 반려동물 · 기록 (마이페이지)
app.use('/api/lost', require('./routes/lost'));             // 실종 등록 · 실종정보 (목록은 로그인 없이)
app.use('/api/ai', require('./routes/ai'));                 // AI상담 (Claude Haiku 5.5, server/.env 의 ANTHROPIC_API_KEY)
app.use('/api/find', require('./routes/find'));             // 아이디 · 비밀번호 찾기 (메일 없이 본인 확인)

// 없는 API 주소
app.use('/api', (req, res) => {
  res.status(404).json({ message: '없는 API 주소입니다' });
});

// ===== 오류 처리 (반드시 파일 맨 마지막) =====
// 위의 어떤 API에서든 오류가 나면 여기로 옴 → 화면에는 짧은 문구만, 자세한 원인은 서버 터미널에만
app.use((err, req, res, next) => {
  // 사진 업로드 규칙 위반 (multer): 크기 · 개수
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? '사진은 5MB까지 올릴 수 있어요'
      : err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE' ? '사진은 1장만 올릴 수 있어요'
      : '사진을 올리지 못했어요';
    return res.status(400).json({ message });
  }

  // 요청 내용(JSON)이 깨져서 읽을 수 없음
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: '요청 형식이 올바르지 않습니다' });

  console.error('[서버 오류]', req.method, req.originalUrl, err);
  if (res.headersSent) return next(err);     // 이미 응답을 보내는 중이면 Express에 맡김
  res.status(500).json({ message: '서버에 문제가 생겼습니다. 잠시 후 다시 시도해 주세요' });
});

app.listen(PORT, async () => {
  require('./hospitalCache').start();     // 동물병원 목록 받아 두기 (하루 한 번, server/.env 의 DATA_GO_KR_KEY 필요)
  try {
    await db.query('SELECT 1');
    console.log(`DB 연결 성공 → http://localhost:${PORT}`);
  } catch (e) {
    // localhost 연결이 IPv6·IPv4 모두 실패하면 message가 비어 있어서 code(예: ECONNREFUSED)도 같이 보여줌
    console.log('DB 연결 실패:', e.code || '', e.message || '',
      '(server/.env 의 DB_HOST·계정 정보, HeidiSQL에서 schema.sql 실행 여부를 확인하세요)');
  }
});
