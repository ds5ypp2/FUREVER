/* 행정안전부 동물병원 조회 서비스(/api/hospital/info)에서 받은 값을 화면에 쓰는 함수 모음
   사용하는 곳: Hospital(병원 찾기), ShelterDetail(가까운 병원)
   ※ 이 데이터는 인허가 정보라 영업시간·휴무일·진료 동물이 없음 (사용자 결정: 화면에서 뺌) */

/* API가 주는 병원 1곳 (쓰는 항목만) */
export type HospitalItem = {
    MNG_NO: string              // 병원 고유번호 (찜 번호로 씀)
    BPLC_NM: string             // 병원 이름
    ROAD_NM_ADDR: string        // 도로명 주소
    LOTNO_ADDR: string          // 지번 주소 (도로명이 없을 때)
    TELNO: string               // 전화 (빈칸인 곳이 많음, 강남구 99곳 중 22곳)
    SALS_STTS_CD: string        // 영업 상태 코드 (01 = 영업/정상 → 이것만 받음)
    OPN_ATMY_GRP_CD: string     // 지자체 코드 (구조동물 API의 시·군·구 코드와 같음, 예: 강남구 3220000)
    CRD_INFO_X: string          // 좌표 X (EPSG:5174, 아래에서 위도·경도로 바꿈)
    CRD_INFO_Y: string          // 좌표 Y
}

/* 화면에서 쓰는 모양 */
export type Hospital = {
    id: string
    name: string
    address: string
    area: string                // 시·도 시·군·구 (주소 앞 두 단어, 예: 서울특별시 강남구)
    tel: string                 // 없으면 ""
    lat?: number
    lng?: number
    allDay: boolean             // 이름에 "24시"가 들어 있으면 true (영업시간 데이터가 없어서 이름으로만 판단)
}

/* 정부 API 원래 값 → Hospital 바꾸기(좌표 변환 포함)는 hospitalConvert.ts (서버가 준비되지 않았을 때만 불러옴) */

/* 두 위치 사이 거리(km) — 위치를 모르면 undefined */
export function hospitalDistance(hospital: Hospital, from: { lat: number, lng: number } | null | undefined) {
    if (!from || hospital.lat === undefined || hospital.lng === undefined) return undefined
    const toRad = (value: number) => (value * Math.PI) / 180
    const dLat = toRad(hospital.lat - from.lat)
    const dLng = toRad(hospital.lng - from.lng)
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(from.lat)) * Math.cos(toRad(hospital.lat)) * Math.sin(dLng / 2) ** 2
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

/* 카카오맵 길찾기 (새 창, API 키 필요 없음) */
export function hospitalDirectionsUrl(hospital: Hospital) {
    if (hospital.lat === undefined || hospital.lng === undefined) return `https://map.kakao.com/?q=${encodeURIComponent(hospital.address)}`
    return `https://map.kakao.com/link/to/${encodeURIComponent(hospital.name)},${hospital.lat},${hospital.lng}`
}

/* 찜할 때 저장하는 정보 (마이페이지 선호 > 병원 카드) */
export const hospitalLike = (hospital: Hospital) => ({ name: hospital.name, area: hospital.area, address: hospital.address, tel: hospital.tel })
