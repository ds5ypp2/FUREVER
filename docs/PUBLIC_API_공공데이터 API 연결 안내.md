# FUREVER 공공데이터 API 연결 안내서

> AI 없이 직접 공공데이터 API를 화면에 연결할 때 보는 문서입니다.
> **우리 서버(로그인·회원가입 등 백엔드)는 같은 폴더의 `SERVER_서버 구조와 실행 방법.md`** 를 보세요.
> 작성: 2026-11-05 · **최종 갱신: 2026-11-06 (지금 코드에 맞춤)**. 이 프로젝트에 이미 연결된 **구조동물 조회**(`src/api/animal.ts`)와 같은 방식으로 만들면 됩니다.

---

## 1. 전체 흐름 (한 번만 이해하면 됨)

```
[브라우저 화면]                 [개발 서버 (npm run dev)]                 [공공데이터포털]
fetch("/api/animal/sido_v2?…")  →  주소를 바꾸고 인증키를 붙임  →  apis.data.go.kr/…/sido_v2?…&serviceKey=키
           ↑                                                                       │
     화면에 그림  ←─────────────────  결과(JSON) 그대로 돌려줌  ←──────────────────┘
```

1. **화면 코드에는 인증키가 없습니다.** 화면은 `/api/animal/기능이름`으로만 부르고, 개발 서버(`vite.config.ts`의 `proxy`)가 진짜 주소로 바꾸면서 키를 붙입니다.
2. 그래서 **키는 `.env.local` 파일 한 곳에만** 있고, 이 파일은 GitHub에 올라가지 않습니다.
3. 이 방식은 `npm run dev`에서만 동작합니다. 사이트를 배포할 때는 같은 역할을 하는 서버 함수가 따로 필요합니다 (`vite.config.ts`의 TODO).

---

## 2. 준비 (PC마다 한 번)

1. 프로젝트 맨 위 폴더에 `.env.local` 파일을 만듭니다 (`.env.example`을 복사해서 이름만 바꿔도 됨).
2. 아래처럼 인증키를 넣습니다. **띄어쓰기·따옴표 없이.**
   ```
   DATA_GO_KR_KEY=여기에_일반_인증키
   ```
   - data.go.kr 마이페이지 → 개발계정 → **일반 인증키**. Decoding / Encoding 둘 다 됩니다.
   - **한 계정의 인증키 하나로 승인받은 모든 API를 씁니다.** API마다 키가 다르지 않습니다.
3. 개발 서버를 껐다가(`Ctrl + C`) 다시 켭니다(`npm run dev`). **키는 서버를 켤 때만 읽습니다.**
4. 키가 비어 있으면 `src/data/sampleAnimals.json`(샘플 10마리)으로 화면이 보입니다. 동물찾기가 "전국 10마리"면 아직 샘플, 수천 마리면 실제 데이터입니다.

---

## 3. 미리보기 결과 읽는 법

data.go.kr 신청 페이지의 **미리보기**를 누르면 이런 모양이 나옵니다.

```xml
<response>
  <header>
    <resultCode>00</resultCode>            ← 00 이면 성공. 다른 숫자면 오류
    <resultMsg>NORMAL SERVICE.</resultMsg>
  </header>
  <body>
    <items>
      <item> … 한 건 … </item>              ← 이 안의 이름들이 "항목 이름"
      <item> … 한 건 … </item>
    </items>
    <numOfRows>3</numOfRows>                ← 이번에 받은 개수 (내가 넣은 값)
    <pageNo>1</pageNo>                      ← 몇 번째 페이지인지
    <totalCount>16</totalCount>             ← 조건에 맞는 전체 개수
  </body>
</response>
```

1. **볼 것 3가지:** ① `resultCode`가 00인지 ② `<item>` 안의 **항목 이름**(코드에서 그대로 씀) ③ `totalCount`(전체를 한 번에 받으려면 `numOfRows`를 이보다 크게)
2. 코드에서는 `_type=json`을 붙여 **JSON으로** 받습니다. 모양은 같고, 위치는 `data.response.body.items.item`입니다.
3. **주의:** 결과가 **1건이면 `item`이 배열이 아니라 객체 하나**로 옵니다. 그래서 코드에서 항상 배열로 바꿔 줍니다 (5-1 틀에 들어 있음).
4. **인증키 주의:** 미리보기 결과 창의 **주소(URL)** 에는 `serviceKey=…`로 키가 들어 있습니다. 주소를 남에게 보내거나 저장소에 넣을 때는 그 부분을 지우세요. 결과 내용(`<response>…`)에는 키가 없습니다.

