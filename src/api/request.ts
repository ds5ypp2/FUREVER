/* 공공데이터포털 API를 부르는 공통 함수
   - base: vite.config.ts 의 proxy 이름 (/api/animal = 구조동물 조회, /api/shelter = 동물보호센터 정보)
   - name: 기능 이름 (예: abandonmentPublic_v2, sido_v2)
   - params: 넣는 값 (미리보기 입력칸 이름 그대로) */

export type ApiResult<T> = {
    items: T[]
    totalCount: number
}

export async function requestApi<T>(base: string, name: string, params: Record<string, string | number | undefined>): Promise<ApiResult<T>> {
    const query = new URLSearchParams({ _type: "json" })
    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== "") query.set(key, String(value))
    })

    const res = await fetch(`${base}/${name}?${query}`)
    // 키 오류 등은 JSON이 아닌 XML로 오기 때문에 글자로 받은 뒤 확인함
    const text = await res.text()
    let data
    try {
        data = JSON.parse(text)
    } catch {
        throw new Error("공공데이터 응답 오류 (인증키를 확인해 주세요)")
    }
    const header = data?.response?.header
    if (header?.resultCode !== "00") throw new Error(header?.resultMsg ?? "공공데이터 응답 오류")

    const body = data.response.body
    let items = body?.items?.item ?? []
    if (!Array.isArray(items)) items = [items]      // 1건일 때는 배열이 아니라 객체로 옴
    return { items, totalCount: Number(body?.totalCount ?? 0) }
}
