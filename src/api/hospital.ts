import { baseUrl } from "../utils/baseUrl"
import { requestApi } from "./request"
import type { Hospital, HospitalItem } from "../utils/hospital"

/* 동물병원 목록 (지역 = 주소 앞부분: "서울특별시 강남구", "경기도 수원시")
   1. 먼저 우리 API 서버(/api/facilities/hospitals)에 물어봄 — 서버가 하루 한 번 전국 영업 중인 병원을 받아 둬서 바로 옴
   2. 서버가 꺼져 있거나 아직 준비 중이면(키 없음·받는 중) 정부 API를 직접 부름 (한 번에 2.5~5.5초로 느림)
   같은 지역은 한 번 받은 것을 저장해 두고 다시 씀 */
const saved = new Map<string, Promise<Hospital[]>>()

export function fetchHospitals(area: string): Promise<Hospital[]> {
    const key = area.trim()
    if (!saved.has(key)) {
        const promise = fromServer(key)
            .then((items) => items ?? fromPublicApi(key))
            .catch((error) => {
                saved.delete(key)       // 실패하면 저장하지 않음 (다음에 다시 부름)
                throw error
            })
        saved.set(key, promise)
    }
    return saved.get(key) as Promise<Hospital[]>
}

/* 1. 우리 서버 (준비가 안 됐거나 연결이 안 되면 null → 2번으로) */
async function fromServer(area: string): Promise<Hospital[] | null> {
    try {
        const res = await fetch(baseUrl(`/api/facilities/hospitals?area=${encodeURIComponent(area)}`))
        if (!res.ok) return null
        const data = await res.json()
        return data?.ready ? (data.items as Hospital[]) : null
    } catch {
        return null
    }
}

/* 2. 정부 API 직접 (vite.config.ts 의 /api/hospital proxy, 기능 이름 info)
   - 영업 중(SALS_STTS_CD 01)인 병원만 · 한 번에 최대 100곳 · 지역은 주소 글자로 거름 */
const ROWS = 100
const MAX_PAGES = 20            // 너무 넓은 지역(예: 경기도 전체 1,412곳 = 15번)도 여기까지만

async function fromPublicApi(area: string): Promise<Hospital[]> {
    const page = (pageNo: number) =>
        requestApi<HospitalItem>("/api/hospital", "info", {
            pageNo,
            numOfRows: ROWS,
            returnType: "json",
            "cond[SALS_STTS_CD::EQ]": "01",
            "cond[ROAD_NM_ADDR::LIKE]": area || undefined,
        })
    const [{ toHospital }, first] = await Promise.all([import("../utils/hospitalConvert"), page(1)])   // 좌표 변환은 이때만 불러옴
    const pages = Math.min(Math.ceil(first.totalCount / ROWS), MAX_PAGES)
    const rest = await Promise.all(Array.from({ length: Math.max(pages - 1, 0) }, (_, index) => page(index + 2)))
    return [first, ...rest].flatMap((result) => result.items).map(toHospital)
}