---

## 4. 이 프로젝트에서 쓰는 API와 항목

공통 주소(End Point): `http://apis.data.go.kr/1543061/abandonmentPublicService_v2`
코드에서 부르는 주소: `/api/animal/기능이름` (proxy가 위 주소로 바꿈)

### 4-1. 구조동물 조회 `abandonmentPublic_v2` — ✅ 연결됨 (`src/api/animal.ts`의 `fetchAnimals`)

| 항목 | 예시 | 화면 |
|---|---|---|
| `desertionNo` | 444451202600930 | 동물 고유번호 → `/animal/고유번호` |
| `popfile1`, `popfile2` | 사진 주소 | 카드·세부 사진 |
| `upKindNm` | 개 / 고양이 / 기타축종 | 종 배지 (개 → 강아지) |
| `kindFullNm`, `kindNm`, `kindCd` | [개] 푸들 / 푸들 / 000128 | 품종 (`kindNm`이 "기타"일 때가 있어 `kindFullNm` 사용) |
| `age` | 2021(년생), 2026(60일미만)(년생) | 나이 |
| `sexCd` / `neuterYn` | M·F·Q / Y·N·U | 성별 / 중성화 |
| `weight`, `colorCd`, `specialMark` | 3(Kg) / 크림색 / 특징 문장 | 체중·털색·특징 |
| `noticeNo`, `noticeSdt`, `noticeEdt` | 공고번호, 20261105, 20261116 | 공고 정보, **마감 D-N** |
| `processState` | 보호중 | 상태 문구 |
| `happenPlace`, `happenDt` | 구조 장소, 구조일 | 구조된 곳 |
| `careRegNo`, `careNm`, `careTel`, `careAddr`, `orgNm` | 보호소 번호·이름·전화·주소, 관할 | 보호소 정보 |
| `careOwnerNm` | (개인 이름) | **화면에 쓰지 않음** |

- 조건(넣는 값): `pageNo`, `numOfRows`, `upkind`(종: 개 417000 / 고양이 422400 / 기타 429900), `upr_cd`(시·도), `org_cd`(시·군·구), `kind`(품종 코드), `care_reg_no`(보호소 번호) — **이름은 미리보기 입력칸 이름 그대로** 쓰세요.
- 2026-11-05 확인: 전체 7,727 = 강아지 4,791 + 고양이 2,764 + 기타 172 (조건 없이 불렀을 때)
- **`state` 조건이 중요합니다.** 조건 없이 부르면 반환·입양·자연사 등 **끝난 공고도 섞여 나옵니다.**
  - `state=notice` (공고중): 공고 기간이 남은 아이 (마감 D-N) → 약 2,200마리
  - `state=protect` (보호중): 공고 기간은 끝났지만 아직 보호소에 있는 아이 ("공고 종료") → 약 2,700마리
  - **이 프로젝트는 둘 다 씁니다** (2026-11-05 사용자 결정, `src/api/animal.ts`의 `STATES = ["notice", "protect"]`). 공고 기간 중인 아이도 입양 문의를 할 수 있어서입니다.
  - API에는 `state`를 한 번에 하나만 보낼 수 있어서 **둘을 따로 받아 이어 붙입니다.** 순서는 항상 공고중 먼저, 그다음 공고 끝난 아이. 목록의 N쪽은 "공고중 목록 뒤에 보호중 목록을 붙인 것"에서 그 부분만 받아 옵니다 (`fetchAnimals`의 `fetchRange`). 마릿수(`countAnimals`)도 두 개를 더한 값입니다.
  - (예전 문서에는 "protect만 씀"이라고 되어 있었음 → 지금은 아님)
