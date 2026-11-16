/* 주소 앞에 배포 폴더(기준 주소)를 붙임 — goin 의 apiUrl 과 같은 방식 (2026-11-16, KANU 배포 방식)
   - 개발 중(npm run dev): 기준 주소 "/" → baseUrl("/api/me") = "/api/me" (지금까지와 같음, Vite proxy 가 서버로 전달)
   - 배포 빌드(npm run build = vite build --base=/FUREVER/): 기준 주소 "/FUREVER/" → "/FUREVER/api/me"
     → 웹 서버의 .htaccess 가 /FUREVER/api/... 를 proxy.php 로, proxy.php 가 NAS 의 FUREVER 서버(Express)로 전달
   - import.meta.env.BASE_URL = Vite 가 빌드할 때 --base 값으로 채워 주는 글자
   ⚠️ "/api/..." · "/img/..." 를 fetch 나 <img src> 에 바로 쓰지 말고 항상 baseUrl() 을 거칠 것
      (바로 쓰면 배포 후 /FUREVER/ 가 빠져 웹 서버 맨 위로 가서 404) */
export function baseUrl(path: string): string {
    // 앞의 "/" 하나를 떼고 붙임: "/FUREVER/" + "api/me" (그대로 붙이면 "/FUREVER//api/me")
    return import.meta.env.BASE_URL + path.replace(/^\//, "")
}

/* 페이지 이동(react-router)용 기준 주소: "/FUREVER/" → "/FUREVER", 개발 중 "/" → "/" */
export const routerBase = import.meta.env.BASE_URL.replace(/\/$/, "") || "/"
