import { requestApi } from "./request"
import type { ShelterInfo } from "../utils/shelter"
import sampleShelters from "../data/sampleShelters.json"

/* 동물보호센터 정보 조회 서비스 부르기 (/api/shelter = vite.config.ts 의 proxy)
   보호소 정보는 자주 바뀌지 않아 한 번 받은 결과는 저장해 두고 다시 씀
   인증키가 없으면(__USE_SAMPLE__) 샘플 3곳으로 대신 보여줌 */

const sample = sampleShelters as ShelterInfo[]
const saved = new Map<string, Promise<ShelterInfo[]>>()

/* 같은 보호소가 여러 번 올 때가 있어 보호소 번호로 한 번씩만 남김 */
function unique(items: ShelterInfo[]) {
    return items.filter((item, index, all) => all.findIndex((other) => other.careRegNo === item.careRegNo) === index)
}

/* 보호소 목록 (시·도, 시·군·구로 거름. 둘 다 없으면 전국)
   TODO(메모, 2026-11-05): 공공데이터가 전체 862곳이라고 하면서 실제로는 339곳만 줌 → 동물은 있는데 보호소 정보가 없는 곳이 약 11곳
   (동물찾기에는 정상으로 나오고, 보호소찾기 목록에만 빠짐). 데이터 쪽 오류로 보고 지금은 작업하지 않기로 함 */
export function fetchShelters({ uprCd, orgCd }: { uprCd?: string, orgCd?: string } = {}) {
    if (__USE_SAMPLE__) return Promise.resolve(sample)
    const key = `${uprCd ?? ""}-${orgCd ?? ""}`
    if (!saved.has(key)) {
        const promise = requestApi<ShelterInfo>("/api/shelter", "shelterInfo_v2", {
            upr_cd: uprCd,
            org_cd: orgCd,
            pageNo: 1,
            numOfRows: 1000,
        })
            .then((result) => unique(result.items))
            .catch((error) => {
                saved.delete(key)       // 실패하면 저장하지 않음 (다음에 다시 부름)
                throw error
            })
        saved.set(key, promise)
    }
    return saved.get(key) as Promise<ShelterInfo[]>
}

/* 보호소 1곳 (보호소 번호로) — 없으면 undefined */
export async function fetchShelter(careRegNo: string) {
    if (__USE_SAMPLE__) return sample.find((item) => item.careRegNo === careRegNo)
    const result = await requestApi<ShelterInfo>("/api/shelter", "shelterInfo_v2", { care_reg_no: careRegNo, pageNo: 1, numOfRows: 10 })
    return result.items[0]
}