- 마감 배지는 `ddayText()`로 "마감 D-N" 또는 **"공고 종료"** 로 보여줍니다 (`src/utils/animal.ts`).
- **보호소별로 셀 때는 `fetchAllAnimals({ uprCd, orgCd })`** 를 씁니다. 지역 안의 공고중·보호중 동물을 각각 1,000마리씩 나눠 전부 받고(전국: 3번 + 3번), 종·품종은 받은 뒤 `matchesFilter()`로 거르고, `countByShelter()`로 보호소별 마릿수를 셉니다. 같은 지역은 저장해 두고 다시 써서, 보호소찾기와 동물찾기 보호소별 탭이 같은 목록을 함께 씁니다.

### 4-2. 시도 조회 `sido_v2` — ✅ 연결됨 (`src/api/filter.ts`의 `fetchSido`, 동물찾기 지역 분류)

| 항목 | 예시 | 화면 |
|---|---|---|
| `orgCd` | 6110000 | 시·도 코드 → 다른 기능에는 **`upr_cd`** 로 넘김 |
| `orgdownNm` | 서울특별시 | 첫 번째 선택칸 글자 |

- 전체 16~17개 → `numOfRows=30`으로 한 번에 받기 (여유 있게)

### 4-3. 시군구 조회 `sigungu_v2` — ✅ 연결됨 (`fetchSigungu`, 동물찾기 지역 분류)

| 항목 | 예시 | 화면 |
|---|---|---|
| `uprCd` | 6110000 | 어느 시·도 안인지 |
| `orgCd` | 3220000 | 시·군·구 코드 → 다른 기능에는 **`org_cd`** 로 넘김 |
| `orgdownNm` | 강남구 | 두 번째 선택칸 글자 |

- 넣는 값: `upr_cd`(고른 시·도 코드). 서울은 전체 28개(가정보호 등 포함), 경기도는 더 많음 → `numOfRows=100`
- **"가정보호"(`orgCd` 끝이 9999, 예: 6119999)는 지역이 아니므로 선택칸에서 뺍니다** (2026-11-05 결정). 가정보호는 보호소가 아닌 일반 가정(임시보호 집)에서 보호 중인 동물을 시·도마다 묶은 항목입니다.
- 시·도 이름으로 나오는 항목(코드 끝 `9998`, 또는 시·도와 같은 코드. 예: 서울특별시 `6119998`·`6110000`, 경기도 `6419998`)과 이름 없는 항목도 **뺍니다** (2026-11-05 결정). 시·도만 고르면 이 동물들도 그대로 나옵니다. 규칙은 `src/api/filter.ts`의 `isRealSigungu`.
- 세종특별자치시는 시·군·구가 없어 목록이 비어 있습니다.

### 4-4. 보호소 조회 `shelter_v2` — 쓰지 않음 (보호소는 4-6 `shelterInfo_v2`로 만듦)

> 구조동물 API 안에 들어 있는 보호소 목록 기능입니다. 보호소 번호·이름만 있고 주소·전화·운영시간·좌표가 없어서,
> 보호소찾기·보호소세부는 **4-6 동물보호센터 정보(`shelterInfo_v2`)** 로 만들었습니다. 이 기능은 앞으로도 붙일 필요가 없습니다. 참고용으로만 남겨 둡니다.

| 항목 | 예시 | 화면 |
|---|---|---|
| `careRegNo` | 311322200900001 | 보호소 번호 (구조동물의 `careRegNo`와 같은 값) |
| `careNm` | 한국동물구조관리협회 | 보호소 이름 |

- 넣는 값: `upr_cd`, `org_cd`
- **같은 보호소가 여러 번 나옵니다 → 중복을 지우고 쓰기** (6-3 참고)
- 주소·전화·운영시간은 없음 → 4-6 사용

### 4-5. 품종 조회 `kind_v2` — ✅ 연결됨 (`fetchKinds`, 동물찾기 품종 분류)

| 항목 | 예시 | 화면 |
|---|---|---|
| `kindCd` | 000054 | 품종 코드 → 구조동물 조회에 **`kind`** 로 넘김 |
| `kindNm` | 골든 리트리버 | 품종 선택칸 글자 |

