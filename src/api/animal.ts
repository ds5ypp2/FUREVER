import type { AnimalItem } from "../utils/animal"
import { requestApi } from "./request"
import sampleAnimals from "../data/sampleAnimals.json"

/* 구조동물 조회 서비스 부르기
   /api/animal 은 vite.config.ts 의 proxy가 공공데이터포털 주소 + 인증키로 바꿔서 요청함
   인증키가 없으면(__USE_SAMPLE__) 샘플 데이터 10마리로 대신 보여줌 */

type ListOptions = {
    pageNo?: number
    numOfRows?: number      // 한 번에 받을 개수
    upkind?: string         // 종 (utils/animal 의 upkindCode)
    kind?: string           // 품종 코드 (api/filter 의 fetchKinds)
    uprCd?: string          // 시·도 코드 (api/filter 의 fetchSido)
    orgCd?: string          // 시·군·구 코드 (api/filter 의 fetchSigungu)
    careRegNo?: string      // 보호소 번호 (이 보호소의 아이들만)
}

export type AnimalList = {
    items: AnimalItem[]
    totalCount: number      // 조건에 맞는 전체 마릿수
}

/* 보호 상태 조건 (사용자 결정 2026-11-05: 공고 중 + 보호 중 함께)
   - notice  = 공고 기간 중인 아이 (마감 D-N)
   - protect = 공고 기간은 끝났지만 아직 보호소에 있는 아이 ("공고 종료")
   두 경우 모두 데이터의 상태 글자는 "보호중"이라 구분이 안 됨 → API에는 한 번에 하나만 보낼 수 있어서 둘을 따로 받아 합침
   순서는 항상 공고 중 먼저, 그다음 공고 끝난 아이 (2026-11-05 기준 notice 2,227 + protect 2,672 = 4,899 / 조건 없음 7,808은 반환·자연사 등 포함)
   ※ 조건 없이 받으면 반환·자연사 등 끝난 아이까지 섞여서 쓰지 않음 */
const STATES = ["notice", "protect"] as const
type State = (typeof STATES)[number]

/* 한 상태의 목록을 start번째부터 count마리 (API는 쪽 번호로만 받으므로 필요한 쪽을 1~2번 받아 잘라냄) */
async function fetchRange(state: State, start: number, count: number, size: number, options: ListOptions) {
    const { upkind, kind, uprCd, orgCd, careRegNo } = options
    const page = (pageNo: number, numOfRows: number) =>
        requestApi<AnimalItem>("/api/animal", "abandonmentPublic_v2", {
            pageNo,
            numOfRows,
            state,
            upkind,
            kind,
            upr_cd: uprCd,
            org_cd: orgCd,
            care_reg_no: careRegNo,
        })
    if (count <= 0) return { items: [] as AnimalItem[], total: (await page(1, 1)).totalCount }   // 마릿수만
    const first = Math.floor(start / size) + 1
    const skip = start % size
    const pages = [await page(first, size)]
    if (skip + count > size && pages[0].totalCount > first * size) pages.push(await page(first + 1, size))
    const items = pages.flatMap((result) => result.items).slice(skip, skip + count)
    return { items, total: pages[0].totalCount }
}

const sample = sampleAnimals as AnimalItem[]
const upkindName: Record<string, string> = { "417000": "개", "422400": "고양이" }

/* 샘플 데이터에서 조건에 맞게 잘라서 돌려줌 (인증키를 넣기 전 화면 확인용)
   샘플에는 지역 코드가 없어서 지역 조건은 거르지 않음 */
function sampleList({ pageNo = 1, numOfRows = 12, upkind, kind, careRegNo }: ListOptions): AnimalList {
    const filtered = sample.filter((item) =>
        (!upkind || (upkindName[upkind] ? item.upKindNm === upkindName[upkind] : !["개", "고양이"].includes(item.upKindNm))) &&
        (!kind || item.kindCd === kind) &&
        (!careRegNo || item.careRegNo === careRegNo)
    )
    const start = (pageNo - 1) * numOfRows
    return { items: filtered.slice(start, start + numOfRows), totalCount: filtered.length }
}

/* 동물 목록 */
export async function fetchAnimals(options: ListOptions = {}): Promise<AnimalList> {
    if (__USE_SAMPLE__) {
        const list = sampleList(options)
        rememberAnimals(list.items)
        return list
    }

    /* 공고 중 목록 뒤에 공고 끝난 목록을 이어 붙였다고 보고, 그중 pageNo 쪽만 받음 */
    const { pageNo = 1, numOfRows = 12 } = options
    const start = (pageNo - 1) * numOfRows
    const notice = await fetchRange("notice", start, numOfRows, numOfRows, options)
    const protect = await fetchRange("protect", Math.max(0, start - notice.total), numOfRows - notice.items.length, numOfRows, options)
    const list = { items: [...notice.items, ...protect.items], totalCount: notice.total + protect.total }
    rememberAnimals(list.items)
    return list
}

/* 지역 안의 보호중 동물 전부 (보호소별로 세거나 묶을 때: 보호소찾기, 동물찾기 보호소별 탭)
   한 번에 1,000마리씩 받고, 전체 개수(totalCount)를 보고 필요한 만큼 나눠 받음 (전국: 공고 중 약 2,200 + 보호 중 약 2,700 → 3번 + 3번)
   종·품종은 받은 뒤 화면에서 거름 (utils/animal 의 matchesFilter) → 같은 지역이면 한 번 받은 것을 저장해 두고 다시 씀 */
const ALL_ROWS = 1000
const allSaved = new Map<string, Promise<AnimalItem[]>>()

