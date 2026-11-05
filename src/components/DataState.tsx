import "../css/componeent/DataState.css"

/* 데이터 상태 안내 (공통 컴포넌트)
   사용하는 곳: 공공데이터를 불러오는 목록 (Home, Animal, AnimalDetail)
   - loading: 불러오는 중 / empty: 조건에 맞는 데이터 없음 / error: 불러오기 실패
   TODO: 상태별 디자인(그림·문구)은 추가 예정 — 지금은 글자만 보여줌 */
type DataStateProps = {
    type: "loading" | "empty" | "error"
    message?: string
}

const defaultMessage = {
    loading: "아이들을 불러오고 있어요…",
    empty: "조건에 맞는 아이가 없어요",
    error: "정보를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요",
}

function DataState({ type, message }: DataStateProps) {
    return (
        <div className={`DataState ${type}`} role={type === "error" ? "alert" : "status"}>
            <p>{message ?? defaultMessage[type]}</p>
        </div>
    )
}

export default DataState
