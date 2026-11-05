import { useEffect, useState } from "react"
import { Link } from "react-router"
import AnimalCard from "./components/AnimalCard"
import LostCard from "./components/LostCard"
import DataState from "./components/DataState"
import { countAnimals, fetchAnimals, type AnimalList } from "./api/animal"
import { ddayOf, toCard, upkindCode } from "./utils/animal"
import "./css/componeent/Home.css"

/* 추천에 보여줄 동물 수 (4열 1줄) */
const RECOMMEND_SIZE = 4

/* 실종 정보 예시 1개 (추후 실종 데이터로 목록을 만들 예정) */
const lost = {
    species: "강아지",
    title: "[품종] · [털색]",
    info: "[실종 위치 시군구] · [실종일]",
}

const speciesList = [
    { name: "강아지", icon: "/img/icons/paw-dog.svg", color: "pink", desc: "사람을 잘 따르고 산책이 필요해요" },
    { name: "고양이", icon: "/img/icons/paw-cat.svg", color: "green", desc: "독립적이고 실내 생활에 잘 맞아요" },
    { name: "기타", icon: "/img/icons/paw-etc.svg", color: "gray", desc: "토끼, 기니피그 등 소동물" },
]

function Home() {
    /* 최근 공고 데이터 (불러오는 중이면 null) */
    const [list, setList] = useState<AnimalList | null>(null)
    const [error, setError] = useState(false)

    useEffect(() => {
        fetchAnimals({ numOfRows: 100 })
            .then(setList)
            .catch(() => setError(true))
    }, [])

    /* 종별 바로가기의 [N]마리 (종마다 마릿수만 불러옴) */
    const [speciesCount, setSpeciesCount] = useState<Record<string, number>>({})

    useEffect(() => {
        speciesList.forEach((species) => {
            countAnimals({ upkind: upkindCode[species.name] })
                .then((count) => setSpeciesCount((prev) => ({ ...prev, [species.name]: count })))
                .catch(() => {})        // 실패하면 마릿수만 안 보이게 둠
        })
    }, [])

    /* 이런 아이는 어때요?: 선호 기록이 없으므로 공고 마감이 가까운 순서 */
    /* TODO: 로그인 기능 생성 후 선호한 동물(종·품종)을 바탕으로 추천 */
    /* (공고가 끝난 아이는 빼고, 마감이 남은 아이 중 가까운 순) */
    const recommends = list
        ? list.items
            .filter((item) => ddayOf(item.noticeEdt) >= 0)
            .sort((a, b) => a.noticeEdt.localeCompare(b.noticeEdt))
            .slice(0, RECOMMEND_SIZE)
        : []

    return (
        <div className="Home">
            <main>
                <section className="Home-hero">
                    <div className="Home-hero-text">
                        <p>유기견·유기묘</p>
                        <h1>사랑스러운 <br/> <span>가족을 기다려요 <img src="/img/icons/heart-title.svg" alt="" /></span></h1>
                        <p>
                            전국 보호소의 아이들을 한곳에서 찾고, <br/> 입양 후 궁금한 건 AI에게 물어보세요.
                            {/* 공고 데이터의 전체 마릿수 (불러온 뒤에 보임) */}
                            {list && <><br/> 지금 <b>{list.totalCount.toLocaleString()}마리</b>가 가족을 기다리고 있어요.</>}
                        </p>
                        <Link to="/animal">
                            <img src="/img/icons/heart-button.svg" alt="" />
                            동물 찾아보기
                        </Link>
                    </div>
                    {/* 사진 자리: 강아지와 고양이가 함께 있는 대표 사진 */}
                    <div className="Home-hero-photo">
                        <p>[대표 사진 · 강아지와 고양이]</p>
                    </div>
                </section>
                <div className="Home-login">
                    <h2>로그인</h2>
                    <label>
                        <p>아이디</p>
                        <input type="text" placeholder="아이디" />
                    </label>
                    <label>
                        <p>비밀번호</p>
                        <input type="password" placeholder="비밀번호" />
                    </label>
                    <button>로그인</button>
                    {/* TODO: 로그인 입력칸을 <form>으로 묶어 Enter 키로 로그인·브라우저 비밀번호 저장 가능하게 (로그인 기능 생성 시) */}
                    {/* 아이디·비밀번호 찾기는 한 링크로 (찾기 페이지는 아이디 탭이 기본) */}
                    <p className="Home-login-links">
                        <Link to="/find">아이디·비밀번호 찾기</Link>
                        <span>|</span>
                        <Link to="/sign?tab=signup">회원가입</Link>
                    </p>
                    <p className="Home-login-note">로그인하면 내 반려동물 건강 요약과 근처 병원 정보를 바로 볼 수 있어요.</p>
                </div>
            </main>

            <section className="Home-section">
                <div className="Home-section-head">
                    <div>
                        <h2>이런 아이는 어때요?</h2>
                        <p>선호한 동물을 바탕으로 추천해요 · 선호 기록이 없으면 공고 마감이 가까운 순서예요</p>
                    </div>
                    <Link to="/animal">전체 보기</Link>
                </div>
                <div className="Home-recommend">
                    {error ? (
                        <DataState type="error" />
                    ) : !list ? (
                        <DataState type="loading" />
                    ) : recommends.length === 0 ? (
                        <DataState type="empty" message="지금 공고 중인 아이가 없어요" />
                    ) : (
                        recommends.map((item) => <AnimalCard key={item.desertionNo} {...toCard(item)} />)
                    )}
                </div>
            </section>

            <section className="Home-section">
                <div className="Home-section-head">
                    <div>
                        <h2>종별 바로가기</h2>
                        <p>원하는 종류의 동물을 쉽게 찾아볼 수 있어요</p>
                    </div>
                </div>
                <div className="Home-species">
                    {speciesList.map((species) => (
                        /* 누르면 동물찾기에서 그 종이 골라진 채로 열림 */
                        <Link to={`/animal?species=${species.name}`} className="Home-species-card" key={species.name}>
                            <div className={`Home-species-icon ${species.color}`}>
                                <img src={species.icon} alt="" />
                            </div>
                            <div className="Home-species-text">
                                <h3>
                                    {species.name}{" "}
                                    <span>{speciesCount[species.name] !== undefined ? `${speciesCount[species.name].toLocaleString()}마리` : "…"}</span>
                                </h3>
                                <p>{species.desc}</p>
                                <strong>{species.name} 보러 가기 →</strong>
                            </div>
                        </Link>
                    ))}
                </div>
            </section>

            <section className="Home-section">
                <div className="Home-section-head">
                    <div>
                        <h2>최근 실종정보</h2>
                        <p>비슷한 아이를 보셨다면 연락해 주세요</p>
                    </div>
                    <Link to="/lost">실종정보 더 보기</Link>
                </div>
                <div className="Home-lost">
                    <LostCard species={lost.species} title={lost.title} info={lost.info} />
                </div>
            </section>
        </div>
    )
}

export default Home
