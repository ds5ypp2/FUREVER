/* 구조동물 조회 서비스(공공데이터포털)에서 받은 값을 화면 글자로 바꾸는 함수 모음
   여러 페이지(Home, Animal, AnimalDetail, ShelterDetail)에서 같이 씀 */

/* API가 주는 동물 1마리 (쓰는 항목만, 보호소 대표자 이름 careOwnerNm은 화면에 쓰지 않음) */
export type AnimalItem = {
    desertionNo: string     // 동물 고유번호 (세부 페이지 주소에 씀)
    happenDt: string        // 구조일 YYYYMMDD
    happenPlace: string     // 구조된 곳
    kindFullNm: string      // 예) [개] 푸들
    upKindNm: string        // 개 / 고양이 / 기타축종
    kindCd: string          // 품종 코드
    kindNm: string          // 품종 (기타로 올 때가 있음)
    colorCd: string         // 털색
    age: string             // 예) 2021(년생), 2026(60일미만)(년생)
    weight: string          // 예) 3(Kg)
    noticeNo: string        // 공고번호
    noticeSdt: string       // 공고 시작일 YYYYMMDD
    noticeEdt: string       // 공고 종료일 YYYYMMDD
    popfile1?: string       // 사진 1
    popfile2?: string       // 사진 2
    processState: string    // 예) 보호중, 종료(입양)
    sexCd: string           // M / F / Q
    neuterYn: string        // Y / N / U
    specialMark: string     // 특징
    careRegNo: string       // 보호소 번호
    careNm: string          // 보호소 이름
    careTel: string         // 보호소 전화
    careAddr: string        // 보호소 주소
    orgNm: string           // 관할 기관 (시·도 시·군·구)
}

/* 종 선택 탭 이름 → API의 upkind 값 */
export const upkindCode: Record<string, string> = {
    "강아지": "417000",
    "고양이": "422400",
    "기타": "429900",
}

/* 종 배지: 개 → 강아지 */
export function speciesText(item: AnimalItem) {
    if (item.upKindNm === "개") return "강아지"
    if (item.upKindNm === "고양이") return "고양이"
    return "기타"
}

/* 품종: kindNm이 "기타"로 오는 경우가 있어 kindFullNm에서 [개] 부분을 빼고 씀 */
export function breedText(item: AnimalItem) {
    return item.kindFullNm.replace(/^\[[^\]]*\]\s*/, "") || item.kindNm
}

/* 나이: 2021(년생) → 5살, 2026(60일미만)(년생) → 60일 미만 */
export function ageText(age: string) {
    if (age.includes("60일미만")) return "60일 미만"
    const year = Number(age.slice(0, 4))
    if (!year) return age
    const diff = new Date().getFullYear() - year
    return diff < 1 ? "1살 미만" : `${diff}살`
}

/* 성별: M / F / Q */
export function sexText(sexCd: string) {
    if (sexCd === "M") return "수컷"
    if (sexCd === "F") return "암컷"
    return "성별 미상"
}

/* 중성화: Y / N / U */
export function neuterText(neuterYn: string) {
    if (neuterYn === "Y") return "O"
    if (neuterYn === "N") return "X"
    return "모름"
}

/* 체중: 3(Kg) → 3kg */
export function weightText(weight: string) {
    return weight.replace(/\(Kg\)/i, "kg")
}

/* 날짜: 20261105 → 2026.11.05 */
export function dateText(ymd: string) {
    if (ymd.length !== 8) return ymd
    return `${ymd.slice(0, 4)}.${ymd.slice(4, 6)}.${ymd.slice(6, 8)}`
}

/* YYYYMMDD → Date (그날 0시) */
function toDate(ymd: string) {
    return new Date(Number(ymd.slice(0, 4)), Number(ymd.slice(4, 6)) - 1, Number(ymd.slice(6, 8)))
}

/* 공고 마감까지 남은 날 (D-N, 오늘 마감이면 0, 공고가 끝났으면 음수)
   공고가 끝나도 보호소에서 입양을 기다리는 아이가 있음 → 화면에는 "공고 종료"로 표시 */
