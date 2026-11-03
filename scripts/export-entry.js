// export-html.mjs가 쓰는 입구 파일: 주소(url)를 받아 그 화면을 HTML 문자열로 그림
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter } from "react-router"
import App from "../src/App.tsx"

export function render(url) {
    return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [url] }, createElement(App)))
}
