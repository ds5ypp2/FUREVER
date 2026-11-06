import { kakaoRouteUrl } from "./kakaoMap"
/* 동물보호센터 정보(공공데이터포털 shelterInfo_v2)에서 받은 값을 화면 글자로 바꾸는 함수 모음
   사용하는 곳: Shelter(보호소찾기), ShelterDetail(보호소세부), Animal(보호소별 탭) */

/* API가 주는 보호소 1곳 (쓰는 항목만, 없는 보호소도 있는 항목은 ?) */
export type ShelterInfo = {
    careRegNo: string           // 보호소 번호 (구조동물 조회의 careRegNo와 같음)
    careNm: string              // 보호소 이름
    orgNm: string               // 관할 (예: 대구광역시 수성구)
    careAddr: string            // 도로명 주소
    careTel: string             // 전화
    lat?: string                // 위도
    lng?: string                // 경도
    saveTrgtAnimal?: string     // 보호 대상 (예: 개+고양이+기타)
    weekOprStime?: string       // 평일 운영 시작 (예: 09:00)
    weekOprEtime?: string       // 평일 운영 끝
    weekendOprStime?: string    // 주말 운영 시작 (없는 보호소가 많음)
    weekendOprEtime?: string    // 주말 운영 끝
    weekCellStime?: string      // 평일 분양(입양 상담) 시작
    weekCellEtime?: string
    weekendCellStime?: string   // 주말 분양 시작
    weekendCellEtime?: string
    closeDay?: string           // 휴무일 (예: 0, 연중무휴, 토요일+일요일+공휴일)
}

const dayNames = ["월", "화", "수", "목", "금", "토", "일"]

/* 오늘 요일 번호 (월 = 0 … 일 = 6) */
export function todayIndex() {
    return (new Date().getDay() + 6) % 7
}

/* 휴무 요일 번호 목록 ("0"·"연중무휴"는 휴무 없음, 공휴일은 날짜를 알 수 없어 요일에 넣지 않음) */
function closedDays(closeDay?: string) {
    if (!closeDay || closeDay === "0" || closeDay === "연중무휴") return []
    return dayNames
        .map((day, index) => (closeDay.includes(`${day}요일`) ? index : -1))
        .filter((index) => index !== -1)
}

/* 휴무일 글자: "0" → 휴무 없음, "토요일+일요일" → 토요일 · 일요일 */
export function holidayText(closeDay?: string) {
    if (!closeDay || closeDay === "0") return "휴무 없음"
    return closeDay.split("+").join(" · ")
}

/* 요일의 운영시간 [시작, 끝] (휴무면 null)
   주말 시간이 따로 없으면 평일 시간으로 봄 */
function hoursOf(info: ShelterInfo, dayIndex: number): [string, string] | null {
    if (closedDays(info.closeDay).includes(dayIndex)) return null
    const weekend = dayIndex >= 5
    const start = (weekend && info.weekendOprStime) || info.weekOprStime
    const end = (weekend && info.weekendOprEtime) || info.weekOprEtime
    if (!start || !end) return null
    return [start, end]
}

/* "09:00" → "09", "09:30" → "09:30" */
function shortTime(time: string) {
    return time.endsWith(":00") ? time.slice(0, 2) : time
}

/* 요일별 영업시간 바 (월~일 7칸) */
export function weekHours(info: ShelterInfo) {
    return dayNames.map((day, index) => {
        const hours = hoursOf(info, index)
        let time = "휴무"
        if (hours) time = hours[0] === "00:00" && hours[1] === "24:00" ? "24시간" : `${shortTime(hours[0])}~${shortTime(hours[1])}`
        return { day, time }
    })
}

/* "09:30" → 570 (분) */
function minutesOf(time: string) {
    const [hour, minute] = time.split(":").map(Number)
    return hour * 60 + (minute || 0)
}

/* 지금 운영 중인지 (공휴일 휴무는 반영하지 못함) */
export function isOpenNow(info: ShelterInfo) {
    const hours = hoursOf(info, todayIndex())
    if (!hours) return false
    const now = new Date()
    const minutes = now.getHours() * 60 + now.getMinutes()
    return minutes >= minutesOf(hours[0]) && minutes < minutesOf(hours[1])
}

/* 운영 상태 배지 글자 */
export function openText(info: ShelterInfo) {
    if (!hoursOf(info, todayIndex())) return "오늘 휴무"
    return isOpenNow(info) ? "지금 운영 중" : "운영 종료"
}

/* 목록 카드의 "오늘 [09:00 ~ 18:00]" */
export function todayText(info: ShelterInfo) {
    const hours = hoursOf(info, todayIndex())
    if (!hours) return "오늘 휴무"
    return `오늘 ${hours[0]} ~ ${hours[1]}`
}

/* 평일 입양 상담(분양) 시간 (없으면 undefined) */
export function adoptTimeText(info: ShelterInfo) {
    if (!info.weekCellStime || !info.weekCellEtime) return undefined
    const weekend = info.weekendCellStime && info.weekendCellEtime ? ` · 주말 ${info.weekendCellStime} ~ ${info.weekendCellEtime}` : ""
    return `평일 ${info.weekCellStime} ~ ${info.weekCellEtime}${weekend}`
}

/* 보호 대상 동물: "개+고양이+기타" → ["강아지", "고양이", "기타"] */
export function targetAnimals(info: ShelterInfo) {
    return (info.saveTrgtAnimal ?? "")
        .split("+")
        .filter(Boolean)
        .map((name) => (name === "개" ? "강아지" : name))
}

/* 두 위치 사이 거리(km) — 내 위치를 알 때만 */
export function distanceKm(info: ShelterInfo, me: { lat: number, lng: number } | null) {
    if (!me || !info.lat || !info.lng) return undefined
    const toRad = (value: number) => (value * Math.PI) / 180
    const dLat = toRad(Number(info.lat) - me.lat)
    const dLng = toRad(Number(info.lng) - me.lng)
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(me.lat)) * Math.cos(toRad(Number(info.lat))) * Math.sin(dLng / 2) ** 2
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

/* 거리 글자: 1.234 → "1.2km" */
export function distanceText(km?: number) {
    return km === undefined ? undefined : `${km.toFixed(1)}km`
}

/* 카카오맵 길찾기 (새 창) — from: 내 위치를 알면 출발지로 (utils/kakaoMap 의 kakaoRouteUrl) */
export function directionsUrl(info: ShelterInfo, from?: { lat: number, lng: number } | null) {
    return kakaoRouteUrl({ name: info.careNm, lat: info.lat ? Number(info.lat) : undefined, lng: info.lng ? Number(info.lng) : undefined, address: info.careAddr }, from)
}
