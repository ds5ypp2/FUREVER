// ===== 동물병원 목록 저장해 두기 (행정안전부 동물병원 조회 서비스) =====
// 이 API는 한 번 부르는 데 2.5~5.5초가 걸려서(2026-11-05 측정), 화면이 매번 부르면 병원 찾기가 느림
// → 서버가 하루에 한 번 영업 중인 병원 전부(약 5,500곳, 100곳씩 약 55번)를 받아 두고, 화면에는 바로 돌려줌
//   - 받은 목록은 cache/hospitals.json 에도 저장 → 서버를 다시 켜도 하루가 지나지 않았으면 바로 씀
//   - 키(DATA_GO_KR_KEY)가 없거나 아직 받는 중이면 ready=false → 화면은 예전처럼 정부 API를 직접 부름
const fs = require('fs');
const path = require('path');
const proj4 = require('proj4');

const API = 'https://apis.data.go.kr/1741000/animal_hospitals/info';
const ROWS = 100;                                   // 한 번에 최대 100곳 (API 제한)
const PARALLEL = 5;                                 // 동시에 부르는 수 (너무 많이 부르지 않게)
const DAY = 24 * 60 * 60 * 1000;
const FILE = path.join(__dirname, 'cache', 'hospitals.json');

// 좌표 바꾸기: EPSG:5174 → 위도·경도 (화면 src/utils/hospitalConvert.ts 와 같은 정의)
const EPSG5174 = '+proj=tmerc +lat_0=38 +lon_0=127.0028902777778 +k=1 +x_0=200000 +y_0=500000 +ellps=bessel +units=m +no_defs +towgs84=-115.80,474.99,674.11,1.16,-2.31,-1.63,6.43';

// 화면에서 쓰는 모양으로 (src/utils/hospitalConvert.ts 의 toHospital 과 같은 결과)
function toHospital(item) {
  const address = item.ROAD_NM_ADDR || item.LOTNO_ADDR || '';
  const x = Number(String(item.CRD_INFO_X ?? '').replace(/\s/g, ''));
  const y = Number(String(item.CRD_INFO_Y ?? '').replace(/\s/g, ''));
  let lat, lng;
  if (item.CRD_INFO_X && item.CRD_INFO_Y && !Number.isNaN(x) && !Number.isNaN(y)) {
    [lng, lat] = proj4(EPSG5174, 'WGS84', [x, y]);
  }
  return {
    id: item.MNG_NO,
    name: item.BPLC_NM,
    address,
    area: address.split(' ').slice(0, 2).join(' '),
    tel: String(item.TELNO ?? '').replace(/\s/g, ''),
    lat,
    lng,
  };
}

let state = { ready: false, updatedAt: 0, items: [] };
let loading = null;

// 공공데이터 키 (Decoding 키는 주소용으로 바꾸고, 이미 바뀐 Encoding 키(% 포함)는 그대로 — vite.config.ts 와 같은 규칙)
function serviceKey() {
  const key = process.env.DATA_GO_KR_KEY || '';
  return key.includes('%') ? key : encodeURIComponent(key);
}

async function page(pageNo) {
  const query = `serviceKey=${serviceKey()}&pageNo=${pageNo}&numOfRows=${ROWS}&returnType=json&${encodeURIComponent('cond[SALS_STTS_CD::EQ]')}=01`;
  const res = await fetch(`${API}?${query}`);
  const data = JSON.parse(await res.text());       // 키 오류는 XML로 와서 여기서 오류 → 아래 catch
  const body = data?.response?.body;
  if (data?.response?.header?.resultCode !== '0') throw new Error(data?.response?.header?.resultMsg || '응답 오류');
  let items = body?.items?.item ?? [];
  if (!Array.isArray(items)) items = [items];
  return { items, total: Number(body?.totalCount ?? 0) };
}

// 전부 받기 (첫 쪽에서 전체 수를 보고, 나머지를 PARALLEL 개씩)
async function downloadAll() {
  const first = await page(1);
  const pages = Math.ceil(first.total / ROWS);
  const all = [...first.items];
  for (let start = 2; start <= pages; start += PARALLEL) {
    const batch = [];
    for (let p = start; p < start + PARALLEL && p <= pages; p += 1) batch.push(page(p));
    (await Promise.all(batch)).forEach((result) => all.push(...result.items));
  }
  return all.map(toHospital);
}

// 새로 받기 (이미 받는 중이면 그걸 기다림)
function refresh() {
  if (!process.env.DATA_GO_KR_KEY) {
    console.log('병원 목록: server/.env 에 DATA_GO_KR_KEY 가 없어서 받지 않음 (화면이 정부 API를 직접 부름)');
    return Promise.resolve();
  }
  if (!loading) {
    const started = Date.now();
    loading = downloadAll()
      .then((items) => {
        state = { ready: true, updatedAt: Date.now(), items };
        fs.mkdirSync(path.dirname(FILE), { recursive: true });
        fs.writeFileSync(FILE, JSON.stringify(state));
        console.log(`병원 목록 저장: ${items.length.toLocaleString()}곳 (${Math.round((Date.now() - started) / 1000)}초)`);
      })
      .catch((e) => console.log('병원 목록 받기 실패 (화면은 정부 API를 직접 부름):', e.message))
      .finally(() => { loading = null; });
  }
  return loading;
}

// 서버를 켤 때: 저장 파일이 하루 안이면 그것을 쓰고, 아니면 새로 받음 + 하루마다 새로 받음
function start() {
  try {
    const saved = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (saved.ready && Array.isArray(saved.items)) state = saved;
  } catch { /* 파일이 없으면 새로 받음 */ }
  if (Date.now() - state.updatedAt > DAY) refresh();
  else console.log(`병원 목록: 저장 파일 사용 (${state.items.length.toLocaleString()}곳)`);
  setInterval(refresh, DAY).unref();
}

// 지역(주소 앞부분)으로 거르기: "서울특별시 강남구" → 그 주소로 시작하는 병원
function find(area) {
  const key = String(area ?? '').trim();
  return key ? state.items.filter((item) => item.address.startsWith(key)) : state.items;
}

// 내 위치(위도·경도)에서 가장 가까운 병원 → 그 병원 주소의 시·도 시·군·구 (주소로 바꾸는 키 없이 "내 위치: 서울특별시 강남구 근처"를 보여주려고)
// 병원이 전국에 촘촘해서(5,500곳) 가장 가까운 병원의 지역이 거의 내 지역 · 너무 멀면(20km 넘음) 모름
function areaNear(lat, lng) {
  const toRad = (value) => (value * Math.PI) / 180;
  let best = null;
  let bestKm = Infinity;
  state.items.forEach((item) => {
    if (item.lat === undefined || item.lng === undefined) return;
    const dLat = toRad(item.lat - lat);
    const dLng = toRad(item.lng - lng);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat)) * Math.cos(toRad(item.lat)) * Math.sin(dLng / 2) ** 2;
    const km = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    if (km < bestKm) { bestKm = km; best = item; }
  });
  if (!best || bestKm > 20) return null;
  const [sidoName, sigunguName] = best.address.split(' ');
  return { sidoName, sigunguName: sigunguName ?? null };
}

module.exports = { start, find, areaNear, isReady: () => state.ready, updatedAt: () => state.updatedAt };
