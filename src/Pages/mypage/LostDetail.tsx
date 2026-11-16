import { useEffect, useState } from "react"
import { Link, useParams } from "react-router"
import KakaoMap from "../../components/KakaoMap"
import DataState from "../../components/DataState"
import NotFound from "../NotFound"
import { ApiError } from "../../api/auth"
import { getLostPost, lostAreaText, lostEditPath, type LostPost } from "../../api/lost"
import { addressToLatLng, type LatLng } from "../../utils/kakaoMap"
import { baseUrl } from "../../utils/baseUrl"
import "../../css/Pages/mypage/Lost.css"

/* ===== 실종 세부정보 (/lost/:id, 2026-11-09 추가) =====
   - 실종등록과 같은 흰 상자(Lost-form) 안에 사진 → "종: 강아지"처럼 글자로만 된 정보 → 지도 (사용자 요청 2026-11-09)
   - 로그인 없이 누구나 · 되찾은 글도 보여줌 · 없는 번호는 404 페이지
   - 지도: 등록할 때 지도에서 고른 좌표 → 없으면 상세 주소로 찾기 → 그것도 안 되면 시·군·구 중심 (대략적인 위치)
   - 내가 등록한 글이면 "정보수정" → 실종등록 탭의 수정 화면 (/lost?tab=register&edit=번호) */

/* 페이지 탭 (실종정보 · 실종등록과 같은 탭, 세부정보는 실종정보에 속함) */
const tabs = [
    { key: "info", name: "실종정보", to: "/lost" },
    { key: "register", name: "실종등록", to: "/lost?tab=register" },
]

/* 2026-11-04 → 2026.11.04 (N일 전) */
function lostDateLong(ymd: string) {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const [y, m, d] = ymd.split("-").map(Number)
    const days = Math.round((today.getTime() - new Date(y, m - 1, d).getTime()) / 86400000)
    const ago = days <= 0 ? "오늘" : `${days}일 전`
    return `${ymd.replaceAll("-", ".")} (${ago})`
}

/* 좌표가 없는 글의 지도 위치 찾기: 상세 주소 → 지역 + 상세 주소 → 지역(시·군·구 중심) */
async function findPoint(post: LostPost): Promise<{ point: LatLng | null, exact: boolean }> {
    const area = lostAreaText(post)
    if (post.place) {
        const point = (await addressToLatLng(post.place)) ?? (await addressToLatLng(`${area} ${post.place}`))
        if (point) return { point, exact: true }
    }
    return { point: await addressToLatLng(area), exact: false }
}