export function ddayOf(noticeEdt: string) {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    return Math.round((toDate(noticeEdt).getTime() - today.getTime()) / 86400000)
}

/* 마감 배지 글자: D-N / 공고 종료 */
export function ddayText(dday: number, prefix = "마감") {
    return dday < 0 ? "공고 종료" : `${prefix} D-${dday}`
}

/* 마감 3일 이하(공고 중일 때만)는 분홍색으로 강조 */
export function isUrgent(dday: number) {
    return dday >= 0 && dday <= 3
}

/* 공고 기간이 지난 비율(%) → 공고 정보의 진행 막대 */
export function noticeProgress(noticeSdt: string, noticeEdt: string) {
    const start = toDate(noticeSdt).getTime()
    const end = toDate(noticeEdt).getTime()
    if (end <= start) return 100
    const percent = ((Date.now() - start) / (end - start)) * 100
    return Math.min(Math.max(Math.round(percent), 0), 100)
}

/* 보호 상태 → 화면 문구 */
export function statusText(processState: string) {
    if (processState === "보호중") return "아직 입양되지 않았어요"
    if (processState.includes("입양")) return "가족을 찾았어요"
    if (processState.includes("반환")) return "가족에게 돌아갔어요"
    return processState
}

/* 받아 둔 동물을 화면에서 종·품종으로 거를 때 (species: 전체·강아지·고양이·기타, kind: 품종 코드, "" = 전체) */
export function matchesFilter(item: AnimalItem, species: string, kind: string) {
    return (species === "전체" || speciesText(item) === species) && (!kind || item.kindCd === kind)
}

/* TODO(메모, 2026-11-05): 품종 설명(크기·성격·털 빠짐·운동량)은 공공 API에 없어 직접 만든 데이터(JSON)가 필요함
   실제 보호 중인 품종은 54개 정도 (breedCounts 결과). 지금은 작업량이 많아 보류 — 보호소찾기·보호소세부·동물찾기의 품종 설명 칸이 예시 글자 */

/* 품종 선택칸 목록: 받아 둔 동물 중 고른 종의 품종을 마릿수가 많은 순으로 (0마리 품종은 나오지 않음)
   API의 품종 목록(kind_v2)에는 "고양이"·"기타"처럼 실제로는 쓰지 않는 이름도 있어서, 실제로 있는 품종만 보여줌 */
export type BreedCount = { kindCd: string, kindNm: string, count: number }

export function breedCounts(items: AnimalItem[], species: string): BreedCount[] {
    const map = new Map<string, BreedCount>()
    items
        .filter((item) => matchesFilter(item, species, ""))
        .forEach((item) => {
            const breed = map.get(item.kindCd) ?? { kindCd: item.kindCd, kindNm: item.kindNm === "기타" ? "기타 품종" : item.kindNm, count: 0 }
            breed.count += 1
            map.set(item.kindCd, breed)
        })
    return [...map.values()].sort((a, b) => b.count - a.count || a.kindNm.localeCompare(b.kindNm, "ko"))
}

/* 보호소 번호별 마릿수 { 보호소번호: 마릿수 } */
export function countByShelter(items: AnimalItem[]) {
    const counts: Record<string, number> = {}
    items.forEach((item) => { counts[item.careRegNo] = (counts[item.careRegNo] ?? 0) + 1 })
    return counts
}

/* 동물 카드(AnimalCard)에 넣을 값 */
export function toCard(item: AnimalItem) {
    return {
        to: `/animal/${item.desertionNo}`,
        species: speciesText(item),
        dday: ddayOf(item.noticeEdt),
        breed: breedText(item),
        info: `${ageText(item.age)} · ${sexText(item.sexCd)}`,
        shelter: `${item.careNm} · ${item.orgNm}`,
        status: statusText(item.processState),
        photo: item.popfile1,
        animal: item,           // 하트(찜)에 같이 저장할 공고 데이터
    }
}
