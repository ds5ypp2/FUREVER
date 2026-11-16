import { baseUrl } from "./baseUrl"
/* 내 위치 (브라우저 위치 정보)
   처음 부를 때 브라우저가 위치 권한을 물어봄. 거부하거나 실패하면 null (거리 표시 없이 보여줌)
   한 번 받은 위치는 저장해 두고 다시 씀 · "위치 다시 찾기"(refreshLocation)를 누르면 새로 받음 */

export type MyLocation = { lat: number, lng: number }

let saved: Promise<MyLocation | null> | null = null
let fresh = false           // 다시 찾기: 브라우저에 저장된 예전 위치를 쓰지 않음

export function getMyLocation(): Promise<MyLocation | null> {
    if (!saved) {
        const maximumAge = fresh ? 0 : 10 * 60 * 1000
        fresh = false
        saved = new Promise((resolve) => {
            if (!navigator.geolocation) return resolve(null)
            navigator.geolocation.getCurrentPosition(
                (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
                () => resolve(null),
                { timeout: 8000, maximumAge }
            )
        })
    }
    return saved
}

/* 내 위치가 어느 지역인지 (예: 서울특별시 강남구) — 주소로 바꾸는 키 없이, 서버가 받아 둔 동물병원 중 가장 가까운 곳의 주소로 알아냄
   (server/hospitalCache.js 의 areaNear) · 위치 권한이 없거나 모르면 null · 한 번 알아낸 것은 다시 씀 */
export type MyArea = { sidoName: string, sigunguName: string | null }

let savedArea: Promise<MyArea | null> | null = null

export function getMyArea(): Promise<MyArea | null> {
    if (!savedArea) {
        savedArea = getMyLocation().then(async (me) => {
            if (!me) return null
            try {
                const res = await fetch(baseUrl(`/api/facilities/where?lat=${me.lat}&lng=${me.lng}`))
                return res.ok ? ((await res.json()) as MyArea | null) : null
            } catch {
                return null
            }
        })
    }
    return savedArea
}

/* ===== 위치 다시 찾기 (사용자 요청 2026-11-06) =====
   저장한 위치를 버리고 새로 받음 → 위치를 쓰는 화면(onLocationChange 로 등록한 곳)이 모두 다시 불러옴
   ※ 위치 권한을 "차단"으로 해 둔 경우에는 사이트가 권한 창을 다시 띄울 수 없음 (브라우저가 막음)
     → 화면에서 isLocationBlocked() 로 확인해 주소창 자물쇠에서 허용하라고 안내 */
const EVENT = "furever:location"

export function refreshLocation() {
    saved = null
    savedArea = null
    fresh = true
    window.dispatchEvent(new Event(EVENT))
}

/* 위치가 다시 찾아질 때마다 부를 함수 등록 → 등록을 푸는 함수를 돌려줌 (useEffect 의 정리 함수로 그대로 씀) */
export function onLocationChange(callback: () => void) {
    window.addEventListener(EVENT, callback)
    return () => window.removeEventListener(EVENT, callback)
}

/* 위치 권한이 "차단"인지 (확인할 수 없는 브라우저는 false) */
export async function isLocationBlocked(): Promise<boolean> {
    try {
        const status = await navigator.permissions.query({ name: "geolocation" })
        return status.state === "denied"
    } catch {
        return false
    }
}
