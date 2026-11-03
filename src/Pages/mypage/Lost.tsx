import { useState } from "react"
import "../../css/Pages/mypage/Lost.css"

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
    /* 종 필터 선택 상태 (화면 선택용) */
    /* TODO: 실종 데이터 연결 후 선택한 종으로 목록 거르기 */
    const [species, setSpecies] = useState("전체")

    return (
        <div className="Lost">
            <div className="Lost-head">
                <div>
                    <h1>실종정보</h1>
                    <p>가족을 잃어버린 아이들이에요. 비슷한 아이를 보셨다면 연락해 주세요</p>
                </div>
                {/* 아래 실종 등록 폼으로 이동 */}
                <a href="#register">
                    <img src="/img/icons/mypage/lost-plus.svg" alt="" />
                    실종 등록하기
                </a>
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

            <div className="Lost-content">
                {/* ===== 실종 목록 ===== */}
                <div className="Lost-list">
                    {/* TODO: 실종 상세 화면 또는 연락 방법은 추후 결정 */}
                    <article className="Lost-card">
                        {/* 사진 자리: 실종 신고된 동물 사진 */}
                        <div className="Lost-photo">
                            <p>[실종 사진]</p>
                            <span>실종 · {lost.species}</span>
                        </div>
                        <div className="Lost-text">
                            <strong>{lost.title}</strong>
                            <p className="Lost-text-place">
                                <img src="/img/icons/mypage/lost-pin.svg" alt="" />
                                {lost.place}
                            </p>
                            <p>실종일 {lost.date}</p>
                            <p className="Lost-text-feature">{lost.feature}</p>
                        </div>
                    </article>
                </div>

                {/* ===== 실종 등록 폼 ===== */}
                {/* TODO: 실종 등록 기능은 로그인 기능(백엔드) 생성 후 */}
                <form id="register" className="Lost-form" onSubmit={(e) => e.preventDefault()}>
                    <h2>실종 등록</h2>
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
                        <input type="text" placeholder="[지도에서 선택 또는 주소 입력]" />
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
        </div>
    )
}

export default Lost