- 넣는 값: `up_kind_cd`(개 417000 / 고양이 422400 / 기타 429900). 강아지 전체 206개(늘어날 수 있음) → `numOfRows=500`
- **2026-11-05부터 품종 선택칸은 이 목록을 쓰지 않습니다.** 고양이 목록에 "고양이"·"기타" 같은 이름이 있고, 대부분은 0마리라서, 받아 둔 보호중 동물에서 실제로 있는 품종만 **마릿수가 많은 순**으로 만듭니다 (`src/utils/animal.ts`의 `breedCounts`, 예: `푸들 (51마리)`). 실제로 있는 품종은 54개 정도입니다.
- **주의: 일부 품종 코드는 5자리**입니다 (예: 레그돌 `00213`, 페르시안 `00214`). 이 코드로 구조동물 조회에 `kind`를 넘기면 오류가 나서, 품종을 고르면 받아 둔 목록에서 화면이 직접 거릅니다 (`Animal.tsx`의 `useLocal`).

### 4-6. 동물보호센터 정보 `shelterInfo_v2` (별도 API) — ✅ 연결됨 (`src/api/shelter.ts`, 값 바꾸기는 `src/utils/shelter.ts`)

- 넣는 값: `upr_cd`(시·도), `org_cd`(시·군·구), `care_reg_no`(보호소 번호 → 1곳)
- `numOfRows=1000`으로 불러도 실제로는 339곳 정도만 와서(전체 862라고 나옴), 지역을 고르면 그 지역 것을 다시 부릅니다.
- 휴무일 `closeDay`에는 `0`, `연중무휴`, `일요일+공휴일`처럼 여러 형태가 옵니다 (`holidayText()`).

- **End Point가 위와 다릅니다:** `https://apis.data.go.kr/1543061/animalShelterSrvc_v2`
- `vite.config.ts`에 proxy가 이미 있습니다 → 화면에서는 `/api/shelter/shelterInfo_v2?…`로 부릅니다 (2026-11-05 확인: 전체 862곳, `resultCode 00`).

| 항목 | 예시 | 화면 |
|---|---|---|
| `careRegNo`, `careNm` | 보호소 번호·이름 | 구조동물·보호소 조회와 **같은 번호로 연결** |
| `orgNm` | 대구광역시 수성구 | 관할 |
| `careAddr`, `jibunAddr` | 도로명 / 지번 주소 | 현주소 |
| `careTel` | 053-764-3708 | 전화걸기 |
| `lat`, `lng` | 35.922276 / 128.59904 | **지도 핀·거리 계산** (주소 → 좌표 변환 필요 없음) |
| `saveTrgtAnimal` | 개+고양이+기타 | 보호 대상 동물 |
| `weekOprStime`, `weekOprEtime` | 09:00 / 18:00 | **평일 운영시간** → 영업시간 바 |
| `weekendOprStime`, `weekendOprEtime` | 10:00 / 14:00 | **주말 운영시간** (없는 보호소도 있음) |
| `weekCellStime`, `weekCellEtime` | 14:00 / 16:00 | 평일 분양(입양 상담) 시간 (추정, 활용가이드로 확인) |
| `weekendCellStime`, `weekendCellEtime` | 10:00 / 13:00 | 주말 분양 시간 |
| `closeDay` | 0 / 일요일 / 토요일+일요일 | **휴무일** (`0`은 휴무 없음으로 보임, `+`로 여러 날) |
| `divisionNm`, `dsignationDate`, `vetPersonCnt` 등 | 법인, 지정일, 수의사 수 … | 지금 화면에는 안 씀 |

- 항목이 **없는 보호소도 있습니다** (예: 주말 운영시간). 코드에서 없을 때 글자를 정해 두세요 (예: "주말 휴무").
- 전체 862곳

### 4-7. 행정안전부 동물병원 조회 `info` — ✅ 연결됨 (`src/api/hospital.ts`의 `fetchHospitals`, 2026-11-05 · 2026-11-06 서버 저장 추가)

