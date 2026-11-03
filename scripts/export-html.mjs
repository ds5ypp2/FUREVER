// 구현된 화면 전체를 정적 HTML 한 파일로 만드는 스크립트 (PC + 모바일 CSS 포함)
// 사용: npm run export            → design/02_구현화면_반응형.html
//       npm run export -- <파일>  → 원하는 위치에 저장
// 화면을 추가하면 아래 screens 목록에도 추가할 것
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { build } from "vite"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const outFile = path.resolve(root, process.argv[2] ?? "design/02_구현화면_반응형.html")
const tmp = path.join(root, ".export-tmp")

const screens = [
    ["01_메인_비로그인", "/"],
    ["03_마이페이지_반려동물", "/mypage"],
    ["03_마이페이지_선호", "/mypage?tab=like"],
    ["04_보호소찾기", "/shelter"],
    ["05_보호소세부", "/shelter/1"],
    ["06_병원찾기", "/hospital"],
    ["07_동물찾기_동물별", "/animal"],
    ["08_동물찾기_보호소별", "/animal?tab=shelter"],
    ["09_동물세부정보", "/animal/1"],
    ["10_AI상담_대화창", "/ai"],
    ["10_AI상담_대화기록", "/ai?tab=history"],
    ["10_AI상담_입양 전", "/ai?tab=adopt"],
    ["11_실종정보", "/lost"],
    ["12_로그인", "/login"],
    ["12_회원가입", "/login?tab=signup"],
    ["(시안 없음)_아이디 찾기", "/find"],
    ["(시안 없음)_비밀번호 찾기", "/find?tab=pw"],
]

/* ===== 1. 빌드: CSS는 dist로, 화면 그리는 코드는 .export-tmp로 ===== */
await build({ root, logLevel: "warn" })
await build({
    root,
    logLevel: "warn",
    build: { ssr: "scripts/export-entry.js", outDir: tmp, emptyOutDir: true, copyPublicDir: false },
})
const { render } = await import(pathToFileURL(path.join(tmp, "export-entry.js")).href)

/* ===== 2. public 폴더의 이미지를 data URI로 바꿔 파일 하나로 열리게 함 ===== */
const mime = { ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg" }
const cache = new Map()
const missing = new Set()
const inline = (p) => {
    if (!cache.has(p)) {
        const file = path.join(root, "public", p)
        if (!fs.existsSync(file)) {
            missing.add(p)
            return p
        }
        const data = fs.readFileSync(file).toString("base64")
        cache.set(p, `data:${mime[path.extname(p)] ?? "application/octet-stream"};base64,${data}`)
    }
    return cache.get(p)
}
const inlineAll = (s) => s
    .replace(/(src=")(\/img\/[^"]+)"/g, (m, a, p) => `${a}${inline(p)}"`)
    .replace(/url\((["']?)(\/img\/[^)"']+)\1\)/g, (m, q, p) => `url("${inline(p)}")`)

const assets = path.join(root, "dist/assets")
const css = fs.readdirSync(assets).filter((f) => f.endsWith(".css"))
    .map((f) => fs.readFileSync(path.join(assets, f), "utf8")).join("\n")

/* ===== 3. 화면마다 이름표를 붙여 한 파일로 합침 ===== */
const sections = screens.map(([label, url]) => `<section class="screen-wrap">
<div class="screen-label">${label} <span style="font-size:20px;color:#707075">${url}</span></div>
<div class="export-screen">${render(url)}</div>
</section>`).join("\n")

// 이름표·바깥 여백용 스타일 (800px 이하에서는 작게)
const wrapCss = "body{margin:0;background:#E9E9EC;padding:80px 0}"
    + ".screen-wrap{width:100%;max-width:1440px;margin:0 auto 160px}"
    + ".screen-label{font:700 40px sans-serif;color:#2D2D32;padding:0 24px 24px}"
    + ".export-screen{width:100%;overflow:hidden;position:relative;background:#fff5f8}"
    + "@media (max-width:800px){body{padding:24px 0}.screen-wrap{margin-bottom:48px}"
    + ".screen-label{font-size:20px;padding:0 16px 12px}.screen-label span{display:block;font-size:13px!important}}"

const today = new Date().toISOString().slice(0, 10)
const html = `<!doctype html>
<html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>FUREVER 구현 화면 전체 · 반응형 (${today})</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Jua&family=Noto+Sans+KR:wght@400;700&display=swap" rel="stylesheet">
<style>${inlineAll(css)}</style>
<style>${wrapCss}</style>
</head><body>
<!-- 자동 생성 파일: src의 React 화면을 정적으로 렌더링한 결과 (${today}). 직접 수정하지 말고 npm run export로 다시 생성하세요. -->
${inlineAll(sections)}
</body></html>
`
fs.writeFileSync(outFile, html)
fs.rmSync(tmp, { recursive: true, force: true })

console.log(`${path.relative(root, outFile)} | 화면 ${screens.length}개, ${Math.round(Buffer.byteLength(html) / 1024)}KB, 이미지 ${cache.size}개 포함`)
if (missing.size) console.log("찾지 못한 이미지:", [...missing].join(", "))
