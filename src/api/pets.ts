import { send } from "./auth"
import { baseUrl } from "../utils/baseUrl"

/* 반려동물 · 기록 API (서버 server/routes/pets.js, 모두 로그인 필요) */

export type PetStatus = "plan" | "together"          // 입양 예정 / 함께하는 중 ("사망"은 빼고 삭제 버튼으로, 사용자 결정)
export type PetSex = "M" | "F" | "U"

export type Pet = {
    id: number
    name: string
    species: "강아지" | "고양이" | "기타"
    breed: string | null
    birthDate: string | null        // YYYY-MM-DD
    sex: PetSex
    color: string | null            // 털색
    feature: string | null          // 특징 (실종 등록에 씀)
    adoptDate: string | null        // 입양일 (입양 예정이면 입양 예정일)
    status: PetStatus
    photo: string | null            // /api/uploads/파일이름
    lost?: boolean                  // 찾는 중인 실종 등록이 있으면 true (목록에서만 옴)
}

/* 추가·수정 양식 (사진은 따로)
   품종·털색 칸은 화면에서 뺌 (특징에 직접 입력, 사용자 결정 2026-11-05) — DB 칸은 남아 있고 예전 값은 그대로 보냄 */
export type PetForm = Omit<Pet, "id" | "photo" | "lost">

export type RecordType = "vaccine" | "visit" | "weight" | "memo"

export type PetRecord = {
    id: number
    type: RecordType
    date: string
    title: string | null            // 접종명
    hospital: string | null         // 병원
    content: string | null          // 진료 내용 · 메모
    weight: number | null           // kg
    nextDate: string | null         // 다음 예정일 (접종)
}

export type RecordForm = Partial<Omit<PetRecord, "id" | "weight">> & { type: RecordType, date: string, weight?: string }

/* 양식 → FormData (사진: File 이면 새 사진, removePhoto 면 사진 삭제) */
function toFormData(form: PetForm, photo?: File | null, removePhoto = false) {
    const data = new FormData()
    Object.entries(form).forEach(([key, value]) => data.append(key, value ?? ""))
    if (photo) data.append("photo", photo)
    if (removePhoto) data.append("removePhoto", "1")
    return data
}

/* 서버가 주는 사진 주소(/api/uploads/…) 앞에 배포 폴더를 붙임 (배포 후 /FUREVER/api/uploads/…) */
const withPhoto = (pet: Pet): Pet => ({ ...pet, photo: pet.photo && baseUrl(pet.photo) })

export const getPets = () => send<Pet[]>("/api/pets").then((pets) => pets.map(withPhoto))
export const addPet = (form: PetForm, photo?: File | null) => send<Pet>("/api/pets", "POST", toFormData(form, photo)).then(withPhoto)
export const updatePet = (id: number, form: PetForm, photo?: File | null, removePhoto = false) =>
    send<Pet>(`/api/pets/${id}`, "PUT", toFormData(form, photo, removePhoto)).then(withPhoto)
export const updatePetStatus = (id: number, status: PetStatus) => send<{ ok: true }>(`/api/pets/${id}/status`, "PATCH", { status })
export const deletePet = (id: number) => send<{ ok: true }>(`/api/pets/${id}`, "DELETE")

export const getRecords = (petId: number) => send<PetRecord[]>(`/api/pets/${petId}/records`)
export const addRecord = (petId: number, form: RecordForm) => send<PetRecord>(`/api/pets/${petId}/records`, "POST", form)
export const deleteRecord = (petId: number, recordId: number) => send<{ ok: true }>(`/api/pets/${petId}/records/${recordId}`, "DELETE")