- 주소: `https://apis.data.go.kr/1741000/animal_hospitals/info` → 코드에서는 `/api/hospital/info` (proxy, 같은 인증키 · **활용신청은 따로**)
- **2026-11-06부터 부르는 순서** (한 번에 100곳씩이라 직접 부르면 2.5~5.5초로 느려서 바꿈)
  1. 먼저 **우리 API 서버** `GET /api/facilities/hospitals?area=서울특별시 강남구` 에 물어봄
     - 서버(`server/hospitalCache.js`)가 켜질 때와 하루 한 번 **전국 영업 중인 병원 약 5,500곳을 받아 `server/cache/hospitals.json`에 저장**해 두고 바로 돌려줌
     - 서버가 받으려면 **`server/.env`에도 `DATA_GO_KR_KEY`** 가 있어야 함 (`.env.local`과 같은 키). 키를 넣은 뒤에는 서버를 다시 켜야 함
  2. 서버가 꺼져 있거나 아직 준비 중이면(키 없음·받는 중) → 위 proxy로 **정부 API를 직접** 부름 (예전 방식, 최대 20쪽)
- 좌표 변환(EPSG:5174 → 위도·경도)은 서버에서는 `proj4` 패키지, 화면에서 직접 부를 때는 `src/utils/hospitalConvert.ts`
- 다른 API와 다른 점
  - 결과 형식 이름이 `returnType=json` (구조동물은 `_type=json`), 정상 코드가 `"0"` (구조동물은 `"00"`) → `request.ts` 에서 둘 다 받음
  - 한 번에 **최대 100건** · 조건은 `cond[칸이름::EQ]`, `cond[칸이름::LIKE]` 모양
  - "이력조회" 기능은 지난 날짜 자료라 쓰지 않음
- 2026-11-05 확인: 전체 10,665곳 중 영업 중(`SALS_STTS_CD=01`) 5,495곳 · 강남구 99곳 · 경기도 1,412곳

| 항목 | 예시 | 화면 |
|---|---|---|
| `MNG_NO` | 322000001020260008 | 병원 고유번호 → **찜 번호** (`favorites.target_id`) |
| `BPLC_NM` | 24시퍼스티어동물의료센터 | 병원 이름 (예전에는 이름에 "24시"가 있으면 24시 배지를 달았지만 **2026-11-06 삭제** — 이름만으로는 실제 24시간 진료인지 알 수 없어서, 사용자 결정) |
| `ROAD_NM_ADDR`, `LOTNO_ADDR` | 서울특별시 강남구 개포로 310 … | 주소 · **지역 찾기** (`cond[ROAD_NM_ADDR::LIKE]=서울특별시 강남구`) |
| `TELNO` | 02-6951-2424 | 전화 (**빈칸인 곳이 많음**: 강남구 99곳 중 22곳) |
| `SALS_STTS_CD` | 01 = 영업/정상 | 영업 중인 곳만 받음 (`cond[SALS_STTS_CD::EQ]=01`) |
| `OPN_ATMY_GRP_CD` | 3220000 | 지자체 코드 (구조동물의 시·군·구 코드와 같음) |
| `CRD_INFO_X`, `CRD_INFO_Y` | 205137.17 / 442329.62 | 좌표 **EPSG:5174** → `proj4`로 위도·경도로 바꿈 → 카카오 지도 핀·거리·길찾기 |

- **영업시간·휴무일·진료 가능한 동물은 없음** → 병원 찾기에서 그 칸과 필터, **영업 중·24시 배지**를 뺌 (사용자 결정)

---

## 5. 새 기능을 붙이는 순서 (4단계 + 필요하면 1단계 더)

| 단계 | 파일 | 하는 일 |
|---|---|---|
| 5-1 | `src/api/○○.ts` | API를 부르는 함수 |
| 5-2 | `src/utils/○○.ts` | 받은 값을 화면 글자로 바꾸는 함수 (필요할 때만) |
| 5-3 | 페이지 파일 (`src/Pages/…`) | 화면이 열릴 때 부르고, 결과로 화면 채우기 |
| 5-4 | `src/data/○○.json` | 키가 없을 때 쓸 샘플 (선택) |
| 5-5 | `vite.config.ts` | **End Point가 다른 API일 때만** proxy 추가 |

### 5-1. API 함수 틀 (복사해서 `○○`만 바꾸기)

