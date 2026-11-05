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
        // TODO: 배포할 때는 개발 서버가 없으므로 서버 함수(예: Supabase Edge Functions)로 옮겨야 함
        '/api/animal': {
          target: 'http://apis.data.go.kr',
          changeOrigin: true,
          rewrite: (path) =>
            path.replace(/^\/api\/animal/, '/1543061/abandonmentPublicService_v2') +
            (path.includes('?') ? '&' : '?') + 'serviceKey=' + serviceKey,
        },
        // 동물보호센터 정보 조회 서비스 (보호소 주소·운영시간·휴무일·위치): /api/shelter/shelterInfo_v2?조건
        // TODO: 보호소찾기·보호소세부 화면 연결은 다음 단계
        '/api/shelter': {
          target: 'https://apis.data.go.kr',
          changeOrigin: true,
          rewrite: (path) =>
            path.replace(/^\/api\/shelter/, '/1543061/animalShelterSrvc_v2') +
            (path.includes('?') ? '&' : '?') + 'serviceKey=' + serviceKey,
        },
      },
    },
  }
})