export function fetchAllAnimals({ uprCd, orgCd }: { uprCd?: string, orgCd?: string } = {}): Promise<AnimalItem[]> {
    if (__USE_SAMPLE__) return Promise.resolve(sample)
    const key = `${uprCd ?? ""}-${orgCd ?? ""}`
    if (!allSaved.has(key)) {
        /* 한 상태의 동물 전부 (첫 쪽에서 전체 개수를 보고 나머지 쪽을 한꺼번에) */
        const allOf = async (state: State) => {
            const page = (pageNo: number) =>
                requestApi<AnimalItem>("/api/animal", "abandonmentPublic_v2", {
                    pageNo,
                    numOfRows: ALL_ROWS,
                    state,
                    upr_cd: uprCd,
                    org_cd: orgCd,
                })
            const first = await page(1)
            const pages = Math.ceil(first.totalCount / ALL_ROWS)
            const rest = await Promise.all(Array.from({ length: Math.max(pages - 1, 0) }, (_, index) => page(index + 2)))
            return [first, ...rest].flatMap((result) => result.items)
        }
        const promise = Promise.all(STATES.map(allOf))
            .then((lists) => {
                const items = lists.flat()          // 공고 중 먼저, 그다음 공고 끝난 아이
                rememberAnimals(items)
                return items
            })
            .catch((error) => {
                allSaved.delete(key)        // 실패하면 저장하지 않음 (다음에 다시 부름)
                throw error
            })
        allSaved.set(key, promise)
    }
    return allSaved.get(key) as Promise<AnimalItem[]>
}

/* 이미 받아 둔 지역 목록(fetchAllAnimals)에서 이 보호소의 동물 찾기 → 보호소세부에서 추가 호출 없이 바로 보여줄 때
   보호소의 동물은 모두 같은 관할 지역이라, 한 마리라도 들어 있는 목록에는 그 보호소 동물이 전부 들어 있음
   받아 둔 목록이 없거나 그 보호소 동물이 없으면 undefined (→ 보호소 번호로 직접 물어봄) */
export async function cachedShelterAnimals(careRegNo: string): Promise<AnimalItem[] | undefined> {
    for (const promise of allSaved.values()) {
        try {
            const mine = (await promise).filter((item) => item.careRegNo === careRegNo)
            if (mine.length > 0) return mine
        } catch {
            // 실패한 목록은 건너뜀
        }
    }
    return undefined
}

/* 조건에 맞는 마릿수만 (목록을 저장하지 않음 → 세부 페이지의 이전글·다음글 순서를 바꾸지 않음)
   예) 종별 바로가기의 [N]마리, 보호소 카드의 "보호 중 [N]마리" */
export async function countAnimals(options: ListOptions = {}): Promise<number> {
    if (__USE_SAMPLE__) return sampleList(options).totalCount
    const counts = await Promise.all(STATES.map((state) => fetchRange(state, 0, 0, 1, options)))
    return counts.reduce((sum, count) => sum + count.total, 0)       // 공고 중 + 보호 중
}

/* ===== 세부 페이지용 저장 =====
   이 API에는 고유번호 하나로 1마리를 찾는 기능이 없어서,
   목록에서 받은 동물을 브라우저(sessionStorage)에 잠시 저장해 두고 세부 페이지에서 꺼내 씀 */
const STORE_KEY = "furever-animals"

function readStore(): Record<string, AnimalItem> {
    try {
        return JSON.parse(sessionStorage.getItem(STORE_KEY) ?? "{}")
    } catch {
        return {}
    }
}

function rememberAnimals(items: AnimalItem[]) {
    try {
        // 너무 많이 쌓이면(브라우저 저장 공간 한도) 이번 목록만 남기고 비움
        const store = Object.keys(readStore()).length > 3000 ? {} : readStore()
        items.forEach((item) => { store[item.desertionNo] = item })
        sessionStorage.setItem(STORE_KEY, JSON.stringify(store))
        // 마지막으로 본 목록 순서 (세부 페이지의 이전글/다음글)
        sessionStorage.setItem(`${STORE_KEY}-order`, JSON.stringify(items.map((item) => item.desertionNo)))
    } catch {
        // 저장이 막혀 있어도(시크릿 창 등) 목록은 그대로 보여줌
    }
}

/* 마이페이지 선호 탭처럼 목록을 거치지 않고 보여준 동물도 세부 페이지에서 찾을 수 있게 저장 (이전글/다음글 순서는 그대로) */
export function keepAnimals(items: AnimalItem[]) {
    try {
        const store = readStore()
        items.forEach((item) => { store[item.desertionNo] = item })
        sessionStorage.setItem(STORE_KEY, JSON.stringify(store))
    } catch {
        // 저장이 막혀 있으면 세부 페이지에서 "찾을 수 없어요"가 보임
    }
}

/* 고유번호로 저장된 동물 찾기 (샘플 데이터도 함께 찾음) */
export function findAnimal(desertionNo: string): AnimalItem | undefined {
    return readStore()[desertionNo] ?? sample.find((item) => item.desertionNo === desertionNo)
}

/* 마지막으로 본 목록에서 앞·뒤 동물 */
export function neighborAnimals(desertionNo: string) {
    let order: string[] = []
    try {
        order = JSON.parse(sessionStorage.getItem(`${STORE_KEY}-order`) ?? "[]")
    } catch {
        order = []
    }
    const index = order.indexOf(desertionNo)
    if (index === -1) return { prev: undefined, next: undefined }
    return {
        prev: index > 0 ? findAnimal(order[index - 1]) : undefined,
        next: index < order.length - 1 ? findAnimal(order[index + 1]) : undefined,
    }
}
