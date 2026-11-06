import { useEffect, useState } from "react"
import { getMyArea, type MyArea } from "../utils/location"
import { useAuth } from "../context/authContext"
import "../css/componeent/MyLocation.css"

/* 시설찾기(보호소 · 병원)의 "내 위치" 줄 (공통 컴포넌트, 사용자 요청 2026-11-06)
   - 위치 권한을 허용하면 "📍 내 위치: 서울특별시 강남구 근처" + [이 지역으로 보기]
   - 거부했거나 모르면 안내 글자
   - onPick: 이 지역으로 보기를 누르면 그 지역의 시·도 / 시·군·구 이름을 넘겨 줌 (각 페이지가 선택칸을 바꿈)
   - 선호지역으로 보기: 로그인했고 마이페이지 지역찾기에 저장한 지역이 있으면 (사용자 요청 2026-11-06) */
function MyLocation({ onPick }: { onPick: (area: MyArea) => void }) {
    const { user } = useAuth()
    const saved: MyArea | null = user?.sidoName ? { sidoName: user.sidoName, sigunguName: user.sigunguName } : null
    const [area, setArea] = useState<MyArea | null | undefined>(undefined)     // undefined = 확인 중
    useEffect(() => {
        getMyArea().then(setArea)
    }, [])

    return (
        <p className="MyLocation">
            <img src="/img/icons/facility/detail-map-pin.svg" alt="" />
            {area === undefined ? (
                <span>내 위치를 확인하고 있어요…</span>
            ) : area ? (
                <>
                    <span>내 위치: <b>{[area.sidoName, area.sigunguName].filter(Boolean).join(" ")}</b> 근처</span>
                    <button type="button" onClick={() => onPick(area)}>이 지역으로 보기</button>
                </>
            ) : (
                <span>위치 권한을 허용하면 내 위치와 가까운 순서를 볼 수 있어요</span>
            )}
            {saved && (
                <button type="button" title={[saved.sidoName, saved.sigunguName].filter(Boolean).join(" ")} onClick={() => onPick(saved)}>
                    선호지역으로 보기
                </button>
            )}
        </p>
    )
}

export default MyLocation
