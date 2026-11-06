import type { Pet, PetRecord } from "../api/pets"

/* 반려동물 정보를 화면 글자로 (마이페이지, 실종 등록에서 씀) */

/* 오늘 0시 */
function today() {
    const now = new Date()
    now.setHours(0, 0, 0, 0)
    return now
}

/* "2026-11-05" → Date (그 날 0시) */
const toDate = (text: string) => new Date(`${text}T00:00:00`)

/* 날짜 글자: 2026-11-05 → 2026.11.05 */
export const dateDot = (text: string | null) => (text ? text.replace(/-/g, ".") : "")

/* 나이: 생일로 만 나이 (1살 미만은 개월) */
export function petAge(birthDate: string | null) {
    if (!birthDate) return null
    const birth = toDate(birthDate)
    const now = today()
    let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth())
    if (now.getDate() < birth.getDate()) months -= 1
    if (months < 0) return null
    return months < 12 ? `${months}개월` : `${Math.floor(months / 12)}살`
}

export const sexText = (sex: Pet["sex"]) => (sex === "M" ? "수컷" : sex === "F" ? "암컷" : "성별 모름")

/* 오늘부터 그 날까지 남은 날 (지났으면 음수) */
export function daysUntil(text: string) {
    return Math.round((toDate(text).getTime() - today().getTime()) / 86400000)
}

/* 함께한 날: 입양일 다음 날이 1일째가 아니라 입양일이 1일째 */
export function daysTogether(adoptDate: string | null) {
    if (!adoptDate) return null
    const days = -daysUntil(adoptDate) + 1
    return days > 0 ? days : null
}

/* 카드 한 줄: 강아지 · 3살 · 암컷 · 입양일 2024.05.10 (품종은 특징에 직접 적음) */
export function petInfoText(pet: Pet) {
    return [
        pet.species,
        petAge(pet.birthDate),
        sexText(pet.sex),
        pet.adoptDate && `${pet.status === "plan" ? "입양 예정일" : "입양일"} ${dateDot(pet.adoptDate)}`,
    ].filter(Boolean).join(" · ")
}

/* 받침이 있으면 "과", 없으면 "와" (콩이와 · 별과) — 한글이 아니면 "와" */
export function withJosa(name: string, withFinal: string, withoutFinal: string) {
    const code = name.charCodeAt(name.length - 1) - 0xac00
    const hasFinal = code >= 0 && code <= 11171 && code % 28 !== 0
    return name + (hasFinal ? withFinal : withoutFinal)
}

/* 실종 안내 (마이페이지 · 메인, 사용자 문구) */
export const LOST_MESSAGE = "실종되었어요. 금방 찾으실 수 있을 거예요"

/* 입양 예정 칩 글자: 입양 예정 · 입양까지 D-3 (날짜가 없으면 "입양 예정") */
export function planText(pet: Pet) {
    if (!pet.adoptDate) return "입양 예정"
    const days = daysUntil(pet.adoptDate)
    return days >= 0 ? `입양 예정 · 입양까지 D-${days}` : "입양 예정 · 예정일 지남"
}

/* ===== 메인 02 "건강 요약" 3칸: 체중 · 다음 접종 · 마지막 병원 방문 (마이페이지 기록에서 계산, 사용자 요청 2026-11-06) ===== */
export type HealthStat = { label: string, value: string }

export function healthStats(records: PetRecord[]) {
    const latestOf = (type: PetRecord["type"]) => records.filter((record) => record.type === type).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)

    /* 체중: 가장 최근 체중 + 바로 앞 기록과 비교 (0.1kg 미만 차이는 "안정") */
    const weights = latestOf("weight").filter((record) => record.weight !== null)
    let weight = "기록 없음"
    if (weights[0]) {
        const now = weights[0].weight as number
        const before = weights[1]?.weight
        const change = before == null ? null : Math.round((now - before) * 100) / 100
        weight = change === null ? `${now}kg` : Math.abs(change) < 0.1 ? `${now}kg · 안정` : `${now}kg · ${change > 0 ? "+" : ""}${change}kg`
    }

    /* 다음 접종: 다음 예정일이 오늘 이후인 접종 중 가장 가까운 것 */
    const upcoming = latestOf("vaccine")
        .filter((record) => record.nextDate && daysUntil(record.nextDate) >= 0)
        .sort((a, b) => (a.nextDate as string).localeCompare(b.nextDate as string))[0]
    const vaccine = upcoming
        ? `${upcoming.title ?? "접종"} D-${daysUntil(upcoming.nextDate as string)}`
        : latestOf("vaccine").length > 0 ? "예정 없음" : "기록 없음"

    /* 마지막 병원 방문: 가장 최근 방문이 며칠 전인지 */
    const lastVisit = latestOf("visit")[0]
    const ago = lastVisit ? -daysUntil(lastVisit.date) : null
    const visit = ago === null ? "기록 없음" : ago <= 0 ? "오늘" : `${ago}일 전`

    /* "[날짜] 기록 기준": 가장 최근 기록 날짜 */
    const latestDate = [...records].sort((a, b) => b.date.localeCompare(a.date))[0]?.date ?? null

    return {
        latestDate,
        stats: [
            { label: "체중", value: weight },
            { label: "다음 접종", value: vaccine },
            { label: "마지막 병원 방문", value: visit },
        ] as HealthStat[],
    }
}
