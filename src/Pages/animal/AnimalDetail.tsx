import { Link } from "react-router"
import "../../css/Pages/animal/AnimalDetail.css"

/* 동물 세부정보 예시 (추후 공고 데이터로 채울 예정) */
const animal = {
    species: "강아지",
    dday: 3,
    breed: "[품종]",
    summary: "[나이]살 · [성별] · [체중]kg · [털색]",
    feature: "[특징 · 예) 사람을 좋아하고 산책할 때 얌전해요]",
}

/* 정보 표 (2열) */
const infoList = [
    { name: "품종", value: "[품종]" },
    { name: "나이", value: "[나이]살 (추정)" },
    { name: "성별", value: "[성별] · 중성화 [O/X]" },
    { name: "건강상태", value: "[건강상태 · 예) 접종 완료]" },
    { name: "체중", value: "[체중]kg" },
    { name: "털색", value: "[털색]" },
]

/* 성격 태그 예시 */
const tags = ["[성격 태그]", "[성격 태그]"]

/* 구조된 곳 · 공고 정보 예시 */
const notice = {
    place: "[구조 위치 · 시군구 동]",
    date: "[구조일 YYYY.MM.DD]",
    number: "[시도-시군구-YYYY-NNNNN]",
    period: "[YYYY.MM.DD] ~ [YYYY.MM.DD]",
    progress: 78,               /* 공고 기간이 지난 비율(%) */
}

/* 보호소 정보 예시 */
const shelter = {
    name: "[보호소명]",
    address: "[주소]",
    phone: "[전화번호]",
    time: "운영 [영업시간] · [영업일]",
}

function AnimalDetail() {
    /* TODO: useParams의 id로 공고 데이터 불러오기 */
    return (
        <div className="AnimalDetail">
            {/* ===== 경로 표시 ===== */}
            <nav className="AnimalDetail-path" aria-label="현재 위치">
                <Link to="/animal">동물찾기</Link>
                <span>›</span>
                <strong>{animal.breed}</strong>
            </nav>

            <div className="AnimalDetail-top">
                {/* ===== 사진 ===== */}
                <section className="AnimalDetail-photo">
                    {/* 사진 자리: 공고의 동물 사진 (TODO: 여러 장 슬라이드는 추후) */}
                    <div className="AnimalDetail-photo-main">
                        <p>[동물 사진 1 / N]</p>
                        <span>{animal.species}</span>
                    </div>
                    {/* 사진 자리: 작은 사진 목록 (TODO: 누르면 큰 사진 바뀌게, 사진 개수만큼 표시) */}
                    <div className="AnimalDetail-photo-thumbs">
                        <button className="active" aria-label="사진 보기">[사진]</button>
                    </div>
                </section>

                {/* ===== 기본 정보 ===== */}
                <section className="AnimalDetail-info">
                    <div className="AnimalDetail-badges">
                        <span className="AnimalDetail-state">아직 입양되지 않았어요</span>
                        {/* 마감 3일 이하는 분홍색으로 강조 */}
                        <span className={animal.dday <= 3 ? "AnimalDetail-dday urgent" : "AnimalDetail-dday"}>
                            공고 마감 D-{animal.dday}
                        </span>
                    </div>
                    <div className="AnimalDetail-name">
                        <div>
                            <h1>{animal.breed}</h1>
                            <p>{animal.summary}</p>
                        </div>
                        <div className="AnimalDetail-name-buttons">
                            {/* TODO: 선호(찜) 기능 */}
                            <button className="like" aria-label="선호">
                                <img src="/img/icons/heart-outline.svg" alt="" />
                            </button>
                            {/* TODO: 공유 기능 (링크 복사 등) */}
                            <button aria-label="공유">
                                <img src="/img/icons/animal/share.svg" alt="" />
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
                    <div className="AnimalDetail-feature">
                        <b>특징</b>
                        <p>{animal.feature}</p>
                        <div>
                            {tags.map((tag, index) => (
                                <span key={index}>{tag}</span>
                            ))}
                        </div>
                    </div>
                    <div className="AnimalDetail-guide">
                        <img src="/img/icons/animal/notice.svg" alt="" />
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
                            <img src="/img/icons/animal/rescue-pin.svg" alt="" />
                        </span>
                        <div>
                            <b>{notice.place}</b>
                            <p>{notice.date}</p>
                        </div>
                    </div>
                    <div className="AnimalDetail-notice">
                        <h3>공고 정보</h3>
                        <p><span>공고번호</span><b>{notice.number}</b></p>
                        <p><span>공고기간</span><b>{notice.period}</b></p>
                        {/* TODO: 공고 기간으로 진행 막대 비율 계산 */}
                        <div className="AnimalDetail-notice-bar">
                            <div style={{ width: `${notice.progress}%` }}></div>
                        </div>
                        <strong>공고 마감까지 {animal.dday}일 남았어요</strong>
                    </div>
                </section>

                {/* ===== 보호소 위치 ===== */}
                <section className="AnimalDetail-shelter">
                    <div className="AnimalDetail-shelter-text">
                        <h2>보호소 위치</h2>
                        {/* TODO: id는 데이터 연결 후 */}
                        <Link to="/shelter/1">{shelter.name} ›</Link>
                        <div>
                            <p>{shelter.address}</p>
                            <p>{shelter.phone}</p>
                            <p>{shelter.time}</p>
                        </div>
                        <div className="AnimalDetail-shelter-buttons">
                            {/* TODO: tel: 링크 연결 */}
                            <a href="#" className="call">
                                <img src="/img/icons/animal/phone.svg" alt="" />
                                전화걸기
                            </a>
                            {/* TODO: 카카오맵 길찾기 새 창으로 열기 */}
                            <a href="#">길찾기</a>
                        </div>
                    </div>
                    {/* 사진 자리: 카카오맵 보호소 위치 지도 */}
                    <div className="AnimalDetail-map">
                        <p>[카카오맵 · 보호소 위치]</p>
                    </div>
                </section>
            </div>

            {/* ===== 이전글 / 다음글 ===== */}
            {/* TODO: 이전·다음 공고 데이터 연결 후 링크 id 변경 */}
            <nav className="AnimalDetail-move" aria-label="다른 동물">
                <Link to="/animal/1">
                    <span>‹</span>
                    <div>
                        <p>이전글</p>
                        <b>[품종] · [나이]살</b>
                    </div>
                </Link>
                <Link to="/animal/1" className="next">
                    <div>
                        <p>다음글</p>
                        <b>[품종] · [나이]살</b>
                    </div>
                    <span>›</span>
                </Link>
            </nav>
        </div>
    )
}

export default AnimalDetail
