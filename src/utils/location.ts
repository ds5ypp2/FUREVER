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
