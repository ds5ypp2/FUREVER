import { useState } from "react"
import { Link } from "react-router"
import { ddayText, isUrgent } from "../utils/animal"
import "../css/componeent/AnimalCard.css"

/* 동물 카드 (공통 컴포넌트)
   사용하는 곳: Home(이런 아이는 어때요?), Animal(동물별·보호소별 탭), ShelterDetail(이 보호소의 아이들), Mypage(선호 탭)
   - to가 있으면 Link(카드를 누르면 이동), 없으면 article
   - compact: 보호소별 그룹 안의 작은 카드 / tinted: 흰 상자 안에 놓일 때 연분홍 바탕
   - photo: 사진 주소 (없거나 불러오지 못하면 [동물 사진] 자리 표시) */
type AnimalCardProps = {
    to?: string
    photo?: string
    species?: string            // 사진 왼쪽 위 종 배지 (없으면 표시 안 함)
    dday: number                // 공고 마감까지 남은 날
    breed: string
    info: string
    shelter?: string            // 보호소명 · 시군구 줄 (없으면 표시 안 함)
    status?: string
    compact?: boolean
    tinted?: boolean
}

function AnimalCard({
    to,
    photo,
    species,
    dday,
    breed,
    info,
    shelter,
    status = "아직 입양되지 않았어요",
    compact = false,
    tinted = false,
}: AnimalCardProps) {
    const className = ["AnimalCard", compact && "compact", tinted && "tinted"].filter(Boolean).join(" ")
    /* 사진을 불러오지 못하면 자리 표시로 바꿈 */
    const [photoError, setPhotoError] = useState(false)

    const content = (
        <>
            <div className="AnimalCard-photo">
                {photo && !photoError ? (
                    <img className="AnimalCard-img" src={photo} alt={`${breed} 사진`} loading="lazy" onError={() => setPhotoError(true)} />
                ) : (
                    /* 사진 자리: 보호소 공고의 동물 사진 (사진이 없을 때) */
                    <p>[동물 사진]</p>
                )}
                {species && <span className="AnimalCard-species">{species}</span>}
                {/* TODO: 찜 기능은 로그인 기능(백엔드) 생성 후 작성 */}
                <button
                    type="button"
                    className="AnimalCard-like"
                    aria-label="찜하기"
                    onClick={to ? (e) => e.preventDefault() : undefined}   // 카드 링크로 이동하지 않게 막음
                >
                    <img src="/img/icons/heart-outline.svg" alt="" />
                </button>
                {/* 마감 3일 이하는 분홍색으로 강조, 공고가 끝났으면 "공고 종료" */}
                <span className={isUrgent(dday) ? "AnimalCard-dday urgent" : "AnimalCard-dday"}>
                    {ddayText(dday)}
                </span>
            </div>
            <div className="AnimalCard-body">
                <p><strong>{breed}</strong> {info}</p>
                {shelter && <p>{shelter}</p>}
                <span>{status}</span>
            </div>
        </>
    )

    return to ? (
        <Link to={to} className={className}>{content}</Link>
    ) : (
        <article className={className}>{content}</article>
    )
}

export default AnimalCard