**가장 쉬운 방법 (이 프로젝트에는 공통 함수가 있음):** `src/api/request.ts`의 `requestApi`를 쓰면 한 줄로 부를 수 있습니다. 실제 예시는 `src/api/filter.ts`.

```ts
import { requestApi } from "./request"

/* requestApi<항목 타입>(proxy 이름, 기능 이름, 넣는 값) → { items, totalCount } */
export function fetchShelterInfo(uprCd: string) {
    return requestApi<ShelterInfoItem>("/api/shelter", "shelterInfo_v2", { upr_cd: uprCd, pageNo: 1, numOfRows: 100 })
}
```

- `requestApi`가 JSON으로 받기, 키 오류 확인, 1건일 때 배열로 바꾸기를 모두 해 줍니다.
- 비어 있는 값(`undefined`, `""`)은 알아서 빼고 보냅니다.

아래는 `requestApi` 없이 처음부터 쓰는 틀입니다 (원리를 이해할 때, 또는 다른 프로젝트에서 쓸 때).

```ts
/* ① 미리보기 <item> 안의 항목 이름을 그대로 적음 */
export type SidoItem = {
    orgCd: string          // 시·도 코드
    orgdownNm: string      // 시·도 이름
}

/* ② API 부르기 (기능 이름과 넣는 값만 바꾸면 됨) */
export async function fetchSido(): Promise<SidoItem[]> {
    const params = new URLSearchParams({ pageNo: "1", numOfRows: "20", _type: "json" })
    // 넣는 값이 더 있으면: params.set("upr_cd", uprCd)

    const res = await fetch(`/api/animal/sido_v2?${params}`)
    const text = await res.text()           // 키 오류는 XML로 오므로 글자로 먼저 받음
    let data
    try {
        data = JSON.parse(text)
    } catch {
        throw new Error("공공데이터 응답 오류 (인증키를 확인해 주세요)")
    }
    if (data?.response?.header?.resultCode !== "00") {
        throw new Error(data?.response?.header?.resultMsg ?? "공공데이터 응답 오류")
    }

    let items = data.response.body?.items?.item ?? []
    if (!Array.isArray(items)) items = [items]     // 1건이면 배열이 아니라 객체로 옴
    return items
}
```

- 바꿀 곳: `SidoItem`(타입 이름과 항목), `fetchSido`(함수 이름), `"20"`(개수), `sido_v2`(기능 이름), `params.set(...)`(넣는 값)
- **목록이 자주 안 바뀌는 것**(시·도, 품종)은 한 번 받은 결과를 변수에 저장해 두고 다시 쓰면 하루 호출 한도(10,000번)를 아낄 수 있습니다.

### 5-2. 값 바꾸는 함수 틀 (필요할 때만)

API 값이 화면에 그대로 쓰기 어려울 때 `src/utils/`에 함수를 만듭니다. 예시는 `src/utils/animal.ts`를 보세요 (나이, 성별, 날짜, 마감 D-N 등).

```ts
/* 휴무일: "0" → 휴무 없음, "토요일+일요일" → 토요일 · 일요일 */
export function closeDayText(closeDay?: string) {
    if (!closeDay || closeDay === "0") return "휴무 없음"
    return closeDay.split("+").join(" · ")
}
```

### 5-3. 페이지에서 쓰는 틀

```tsx
import { useEffect, useState } from "react"
import { fetchSido, type SidoItem } from "../../api/region"

function 페이지() {
    /* 받은 목록 (처음에는 빈 배열) */
    const [sidoList, setSidoList] = useState<SidoItem[]>([])

    /* 화면이 처음 열릴 때 한 번 부름 ([] = 한 번만) */
    useEffect(() => {
        fetchSido()
            .then(setSidoList)
            .catch(() => setSidoList([]))      // 실패하면 빈 목록 (필요하면 오류 안내)
    }, [])

    return (
        <select>
            <option value="">전국</option>
            {sidoList.map((item) => (
                <option key={item.orgCd} value={item.orgCd}>{item.orgdownNm}</option>
            ))}
        </select>
    )
}
```

