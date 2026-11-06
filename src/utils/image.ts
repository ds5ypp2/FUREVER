/* 사진 줄이기 (올리기 전에 브라우저에서)
   사진은 DB에 저장하므로(서버 middleware.js) 작게 보낼수록 빠름 → 긴 쪽 1280px, 품질 85%로 줄임
   - 이미 작은 사진(400KB 이하이고 1280px 이하)은 그대로
   - 줄인 결과가 원본보다 크면 원본 그대로
   - 사용하는 곳: 마이페이지 반려동물 사진(MypagePets.tsx), 실종 등록 사진(Lost.tsx) */

const MAX_SIDE = 1280
const SMALL_ENOUGH = 400 * 1024
const QUALITY = 0.85

/* 파일 → 그림 (가로·세로 크기를 알기 위해) */
function loadImage(file: File): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file)
        const image = new Image()
        image.onload = () => { URL.revokeObjectURL(url); resolve(image) }
        image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("사진을 읽지 못했어요")) }
        image.src = url
    })
}

/* 캔버스 → 파일 (webp가 안 되는 브라우저는 jpeg) */
function toFile(canvas: HTMLCanvasElement, name: string): Promise<File | null> {
    return new Promise((resolve) => {
        canvas.toBlob((blob) => {
            if (!blob) return resolve(null)
            const type = blob.type || "image/jpeg"
            const ext = type === "image/webp" ? ".webp" : ".jpg"
            resolve(new File([blob], name.replace(/\.[^.]+$/, "") + ext, { type }))
        }, "image/webp", QUALITY)
    })
}

export async function shrinkImage(file: File): Promise<File> {
    let image: HTMLImageElement
    try {
        image = await loadImage(file)
    } catch {
        return file             // 읽지 못하면 그대로 보냄 (서버가 형식을 확인함)
    }
    const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height))
    if (scale === 1 && file.size <= SMALL_ENOUGH) return file

    const canvas = document.createElement("canvas")
    canvas.width = Math.round(image.width * scale)
    canvas.height = Math.round(image.height * scale)
    const context = canvas.getContext("2d")
    if (!context) return file
    context.drawImage(image, 0, 0, canvas.width, canvas.height)

    const smaller = await toFile(canvas, file.name)
    return smaller && smaller.size < file.size ? smaller : file
}
