# RESEARCH.md — TeachingOcean Student 프로젝트 분석

> 최종 갱신: 2026-03-17  
> 대상 프로젝트: `teachingocean-student` (Chrome Extension Manifest V3)

---

## 1. 프로젝트 개요

**TeachingOcean Student**는 [TeachingOcean](https://www.teachingocean.co.kr) 플랫폼에서 동작하는 Chrome 확장프로그램이다.  
네 가지 핵심 기능을 제공한다.

| 기능 | 동작 페이지 | 설명 |
|---|---|---|
| 학생 테이블 더블클릭 | `/personnel/students` | 행을 더블클릭하면 학생 이름을 `alert`으로 표시 |
| 학생 데이터 수집 | `/personnel/students` | 팝업 버튼을 클릭하면 `__NUXT_DATA__`를 파싱하여 외부 API에 저장 |
| 도서 목록 수집 | `/books` | 팝업 버튼을 클릭하면 보유 도서 전체를 자동 페이지네이션으로 수집하여 외부 API에 저장 |
| 대시보드(학생/책) | (확장 내부 페이지) | 학생/책 목록을 조회하고, 학생별 읽은 책을 조회/추가하는 UI 제공 |

TeachingOcean은 **Nuxt.js** 기반 앱이며, SSR 초기 데이터를 `<script id="__NUXT_DATA__" type="application/json">` 태그에 내장한다.

---

## 2. 디렉토리 구조

```
teachingocean-student/
│
├── manifest.json              # Chrome Extension 설정 (Manifest V3)
├── background.js              # 서비스 워커 – 로컬 API 게이트웨이(저장/조회/관계추가)
├── build.js                   # esbuild 빌드 스크립트
├── jsconfig.json              # IDE용 JS 타입 체크 설정
├── package.json               # Node.js 의존성 및 npm 스크립트
├── package-lock.json          # 의존성 잠금 파일
├── .gitignore                 # node_modules, build 산출물 제외
│
├── shared/
│   └── constants.js           # chrome.storage.local 키 상수 정의
│
├── popup/
│   ├── popup.html             # 팝업 UI HTML (320px)
│   ├── popup.css              # 팝업 스타일
│   └── popup.js               # 팝업 로직 (버튼, 진행바, 상태 복원)
│
├── custom-tabs/               # 확장 내부 페이지(대시보드)
│   ├── dashboard.html         # 학생/책 탭 UI
│   ├── dashboard.css          # 대시보드 스타일
│   ├── dashboard.js           # 부팅/탭 전환/데이터 로딩
│   ├── dashboard-util.js      # 포매팅/색상 매핑 유틸
│   ├── dashboard-student.js   # 학생 목록/검색/상세(읽은 책 조회/추가)
│   └── dashboard-book.js      # 책 목록 렌더링
│
├── src/                       # 소스 파일 (일부 esbuild로 빌드됨)
│   ├── content.js             # 학생 테이블 더블클릭 기능 (빌드 대상)
│   ├── injected.js            # history-events 주입용 진입점 (빌드 대상)
│   ├── books-content.js       # 도서 스크래핑 오케스트레이터 (직접 사용)
│   ├── books-injected.js      # 도서 fetch/XHR 인터셉터 (페이지 컨텍스트, 직접 사용)
│   └── students-content.js    # 학생 데이터 수집 content script (직접 사용)
│
├── content/
│   └── content.css            # 웹 페이지에 주입되는 CSS
│
└── build/                     # esbuild 빌드 산출물 (git 추적 제외, 수동 편집 금지)
    ├── content/content.js
    ├── injected/injected.js
    └── books/books-content.js
```

---

## 3. 기술 스택

| 기술 | 역할 |
|---|---|
| Chrome Extension Manifest V3 | 확장프로그램 플랫폼 |
| Vanilla JavaScript (ES2020) | 모든 로직 (프레임워크 없음) |
| esbuild `^0.27.4` | 번들러/빌더 |
| `history-events ^1.0.4` | SPA 내비게이션 감지 (`pushState`/`replaceState` 이벤트화) |
| `@types/chrome ^0.1.37` | IDE Chrome API 자동완성용 타입 정의 |
| `chrome.storage.local` | 팝업 간 상태 영속 저장 (도서 탐색용) |
| `chrome.runtime.sendMessage` | 스크립트 간 메시지 통신 |
| `MutationObserver` | DOM 변경 감지 |
| fetch / XHR 몽키패칭 | TeachingOcean 내부 도서 API 응답 인터셉트 |
| Nuxt.js devalue 포맷 파싱 | `__NUXT_DATA__` flat array에서 학생 데이터 복원 |

---

## 4. 설정 파일 분석

### 4-1. `manifest.json`

```json
{
  "manifest_version": 3,
  "name": "TeachingOcean Student",
  "version": "1.0.0",
  "description": "TeachingOcean 학생용 크롬 확장프로그램",
  "action": { "default_popup": "popup/popup.html", "default_title": "TeachingOcean Student" },
  "background": { "service_worker": "background.js" },
  "content_scripts": [
    {
      "matches": ["https://www.teachingocean.co.kr/*"],
      "js": ["build/content/content.js"],
      "css": ["content/content.css"],
      "run_at": "document_end"
    },
    {
      "matches": ["https://www.teachingocean.co.kr/*"],
      "js": ["shared/constants.js", "src/books-content.js"],
      "run_at": "document_end"
    },
    {
      "matches": ["https://www.teachingocean.co.kr/*"],
      "js": ["src/students-content.js"],
      "run_at": "document_end"
    }
  ],
  "permissions": ["storage", "activeTab", "tabs", "windows"],
  "host_permissions": [
    "https://www.teachingocean.co.kr/*",
    "http://localhost:8081/*"
  ],
  "web_accessible_resources": [
    {
      "resources": ["build/injected/injected.js", "src/books-injected.js", "src/students-injected.js"],
      "matches": ["https://www.teachingocean.co.kr/*"]
    }
  ]
}
```

- **콘텐츠 스크립트 3세트**:
  - `build/content/content.js` — 학생 테이블 더블클릭
  - `src/books-content.js` — 도서 스크래핑
  - `src/students-content.js` — 학생 데이터 수집
- **`shared/constants.js`**: `books-content.js` 실행 전에 먼저 로드되어 전역 변수 `BOOK_SEARCH_STORAGE_KEYS`를 공급함
- **`web_accessible_resources`**: 페이지 컨텍스트에서 실행해야 하는 스크립트를 `<script>` 태그로 주입하기 위해 등록됨
  - 현재 워크스페이스 기준으로 `src/students-injected.js` 파일은 존재하지 않아, 참조가 남아있는 상태로 보인다.

### 4-2. `build.js` — esbuild 빌드 설정

| 진입점 | 출력 | 소스맵 | 번들 이유 |
|---|---|---|---|
| `src/content.js` | `build/content/content.js` | O | `history-events` npm 패키지 포함 필요 |
| `src/injected.js` | `build/injected/injected.js` | X | `history-events` import 번들링 |
| `src/books-content.js` | `build/books/books-content.js` | O | (현재 미사용, `src/` 직접 로드 중) |

> `src/books-injected.js`와 `src/students-content.js`는 빌드 없이 직접 사용한다. Chrome API를 사용하거나 npm 패키지 의존성이 없어 별도 번들링이 불필요하다.

### 4-3. `jsconfig.json`

- `checkJs: true` — 순수 JS 파일에도 TypeScript 수준 타입 검사 적용
- `lib: ["ES2020", "DOM"]` — ES2020 + 브라우저 DOM API 타입 사용
- `@types/chrome` 참조로 Chrome Extension API 자동완성 활성화
- `include`에 `shared/**/*` 포함 — `constants.js`의 전역 변수를 언어 서버가 인식하도록 설정

---

## 5. 파일별 상세 분석

### 5-1. `shared/constants.js`

`chrome.storage.local`에 저장할 키 이름을 한 곳에서 관리한다.

```js
const BOOK_SEARCH_STORAGE_KEYS = {
  STATUS: 'bookSearch_status',      // 'running' | 'done'
  PERCENT: 'bookSearch_percent',    // 0–100
  DONE_TEXT: 'bookSearch_doneText', // 완료 메시지 문자열
};
```

이 상수는 `popup.html`의 `<script src="../shared/constants.js">` 와 `manifest.json`의 콘텐츠 스크립트 배열에서 모두 참조되어 전역 변수로 노출된다. 각 파일에서는 구조 분해로 꺼내 사용한다.

```js
const { STATUS: STORAGE_STATUS, PERCENT: STORAGE_PERCENT, DONE_TEXT: STORAGE_DONE_TEXT } = BOOK_SEARCH_STORAGE_KEYS;
```

---

### 5-2. `background.js` — 서비스 워커

`API_URL = 'http://localhost:8081/api'`를 기준으로, 로컬 API에 대한 **저장/조회/관계 추가** 요청을 처리한다.

또한 대시보드(custom tab) UX를 위해:
- `fetchWithTimeout()`으로 요청 타임아웃(기본 15초)을 적용하고
- `normalizeFetchError()`로 사용자에게 보여줄 오류 메시지를 정규화한다.

#### `SAVE_BOOKS_API_REQUEST` — 도서 저장

`POST /api/books`에 도서 목록을 배열로 전송한다.

**필드 매핑** (TeachingOcean API → 저장 스키마):

| 원본 필드 | 저장 필드 |
|---|---|
| `bookName` | `title` |
| `authorName` | `author` |
| `publisherName` | `publisher` |
| `bookSectionType` | `category` |
| `readingLevel` | `level` |
| `raq` | `difficulty` |
| `bookNo` | `bookNo` |
| `bookImagePath` | `imageUrl` |

#### `SAVE_STUDENTS_API_REQUEST` — 학생 저장

`POST /api/students`에 학생 목록을 배열로 전송한다.

**필터 조건**: `accountType`이 없거나(`null`/`undefined`) `'CHIEF'`가 아닌 경우만 전송

**필드 매핑**:

| 원본 필드 | 저장 필드 |
|---|---|
| `name` | `name` |
| `accountId` | `loginId` |
| `protectorMobileNo` | `phone` |
| `schoolGrade` | `grade` |
| `readingLevel` | `level` |
| `accountNo` | `accountNo` |
| `accountStatus` | `stateStr` |
| `registerDatetime` | `joinedAt` |

서비스 워커가 이 역할을 담당하는 이유: 콘텐츠 스크립트는 `https://` 페이지에서 `http://` 로컬 서버에 직접 요청을 보낼 수 없지만(CORS/혼합 콘텐츠 제한), 서비스 워커는 이 제한을 받지 않는다.

#### `GET_STUDENTS_API_REQUEST` — 학생 목록 조회 (대시보드)

`GET /api/students`로 학생 목록을 조회하여 대시보드에서 사용한다.

#### `GET_BOOKS_BY_DIFFICULTY` — 난이도순 도서 조회 (대시보드)

`GET /api/books/by-difficulty`로 도서 목록을 조회하여 대시보드(책 목록/학생 책 추가 검색)에 사용한다.

#### `GET_STUDENT_BOOKS` — 학생별 읽은 책 조회 (대시보드)

`GET /api/student-books/students/:studentId`로 학생의 읽은 책 목록을 조회한다.  
다음 페이지는 쿼리 `?page=`로 요청한다(JPA `Pageable`과 동일하게 보통 0부터).

서비스 워커는 원본 `data`가 배열(구버전)이면 `books`만 사용하고 `hasNext: false`로 두고, 객체이면 `books`, `hasNext`, `pageNumber`, `studentId`를 그대로 정규화해  
`{ success: true, data: { books, hasNext, pageNumber, studentId } }` 형태로 대시보드에 넘긴다.

대시보드는 `hasNext`가 참일 때만 **더보기**를 노출하고, 클릭 시 `page = 현재 pageNumber + 1`로 다시 메시지를 보내 목록을 이어 붙인다.

#### `POST_STUDENT_BOOK` — 학생-책 관계 추가 (대시보드)

`POST /api/student-books`로 학생에게 책을 추가한다.

---

### 5-3. `src/content.js` — 학생 테이블 더블클릭 기능

`/personnel/students` 페이지에서 동작하는 IIFE.

**주요 상수 및 타이밍**:

| 상수 | 값 | 설명 |
|---|---|---|
| `TARGET_URL` | `.../personnel/students` | 기능 활성화 URL |
| `URL_CHANGE_DELAY` | 200ms | SPA 이동 후 init 지연 |
| `TABLE_OBSERVER_DEBOUNCE` | 50ms | table observer 디바운스 |
| `TABLE_CHECK_INTERVAL` | 200ms | 테이블 탐색 폴링 주기 |
| `TABLE_WATCH_TIMEOUT` | 15000ms | 테이블 대기 최대 시간 |

**동작 흐름**:
1. `build/injected/injected.js`를 `<script>` 태그로 페이지에 주입 → `changestate` 이벤트 활성화
2. `init()` 호출로 현재 URL이 타겟인지 확인
3. `setupTableAndTBody()`: `table[data-slot="base"] > tbody[data-slot="tbody"]`를 찾을 때까지 `MutationObserver` + `setInterval(200ms)` 복합 감시
4. 테이블 발견 시 `.teaching-ocean-ready` 클래스 추가(오렌지 테두리) + `dblclick` 리스너 등록
5. `dblclick` 발생 → 해당 `<tr>`의 두 번째 `<td>` 안의 `<p>` 텍스트를 `alert()`

---

### 5-4. `src/injected.js` — history-events 주입

```js
import 'history-events';
```

단 한 줄. esbuild가 `history-events` npm 패키지를 번들에 포함시켜 `build/injected/injected.js`를 생성한다. 이 번들이 페이지 컨텍스트에서 실행되면 `history.pushState`/`replaceState` 호출 시 `changestate` 커스텀 이벤트가 발생하게 된다.

---

### 5-5. `src/books-injected.js` — 도서 fetch/XHR 인터셉터 (페이지 컨텍스트)

페이지 자체의 JS 컨텍스트에서 실행되는 IIFE.

**이중 실행 방지**: `window.__teachingOceanBooksHooked` 플래그로 같은 페이지에서 두 번 실행되는 것을 차단한다.

**fetch 인터셉터**:
```js
const originalFetch = window.fetch;
window.fetch = function (...args) {
  return originalFetch.apply(this, args).then((response) => {
    response.clone().json().then(emitIfBooks).catch(() => {});
    return response;
  });
};
```
- `response.clone()`을 사용해 원본 스트림을 소비하지 않고 감시한다.

**XHR 인터셉터**:
```js
const originalSend = window.XMLHttpRequest.prototype.send;
window.XMLHttpRequest.prototype.send = function () {
  this.addEventListener('load', function () {
    try { emitIfBooks(JSON.parse(this.responseText)); } catch (_) {}
  });
  return originalSend.apply(this, arguments);
};
```

**`emitIfBooks` 로직**: 응답 JSON의 `payload.data.books` 필드가 존재하면 `payload.data` 전체를 `window.postMessage`로 content script에 전달한다.

---

### 5-6. `src/books-content.js` — 도서 스크래핑 오케스트레이터

**초기화**: 페이지 로드 시 이전 탐색 상태를 `chrome.storage.local`에서 지운다.

**핵심 상수**:

| 상수 | 값 | 설명 |
|---|---|---|
| `BOOKS_PATH` | `/books` | 기능 활성화 경로 |
| `ITEMS_PER_PAGE` | `20` | 페이지당 도서 수 (마지막 페이지 판단 기준) |
| `FIRST_LABELS` | `'First Page'` | 첫 페이지 버튼의 `aria-label` |
| `NEXT_LABELS` | `'Next Page'` | 다음 페이지 버튼의 `aria-label` |
| `MY_BOOK_LABELS` | `'보유도서만 보기'` | 필터 버튼의 `aria-label` |

**오버레이 UI**: 탐색 중 전체 화면 오버레이(`z-index: 2147483647`)를 띄워 페이지 조작을 차단하고 진행률(%)을 실시간 표시한다.

**`runBookSearch()` 메인 로직**:
1. 현재 페이지가 `/books`인지 확인
2. `ensureHookReady()` — `books-injected.js` 주입 후 `hook-ready` 메시지 대기 (타임아웃: 5초)
3. 페이지네이션 버튼과 `보유도서만 보기` 버튼 탐색
4. `보유도서만 보기` 필터의 `aria-checked`가 `'true'`가 아니면 클릭
5. `waitForNextResponse()` 리스너 먼저 등록 → 첫 페이지 버튼 클릭 → API 응답 대기
6. 응답에서 `total` 확정 후 루프 시작:
   - `sendSaveBooksApiRequest(list)` → background로 전송 → `localhost:8081` POST (await로 완료 대기)
   - `sendProgress(collected, total)` → 팝업 진행바 업데이트
   - `list.length < 20`이면 마지막 페이지로 판단, 루프 종료
   - 1초 대기 → 다음 페이지 클릭 → 응답 대기 → 반복
7. `sendDone(total)` 호출

**SPA 대응**:
- `changestate`/`popstate` 이벤트로 URL 변경 감지
- 이전 경로(`prevPath`)와 현재 경로를 비교해 `/books` 진입/이탈 여부 판단
- `/books` 진입 시 훅 재주입, 이탈 시 `__teachingOceanBooksHooked` 플래그 초기화

---

### 5-7. `src/students-content.js` — 학생 데이터 수집

`START_STUDENT_SEARCH` 메시지를 받으면 `__NUXT_DATA__`를 읽어 파싱하고 외부 API에 저장하는 content script.

**동작 흐름**:
1. `/personnel/students` 페이지인지 확인
2. `document.getElementById('__NUXT_DATA__')` 직접 읽기
3. `JSON.parse`로 flat array 복원
4. `parseStudents(raw)`로 학생 객체 배열 변환 및 `console.log` 출력
5. 전체 화면 오버레이(스피너) 표시
6. `SAVE_STUDENTS_API_REQUEST` 메시지로 background에 저장 요청 (5초 타임아웃)
7. 결과에 따라 오버레이 제거 후 `STUDENT_SEARCH_DONE` 또는 `STUDENT_SEARCH_ERROR` 전송

**자동 저장(auto-save)**:
- 학생 관리 페이지(`/personnel/students`)에 **직접 진입(새로고침 포함)**하거나
- SPA 라우팅으로 해당 경로로 **진입**하는 순간

`__NUXT_DATA__`가 존재하고 파싱이 가능하면 `SAVE_STUDENTS_API_REQUEST`를 자동으로 전송한다.  
이 자동 저장은 “데이터를 항상 최신으로 유지”하기 위한 보조 플로우이며, 기존의 수동 `START_STUDENT_SEARCH` 플로우도 그대로 유지된다.

**오버레이**: 회전하는 스피너(`@keyframes` 인라인 스타일) + 반투명 검은 배경. `<style>` 태그와 오버레이 `<div>` 모두 고유 ID로 관리하여 제거 시 깔끔하게 정리된다.

**`parseStudents(raw)` 파싱 로직**:

TeachingOcean은 Nuxt.js의 devalue 직렬화 포맷을 사용한다. flat array 안에서 `accountNo` 키를 가진 모든 객체를 찾고, 각 객체의 필드 값(숫자 인덱스)을 flat array에서 조회하여 학생 객체를 복원한다.

```
__NUXT_DATA__ flat array 예시:
[
  ...,
  29960,          ← index 41: 첫 번째 학생 accountNo 값
  "ssss",         ← index 42: accountId 값
  "김길동",        ← index 44: name 값
  "MIDDLE_2",     ← index 45: schoolGrade 값
  ...,
  { "accountNo": 41, "accountId": 42, "name": 44, "schoolGrade": 45, ... },  ← 학생 스키마 객체
]
```

- 스키마 객체의 각 필드 값은 flat array 내 실제 값의 **절대 인덱스**를 가리킨다.
- 여러 필드가 같은 인덱스를 공유할 수 있다. (동일 값을 devalue가 인덱스 재사용으로 압축)

---

### 5-8. `popup/` — 확장프로그램 팝업

**`popup.html`** 주요 엘리먼트:

| 엘리먼트 | 용도 |
|---|---|
| `#bookSearchBtn` | 책 종류 갱신 버튼 |
| `#bookSearchProgress` / `#progressFill` / `#progressText` | 도서 탐색 진행바 |
| `#bookSearchDone` | 도서 탐색 완료 메시지 |
| `#bookSearchError` | 도서 탐색 오류 메시지 |
| `#studentSearchBtn` | 학생 데이터 갱신 버튼 |
| `#studentSearchDone` | 학생 탐색 완료 메시지 |
| `#studentSearchError` | 학생 탐색 오류/안내 메시지 |
| `#openBookProgressBtn` | 대시보드(학생/책) 페이지 열기 버튼 |
| `#progressError` | 대시보드 오픈 조건 미충족 안내 |

**`popup.js`** 동작:
1. **DOMContentLoaded**: `chrome.storage.local`에서 도서 탐색 상태(`running`/`done`)를 복원. `running` 상태이면 두 버튼(`bookSearchBtn`, `studentSearchBtn`) 모두 비활성화
2. **책 탐색 버튼**: URL이 `teachingocean.co.kr/books`인지 검증 → `START_BOOK_SEARCH` 전송. 탐색 시작 시 두 버튼 모두 비활성화
3. **학생 탐색 버튼**: URL이 `teachingocean.co.kr/personnel/students`인지 검증 → 다른 페이지면 `#studentSearchError`에 안내 문구 표시 → `START_STUDENT_SEARCH` 전송
4. **대시보드 버튼**: 현재 탭 URL이 `/personnel/students`를 포함할 때만 `custom-tabs/dashboard.html`을 연다
   - 이미 같은 URL 탭이 열려 있으면 해당 탭을 활성화하고 창을 포커싱한 뒤, 최신 상태 반영을 위해 리로드한다
5. **메시지 수신**: `BOOK_SEARCH_PROGRESS/DONE/ERROR`, `STUDENT_SEARCH_DONE/ERROR`에 따라 각 UI 갱신. 도서 탐색 완료/오류 시 두 버튼 모두 재활성화

**`popup.css`**: 시스템 폰트, 초록색(`#059669`) 버튼과 진행바, 앰버색 안내 박스.

---

### 5-9. `content/content.css` — 페이지 주입 CSS

```css
tbody.teaching-ocean-ready {
  border: 3px solid #ffa500;
  user-select: none;
}
tbody.teaching-ocean-ready tr:hover {
  background-color: rgba(0, 0, 0, 0.06);
}
```

학생 테이블에 더블클릭 리스너가 등록되면 오렌지 테두리로 시각적 피드백을 제공한다.

---

### 5-10. `custom-tabs/` — 대시보드(확장 내부 페이지)

대시보드는 TeachingOcean 웹페이지 위에 UI를 “덧씌우는” 방식이 아니라, 확장 내부 페이지(Extension page)로 별도 UI를 제공한다.  
데이터는 `dashboard.*`가 직접 서버에 접근하지 않고, 항상 `background.js`를 통해 로컬 API와 통신한다.

**파일 역할 분리**:

- **`custom-tabs/dashboard.html`**: 탭 UI 골격 + 스크립트 로딩 순서
- **`custom-tabs/dashboard.js`**: 초기 부팅, 탭 전환, 데이터 캐싱(학생/책) 오케스트레이션
  - `GET_STUDENTS_API_REQUEST`, `GET_BOOKS_BY_DIFFICULTY`를 병렬로 호출해 캐시한 뒤 렌더링
- **`custom-tabs/dashboard-student.js`**: 학생 목록/검색/정렬 + 학생 상세(읽은 책 조회/추가)
  - 학생 클릭 → `GET_STUDENT_BOOKS`
  - 책 검색/선택 → `POST_STUDENT_BOOK`
- **`custom-tabs/dashboard-book.js`**: 책 카드(표지/메타/레벨/난이도) 렌더링
- **`custom-tabs/dashboard-util.js`**: 공용 포매팅(학년/레벨/전화) + 색상 매핑 + 상태 라벨링
- **`custom-tabs/dashboard.css`**: 대시보드 전체 스타일

## 6. 아키텍처 다이어그램

### 6-1. 기능 1: 학생 테이블 더블클릭

```mermaid
flowchart TD
    A[페이지 로드 또는 SPA 이동] --> B{URL이 /personnel/students?}
    B -- No --> C[대기]
    B -- Yes --> D["build/injected/injected.js 주입\n(history-events 활성화)"]
    D --> E["MutationObserver + setInterval(200ms)\ntable 탐색 시작 (최대 15초)"]
    E --> F["table[data-slot=base] >\ntbody[data-slot=tbody] 발견"]
    F --> G[".teaching-ocean-ready 클래스 추가\ndblclick 리스너 등록"]
    G --> H[사용자 행 더블클릭]
    H --> I["두 번째 td > p 텍스트 읽기"]
    I --> J["alert(학생이름)"]
```

### 6-2. 기능 2: 학생 데이터 수집

```mermaid
flowchart TD
    User[사용자] -- "팝업에서 '학생 데이터 갱신' 클릭" --> popupJs[popup.js]
    popupJs -- "URL 검증\n/personnel/students?" --> validate{URL 검증}
    validate -- Fail --> errMsg["#studentSearchError 안내 문구 표시"]
    validate -- Pass --> msg["chrome.tabs.sendMessage\nSTART_STUDENT_SEARCH"]
    msg --> studentsContent["students-content.js\n(Content Script)"]
    studentsContent -- "document.getElementById\n('__NUXT_DATA__')" --> nuxtData["script#__NUXT_DATA__\n(DOM 직접 읽기)"]
    nuxtData -- "JSON.parse → flat array" --> studentsContent
    studentsContent -- "parseStudents(raw)\n스키마 객체 탐색 + 인덱스 조회" --> parsed["학생 객체 배열"]
    parsed -- "console.log" --> devtools[DevTools Console]
    studentsContent -- "SAVE_STUDENTS_API_REQUEST" --> bgJs[background.js]
    bgJs -- "ACTIVE 필터 + CHIEF 제외\nPOST /api/students" --> api["http://localhost:8081/api/students"]
    api -- "응답" --> bgJs
    bgJs -- "sendResponse" --> studentsContent
    studentsContent -- "STUDENT_SEARCH_DONE" --> popupJs
    popupJs -- "완료 메시지 표시" --> popupUI[팝업 UI]
```

### 6-3. 기능 3: 도서 목록 수집

```mermaid
flowchart TD
    User[사용자] -- "팝업에서 '책 종류 갱신' 클릭" --> popupJs[popup.js]
    popupJs -- "현재 탭이 /books인지 확인" --> validate{URL 검증}
    validate -- Fail --> error[오류 메시지 표시]
    validate -- Pass --> msg1["chrome.tabs.sendMessage\nSTART_BOOK_SEARCH"]
    msg1 --> booksContent["books-content.js\n(Content Script)"]
    booksContent --> overlay[전체 화면 오버레이 표시]
    booksContent --> inject["src/books-injected.js 주입\n(페이지 컨텍스트)"]
    inject --> hookReady["hook-ready\n(window.postMessage)"]
    hookReady --> booksContent
    booksContent --> filter["보유도서만 보기 필터 활성화\n(aria-checked 확인)"]
    filter --> loop[첫 페이지 버튼 클릭]

    subgraph pageLoop [페이지 반복]
        loop --> wait["waitForNextResponse()\napi-response 대기"]
        wait --> got["books 데이터 수신"]
        got --> save["SAVE_BOOKS_API_REQUEST\n→ background.js (await)"]
        save --> api["POST http://localhost:8081/api/books"]
        api --> progress["BOOK_SEARCH_PROGRESS\n→ popup 진행바 업데이트"]
        progress --> check{list.length < 20?}
        check -- No --> sleep["1초 대기 → 다음 페이지 클릭"]
        sleep --> wait
        check -- Yes --> done["BOOK_SEARCH_DONE 전송\n오버레이 제거"]
    end

    done --> popupDone[팝업 완료 메시지 표시]
```

### 6-4. 전체 컨텍스트 통신 구조

```mermaid
flowchart LR
    subgraph pageCtx [페이지 컨텍스트]
        booksInjected["books-injected.js\n(도서 fetch/XHR 인터셉터)"]
        injectedJs["injected.js\n(history-events)"]
    end

    subgraph contentCtx [콘텐츠 스크립트 컨텍스트]
        contentJs["content.js\n(학생 테이블 더블클릭)"]
        booksContent["books-content.js\n(도서 스크래핑)"]
        studentsContent["students-content.js\n(학생 데이터 수집)"]
    end

    subgraph extensionCtx [확장프로그램 컨텍스트]
        popupJs["popup.js"]
        bgJs["background.js\n(서비스 워커)"]
        dashboard["custom-tabs/dashboard.html\n(대시보드: Extension page)"]
    end

    booksInjected -- "window.postMessage\nhook-ready / api-response" --> booksContent
    injectedJs -- "window.dispatchEvent\nchangestate" --> contentJs
    booksContent -- "chrome.runtime.sendMessage\nSAVE_BOOKS_API_REQUEST" --> bgJs
    booksContent -- "chrome.runtime.sendMessage\nBOOK_SEARCH_PROGRESS/DONE/ERROR" --> popupJs
    studentsContent -- "chrome.runtime.sendMessage\nSAVE_STUDENTS_API_REQUEST" --> bgJs
    studentsContent -- "chrome.runtime.sendMessage\nSTUDENT_SEARCH_DONE/ERROR" --> popupJs
    popupJs -- "chrome.tabs.sendMessage\nSTART_BOOK_SEARCH" --> booksContent
    popupJs -- "chrome.tabs.sendMessage\nSTART_STUDENT_SEARCH" --> studentsContent
    popupJs -- "chrome.tabs.create/update\n(custom-tabs/dashboard.html)" --> dashboard

    dashboard -- "chrome.runtime.sendMessage\nGET_STUDENTS_API_REQUEST" --> bgJs
    dashboard -- "chrome.runtime.sendMessage\nGET_BOOKS_BY_DIFFICULTY" --> bgJs
    dashboard -- "chrome.runtime.sendMessage\nGET_STUDENT_BOOKS / POST_STUDENT_BOOK" --> bgJs

    bgJs -- "fetch (GET/POST)" --> localApi["http://localhost:8081/api/*"]
```

### 6-5. 기능 4: 대시보드(학생/책 조회 + 학생별 책 추가)

```mermaid
flowchart TD
    User[사용자] -- "팝업에서 '책 진행상황' 클릭" --> popupJs[popup.js]
    popupJs -- "현재 탭이 /personnel/students?" --> guard{URL 가드}
    guard -- Fail --> err["popup: progressError 표시"]
    guard -- Pass --> open["chrome.tabs.create/update\ncustom-tabs/dashboard.html"]

    open --> dash["dashboard.html\n(Extension page)"]
    dash --> init["dashboard.js init()"]
    init --> api1["GET_STUDENTS_API_REQUEST"]
    init --> api2["GET_BOOKS_BY_DIFFICULTY"]
    api1 --> bg[background.js]
    api2 --> bg
    bg --> localApi["http://localhost:8081/api/*"]
    localApi --> bg
    bg --> dash

    dash -- "학생 선택" --> sel[학생 상세 렌더]
    sel --> getBooks["GET_STUDENT_BOOKS"]
    getBooks --> bg
    bg --> localApi
    bg --> dash

    dash -- "책 검색/선택" --> add["POST_STUDENT_BOOK"]
    add --> bg
    bg --> localApi
    bg --> dash
```

---

## 7. 메시지 타입 정리

| 메시지 타입 | 방향 | 전송 방법 | 설명 |
|---|---|---|---|
| `START_BOOK_SEARCH` | popup → content | `chrome.tabs.sendMessage` | 도서 탐색 시작 트리거 |
| `hook-ready` | injected → content | `window.postMessage` | 도서 fetch/XHR 훅 설치 완료 신호 |
| `api-response` | injected → content | `window.postMessage` | 인터셉트된 도서 API 응답 전달 |
| `SAVE_BOOKS_API_REQUEST` | content → background | `chrome.runtime.sendMessage` | 도서 목록 외부 API 저장 요청 |
| `BOOK_SEARCH_PROGRESS` | content → runtime | `chrome.runtime.sendMessage` | 도서 탐색 진행률 업데이트 |
| `BOOK_SEARCH_DONE` | content → runtime | `chrome.runtime.sendMessage` | 도서 탐색 완료 알림 (`doneText` 포함) |
| `BOOK_SEARCH_ERROR` | content → runtime | `chrome.runtime.sendMessage` | 도서 탐색 오류 발생 알림 |
| `START_STUDENT_SEARCH` | popup → content | `chrome.tabs.sendMessage` | 학생 탐색 시작 트리거 |
| `SAVE_STUDENTS_API_REQUEST` | content → background | `chrome.runtime.sendMessage` | 학생 목록 외부 API 저장 요청 |
| `STUDENT_SEARCH_DONE` | content → runtime | `chrome.runtime.sendMessage` | 학생 탐색 완료 알림 (`doneText` 포함) |
| `STUDENT_SEARCH_ERROR` | content → runtime | `chrome.runtime.sendMessage` | 학생 탐색 오류 발생 알림 |
| `GET_STUDENTS_API_REQUEST` | dashboard → background | `chrome.runtime.sendMessage` | 대시보드용 학생 목록 조회 |
| `GET_BOOKS_BY_DIFFICULTY` | dashboard → background | `chrome.runtime.sendMessage` | 대시보드용 난이도순 책 목록 조회 |
| `GET_STUDENT_BOOKS` | dashboard → background | `chrome.runtime.sendMessage` | 학생별 읽은 책 조회 |
| `POST_STUDENT_BOOK` | dashboard → background | `chrome.runtime.sendMessage` | 학생에게 책 추가(관계 생성) |

---

## 8. API 정보

### 8-1. TeachingOcean 내부 도서 API (인터셉트 대상)

- 정확한 URL은 코드에서 확인 불가 (인터셉터가 모든 요청 응답을 감시하는 방식)
- 탐지 조건: 응답 JSON에 `data.books` 필드가 존재할 때
- 응답 구조 (추론):

```json
{
  "data": {
    "books": {
      "list": [
        {
          "bookName": "...",
          "authorName": "...",
          "publisherName": "...",
          "bookSectionType": "...",
          "readingLevel": "...",
          "raq": "...",
          "bookNo": "...",
          "bookImagePath": "..."
        }
      ],
      "total": 150
    }
  }
}
```

- 페이지당 20건 반환, `list.length < 20`이면 마지막 페이지로 판단

### 8-2. TeachingOcean 학생 데이터 (`__NUXT_DATA__`)

- 별도 API 호출 없이 페이지 HTML에 내장된 `<script id="__NUXT_DATA__" type="application/json">` 태그를 직접 읽음
- Nuxt.js devalue 포맷: flat array 안에 값과 스키마 객체가 혼합
- 학생 스키마 객체 식별 조건: `accountNo` 키를 가진 객체
- 주요 학생 필드: `accountNo`, `accountId`, `accountStatus`, `accountType`, `name`, `schoolGrade`, `protectorMobileNo`, `readingLevel` 등

### 8-3. 로컬 외부 API

| 엔드포인트 | 메서드 | 용도 |
|---|---|---|
| `http://localhost:8081/api/books` | POST | 스크래핑한 책 목록 저장 |
| `http://localhost:8081/api/students` | POST | 스크래핑한 학생 목록 저장 |
| `http://localhost:8081/api/students` | GET | 대시보드 학생 목록 조회 |
| `http://localhost:8081/api/books/by-difficulty` | GET | 대시보드 책 목록 조회 |
| `http://localhost:8081/api/student-books/students/:studentId` | GET | 학생별 읽은 책 조회 |
| `http://localhost:8081/api/student-books` | POST | 학생-책 관계 추가 |

---

## 9. chrome.storage.local 상태 관리

팝업을 닫고 다시 열어도 도서 탐색 상태가 유지되도록 세 가지 키를 사용한다. (학생 탐색은 저장 상태 없음)

| 키 | 값 타입 | 설명 |
|---|---|---|
| `bookSearch_status` | `'running'` \| `'done'` | 현재 도서 탐색 상태 |
| `bookSearch_percent` | `number` (0–100) | 현재 진행률 |
| `bookSearch_doneText` | `string` | 완료 메시지 (예: "탐색 완료 – 총 150권") |

**초기화 시점**:
- 페이지 새로고침 시: `books-content.js` 상단에서 세 키 전부 삭제
- 탐색 오류 시: `sendError()`에서 삭제

---

## 10. 핵심 설계 결정

### 10-1. 두 컨텍스트 분리 (Isolated World vs Page Context)

Chrome 콘텐츠 스크립트는 페이지의 JS 전역 객체(`window.fetch`, `XMLHttpRequest`)를 공유하지 않는 격리된 컨텍스트에서 실행된다. 따라서 fetch/XHR을 인터셉트하거나 `history-events`를 실제 페이지에 적용하려면 반드시 `<script>` 태그를 동적으로 삽입하여 **페이지 컨텍스트**에서 실행해야 한다. 인터셉터 결과는 `window.postMessage`로 다시 콘텐츠 스크립트로 전달한다.

단, `students-content.js`는 `__NUXT_DATA__` DOM 요소를 직접 읽는 방식이므로 별도 페이지 컨텍스트 주입이 불필요하다.

### 10-2. 학생 데이터를 `__NUXT_DATA__`에서 직접 읽는 이유

TeachingOcean은 Nuxt.js SSR 앱으로, 초기 페이지 HTML에 `<script id="__NUXT_DATA__">` 태그로 서버에서 조회한 데이터를 내장한다. 콘텐츠 스크립트는 DOM에 직접 접근할 수 있으므로, fetch/XHR 인터셉트 없이도 이 태그를 읽어 학생 데이터를 얻을 수 있다. 페이지 새로고침 후 사용을 권장하는 이유도 이 때문이다.

### 10-3. `books-injected.js`를 빌드하지 않는 이유

페이지 컨텍스트에서 실행되는 이 파일은:
- Chrome API를 사용하지 않음
- npm 패키지 의존성이 없음
- esbuild 번들링 없이도 브라우저에서 바로 실행 가능

따라서 `build.js`에서 의도적으로 빌드 대상에서 제외하고 `web_accessible_resources`에 직접 등록하여 사용한다.

### 10-4. 상태를 `chrome.storage.local`에 영속화

도서 스크래핑은 수분이 걸릴 수 있는 작업이다. 팝업은 언제든지 닫힐 수 있으므로, 진행 상태(`status`, `percent`, `doneText`)를 메모리 대신 `chrome.storage.local`에 저장하여 팝업을 다시 열었을 때 정확한 상태를 복원한다. 상태 키는 `shared/constants.js`에서 중앙 관리한다.

### 10-5. 서비스 워커에서 `http://` 요청 처리

콘텐츠 스크립트는 `https://` 페이지에서 `http://` 엔드포인트로 요청을 보낼 경우 혼합 콘텐츠(Mixed Content) 정책에 의해 차단된다. 서비스 워커는 이 제약을 받지 않으므로 `background.js`가 외부 API 호출을 대신 담당한다.

### 10-6. 리스너를 클릭보다 먼저 등록

```js
// 리스너를 먼저 등록한 뒤 클릭해야 빠른 응답을 놓치지 않는다
let responsePending = waitForNextResponse();
booksDomFn.safeClick(firstBtn);
let responseBooks = await responsePending;
```

버튼을 클릭하기 전에 `waitForNextResponse()` Promise를 먼저 등록함으로써, API 응답이 클릭 직후 즉시 오더라도 놓치지 않도록 보장한다. 동일 페이지를 재클릭 시 API 호출이 발생하지 않을 수 있으므로, 탐색 종료 후 첫 페이지로 복귀하는 클릭은 제거하여 재탐색 시 안정성을 확보한다.

### 10-7. 학생 데이터 필터링 (`accountType`)

학생 목록에는 일반 학생 외에 대표 계정(`CHIEF`)이 포함될 수 있다. `accountType` 필드가 없는 경우도 있으므로(`null`/`undefined`) 값이 존재할 때만 필터링한다.

```js
.filter(({ accountStatus, accountType }) =>
  accountStatus === 'ACTIVE' &&
  (accountType == null || accountType !== 'CHIEF')
)
```

> 최신 코드 기준으로는 `background.js`에서 **`accountStatus === 'ACTIVE'` 필터는 적용하지 않고**, `CHIEF` 제외만 적용한다.
