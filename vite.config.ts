import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // .env.local 의 값 읽기 ('' = VITE_ 로 시작하지 않는 값도 읽음 → 브라우저 코드에는 들어가지 않음)
  const env = loadEnv(mode, process.cwd(), '')
  const key = env.DATA_GO_KR_KEY ?? ''
  // Decoding 키는 주소용으로 바꾸고, 이미 바뀐 Encoding 키(% 포함)는 그대로 씀
  const serviceKey = key.includes('%') ? key : encodeURIComponent(key)

  return {
    plugins: [react()],
    define: {
      // 키가 없으면 샘플 데이터(src/data/sampleAnimals.json)로 화면을 보여줌
      __USE_SAMPLE__: JSON.stringify(key === ''),
    },
    server: {
      proxy: {
        // 구조동물 조회 서비스: /api/animal/기능이름?조건 → 공공데이터포털 주소 + 인증키
        // (브라우저에서 바로 부르면 CORS로 막히고 키가 보이므로 개발 서버가 대신 요청함)
        // 배포하면 Vite 가 없으므로 NAS 의 FUREVER 서버(server/routes/publicData.js)가 같은 일을 함 (웹 서버 proxy.php → NAS)
        '/api/animal': {
          target: 'http://apis.data.go.kr',
          changeOrigin: true,
          rewrite: (path) =>
            path.replace(/^\/api\/animal/, '/1543061/abandonmentPublicService_v2') +
            (path.includes('?') ? '&' : '?') + 'serviceKey=' + serviceKey,
        },
        // 동물보호센터 정보 조회 서비스 (보호소 주소·운영시간·휴무일·위치): /api/shelter/shelterInfo_v2?조건
        '/api/shelter': {
          target: 'https://apis.data.go.kr',
          changeOrigin: true,
          rewrite: (path) =>
            path.replace(/^\/api\/shelter/, '/1543061/animalShelterSrvc_v2') +
            (path.includes('?') ? '&' : '?') + 'serviceKey=' + serviceKey,
        },
        // 행정안전부 동물병원 조회 서비스 (병원 이름·주소·전화·영업상태·좌표): /api/hospital/기능이름?조건
        '/api/hospital': {
          target: 'https://apis.data.go.kr',
          changeOrigin: true,
          rewrite: (path) =>
            path.replace(/^\/api\/hospital/, '/1741000/animal_hospitals') +
            (path.includes('?') ? '&' : '?') + 'serviceKey=' + serviceKey,
        },
        // 그 밖의 /api (로그인, 회원가입 …) → 우리 API 서버 (FUREVER/server, 4000번)
        // ※ 반드시 맨 마지막: 위의 /api/animal, /api/shelter, /api/hospital 이 먼저 걸러지도록 (위에서부터 처음 맞는 규칙을 씀)
        // TODO: 공공데이터 키도 나중에 server/.env 로 옮기면 위 세 규칙을 지우고 이것 하나만 남김
        '/api': {
          target: 'http://localhost:4000',
          changeOrigin: true,
        },
      },
    },
  }
})