- **목록·카드처럼 불러오는 중/없음/오류를 보여줘야 하면** `src/components/DataState.tsx`를 씁니다: `<DataState type="loading" />`, `"empty"`, `"error"`. 예시는 `src/Pages/animal/Animal.tsx`.
- **고른 값에 따라 다시 부를 때**는 `useEffect`의 `[]` 안에 그 값을 넣습니다 (예: `[uprCd]` → 시·도를 바꿀 때마다 시·군·구를 다시 부름).

### 5-4. 샘플 데이터 (선택)

1. 미리보기 결과의 `<item>`을 JSON 배열로 바꿔 `src/data/○○.json`에 저장합니다.
   ```json
   [
       { "orgCd": "6110000", "orgdownNm": "서울특별시" },
       { "orgCd": "6260000", "orgdownNm": "부산광역시" }
   ]
   ```
2. API 함수 맨 위에서 키가 없을 때 샘플을 돌려줍니다.
   ```ts
   import sampleSido from "../data/sampleSido.json"

   if (__USE_SAMPLE__) return sampleSido as SidoItem[]
   ```
3. 개인 이름 같은 정보는 샘플에 넣지 마세요.

### 5-5. End Point가 다른 API일 때 proxy 추가 (`vite.config.ts`)

`server.proxy` 안에 `/api/animal` 블록을 복사해서 이름과 주소만 바꿉니다.

```ts
'/api/shelter-info': {
  target: 'http://apis.data.go.kr',
  changeOrigin: true,
  rewrite: (path) =>
    path.replace(/^\/api\/shelter-info/, '/여기에_End_Point의_도메인_뒤_경로') +
    (path.includes('?') ? '&' : '?') + 'serviceKey=' + serviceKey,
},
```

- 예: End Point가 `http://apis.data.go.kr/1543061/abcService` 이면 `'/1543061/abcService'`
- 화면에서는 `fetch("/api/shelter-info/기능이름?…")`로 부릅니다.
- `vite.config.ts`를 고친 뒤에는 **개발 서버를 다시 켜야** 합니다.

---

## 6. 따라 하기 예시

### 6-1. 시·도 → 시·군·구 선택칸 (동물찾기 지역 분류)

> ✅ 실제 코드: `src/Pages/animal/Animal.tsx` (분류 부분), `src/api/filter.ts`. 아래는 그 핵심만 줄인 것입니다.

```tsx
const [sidoList, setSidoList] = useState<SidoItem[]>([])
const [sigunguList, setSigunguList] = useState<SigunguItem[]>([])
const [uprCd, setUprCd] = useState("")      // 고른 시·도 ("" = 전국)
const [orgCd, setOrgCd] = useState("")      // 고른 시·군·구

/* 시·도 목록: 처음 한 번 */
useEffect(() => { fetchSido().then(setSidoList) }, [])

/* 시·군·구 목록: 시·도를 바꿀 때마다 (실제 시·군·구가 아닌 항목은 fetchSigungu 안에서 이미 뺌) */
useEffect(() => {
    if (!uprCd) return
    fetchSigungu(uprCd).then(setSigunguList)
}, [uprCd])

/* 시·도를 바꾸면 시·군·구 선택은 처음으로 */
const selectSido = (code: string) => {
    setUprCd(code)
    setOrgCd("")
    setSigunguList([])
}
```

```tsx
<select value={uprCd} onChange={(e) => selectSido(e.target.value)}>
    <option value="">전국</option>
    {sidoList.map((item) => <option key={item.orgCd} value={item.orgCd}>{item.orgdownNm}</option>)}
</select>
<select value={orgCd} onChange={(e) => setOrgCd(e.target.value)} disabled={!uprCd}>
    <option value="">시·군·구</option>
    {sigunguList.map((item) => <option key={item.orgCd} value={item.orgCd}>{item.orgdownNm}</option>)}
</select>
```

