// ===== 공공데이터포털 API 대신 부르기 (배포용) =====
// 개발할 때는 vite.config.ts 의 proxy가 하던 일을, 배포(이 서버 하나로 화면까지 제공)할 때는 여기서 함
// 화면: /api/animal/기능이름?조건 → 서버: 공공데이터포털 주소 + 인증키(server/.env 의 DATA_GO_KR_KEY)로 요청해서 그대로 돌려줌
// 브라우저에서 바로 부르면 CORS로 막히고 키가 보이므로 서버가 대신 요청함
const express = require('express');
const router = express.Router();

// 이름 → 공공데이터포털 주소 (vite.config.ts 의 proxy 세 개와 같음)
const TARGETS = {
  animal: 'http://apis.data.go.kr/1543061/abandonmentPublicService_v2',    // 구조동물 조회
  shelter: 'https://apis.data.go.kr/1543061/animalShelterSrvc_v2',         // 동물보호센터 정보
  hospital: 'https://apis.data.go.kr/1741000/animal_hospitals',            // 행정안전부 동물병원
};

// Decoding 키는 주소용으로 바꾸고, 이미 바뀐 Encoding 키(% 포함)는 그대로 (vite.config.ts 와 같은 규칙)
function serviceKey() {
  const key = process.env.DATA_GO_KR_KEY || '';
  return key.includes('%') ? key : encodeURIComponent(key);
}

// 예: GET /api/animal/sido_v2?_type=json&pageNo=1
router.get('/:service/:name', async (req, res, next) => {
  const base = TARGETS[req.params.service];
  if (!base) return next();     // animal·shelter·hospital 이 아니면 다음 routes 로
  if (!/^[A-Za-z0-9_]+$/.test(req.params.name)) return res.status(400).json({ message: '기능 이름이 올바르지 않습니다' });
  if (!process.env.DATA_GO_KR_KEY) return res.status(500).json({ message: 'server/.env 에 DATA_GO_KR_KEY 가 없습니다' });

  const query = req.originalUrl.split('?')[1];
  const url = `${base}/${req.params.name}?${query ? query + '&' : ''}serviceKey=${serviceKey()}`;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
    res.status(r.status).type(r.headers.get('content-type') || 'text/plain').send(await r.text());
  } catch (e) {
    console.error('[공공데이터 오류]', req.params.service, req.params.name, e.message);
    res.status(502).json({ message: '공공데이터 서버에 연결하지 못했어요' });
  }
});

module.exports = router;
