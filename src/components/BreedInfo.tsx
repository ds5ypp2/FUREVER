import "../css/componeent/BreedInfo.css"

/* 품종 설명 (공통 컴포넌트) — 제목 줄 + 2×2 칸 (크기 / 성격 / 털 빠짐 / 운동량)
   사용하는 곳: Shelter(보호소찾기), ShelterDetail(보호소세부), Animal(동물찾기) — 보호소찾기 모양으로 통일 (2026-11-05)
   - kindName: 고른 품종 이름 (없으면 [품종명] 자리 표시)
   TODO: 품종 설명 데이터(JSON) 연결 후 실제 설명으로 변경 (공공 API에 없음, 실제 보호 중인 품종은 54개 정도)
         → 데이터가 생기면 kindCd 를 받아서 아래 예시 값 대신 그 품종의 설명을 보여주면 됨 */
type BreedInfoProps = {
    kindName?: string
}

/* 칸 순서 (항목이 늘어나면 배열에 추가) */
const breedItems = [
    { label: "크기", value: "[크기 · 예) 대형]" },
    { label: "성격", value: "[성격 · 예) 온순하고 사람을 좋아함]" },
    { label: "털 빠짐", value: "[털 빠짐 · 예) 많음]" },
    { label: "운동량", value: "[운동량 · 예) 하루 1시간 이상]" },
]

function BreedInfo({ kindName }: BreedInfoProps) {
    return (
        /* 품종을 선택하면 크기·성격·털 빠짐·운동량을 2×2 칸으로 보여줌 */
        <div className="BreedInfo">
            <div className="BreedInfo-head">
                <span>품종 설명</span>
                <strong>{kindName ?? "[품종명]"}</strong>
            </div>
            <dl className="BreedInfo-grid">
                {breedItems.map((item) => (
                    <div key={item.label}>
                        <dt>{item.label}</dt>
                        <dd>{item.value}</dd>
                    </div>
                ))}
            </dl>
        </div>
    )
}

export default BreedInfo
