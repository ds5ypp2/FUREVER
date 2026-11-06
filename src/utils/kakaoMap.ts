/* 카카오맵 불러오기 (JavaScript SDK + 주소·좌표 변환 services)
   - 키: .env.local 의 VITE_KAKAO_MAP_KEY (JavaScript 키 · 카카오 콘솔에 등록한 도메인에서만 동작: http://localhost:5173)
   - 처음 부를 때 한 번만 <script>를 붙이고, 그다음부터는 같은 것을 씀
   - 키가 없거나 불러오지 못하면 null → 지도 자리에 안내 글자 (KakaoMap.tsx)
   ※ 카카오 SDK는 타입이 없어서 필요한 것만 any 로 씀 */

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
    interface Window {
        kakao?: any
    }
}

const KEY = import.meta.env.VITE_KAKAO_MAP_KEY as string | undefined

let loading: Promise<any | null> | null = null

export function loadKakao(): Promise<any | null> {
    if (!KEY) return Promise.resolve(null)
    if (!loading) {
        loading = new Promise((resolve) => {
            if (window.kakao?.maps) return window.kakao.maps.load(() => resolve(window.kakao))
            const script = document.createElement("script")
            script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${KEY}&libraries=services&autoload=false`
            script.async = true
            script.onload = () => window.kakao.maps.load(() => resolve(window.kakao))
            script.onerror = () => {
                loading = null              // 실패하면 다음에 다시 시도
                resolve(null)
            }
            document.head.appendChild(script)
        })
    }
    return loading
}

export type LatLng = { lat: number, lng: number }

/* 주소 → 좌표 (보호소 좌표가 없을 때, 동물세부의 보호소 주소) · 못 찾으면 null · 한 번 찾은 주소는 다시 씀 */
const geocoded = new Map<string, Promise<LatLng | null>>()

export function addressToLatLng(address: string): Promise<LatLng | null> {
    const key = address.trim()
    if (!key) return Promise.resolve(null)
    if (!geocoded.has(key)) {
        geocoded.set(key, loadKakao().then((kakao) => new Promise<LatLng | null>((resolve) => {
            if (!kakao) return resolve(null)
            new kakao.maps.services.Geocoder().addressSearch(key, (result: any[], status: string) => {
                if (status === kakao.maps.services.Status.OK && result[0]) resolve({ lat: Number(result[0].y), lng: Number(result[0].x) })
                else resolve(null)
            })
        })))
    }
    return geocoded.get(key) as Promise<LatLng | null>
}

/* 좌표 → 주소 (실종 위치를 지도에서 고를 때)
   sidoName·sigunguName: 법정동 기준 지역 이름 (예: 서울특별시 / 강남구, 경기도 / 수원시 팔달구)
   address: 도로명 주소(없으면 지번 주소) */
export type PickedPlace = { sidoName: string, sigunguName: string, address: string }

export function latLngToPlace({ lat, lng }: LatLng): Promise<PickedPlace | null> {
    return loadKakao().then((kakao) => new Promise<PickedPlace | null>((resolve) => {
        if (!kakao) return resolve(null)
        const geocoder = new kakao.maps.services.Geocoder()
        geocoder.coord2RegionCode(lng, lat, (regions: any[], status: string) => {
            if (status !== kakao.maps.services.Status.OK) return resolve(null)
            const region = regions.find((item) => item.region_type === "B") ?? regions[0]
            geocoder.coord2Address(lng, lat, (result: any[], status2: string) => {
                const first = status2 === kakao.maps.services.Status.OK ? result[0] : null
                const address = first?.road_address?.address_name ?? first?.address?.address_name ?? ""
                resolve({ sidoName: region.region_1depth_name, sigunguName: region.region_2depth_name, address })
            })
        })
    }))
}

/* 카카오맵 길찾기 주소 (새 창, API 키 필요 없음)
   - 카카오맵 웹은 출발지를 넘기지 않으면 비워 둠 → 브라우저가 알려 준 내 위치를 "내 위치"로 출발지에 넣음 (사용자 요청 2026-11-06)
     ※ PC는 위치를 인터넷 주소로 어림잡아 조금 틀릴 수 있음 → 카카오맵 화면에서 출발지를 바꿀 수 있음
   - 내 위치를 모르면 도착지만 · 도착지 좌표가 없으면 주소 검색 화면 */
export function kakaoRouteUrl(dest: { name: string, lat?: number, lng?: number, address?: string }, from?: LatLng | null) {
    if (dest.lat === undefined || dest.lng === undefined || Number.isNaN(dest.lat) || Number.isNaN(dest.lng)) {
        return `https://map.kakao.com/?q=${encodeURIComponent(dest.address ?? dest.name)}`
    }
    const to = `${encodeURIComponent(dest.name)},${dest.lat},${dest.lng}`
    return from
        ? `https://map.kakao.com/link/from/${encodeURIComponent("내 위치")},${from.lat},${from.lng}/to/${to}`
        : `https://map.kakao.com/link/to/${to}`
}
