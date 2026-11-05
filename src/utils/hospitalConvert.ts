import proj4 from "proj4"
import type { Hospital, HospitalItem } from "./hospital"

/* 정부 동물병원 API의 원래 값 → 화면에서 쓰는 Hospital
   ※ 보통은 우리 서버(server/hospitalCache.js)가 이미 바꿔서 주므로, 서버가 준비되지 않았을 때만 이 파일을 불러옴
     (proj4 가 커서 처음 화면을 불러올 때는 받지 않도록 따로 둠 — src/api/hospital.ts 의 import()) */

/* 좌표 바꾸기: EPSG:5174(한국 중부원점, 베셀 타원체) → 위도·경도(WGS84)
   2026-11-05 확인: 강남 청담동 병원이 실제 위치와 맞음 (경도 127.0028… 보정값을 넣은 표준 정의) */
const EPSG5174 = "+proj=tmerc +lat_0=38 +lon_0=127.0028902777778 +k=1 +x_0=200000 +y_0=500000 +ellps=bessel +units=m +no_defs +towgs84=-115.80,474.99,674.11,1.16,-2.31,-1.63,6.43"

function toLatLng(x: string, y: string) {
    const nx = Number(String(x).replace(/\s/g, ""))
    const ny = Number(String(y).replace(/\s/g, ""))
    if (!x || !y || Number.isNaN(nx) || Number.isNaN(ny)) return {}
    const [lng, lat] = proj4(EPSG5174, "WGS84", [nx, ny])
    return { lat, lng }
}

export function toHospital(item: HospitalItem): Hospital {
    const address = item.ROAD_NM_ADDR || item.LOTNO_ADDR
    return {
        id: item.MNG_NO,
        name: item.BPLC_NM,
        address,
        area: address.split(" ").slice(0, 2).join(" "),
        tel: (item.TELNO ?? "").replace(/\s/g, ""),
        ...toLatLng(item.CRD_INFO_X, item.CRD_INFO_Y),
        allDay: /24\s?시/.test(item.BPLC_NM),
    }
}

