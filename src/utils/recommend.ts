import { breedText, ddayOf, type AnimalItem } from "./animal"

/* 메인 "이런 아이는 어때요?" 추천 (사용자 결정: 품종 → 종 → 마감 순)
   1. 보호 중인 아이 중 이미 찜한 아이는 빼고
   2. 찜을 가장 많이 한 품종의 아이 먼저 → 같은 종(개·고양이·기타) → 나머지
   3. 같은 조건끼리는 마감 순 (deadlineOrder)
   찜한 동물이 없으면 그냥 마감 순 (로그인 전 메인과 같음)
   ※ 공공데이터에는 공고 기간이 끝났어도 아직 "보호중"인 아이가 많음 (2026-11-05 확인: 전부 공고 종료)
     → 공고가 끝난 아이도 빼지 않고 뒤로 보냄 (빼면 추천이 비어 버림) */

/* 마감 순: 공고가 남은 아이(마감이 가까운 순) → 공고가 끝난 아이(최근에 끝난 순) */
export function deadlineOrder(a: AnimalItem, b: AnimalItem) {
    const aLeft = ddayOf(a.noticeEdt) >= 0
    const bLeft = ddayOf(b.noticeEdt) >= 0
    if (aLeft !== bLeft) return aLeft ? -1 : 1
    return aLeft ? a.noticeEdt.localeCompare(b.noticeEdt) : b.noticeEdt.localeCompare(a.noticeEdt)
}

/* 찜한 동물에서 품종·종별로 몇 번 찜했는지 */
function countBy(items: AnimalItem[], keyOf: (item: AnimalItem) => string) {
    const map = new Map<string, number>()
    items.forEach((item) => map.set(keyOf(item), (map.get(keyOf(item)) ?? 0) + 1))
    return map
}

export function recommendAnimals(pool: AnimalItem[], liked: AnimalItem[], size: number) {
    const likedIds = new Set(liked.map((item) => item.desertionNo))
    const breedScore = countBy(liked, breedText)
    const speciesScore = countBy(liked, (item) => item.upKindNm)

    return pool
        .filter((item) => !likedIds.has(item.desertionNo))
        .sort((a, b) =>
            (breedScore.get(breedText(b)) ?? 0) - (breedScore.get(breedText(a)) ?? 0)
            || (speciesScore.get(b.upKindNm) ?? 0) - (speciesScore.get(a.upKindNm) ?? 0)
            || deadlineOrder(a, b))
        .slice(0, size)
}

/* 추천 설명에 쓸 "가장 많이 찜한 품종" (찜한 동물이 없으면 null) */
export function topLikedBreed(liked: AnimalItem[]) {
    let best: string | null = null
    let bestCount = 0
    countBy(liked, breedText).forEach((count, breed) => {
        if (count > bestCount) {
            best = breed
            bestCount = count
        }
    })
    return best
}
