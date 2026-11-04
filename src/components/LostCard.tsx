import "../css/componeent/LostCard.css"

/* 실종 카드 (공통 컴포넌트)
   사용하는 곳: Home(최근 실종정보), Mypage(실종 상자) → 작은 가로 카드
                Lost(실종정보 탭 목록) → large: 사진이 위에 있는 큰 세로 카드
   - tinted: 흰 상자 안에 놓일 때 연분홍 바탕 (Mypage) */
type LostCardProps = {
    species: string
    title: string
    info?: string               // 작은 카드: 실종 위치 · 실종일 한 줄
    place?: string              // 큰 카드: 실종 위치
    date?: string               // 큰 카드: 실종일
    feature?: string            // 큰 카드: 특징 (한 줄, 넘치면 …)
    large?: boolean
    tinted?: boolean
}

function LostCard({ species, title, info, place, date, feature, large = false, tinted = false }: LostCardProps) {
    const className = ["LostCard", large && "large", tinted && "tinted"].filter(Boolean).join(" ")

    if (large) {
        return (
            <article className={className}>
                {/* 사진 자리: 실종 신고된 동물 사진 */}
                <div className="LostCard-photo">
                    <p>[실종 사진]</p>
                    <span>실종 · {species}</span>
                </div>
                <div className="LostCard-text">
                    <strong>{title}</strong>
                    <p className="LostCard-place">
                        <img src="/img/icons/mypage/lost-pin.svg" alt="" />
                        {place}
                    </p>
                    <p>실종일 {date}</p>
                    <p className="LostCard-feature">{feature}</p>
                </div>
            </article>
        )
    }

    return (
        <article className={className}>
            {/* 사진 자리: 실종 신고된 동물 사진 */}
            <div className="LostCard-photo">
                <p>[실종 사진]</p>
            </div>
            <div className="LostCard-text">
                <span>실종 · {species}</span>
                <strong>{title}</strong>
                <p>{info}</p>
            </div>
        </article>
    )
}

export default LostCard
