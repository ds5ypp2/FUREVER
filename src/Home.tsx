import "./css/componeent/Home.css"

function Home() {
    return (
        <div className="Home">
            <main>
                <section>
                    <p>유기동물 입양</p>
                    <h1>사랑스러운 <br/> 가족을 기다려요</h1>
                    <p>전국 보호소의 아이들을 한곳에서 찾고, <br/> 입양 후 굼금한 건 AI에게 물어보세요.</p>
                    <button>♥ 동물찾아보기</button>
                </section>
                <div className="Home-login">
                    <h2>로그인</h2>
                    <div>
                        <p>아이디</p>
                        <input type="text" placeholder="아이디" />
                    </div>
                    <div>
                        <p>비밀번호</p>
                        <input type="password" placeholder="비밀번호" />
                    </div>
                    <button>로그인</button>
                    <p>아이디 찾기 | 비밀번호 찾기 | <a href="/signup">회원가입</a></p>
                </div>
            </main>
            <div>
                <h4>이런 아이는 어때요?</h4>
                <h6>선호한 동물을 바탕으로 추천해요, 선호 기록이 없으면 공고 마감이 가까운 순서에요</h6>
                <nav>
                    <figure>
                        <img/>
                        <figcaption>강아지</figcaption>
                    </figure>
                </nav>
            </div>
            <div>
                <h4>종별 바로가기</h4>
                <h6>원하는 종류의 동물을 쉽게 찾아볼 수 있어요</h6>
                <nav>
                    <figure>
                        <img/>
                        <figcaption>강아지</figcaption>
                        <p>사람을 잘따르고 산책이 필요해요.</p>
                    </figure>
                    <figure>
                        <img/>
                        <figcaption>고양이</figcaption>
                        <p>독립적이고 실내생활이 적합해요.</p>
                    </figure>
                    <figure>
                        <img/>
                        <figcaption>기타</figcaption>
                        <p>더보기</p>
                    </figure>
                </nav>
            </div>
            <div>
                <h4>최근 실종정보</h4>
                <h6>비슷한 아이를 보신다면 연락주세요</h6>
            </div>
        </div>
    )
}

export default Home