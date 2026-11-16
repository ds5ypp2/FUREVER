import { useEffect, useState, type FormEvent, type ReactNode } from "react"
import { Link } from "react-router"
import DataState from "../../components/DataState"
import { ApiError } from "../../api/auth"
import {
    addPet, addRecord, deletePet, deleteRecord, getPets, getRecords, updatePet, updatePetStatus,
    type Pet, type PetForm, type PetRecord, type PetStatus, type RecordForm, type RecordType,
} from "../../api/pets"
import { LOST_MESSAGE, dateDot, daysUntil, petInfoText, planText, withJosa } from "../../utils/pet"
import { shrinkImage } from "../../utils/image"
import { baseUrl } from "../../utils/baseUrl"
import "../../css/Pages/mypage/MypageAccount.css"
import "../../css/Pages/mypage/MypagePets.css"

/* 마이페이지 반려동물 (/mypage 의 첫 상자) — 여러 마리 등록 가능, 이름 칩으로 골라 봄
   - 추가·수정: 사진, 이름, 종, 생일, 성별, 특징(품종·털색도 여기에), 현재상태, 입양일
   - 현재상태: 입양 예정 / 함께하는 중 ("사망" 대신 삭제 버튼, 사용자 결정 2026-11-05)
   - 기록: 접종 · 병원 방문 · 체중 · 메모 (추가 · 삭제) */

const errorText = (error: unknown, fallback: string) => (error instanceof ApiError ? error.message : fallback)

/* 기록 칩 + 표의 열 (마지막 칸은 삭제 버튼) */
const recordTypes: { type: RecordType, name: string, columns: string[] }[] = [
    { type: "vaccine", name: "접종", columns: ["날짜", "접종명", "병원", "다음 예정일"] },
    { type: "visit", name: "병원 방문", columns: ["날짜", "병원", "진료 내용"] },
    { type: "weight", name: "체중", columns: ["날짜", "체중", "변화"] },
    { type: "memo", name: "메모", columns: ["날짜", "내용"] },
]

const statusList: { key: PetStatus, name: (pet: Pet) => string }[] = [
    { key: "plan", name: (pet) => (pet.status === "plan" ? planText(pet) : "입양 예정") },   // D-N 은 입양 예정일 때만
    { key: "together", name: () => "함께하는 중" },
]

/* AI 건강 요약 예시 (TODO: AI 연결 후 기록을 바탕으로 만든 요약으로 교체) */
const aiSummary = "체중은 최근 3개월 동안 안정적이에요. 다음 종합백신 접종이 [N]일 남았어요. 지난 진료에서 피부 관련 메모가 있어 2주 뒤 다시 확인해 보세요."