function LostDetail() {
    const { id } = useParams()
    const postId = Number(id)
    const validId = Number.isInteger(postId) && postId > 0

    /* 글 (어떤 번호의 결과인지 같이 저장 → 번호가 바뀌면 "불러오는 중") */
    const [result, setResult] = useState<{ id: number, post?: LostPost, missing?: boolean } | null>(null)
    useEffect(() => {
        if (!validId) return
        let cancelled = false
        getLostPost(postId)
            .then((post) => { if (!cancelled) setResult({ id: postId, post }) })
            .catch((err) => { if (!cancelled) setResult({ id: postId, missing: err instanceof ApiError && err.status === 404 }) })
        return () => { cancelled = true }
    }, [postId, validId])
    const current = result?.id === postId ? result : null
    const post = current?.post ?? null

    /* 좌표가 없는 글만 주소로 위치를 찾음 */
    const hasPoint = post !== null && post.lat !== null && post.lng !== null
    const [found, setFound] = useState<{ id: number, point: LatLng | null, exact: boolean } | null>(null)
    useEffect(() => {
        if (!post || hasPoint) return
        let cancelled = false
        findPoint(post).then((value) => { if (!cancelled) setFound({ id: post.id, ...value }) })
        return () => { cancelled = true }
    }, [post, hasPoint])
    const foundHere = post && found?.id === post.id ? found : null
    const point: LatLng | null = hasPoint ? { lat: post.lat as number, lng: post.lng as number } : foundHere?.point ?? null
    const mapNote = hasPoint
        ? "등록한 분이 지도에서 고른 위치예요"
        : !foundHere
            ? "위치를 찾고 있어요…"
            : !foundHere.point
                ? "주소로 위치를 찾지 못했어요"
                : foundHere.exact
                    ? "상세 주소로 찾은 위치예요"
                    : post?.place
                        ? "상세 주소로 위치를 찾지 못해 시·군·구 중심을 보여드려요 · 대략적인 위치"
                        : "상세 주소가 없어서 시·군·구 중심을 보여드려요 · 대략적인 위치"

    if (!validId || current?.missing) return <NotFound />

    return (
        <div className="Lost">
            {/* ===== 제목 (왼쪽) + 페이지 탭 (오른쪽) — 실종정보 · 실종등록과 같은 자리 ===== */}
            <div className="Lost-head">
                <div>
                    <h1>실종 세부정보</h1>
                    <p>비슷한 아이를 보셨다면 바로 연락해 주세요</p>
                </div>
                <nav className="Lost-tabs">
                    {tabs.map((item) => (
                        <Link to={item.to} key={item.key} className={item.key === "info" ? "active" : ""}>
                            {item.name}
                        </Link>
                    ))}
                </nav>
            </div>

            <div className="Lost-register LostDetail">
                <Link to="/lost" className="LostDetail-back">← 실종정보 목록</Link>

                {!current ? (
                    <DataState type="loading" message="실종정보를 불러오고 있어요…" />
                ) : !post ? (
                    <DataState type="error" />
                ) : (
                    <article className="Lost-form">
                        {/* 상태: 찾는 중 / 집으로 돌아왔어요 */}
                        {post.status === "found" ? (
                            <p className="Lost-form-done">집으로 돌아왔어요 · 함께 찾아 주셔서 고마워요</p>
                        ) : (
                            <p className="Lost-form-notice">실종 · {post.species}를 찾고 있어요</p>
                        )}
                        {/* 내가 등록한 글: 정보수정 (실종등록 탭의 수정 화면) */}
                        {post.mine && (
                            <div className="Lost-form-editing">
                                <p>내가 등록한 실종정보예요</p>
                                <Link to={lostEditPath(post)} className="LostDetail-edit">정보수정</Link>
                            </div>
                        )}

                        {/* 사진 (없으면 사진 자리만 작게) */}
                        <div className={post.photo ? "LostDetail-photo" : "LostDetail-photo empty"}>
                            {post.photo ? (
                                <img src={post.photo} alt={`실종된 ${post.species} 사진`} />
                            ) : (
                                <>
                                    <img src={baseUrl("/img/icons/mypage/lost-camera.svg")} alt="" />
                                    <span>등록된 사진이 없어요</span>
                                </>
                            )}
                        </div>

                        {/* 정보: "종: 강아지"처럼 글자로만 (입력칸 모양 없이, 사용자 요청 2026-11-09) */}
                        <dl className="LostDetail-info">
                            <div><dt>종</dt><dd>{post.species}</dd></div>
                            <div><dt>실종 위치</dt><dd>{lostAreaText(post)}</dd></div>
                            <div><dt>상세 주소</dt><dd>{post.place || "적지 않았어요"}</dd></div>
                            <div><dt>실종일</dt><dd>{lostDateLong(post.lostDate)}</dd></div>
                            <div><dt>특징</dt><dd className="multiline">{post.feature}</dd></div>
                            <div><dt>연락처</dt><dd>{post.contact}</dd></div>
                        </dl>

                        {/* 지도는 그대로 */}
                        <div className="Lost-form-field">
                            <p>지도 <span className="Lost-form-hint">({mapNote})</span></p>
                            <KakaoMap
                                className="Lost-form-map"
                                markers={point ? [{ ...point, label: "실종 위치", kind: "main" }] : []}
                                placeholder="실종 위치"
                            />
                        </div>
                        <span className="Lost-form-hint">연락처는 등록한 분이 공개한 번호예요. 보셨다면 바로 연락해 주세요</span>

                        {/* 연락하기 (실종등록의 등록하기 버튼 자리 · 휴대폰에서는 바로 전화) */}
                        {post.status === "lost" && (
                            <a className="Lost-form-submit LostDetail-call" href={`tel:${post.contact}`}>연락하기 {post.contact}</a>
                        )}
                        <span className="Lost-form-hint LostDetail-date">등록일 {post.createdAt.slice(0, 10).replaceAll("-", ".")}</span>
                    </article>
                )}
            </div>
        </div>
    )
}

export default LostDetail
