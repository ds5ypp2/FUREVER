// ===== 시설(동물병원) 목록 — 서버가 받아 둔 목록에서 바로 돌려줌 (hospitalCache.js) =====
// server.js 에서 app.use('/api/facilities', ...) 로 연결 → 아래 '/hospitals' 는 실제로 '/api/facilities/hospitals'
// ※ 주소를 /api/hospital... 로 시작하지 않은 이유: vite.config.ts 의 '/api/hospital' 규칙(정부 API 직접 호출)에 먼저 걸리기 때문
// 로그인 없이 누구나 볼 수 있음
const express = require('express');
const hospitals = require('../hospitalCache');

const router = express.Router();

// 동물병원: /api/facilities/hospitals?area=서울특별시 강남구
// 응답: { ready: true, updatedAt, items: [{ id, name, address, area, tel, lat, lng, allDay }] }
//       아직 준비가 안 됐으면 503 { ready: false } → 화면은 정부 API를 직접 부름
router.get('/hospitals', (req, res) => {
  if (!hospitals.isReady()) return res.status(503).json({ ready: false, message: '병원 목록을 준비하고 있어요' });
  res.json({ ready: true, updatedAt: hospitals.updatedAt(), items: hospitals.find(req.query.area) });
});

module.exports = router;
