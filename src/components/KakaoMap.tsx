import { useEffect, useRef, useState } from "react"
import { addressToLatLng, loadKakao, type LatLng } from "../utils/kakaoMap"
import { baseUrl } from "../utils/baseUrl"
import "../css/componeent/KakaoMap.css"

/* 카카오맵 (공통 컴포넌트, 2026-11-06)
   사용하는 곳: 보호소찾기·병원찾기 패널, 보호소세부, 동물세부, 실종 등록(위치 고르기)
   - markers: 핀 (main = 분홍 큰 핀, hospital = 초록 작은 핀) · 이름이 길면 줄임
   - address: 좌표가 없을 때 주소로 찾아서 main 핀 하나 (동물세부의 보호소 주소)
   - me: 내 위치 (파란 점) — 핀과 30km 안이면 같이 보이게 화면을 맞춤
   - onPick: 있으면 지도를 눌러 위치를 고름 (실종 등록), picked: 고른 위치 핀
   - 키가 없거나 불러오지 못하면 지도 대신 안내 글자
   - 지도를 끌어 옮기거나 확대·축소하면 "원래 위치로" 버튼이 보이고, 누르면 처음 맞춘 화면으로 돌아감 (사용자 요청 2026-11-06) */

/* eslint-disable @typescript-eslint/no-explicit-any */
export type MapMarker = LatLng & { label: string, kind?: "main" | "hospital" }

type KakaoMapProps = {
    className: string
    markers?: MapMarker[]
    address?: string
    addressLabel?: string
    me?: LatLng | null
    onPick?: (point: LatLng) => void
    picked?: LatLng | null
    center?: LatLng              // 핀이 없을 때 처음 보여줄 곳 (없으면 서울시청)
    placeholder?: string         // 지도를 못 불러올 때 글자
}

const SEOUL = { lat: 37.5666, lng: 126.9784 }

