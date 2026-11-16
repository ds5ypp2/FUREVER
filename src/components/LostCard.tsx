import { useState, type ReactNode } from "react"
import { Link } from "react-router"
import { baseUrl } from "../utils/baseUrl"
import "../css/componeent/LostCard.css"

/* 실종 카드 (공통 컴포넌트)
   사용하는 곳: Home(최근 실종정보), Mypage(실종 상자) → 작은 가로 카드
                Lost(실종정보 탭 목록 · 실종등록 탭의 내 실종 등록) → large: 사진이 위에 있는 큰 세로 카드
   - tinted: 흰 상자 안에 놓일 때 연분홍 바탕 (Mypage)
   - photo: 사진 주소 (없거나 불러오지 못하면 [실종 사진] 자리)
   - contact: 연락처 (큰 카드에서 누르면 바로 전화)
   - found: 집으로 돌아왔어요 (배지 초록)
   - children: 카드 아래 버튼 자리 (예: 되찾았어요 · 삭제) */
type LostCardProps = {
    species: string
    title: string
    info?: string               // 작은 카드: 실종 위치 · 실종일 한 줄
    place?: string              // 큰 카드: 실종 위치 (시·도 시·군·구)
    placeDetail?: string        // 큰 카드: 상세 주소 (위치 아래 줄)
    date?: string               // 큰 카드: 실종일
    feature?: string            // 큰 카드: 특징 (한 줄, 넘치면 …)
    photo?: string | null
    contact?: string
    found?: boolean
    large?: boolean
    tinted?: boolean
    children?: ReactNode
    to?: string                 // 있으면 카드를 눌러 이동 (실종 세부정보, 2026-11-09)
}

function LostCard({ species, title, info, place, placeDetail, date, feature, photo, contact, found = false, large = false, tinted = false, children, to }: LostCardProps) {
    const className = ["LostCard", large && "large", tinted && "tinted", found && "found", to && "linked"].filter(Boolean).join(" ")
    /* 제목을 링크로 만들고 그 링크가 카드 전체를 덮게 함 (CSS .LostCard-link::after)
       → 카드 어디를 눌러도 이동, 안의 "연락하기"·버튼은 위에 올라와 따로 눌림 (링크 안에 링크를 넣지 않기 위해) */
    const titleText = to ? <Link to={to} className="LostCard-link">{title}</Link> : title
    const [photoError, setPhotoError] = useState(false)
    const badge = found ? `집으로 돌아왔어요 · ${species}` : `실종 · ${species}`

    /* 사진 자리: 실종 신고된 동물 사진 (없으면 글자) */
    const photoBox = photo && !photoError
        ? <img className="LostCard-img" src={photo} alt={`${species} 사진`} loading="lazy" onError={() => setPhotoError(true)} />
        : <p>[실종 사진]</p>

    if (large) {
        return (
            <article className={className}>
                <div className="LostCard-photo">
                    {photoBox}
                    <span>{badge}</span>
                </div>
                <div className="LostCard-text">
                    {/* 제목(강아지 · 강남구) 바로 옆에 실종일을 진하게 (사용자 요청 2026-11-06) */}
                    <div className="LostCard-title">
                        <strong>{titleText}</strong>
                        {date && <b>실종일 {date}</b>}
                    </div>
                    <p className="LostCard-place">
                        <img src={baseUrl("/img/icons/mypage/lost-pin.svg")} alt="" />
                        {place}
                    </p>
                    {placeDetail && <p className="LostCard-place-detail">{placeDetail}</p>}
                    <p className="LostCard-feature">{feature}</p>
                    {/* 보셨다면 바로 연락 (연락처 공개, 사용자 결정) */}
                    {contact && <a className="LostCard-contact" href={`tel:${contact}`}>연락하기 {contact}</a>}
                    {children}
                </div>
            </article>
        )
    }

    return (
        <article className={className}>
            <div className="LostCard-photo">{photoBox}</div>
            <div className="LostCard-text">
                <span>{badge}</span>
                <strong>{titleText}</strong>
                <p>{info}</p>
            </div>
        </article>
    )
}

export default LostCard
