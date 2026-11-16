import { useEffect, useState } from "react"
import { Link, useParams } from "react-router"
import DataState from "../../components/DataState"
import LikeButton from "../../components/LikeButton"
import KakaoMap from "../../components/KakaoMap"
import { addressToLatLng, kakaoRouteUrl, type LatLng } from "../../utils/kakaoMap"
import { getMyLocation } from "../../utils/location"
import { findAnimal, findAnimalAnywhere, neighborAnimals } from "../../api/animal"
import type { AnimalItem } from "../../utils/animal"
import { baseUrl } from "../../utils/baseUrl"
import {
    ageText, breedText, dateText, ddayOf, ddayText, isUrgent, neuterText, noticeProgress,
    sexText, speciesText, statusText, weightText,
} from "../../utils/animal"
import "../../css/Pages/animal/AnimalDetail.css"

function AnimalDetail() {
    /* 주소의 동물 고유번호로, 목록에서 받아 둔 공고 데이터를 꺼냄
       받아 둔 데 없으면(주소로 바로 들어옴 등) 전국 목록에서 찾음 (2026-11-06) */
    const { id = "" } = useParams()
    const known = findAnimal(id)
    const [found, setFound] = useState<{ id: string, animal?: AnimalItem, error?: boolean } | null>(null)
    useEffect(() => {
        if (known) return
        let cancelled = false
        findAnimalAnywhere(id)
            .then((animal) => { if (!cancelled) setFound({ id, animal }) })
            .catch(() => { if (!cancelled) setFound({ id, error: true }) })
        return () => { cancelled = true }
    }, [id, known])
    const searched = found?.id === id ? found : null
    const animal = known ?? searched?.animal
    const { prev, next } = neighborAnimals(id)

    /* 길찾기: 보호소 주소를 좌표로 바꿔 카카오맵 길찾기 (새 창, 출발지는 카카오맵이 정함) — 다시 넣음 (사용자 결정 2026-11-06)
       좌표를 찾기 전이나 못 찾으면 카카오맵에서 주소 검색 */
    const careAddr = animal?.careAddr ?? ""
    const [careSpot, setCareSpot] = useState<{ address: string, point: LatLng | null } | null>(null)
    useEffect(() => {
        if (!careAddr) return
        let cancelled = false
        addressToLatLng(careAddr).then((point) => { if (!cancelled) setCareSpot({ address: careAddr, point }) })
        return () => { cancelled = true }
    }, [careAddr])
    const carePoint = careSpot?.address === careAddr ? careSpot.point : null
    const [me, setMe] = useState<LatLng | null>(null)       // 길찾기 출발지 (모르면 도착지만)
    useEffect(() => {
        getMyLocation().then(setMe)
    }, [])
    const routeUrl = kakaoRouteUrl({ name: animal?.careNm ?? "보호소", lat: carePoint?.lat, lng: carePoint?.lng, address: careAddr }, me)

    /* 큰 사진으로 보여줄 사진 번호 */
    const [photoIndex, setPhotoIndex] = useState(0)

    /* 전국 목록에서 찾는 중 */
    if (!animal && !searched) {
        return (
            <div className="AnimalDetail">
                <DataState type="loading" message="공고 정보를 찾고 있어요…" />
            </div>
        )
    }
    if (!animal) {
        return (
            <div className="AnimalDetail">
                <DataState type="empty" message="공고 정보를 찾을 수 없어요. 동물찾기에서 다시 골라 주세요" />
                <Link to="/animal" className="AnimalDetail-back">동물찾기로 가기</Link>
            </div>
        )
    }

    const breed = breedText(animal)
    const dday = ddayOf(animal.noticeEdt)
    const photos = [animal.popfile1, animal.popfile2].filter((photo): photo is string => Boolean(photo))

    /* 정보 표 (2열) */
    const infoList = [
        { name: "품종", value: breed },
        { name: "나이", value: `${ageText(animal.age)} (${animal.age.replace("(년생)", "년생")})` },
        { name: "성별", value: `${sexText(animal.sexCd)} · 중성화 ${neuterText(animal.neuterYn)}` },
        { name: "보호 상태", value: animal.processState },
        { name: "체중", value: weightText(animal.weight) },
        { name: "털색", value: animal.colorCd },
    ]

    return (
        <div className="AnimalDetail">
            {/* ===== 경로 표시 ===== */}
            <nav className="AnimalDetail-path" aria-label="현재 위치">
                <Link to="/animal">동물찾기</Link>
                <span>›</span>
                <strong>{breed}</strong>
            </nav>

            <div className="AnimalDetail-top">
                {/* ===== 사진 ===== */}
                <section className="AnimalDetail-photo">
                    <div className="AnimalDetail-photo-main">
                        {photos.length > 0 ? (
                            /* 이전글·다음글로 바뀌어 사진 수가 줄면 첫 사진 */
                            <img src={photos[photoIndex] ?? photos[0]} alt={`${breed} 사진`} />
                        ) : (
                            /* 사진 자리: 공고에 사진이 없을 때 */
                            <p>[동물 사진]</p>
                        )}
                        <span>{speciesText(animal)}</span>
                    </div>
                    {/* 작은 사진을 누르면 큰 사진이 바뀜 */}
                    {photos.length > 1 && (
                        <div className="AnimalDetail-photo-thumbs">
                            {photos.map((photo, index) => (
                                <button
                                    key={photo}
                                    className={index === photoIndex ? "active" : ""}
                                    aria-label={`사진 ${index + 1} 보기`}
                                    onClick={() => setPhotoIndex(index)}
                                >
                                    <img src={photo} alt="" />
                                </button>
                            ))}
                        </div>
                    )}
                </section>

                {/* ===== 기본 정보 ===== */}
                <section className="AnimalDetail-info">
                    <div className="AnimalDetail-badges">
                        <span className="AnimalDetail-state">{statusText(animal.processState)}</span>
                        {/* 마감 3일 이하는 분홍색으로 강조 */}
                        <span className={isUrgent(dday) ? "AnimalDetail-dday urgent" : "AnimalDetail-dday"}>
                            {ddayText(dday, "공고 마감")}
                        </span>
                    </div>
                    <div className="AnimalDetail-name">
                        <div>
                            <h1>{breed}</h1>
                            <p>{ageText(animal.age)} · {sexText(animal.sexCd)} · {weightText(animal.weight)} · {animal.colorCd}</p>
                        </div>
                        <div className="AnimalDetail-name-buttons">
                            {/* 찜 (동물 카드의 하트와 같이 바뀜) */}
                            <LikeButton kind="animal" id={animal.desertionNo} data={animal} className="like" />
                            {/* TODO: 공유 기능 (링크 복사 등) */}
                            <button aria-label="공유">
                                <img src={baseUrl("/img/icons/animal/share.svg")} alt="" />
                            </button>
                        </div>
                    </div>
                    <dl className="AnimalDetail-table">
                        {infoList.map((item) => (
                            <div key={item.name}>
                                <dt>{item.name}</dt>
                                <dd>{item.value}</dd>
                            </div>
                        ))}
                    </dl>
                    {/* 특징 (성격 태그는 API에 없어서 특징 문장만 보여줌) */}
                    <div className="AnimalDetail-feature">
                        <b>특징</b>
                        <p>{animal.specialMark || "등록된 특징이 없어요"}</p>
                    </div>
                    <div className="AnimalDetail-guide">
                        <img src={baseUrl("/img/icons/animal/notice.svg")} alt="" />
                        <p>입양은 보호소에 직접 문의해요. 전화할 때 <b>공고번호</b>를 알려주면 빨라요.</p>
                    </div>
                </section>
            </div>

            <div className="AnimalDetail-bottom">
                {/* ===== 구조된 곳 + 공고 정보 ===== */}
                <section className="AnimalDetail-rescue">
                    <h2>구조된 곳</h2>
                    <div className="AnimalDetail-rescue-place">
                        <span>
                            <img src={baseUrl("/img/icons/animal/rescue-pin.svg")} alt="" />
                        </span>
                        <div>
                            <b>{animal.happenPlace}</b>
                            <p>{dateText(animal.happenDt)}</p>
                        </div>
                    </div>
                    <div className="AnimalDetail-notice">
                        <h3>공고 정보</h3>
                        <p><span>공고번호</span><b>{animal.noticeNo}</b></p>
                        <p><span>공고기간</span><b>{dateText(animal.noticeSdt)} ~ {dateText(animal.noticeEdt)}</b></p>
                        {/* 공고 기간이 지난 비율만큼 막대가 참 */}
                        <div className="AnimalDetail-notice-bar">
                            <div style={{ width: `${noticeProgress(animal.noticeSdt, animal.noticeEdt)}%` }}></div>
                        </div>
                        <strong>
                            {dday > 0 ? `공고 마감까지 ${dday}일 남았어요` : dday === 0 ? "오늘 공고가 마감돼요" : "공고는 끝났지만 아직 보호소에서 가족을 기다리고 있어요"}
                        </strong>
                    </div>
                </section>

                {/* ===== 보호소 위치 ===== */}
                <section className="AnimalDetail-shelter">
                    <div className="AnimalDetail-shelter-text">
                        <h2>보호소 위치</h2>
                        {/* TODO: 보호소세부 페이지 데이터 연결 후 보호소 번호로 이동 */}
                        <Link to={`/shelter/${animal.careRegNo}`}>{animal.careNm} ›</Link>
                        <div>
                            <p>{animal.careAddr}</p>
                            <p>{animal.careTel}</p>
                            {/* TODO: 운영시간은 동물보호센터 정보 API 연결 후 */}
                        </div>
                        <div className="AnimalDetail-shelter-buttons">
                            <a href={`tel:${animal.careTel}`} className="call">
                                <img src={baseUrl("/img/icons/animal/phone.svg")} alt="" />
                                전화걸기
                            </a>
                            <a href={routeUrl} target="_blank" rel="noopener noreferrer">길찾기</a>
                        </div>
                    </div>
                    {/* 카카오맵: 이 아이가 있는 보호소 (공고 데이터에는 좌표가 없어서 주소로 찾음) */}
                    <KakaoMap className="AnimalDetail-map" address={animal.careAddr} addressLabel={animal.careNm} placeholder="보호소 위치" />
                </section>
            </div>

            {/* ===== 이전글 / 다음글 (마지막으로 본 목록 순서) ===== */}
            <nav className="AnimalDetail-move" aria-label="다른 동물">
                {prev ? (
                    <Link to={`/animal/${prev.desertionNo}`}>
                        <span>‹</span>
                        <div>
                            <p>이전글</p>
                            <b>{breedText(prev)} · {ageText(prev.age)}</b>
                        </div>
                    </Link>
                ) : (
                    <div className="empty"></div>
                )}
                {next ? (
                    <Link to={`/animal/${next.desertionNo}`} className="next">
                        <div>
                            <p>다음글</p>
                            <b>{breedText(next)} · {ageText(next.age)}</b>
                        </div>
                        <span>›</span>
                    </Link>
                ) : (
                    <div className="empty"></div>
                )}
            </nav>
        </div>
    )
}

export default AnimalDetail