/* 두 위치 사이 거리(km) */
function km(a: LatLng, b: LatLng) {
    const toRad = (value: number) => (value * Math.PI) / 180
    const dLat = toRad(b.lat - a.lat)
    const dLng = toRad(b.lng - a.lng)
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
    return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

/* 핀 모양 (글자는 textContent 로 넣어서 HTML로 해석되지 않게) */
function pinElement(marker: MapMarker) {
    const pin = document.createElement("div")
    pin.className = `KakaoMap-pin ${marker.kind ?? "main"}`
    const label = document.createElement("span")
    label.textContent = marker.label
    pin.appendChild(label)
    return pin
}

function KakaoMap({ className, markers = [], address, addressLabel = "", me, onPick, picked, center, placeholder = "[카카오맵]" }: KakaoMapProps) {
    const boxRef = useRef<HTMLDivElement>(null)
    const mapRef = useRef<any>(null)
    const overlaysRef = useRef<any[]>([])
    /* 지도를 눌렀을 때 부를 함수 (지도는 한 번만 만들므로 최신 함수를 ref로 들고 있음) */
    const pickRef = useRef(onPick)
    useEffect(() => { pickRef.current = onPick }, [onPick])
    const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading")
    /* 주소로 찾은 좌표 (어떤 주소의 결과인지 같이 저장) */
    const [found, setFound] = useState<{ address: string, point: LatLng | null } | null>(null)
    /* 처음 맞춘 화면으로 돌아가는 함수 (3번에서 만듦) · 사용자가 지도를 움직였는지 */
    const fitRef = useRef<(() => void) | null>(null)
    const fittingRef = useRef(false)            // 프로그램이 화면을 맞추는 중 (이때 바뀐 것은 "움직임"으로 안 셈)
    const [moved, setMoved] = useState(false)

    /* 1. 지도 만들기 (한 번) */
    useEffect(() => {
        let cancelled = false
        loadKakao().then((kakao) => {
            if (cancelled) return
            if (!kakao || !boxRef.current) return setStatus("failed")
            const map = new kakao.maps.Map(boxRef.current, { center: new kakao.maps.LatLng(SEOUL.lat, SEOUL.lng), level: 5 })
            map.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.RIGHT)
            kakao.maps.event.addListener(map, "click", (event: any) => {
                pickRef.current?.({ lat: event.latLng.getLat(), lng: event.latLng.getLng() })
            })
            /* 사용자가 끌어 옮기거나 확대·축소하면 "원래 위치로" 버튼을 보여줌 */
            kakao.maps.event.addListener(map, "dragend", () => setMoved(true))
            kakao.maps.event.addListener(map, "zoom_changed", () => { if (!fittingRef.current) setMoved(true) })
            mapRef.current = map
            setStatus("ready")
        })
        return () => { cancelled = true }
    }, [])

    /* 2. 주소만 있을 때 좌표 찾기 */
    const needAddress = Boolean(address) && markers.length === 0
    useEffect(() => {
        if (!needAddress || !address) return
        let cancelled = false
        addressToLatLng(address).then((point) => { if (!cancelled) setFound({ address, point }) })
        return () => { cancelled = true }
    }, [needAddress, address])
    const addressPoint = needAddress && found && found.address === address ? found.point : null

    /* 3. 핀 · 내 위치 · 고른 위치 그리기 + 화면 맞추기 (바뀔 때마다) */
    const allMarkers: MapMarker[] = addressPoint ? [{ ...addressPoint, label: addressLabel, kind: "main" }] : markers
    const drawKey = JSON.stringify([allMarkers, me ?? null, picked ?? null, center ?? null])
    useEffect(() => {
        const map = mapRef.current
        const kakao = window.kakao
        if (status !== "ready" || !map || !kakao) return
        const [list, myPoint, pickedPoint, centerPoint] = JSON.parse(drawKey) as [MapMarker[], LatLng | null, LatLng | null, LatLng | null]
        overlaysRef.current.forEach((overlay) => overlay.setMap(null))
        overlaysRef.current = []
        const add = (point: LatLng, content: HTMLElement, z: number) => {
            const overlay = new kakao.maps.CustomOverlay({ position: new kakao.maps.LatLng(point.lat, point.lng), content, yAnchor: 1, zIndex: z })
            overlay.setMap(map)
            overlaysRef.current.push(overlay)
        }
        list.forEach((marker) => add(marker, pinElement(marker), marker.kind === "hospital" ? 1 : 3))
        if (pickedPoint) add(pickedPoint, pinElement({ ...pickedPoint, label: "실종 위치", kind: "main" }), 4)
        if (myPoint) {
            const dot = document.createElement("div")
            dot.className = "KakaoMap-me"
            dot.title = "내 위치"
            const overlay = new kakao.maps.CustomOverlay({ position: new kakao.maps.LatLng(myPoint.lat, myPoint.lng), content: dot, yAnchor: 0.5, zIndex: 2 })
            overlay.setMap(map)
            overlaysRef.current.push(overlay)
        }

        /* 화면 맞추기: 핀(+ 가까운 내 위치)이 모두 보이게, 하나면 그 자리로 ("원래 위치로" 버튼도 이 함수를 씀) */
        const points: LatLng[] = [...list, ...(pickedPoint ? [pickedPoint] : [])]
        if (myPoint && (points.length === 0 || points.some((point) => km(point, myPoint) < 30))) points.push(myPoint)
        const fit = () => {
            fittingRef.current = true
            map.relayout()
            if (points.length >= 2) {
                const bounds = new kakao.maps.LatLngBounds()
                points.forEach((point) => bounds.extend(new kakao.maps.LatLng(point.lat, point.lng)))
                map.setBounds(bounds, 60, 40, 40, 40)
            } else {
                const only = points[0] ?? centerPoint ?? SEOUL
                map.setLevel(points[0] ? 4 : 6)
                map.setCenter(new kakao.maps.LatLng(only.lat, only.lng))
            }
            fittingRef.current = false
            setMoved(false)
        }
        fitRef.current = fit
        fit()
    }, [status, drawKey])

    /* 4. 상자 크기가 바뀌면(모바일 · 패널) 지도 다시 맞추기 */
    useEffect(() => {
        const box = boxRef.current
        if (!box || status !== "ready") return
        const observer = new ResizeObserver(() => mapRef.current?.relayout())
        observer.observe(box)
        return () => observer.disconnect()
    }, [status])

    return (
        <div className={`${className} KakaoMap${status === "ready" ? " ready" : ""}${onPick ? " pickable" : ""}`}>
            <div className="KakaoMap-canvas" ref={boxRef} />
            {status !== "ready" && (
                <div className="KakaoMap-placeholder">
                    <img src={baseUrl("/img/icons/facility/detail-map-pin.svg")} alt="" />
                    <p>{status === "loading" ? "지도를 불러오고 있어요…" : `${placeholder} 지도를 불러오지 못했어요`}</p>
                </div>
            )}
            {/* 원래 위치로 (지도를 움직였을 때만) */}
            {status === "ready" && moved && (
                <button type="button" className="KakaoMap-reset" onClick={() => fitRef.current?.()}>
                    <img src={baseUrl("/img/icons/facility/detail-map-pin.svg")} alt="" />
                    원래 위치로
                </button>
            )}
            {needAddress && found && found.address === address && !found.point && status === "ready" && (
                <p className="KakaoMap-note">주소로 위치를 찾지 못했어요</p>
            )}
        </div>
    )
}

export default KakaoMap