function MypagePets() {
    /* ===== 내 반려동물 목록 (불러오는 중이면 null) ===== */
    const [pets, setPets] = useState<Pet[] | null>(null)
    const [error, setError] = useState(false)
    const [selectedId, setSelectedId] = useState<number | null>(null)
    /* 보기 / 추가 양식 / 수정 양식 */
    const [mode, setMode] = useState<"view" | "add" | "edit">("view")

    useEffect(() => {
        getPets().then(setPets).catch(() => setError(true))
    }, [])

    const selected = pets?.find((pet) => pet.id === selectedId) ?? pets?.[0]

    /* 현재상태 칩: 화면을 먼저 바꾸고 저장 (실패하면 되돌림) */
    const changeStatus = (pet: Pet, status: PetStatus) => {
        if (pet.status === status) return
        const before = pets
        setPets((list) => list?.map((item) => (item.id === pet.id ? { ...item, status } : item)) ?? list)
        updatePetStatus(pet.id, status).catch((err) => {
            setPets(before)
            alert(errorText(err, "현재상태를 저장하지 못했어요"))
        })
    }

    /* 삭제: 확인 창 → 삭제 (기록·사진도 함께) */
    const removePet = async (pet: Pet) => {
        if (!confirm(`"${pet.name}"을(를) 삭제할까요?\n기록과 사진도 함께 지워지고 되돌릴 수 없어요.`)) return
        try {
            await deletePet(pet.id)
            setPets((list) => list?.filter((item) => item.id !== pet.id) ?? list)
            setSelectedId(null)
        } catch (err) {
            alert(errorText(err, "삭제하지 못했어요"))
        }
    }

    /* 추가·수정 양식에서 저장하면 */
    const saved = (pet: Pet) => {
        setPets((list) => {
            const others = (list ?? []).filter((item) => item.id !== pet.id)
            return mode === "add" ? [...others, pet] : (list ?? []).map((item) => (item.id === pet.id ? { ...pet, lost: item.lost } : item))
        })
        setSelectedId(pet.id)
        setMode("view")
    }

    return (
        <section className="Mypage-box Mypage-pet">
            <div className="Mypage-pet-head">
                <h1>반려동물</h1>
                {mode === "view" && pets && (
                    <button type="button" className="Mypage-line-button" onClick={() => setMode("add")}>+ 반려동물 추가</button>
                )}
            </div>

            {error ? (
                <DataState type="error" />
            ) : !pets ? (
                <DataState type="loading" message="반려동물을 불러오고 있어요…" />
            ) : mode !== "view" ? (
                <PetEditor
                    key={mode === "edit" ? selected?.id : "new"}
                    pet={mode === "edit" ? selected : undefined}
                    onSaved={saved}
                    onCancel={() => setMode("view")}
                />
            ) : !selected ? (
                <DataState type="empty" message="아직 등록한 반려동물이 없어요. + 반려동물 추가를 눌러 등록해 주세요" />
            ) : (
                <>
                    {/* 두 마리 이상이면 이름 밑줄 탭으로 고름 (메인 로그인 화면과 같은 모양, 사용자 요청 2026-11-06) */}
                    {pets.length > 1 && (
                        <div className="Pet-names" role="tablist">
                            {pets.map((pet) => (
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={pet.id === selected.id}
                                    key={pet.id}
                                    className={pet.id === selected.id ? "active" : ""}
                                    title={pet.name}
                                    onClick={() => setSelectedId(pet.id)}
                                >
                                    {pet.name}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* 실종 등록(찾는 중)이 있으면 안내 (사용자 문구) */}
                    {selected.lost && (
                        <p className="Pet-lost">
                            <b>{withJosa(selected.name, "이", "가")} {LOST_MESSAGE}</b>
                            <Link to="/lost?tab=register">실종 등록 보기 →</Link>
                        </p>
                    )}

                    <div className="Mypage-pet-card">
                        {/* 사진 (없으면 자리 표시) */}
                        <div className="Mypage-pet-photo">
                            {selected.photo ? <img src={selected.photo} alt={`${selected.name} 사진`} /> : <p>[반려동물 사진]</p>}
                        </div>
                        <div className="Mypage-pet-info">
                            <div className="Mypage-pet-name">
                                <strong>{selected.name}</strong>
                                <p>{petInfoText(selected)}</p>
                                {selected.feature && <p>{selected.feature}</p>}
                            </div>
                            <div className="Mypage-pet-status">
                                <p>현재상태</p>
                                <div role="radiogroup">
                                    {statusList.map((item) => (
                                        <button
                                            type="button"
                                            role="radio"
                                            aria-checked={selected.status === item.key}
                                            key={item.key}
                                            className={selected.status === item.key ? `${item.key} active` : item.key}
                                            onClick={() => changeStatus(selected, item.key)}
                                        >
                                            {item.name(selected)}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            {/* 수정 · 삭제 */}
                            <div className="Pet-actions">
                                <button type="button" onClick={() => setMode("edit")}>정보 수정</button>
                                <button type="button" className="delete" onClick={() => removePet(selected)}>삭제</button>
                            </div>
                        </div>
                        <div className="Mypage-pet-ai">
                            <b><img src={baseUrl("/img/icons/mypage/sparkle.svg")} alt="" />AI 건강상태 요약</b>
                            {/* TODO: AI 요약은 AI 연결 후 기록을 바탕으로 생성 */}
                            <p>{aiSummary}</p>
                            <span>기록란을 바탕으로 만든 요약이에요 · 수의사 진료를 대체하지 않아요</span>
                            <Link to="/ai">AI에게 더 묻기 →</Link>
                        </div>
                    </div>

                    <PetRecords key={selected.id} pet={selected} />
                </>
            )}
        </section>
    )
}

/* ===== 반려동물 추가·수정 양식 ===== */
function PetEditor({ pet, onSaved, onCancel }: { pet?: Pet, onSaved: (pet: Pet) => void, onCancel: () => void }) {
    const [form, setForm] = useState<PetForm>({
        name: pet?.name ?? "",
        species: pet?.species ?? "강아지",
        breed: pet?.breed ?? "",
        birthDate: pet?.birthDate ?? "",
        sex: pet?.sex ?? "U",
        color: pet?.color ?? "",
        feature: pet?.feature ?? "",
        adoptDate: pet?.adoptDate ?? "",
        status: pet?.status ?? "together",
    })
    /* 사진: 새로 고른 파일 / 지금 사진을 지울지 */
    const [photo, setPhoto] = useState<File | null>(null)
    const [removePhoto, setRemovePhoto] = useState(false)
    const [preview, setPreview] = useState<string | null>(null)
    const [error, setError] = useState<ApiError | null>(null)
    const [sending, setSending] = useState(false)

    /* 고른 사진 미리보기 주소는 다른 사진을 고르거나 양식을 닫으면 지움 (브라우저 메모리 정리) */
    useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

    const set = <K extends keyof PetForm>(key: K, value: PetForm[K]) => setForm((current) => ({ ...current, [key]: value }))

    /* 사진 고르기: 올리기 전에 줄임 (긴 쪽 1280px, utils/image.ts) → 줄인 뒤 5MB를 넘으면 안내 */
    const pickPhoto = async (picked: File | undefined) => {
        if (!picked) return
        const file = await shrinkImage(picked)
        if (file.size > 5 * 1024 * 1024) return setError(new ApiError("사진은 5MB까지 올릴 수 있어요", 400, "photo"))
        setError(null)
        setPhoto(file)
        setPreview(URL.createObjectURL(file))
        setRemovePhoto(false)
    }

    const clearPhoto = () => {
        setPhoto(null)
        setPreview(null)
        setRemovePhoto(true)
    }

    const submit = async (e: FormEvent) => {
        e.preventDefault()
        if (!form.name.trim()) return setError(new ApiError("이름을 입력해 주세요", 400, "name"))
        setError(null)
        setSending(true)
        try {
            onSaved(pet ? await updatePet(pet.id, form, photo, removePhoto) : await addPet(form, photo))
        } catch (err) {
            setError(err instanceof ApiError ? err : new ApiError("저장하지 못했어요", 0))
            setSending(false)
        }
    }

    const shownPhoto = preview ?? (removePhoto ? null : pet?.photo ?? null)
    const fieldError = (field: string) => (error?.field === field ? error.message : undefined)

    return (
        <form className="Pet-form" onSubmit={submit}>
            <h2>{pet ? `${pet.name} 정보 수정` : "반려동물 추가"}</h2>

            {/* 사진 */}
            <div className="Pet-form-photo">
                <div className="Mypage-pet-photo">
                    {shownPhoto ? <img src={shownPhoto} alt="반려동물 사진 미리보기" /> : <p>[반려동물 사진]</p>}
                </div>
                <div className="Pet-form-photo-buttons">
                    <label className="Mypage-line-button">
                        사진 고르기
                        <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => pickPhoto(e.target.files?.[0])} />
                    </label>
                    {shownPhoto && <button type="button" className="Pet-form-photo-clear" onClick={clearPhoto}>사진 지우기</button>}
                    <span className={fieldError("photo") ? "error" : ""}>{fieldError("photo") ?? "jpg · png · webp · 큰 사진은 자동으로 줄여서 올려요"}</span>
                </div>
            </div>

            <div className="Pet-form-grid">
                <label className="Account-field">
                    <p>이름 *</p>
                    <input type="text" maxLength={20} className={fieldError("name") ? "error" : ""} value={form.name} onChange={(e) => set("name", e.target.value)} />
                    {fieldError("name") && <span className="error">{fieldError("name")}</span>}
                </label>
                <div className="Account-field">
                    <p>종 *</p>
                    <div className="Account-region">
                        <select value={form.species} onChange={(e) => set("species", e.target.value as PetForm["species"])}>
                            <option>강아지</option>
                            <option>고양이</option>
                            <option>기타</option>
                        </select>
                    </div>
                </div>
                <div className="Account-field">
                    <p>성별</p>
                    <div className="Account-region">
                        <select value={form.sex} onChange={(e) => set("sex", e.target.value as PetForm["sex"])}>
                            <option value="U">모름</option>
                            <option value="M">수컷</option>
                            <option value="F">암컷</option>
                        </select>
                    </div>
                </div>
                <label className="Account-field">
                    <p>생일</p>
                    <input type="date" value={form.birthDate ?? ""} onChange={(e) => set("birthDate", e.target.value)} />
                    <span>모르면 비워 두세요 (나이 계산에 써요)</span>
                </label>
                <label className="Account-field Pet-form-wide">
                    <p>특징</p>
                    <input type="text" maxLength={200} placeholder="예) 푸들, 흰색, 빨간 목줄, 왼쪽 귀 접힘" value={form.feature ?? ""} onChange={(e) => set("feature", e.target.value)} />
                    <span>품종·털색도 여기에 적어 주세요 · 실종 등록할 때 그대로 채워져요</span>
                </label>
                <div className="Account-field">
                    <p>현재상태</p>
                    <div className="Account-region">
                        <select value={form.status} onChange={(e) => set("status", e.target.value as PetStatus)}>
                            <option value="together">함께하는 중</option>
                            <option value="plan">입양 예정</option>
                        </select>
                    </div>
                </div>
                <label className="Account-field">
                    <p>{form.status === "plan" ? "입양 예정일" : "입양일"}</p>
                    <input type="date" value={form.adoptDate ?? ""} onChange={(e) => set("adoptDate", e.target.value)} />
                    <span>{form.status === "plan" ? "입양까지 D-N 으로 보여요" : "함께한 날을 세는 데 써요"}</span>
                </label>
            </div>

            {error && !["name", "photo"].includes(error.field ?? "") && <p className="Account-notice error">{error.message}</p>}
            <div className="Pet-form-buttons">
                <button type="submit" className="Account-submit" disabled={sending}>{sending ? "저장하는 중…" : "저장하기"}</button>
                <button type="button" className="Mypage-line-button" onClick={onCancel}>취소</button>
            </div>
        </form>
    )
}

/* ===== 기록 (접종 · 병원 방문 · 체중 · 메모) ===== */
function PetRecords({ pet }: { pet: Pet }) {
    const [records, setRecords] = useState<PetRecord[] | null>(null)
    const [error, setError] = useState(false)
    const [type, setType] = useState<RecordType>("vaccine")
    const [adding, setAdding] = useState(false)

    useEffect(() => {
        getRecords(pet.id).then(setRecords).catch(() => setError(true))
    }, [pet.id])

    const current = recordTypes.find((item) => item.type === type) ?? recordTypes[0]
    const list = (records ?? []).filter((record) => record.type === type)

    const remove = async (record: PetRecord) => {
        if (!confirm(`${dateDot(record.date)} 기록을 삭제할까요?`)) return
        try {
            await deleteRecord(pet.id, record.id)
            setRecords((all) => all?.filter((item) => item.id !== record.id) ?? all)
        } catch (err) {
            alert(errorText(err, "삭제하지 못했어요"))
        }
    }

    /* 칸 내용 (체중 변화는 바로 앞(더 이전) 체중과 비교) */
    const cells = (record: PetRecord, index: number): ReactNode[] => {
        if (record.type === "vaccine") {
            const left = record.nextDate ? daysUntil(record.nextDate) : null
            return [
                dateDot(record.date),
                <b key="title">{record.title}</b>,
                record.hospital ?? "-",
                record.nextDate ? <span key="next">{dateDot(record.nextDate)}{left !== null && left >= 0 ? ` (D-${left})` : ""}</span> : "-",
            ]
        }
        if (record.type === "visit") return [dateDot(record.date), <b key="hospital">{record.hospital}</b>, record.content ?? "-"]
        if (record.type === "weight") {
            const older = list[index + 1]
            const change = older?.weight != null && record.weight != null ? Math.round((record.weight - older.weight) * 100) / 100 : null
            return [
                dateDot(record.date),
                <b key="weight">{record.weight}kg</b>,
                change === null ? "-" : <span key="change">{change > 0 ? "+" : ""}{change}kg</span>,
            ]
        }
        return [dateDot(record.date), record.content ?? ""]
    }

    return (
        <div className="Mypage-record">
            <div className="Mypage-record-head">
                <div className="Mypage-chips" role="tablist">
                    {recordTypes.map((item) => (
                        <button
                            type="button"
                            role="tab"
                            aria-selected={type === item.type}
                            key={item.type}
                            className={type === item.type ? "active" : ""}
                            onClick={() => { setType(item.type); setAdding(false) }}
                        >
                            {item.name}
                        </button>
                    ))}
                </div>
                {!adding && <button type="button" className="Mypage-line-button" onClick={() => setAdding(true)}>+ 기록 추가</button>}
            </div>

            {adding && (
                <RecordEditor
                    key={type}
                    petId={pet.id}
                    type={type}
                    onSaved={(record) => {
                        setRecords((all) => [record, ...(all ?? [])].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id))
                        setAdding(false)
                    }}
                    onCancel={() => setAdding(false)}
                />
            )}

            {/* 모바일에서 표가 넘치면 이 상자 안에서만 가로 스크롤 */}
            <div className="Mypage-record-scroll">
                <table className="Mypage-record-table">
                    <thead>
                        <tr>
                            {current.columns.map((column) => <th key={column}>{column}</th>)}
                            <th aria-label="삭제" />
                        </tr>
                    </thead>
                    <tbody>
                        {error ? (
                            <tr><td colSpan={current.columns.length + 1} className="Pet-record-empty">기록을 불러오지 못했어요</td></tr>
                        ) : !records ? (
                            <tr><td colSpan={current.columns.length + 1} className="Pet-record-empty">불러오는 중…</td></tr>
                        ) : list.length === 0 ? (
                            <tr><td colSpan={current.columns.length + 1} className="Pet-record-empty">아직 {current.name} 기록이 없어요</td></tr>
                        ) : (
                            list.map((record, index) => (
                                <tr key={record.id}>
                                    {cells(record, index).map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}
                                    <td className="Pet-record-delete">
                                        <button type="button" aria-label="기록 삭제" onClick={() => remove(record)}>삭제</button>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    )
}

/* 오늘 날짜 글자 (내 컴퓨터 시간 기준, 예: 2026-11-05) */
function localToday() {
    const now = new Date()
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

/* 기록 추가 양식 (종류마다 칸이 다름) */
function RecordEditor({ petId, type, onSaved, onCancel }: { petId: number, type: RecordType, onSaved: (record: PetRecord) => void, onCancel: () => void }) {
    const [form, setForm] = useState<RecordForm>(() => ({ type, date: localToday() }))     // 날짜는 오늘로 시작
    const [error, setError] = useState("")
    const [sending, setSending] = useState(false)
    const set = (key: keyof RecordForm, value: string) => setForm((current) => ({ ...current, [key]: value }))

    const submit = async (e: FormEvent) => {
        e.preventDefault()
        setError("")
        setSending(true)
        try {
            onSaved(await addRecord(petId, form))
        } catch (err) {
            setError(errorText(err, "기록을 저장하지 못했어요"))
            setSending(false)
        }
    }

    return (
        <form className="Pet-record-form" onSubmit={submit}>
            <label className="Account-field">
                <p>날짜</p>
                <input type="date" value={form.date} onChange={(e) => set("date", e.target.value)} />
            </label>
            {type === "vaccine" && (
                <>
                    <label className="Account-field">
                        <p>접종명</p>
                        <input type="text" maxLength={60} placeholder="예) 종합백신 5차" value={form.title ?? ""} onChange={(e) => set("title", e.target.value)} />
                    </label>
                    <label className="Account-field">
                        <p>병원</p>
                        <input type="text" maxLength={60} value={form.hospital ?? ""} onChange={(e) => set("hospital", e.target.value)} />
                    </label>
                    <label className="Account-field">
                        <p>다음 예정일</p>
                        <input type="date" value={form.nextDate ?? ""} onChange={(e) => set("nextDate", e.target.value)} />
                    </label>
                </>
            )}
            {type === "visit" && (
                <>
                    <label className="Account-field">
                        <p>병원</p>
                        <input type="text" maxLength={60} value={form.hospital ?? ""} onChange={(e) => set("hospital", e.target.value)} />
                    </label>
                    <label className="Account-field Pet-record-wide">
                        <p>진료 내용</p>
                        <input type="text" maxLength={500} placeholder="예) 피부 발진 진료" value={form.content ?? ""} onChange={(e) => set("content", e.target.value)} />
                    </label>
                </>
            )}
            {type === "weight" && (
                <label className="Account-field">
                    <p>체중 (kg)</p>
                    <input type="number" step="0.01" min="0" inputMode="decimal" placeholder="예) 4.2" value={form.weight ?? ""} onChange={(e) => set("weight", e.target.value)} />
                </label>
            )}
            {type === "memo" && (
                <label className="Account-field Pet-record-wide">
                    <p>내용</p>
                    <input type="text" maxLength={500} value={form.content ?? ""} onChange={(e) => set("content", e.target.value)} />
                </label>
            )}
            <div className="Pet-record-form-buttons">
                <button type="submit" className="Account-submit" disabled={sending}>{sending ? "저장 중…" : "저장"}</button>
                <button type="button" className="Mypage-line-button" onClick={onCancel}>취소</button>
            </div>
            {error && <p className="Account-notice error Pet-record-wide">{error}</p>}
        </form>
    )
}

export default MypagePets