- `fetchSigungu(uprCd)`는 5-1 틀에서 기능 이름을 `sigungu_v2`, 넣는 값을 `params.set("upr_cd", uprCd)`로 바꾼 것입니다.
- **빼는 항목은 4가지**입니다 (`src/api/filter.ts`의 `isRealSigungu`, 4-3 참고). 예전 문서 예시는 ①만 뺐습니다.
  ```ts
  function isRealSigungu(item: SigunguItem) {
      return Boolean(item.orgdownNm)               // ④ 이름이 없는 항목
          && !item.orgCd.endsWith("9999")          // ① 가정보호
          && !item.orgCd.endsWith("9998")          // ② 시·도 이름으로 나오는 항목
          && item.orgCd !== item.uprCd             // ③ 시·도와 같은 코드
  }
  ```
- 마지막으로 동물 목록을 부를 때 `upr_cd`, `org_cd`를 넘기면 그 지역 동물만 나옵니다 (`src/api/animal.ts`의 `fetchAnimals`에 조건을 추가).

### 6-2. 품종 선택칸

- `kind_v2`에 `up_kind_cd`(종 코드)를 넣어 부르고, 결과로 `<option value={kindCd}>{kindNm}</option>`을 만듭니다.
- 종 탭을 바꿀 때마다 다시 부르도록 `useEffect`의 `[]`에 종을 넣습니다.

### 6-3. 보호소 목록 중복 지우기 (4-4 `shelter_v2`를 쓸 때만 필요 — 지금은 쓰지 않음)

```ts
/* 같은 보호소 번호는 한 번만 */
const unique = items.filter((item, index, all) => all.findIndex((other) => other.careRegNo === item.careRegNo) === index)
```

---

## 7. 자주 막히는 문제

| 증상 | 원인 | 해결 |
|---|---|---|
| 동물찾기가 "전국 10마리" | 키가 비어 있어 샘플 사용 중 | `.env.local`에 키 넣고 **서버 다시 켜기** |
| "정보를 불러오지 못했어요" / "인증키를 확인해 주세요" | 키 오류 (`SERVICE_KEY_IS_NOT_REGISTERED_ERROR`) | Decoding ↔ Encoding 바꿔 넣기, 승인 직후면 1~2시간 뒤 다시 |
| 키를 바꿨는데 그대로 | 서버가 예전 키를 들고 있음 | 서버 다시 켜기 |
| 병원 찾기가 느림(몇 초씩) | 우리 API 서버의 병원 목록이 준비 안 됨 → 정부 API 직접 부르는 중 | `server/.env`에 `DATA_GO_KR_KEY` 넣고 **API 서버 다시 켜기** (터미널에 "병원 목록: …곳" 확인) |
| 새 API가 404 / 안 불림 | proxy 주소 오류, 또는 승인 안 된 API | End Point와 기능 이름 확인, data.go.kr에서 승인 상태 확인 |
| `items.map is not a function` | 결과가 1건이라 배열이 아님 | 5-1 틀의 `Array.isArray` 줄 확인 |
| 결과가 0건 | 넣는 값 이름이 틀림 (예: `uprCd` ↔ `upr_cd`) | 미리보기 입력칸 이름 그대로 쓰기 |
| 갑자기 전부 오류 | 하루 호출 한도(10,000번) 초과 | 다음 날 다시. 자주 안 바뀌는 목록은 저장해 두고 쓰기 |
| 사진이 안 나옴 | 사진 주소가 `http://` (배포한 `https` 사이트에서 막힘) | 개발 중에는 정상. 배포할 때 따로 처리 |

---

## 8. 새 API를 붙일 때 체크리스트

1. [ ] data.go.kr에서 활용신청 → 승인 확인
2. [ ] 미리보기로 `resultCode 00` 확인, 항목 이름·`totalCount` 메모
3. [ ] End Point가 기존과 다르면 `vite.config.ts`에 proxy 추가 → 서버 다시 켜기
4. [ ] `src/api/`에 타입 + 부르는 함수 (5-1 틀)
5. [ ] 필요하면 `src/utils/`에 값 바꾸는 함수
6. [ ] 페이지에서 `useState` + `useEffect`로 불러서 화면 채우기 (불러오는 중/없음/오류는 `DataState`)
7. [ ] (선택) `src/data/`에 샘플 JSON
8. [ ] `npm run build`로 오류 확인 → 화면 확인
9. [ ] 인증키가 코드·주소·커밋에 들어가지 않았는지 확인
