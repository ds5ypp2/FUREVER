import { requestApi } from "./request"
import sampleFilter from "../data/sampleFilter.json"

/* 분류(지역·품종) 선택칸에 쓰는 목록 — 구조동물 조회 서비스의 시도·시군구·품종 조회
   자주 바뀌지 않는 목록이라 한 번 받은 결과는 저장해 두고 다시 씀 (하루 호출 한도 절약)
   인증키가 없으면(__USE_SAMPLE__) 샘플 몇 개로 대신 보여줌 */

export type SidoItem = {
    orgCd: string           // 시·도 코드 (다른 기능에는 upr_cd 로 넘김)
    orgdownNm: string       // 시·도 이름
}

export type SigunguItem = {
    uprCd: string           // 어느 시·도 안인지
    orgCd: string           // 시·군·구 코드 (다른 기능에는 org_cd 로 넘김)
    orgdownNm: string       // 시·군·구 이름
}

export type KindItem = {
    kindCd: string          // 품종 코드 (구조동물 조회에는 kind 로 넘김)
    kindNm: string          // 품종 이름
}

const saved = new Map<string, Promise<unknown>>()

/* 같은 요청은 한 번만 부르고 저장된 결과를 돌려줌 (실패하면 저장하지 않음) */
function once<T>(key: string, load: () => Promise<T>): Promise<T> {
    if (!saved.has(key)) {
        const promise = load().catch((error) => {
            saved.delete(key)
            throw error
        })
        saved.set(key, promise)
    }
    return saved.get(key) as Promise<T>
}

/* 시·도 목록 (전체 16곳 정도) */
export function fetchSido() {
    if (__USE_SAMPLE__) return Promise.resolve(sampleFilter.sido as SidoItem[])
    return once("sido", () =>
        requestApi<SidoItem>("/api/animal", "sido_v2", { pageNo: 1, numOfRows: 30 }).then((result) => result.items)
    )
}

/* 시·군·구 선택칸에서 뺄 항목 (실제 시·군·구가 아닌 것)
   - 코드 끝 9999: "가정보호" (보호소가 아닌 가정에서 임시보호 중인 동물을 묶은 항목)
   - 코드 끝 9998, 시·도와 같은 코드: 시·도 이름으로 나오는 항목 (시·도가 직접 관리하는 동물로 보임)
   - 이름이 없는 항목
   빼도 시·도만 고르면 이 동물들은 그대로 목록에 나옴 */
function isRealSigungu(item: SigunguItem) {
    return Boolean(item.orgdownNm) && !item.orgCd.endsWith("9999") && !item.orgCd.endsWith("9998") && item.orgCd !== item.uprCd
}

/* 고른 시·도 안의 시·군·구 목록 (세종처럼 시·군·구가 없으면 빈 목록) */
export function fetchSigungu(uprCd: string) {
    if (__USE_SAMPLE__) return Promise.resolve((sampleFilter.sigungu as SigunguItem[]).filter((item) => item.uprCd === uprCd))
    return once(`sigungu-${uprCd}`, () =>
        requestApi<SigunguItem>("/api/animal", "sigungu_v2", { upr_cd: uprCd, pageNo: 1, numOfRows: 100 })
            .then((result) => result.items.filter(isRealSigungu))
    )
}

/* 종(upkind 코드) 안의 품종 목록 (강아지 200여 개) */
export function fetchKinds(upkind: string) {
    if (__USE_SAMPLE__) return Promise.resolve(upkind === "417000" ? (sampleFilter.kind as KindItem[]) : [])
    return once(`kind-${upkind}`, () =>
        requestApi<KindItem>("/api/animal", "kind_v2", { up_kind_cd: upkind, pageNo: 1, numOfRows: 500 }).then((result) => result.items)
    )
}
