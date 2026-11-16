import { useEffect, useState } from "react"
import { getMyArea, isLocationBlocked, onLocationChange, refreshLocation, type MyArea } from "../utils/location"
import { useAuth } from "../context/authContext"
import { baseUrl } from "../utils/baseUrl"
import "../css/componeent/MyLocation.css"

/* "내 위치" 줄 (공통 컴포넌트 — 보호소 찾기 · 병원 찾기 · 동물찾기, 사용자 요청 2026-11-06)
   - 위치 권한을 허용하면 "📍 내 위치: 서울특별시 강남구 근처" + [이 지역으로 보기]
   - 거부했거나 모르면 안내 글자
   - onPick: 이 지역으로 보기를 누르면 그 지역의 시·도 / 시·군·구 이름을 넘겨 줌 (각 페이지가 선택칸을 바꿈)
   - 선호지역으로 보기: 로그인했고 마이페이지 회원정보수정에 저장한 지역이 있으면 (사용자 요청 2026-11-06)
   - 위치 다시 찾기: 저장한 위치를 버리고 새로 받음 → 이 줄과 페이지의 거리 계산이 함께 바뀜 (utils/location 의 refreshLocation)
     위치 권한을 "차단"해 두었으면 사이트가 권한 창을 다시 띄울 수 없어서, 주소창 자물쇠에서 허용하라고 안내 */
function MyLocation({ onPick }: { onPick: (area: MyArea) => void }) {
    const { user } = useAuth()
    const saved: MyArea | null = user?.sidoName ? { sidoName: user.sidoName, sigunguName: user.sigunguName } : null
    const [area, setArea] = useState<MyArea | null | undefined>(undefined)     // undefined = 확인 중
    const [blocked, setBlocked] = useState(false)

    useEffect(() => {
        let cancelled = false
        const load = () => {
            setArea(undefined)
            getMyArea().then(async (found) => {
                const isBlocked = found ? false : await isLocationBlocked()
                if (cancelled) return
                setArea(found)
                setBlocked(isBlocked)
            })
        }
        load()
        const stop = onLocationChange(load)
        return () => {
            cancelled = true
            stop()
        }
    }, [])

    return (
        <div className="MyLocation">
            <p>
                <img src={baseUrl("/img/icons/facility/detail-map-pin.svg")} alt="" />
                {area === undefined ? (
                    <span>내 위치를 확인하고 있어요…</span>
                ) : area ? (
                    <>
                        <span>내 위치: <b>{[area.sidoName, area.sigunguName].filter(Boolean).join(" ")}</b> 근처</span>
                        <button type="button" onClick={() => onPick(area)}>이 지역으로 보기</button>
                    </>
                ) : (
                    <span>{blocked ? "위치 권한이 차단되어 있어요" : "내 위치를 알 수 없어요"}</span>
                )}
                {saved && (
                    <button type="button" title={[saved.sidoName, saved.sigunguName].filter(Boolean).join(" ")} onClick={() => onPick(saved)}>
                        선호지역으로 보기
                    </button>
                )}
                {area !== undefined && (
                    <button type="button" className="MyLocation-refresh" onClick={refreshLocation}>
                        <img src={baseUrl("/img/icons/facility/reset.svg")} alt="" />
                        위치 다시 찾기
                    </button>
                )}
            </p>
            {/* 위치를 모를 때 안내 — 차단해 둔 경우에는 사이트가 권한 창을 다시 띄울 수 없어서 직접 허용하는 방법 */}
            {area === null && (
                <small>
                    {blocked
                        ? "주소창 왼쪽의 자물쇠(사이트 정보) → 위치 → 허용으로 바꾼 뒤 '위치 다시 찾기'를 눌러 주세요"
                        : "위치 권한을 허용하면 내 위치와 가까운 순서를 볼 수 있어요"}
                </small>
            )}
        </div>
    )
}

export default MyLocation
