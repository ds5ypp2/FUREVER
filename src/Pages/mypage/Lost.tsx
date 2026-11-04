import { useState } from "react"
import { Link, useSearchParams } from "react-router"
import LostCard from "../../components/LostCard"
import "../../css/Pages/mypage/Lost.css"

/* 페이지 탭 (?tab=register 이면 실종등록, 없으면 실종정보) */
const tabs = [
    { key: "info", name: "실종정보", to: "/lost" },
    { key: "register", name: "실종등록", to: "/lost?tab=register" },
]

/* 실종 정보 예시 1개 (추후 실종 데이터로 목록을 만들 예정) */
const lost = {
    species: "강아지",
    title: "[품종] · [털색] · [성별]",
    place: "[실종 위치 시군구 · 동]",
    date: "[10.28]",
    feature: "[특징 · 예) 빨간 목줄, 왼쪽 귀 접힘]",
}

/* 종 필터 칩 */
const speciesList = ["전체", "강아지", "고양이", "기타"]

function Lost() {
    const [searchParams] = useSearchParams()
    const tab = searchParams.get("tab") === "register" ? "register" : "info"

    /* 종 필터 선택 상태 (화면 선택용) */
    /* TODO: 실종 데이터 연결 후 선택한 종으로 목록 거르기 */
    const [species, setSpecies] = useState("전체")

    return (
        <div className="Lost">
            {/* ===== 페이지 탭 (사이트 공통 탭 모양) ===== */}
            <nav className="Lost-tabs">
                {tabs.map((item) => (
                    <Link to={item.to} key={item.key} className={tab === item.key ? "active" : ""}>
                        {item.name}
                    </Link>
                ))}
            </nav>

            {tab === "info" ? (
                <>
                    <div className="Lost-head">
                        <div>
                            <h1>실종정보</h1>
                            <p>가족을 잃어버린 아이들이에요. 비슷한 아이를 보셨다면 연락해 주세요</p>
                        </div>
                    </div>

                    {/* ===== 필터 (항목이 늘어나면 줄바꿈됨) ===== */}
                    <div className="Lost-filter">
                        <div className="Lost-filter-region">
                            지역
                            {/* TODO: 시·도 / 시·군·구 목록은 지역 데이터 연결 후 추가 */}
                            <select aria-label="시·도" defaultValue="전국">
                                <option>전국</option>
                            </select>
                            <select aria-label="시·군·구" defaultValue="">
                                <option value="">[시·군·구]</option>
                            </select>
                        </div>
                        <div className="Lost-filter-species">
                            {speciesList.map((item) => (
                                <button
                                    type="button"
                                    key={item}
                                    className={species === item ? "active" : ""}
                                    onClick={() => setSpecies(item)}
                                >
                                    {item}
                                </button>
                            ))}
                        </div>
                        {/* TODO: 정렬 기능은 실종 데이터 연결 후 작성 */}
                        <label className="Lost-filter-sort">
                            정렬
                            <select>
                                <option>최근 실종일 순</option>
                                <option>가까운 순</option>
                            </select>
                        </label>
                    </div>

                    {/* ===== 실종 목록 ===== */}
                    <div className="Lost-list">
                        {/* TODO: 실종 상세 화면 또는 연락 방법은 추후 결정 */}
                        <LostCard
                            species={lost.species}
                            title={lost.title}
                            place={lost.place}
                            date={lost.date}
                            feature={lost.feature}
                            large
                        />
                    </div>

                    {/* TODO: 실종정보가 한 페이지 개수를 넘으면 페이지 번호로 이동 (데이터 연결 후) */}
                    <nav className="Lost-pages" aria-label="페이지">
                        <button aria-label="이전 페이지">‹</button>
                        <button className="active">1</button>
                        <button>2</button>
                        <button>3</button>
                        <button aria-label="다음 페이지">›</button>
                    </nav>
                </>
            ) : (
                /* ===== 실종등록 탭: 제목 + 실종 등록 폼 (가운데 정렬) ===== */
                <div className="Lost-register">
                    <div className="Lost-head">
                        <div>
                            <h1>실종 등록</h1>
                            <p>사진과 특징을 자세히 적을수록 아이를 빨리 찾을 수 있어요</p>
                        </div>
                    </div>

                    {/* TODO: 실종 등록 기능은 로그인 기능(백엔드) 생성 후 */}
                    <form className="Lost-form" onSubmit={(e) => e.preventDefault()}>
                        <p className="Lost-form-notice">등록은 로그인 후 가능해요</p>

                        {/* TODO: 사진 올리기 기능과 최대 장수는 추후 결정 */}
                        <div className="Lost-form-upload">
                            <img src="/img/icons/mypage/lost-camera.svg" alt="" />
                            <span>사진 올리기 (최대 [N]장)</span>
                        </div>

                        <div className="Lost-form-row">
                            <label className="Lost-form-field">
                                <p>종</p>
                                <select>
                                    <option>강아지</option>
                                    <option>고양이</option>
                                    <option>기타</option>
                                </select>
                            </label>
                            <label className="Lost-form-field">
                                <p>품종</p>
                                {/* TODO: 품종 목록은 공고 데이터 연결 후 추가 */}
                                <select defaultValue="">
                                    <option value="">[품종 선택]</option>
                                </select>
                            </label>
                        </div>

                        <label className="Lost-form-field">
                            <p>실종 위치</p>
                            {/* TODO: 카카오맵에서 위치 선택 기능 추후 작성 */}
                            <input type="text" placeholder="[주소 입력]" />
                        </label>
                        <label className="Lost-form-field">
                            <p>실종일</p>
                            <input type="date" />
                        </label>
                        <label className="Lost-form-field">
                            <p>특징</p>
                            <textarea rows={3} placeholder="털색, 목줄, 이름에 반응하는지 등" />
                        </label>
                        <label className="Lost-form-field">
                            <p>연락처</p>
                            <input type="tel" placeholder="[010-0000-0000]" />
                        </label>

                        <fieldset className="Lost-form-scope">
                            <legend>연락처 공개 범위</legend>
                            <label>
                                <input type="radio" name="scope" />
                                전체 공개
                            </label>
                            <label>
                                <input type="radio" name="scope" defaultChecked />
                                로그인 사용자만
                            </label>
                        </fieldset>

                        <button type="submit" className="Lost-form-submit">등록하기</button>
                    </form>
                </div>
            )}
        </div>
    )
}

export default Lost
