/* 내 위치 (브라우저 위치 정보)
   처음 부를 때 브라우저가 위치 권한을 물어봄. 거부하거나 실패하면 null (거리 표시 없이 보여줌)
   한 번 받은 위치는 저장해 두고 다시 씀 */

export type MyLocation = { lat: number, lng: number }

let saved: Promise<MyLocation | null> | null = null

export function getMyLocation(): Promise<MyLocation | null> {
    if (!saved) {
        saved = new Promise((resolve) => {
            if (!navigator.geolocation) return resolve(null)
            navigator.geolocation.getCurrentPosition(
                (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
                () => resolve(null),
                { timeout: 8000, maximumAge: 10 * 60 * 1000 }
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
                const res = await fetch(`/api/facilities/where?lat=${me.lat}&lng=${me.lng}`)
                return res.ok ? ((await res.json()) as MyArea | null) : null
            } catch {
                return null
            }
        })
    }
    return savedArea
}
