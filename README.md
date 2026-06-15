# TeachingOcean Student - Chrome Extension

TeachingOcean 관리자용 크롬 확장프로그램입니다.

## 프로젝트 구조

```
teachingocean-student/
├── manifest.json                   # 확장프로그램 설정 (Manifest V3)
├── background.js                   # Service Worker - 로컬 API 게이트웨이(저장/조회/관계추가)
├── shared/
│   └── constants.js                # 공통 상수 (storage 키 등)
├── popup/
│   ├── popup.html                  # 팝업 UI
│   ├── popup.css                   # 팝업 스타일
│   └── popup.js                    # 팝업 로직
├── custom-tabs/
│   ├── dashboard.html              # 대시보드(학생/책) 확장 내부 페이지
│   ├── dashboard.css               # 대시보드 스타일
│   ├── dashboard.js                # 대시보드 부팅/탭 전환/데이터 로딩
│   ├── dashboard-util.js           # 공용 포매팅/색상 매핑 유틸
│   ├── dashboard-student.js        # 학생 목록/검색/상세(읽은 책 조회/추가)
│   └── dashboard-book.js           # 책 목록 렌더링
├── src/
│   ├── content.js                  # 학생 테이블 더블클릭 기능 소스
│   ├── injected.js                 # history-events 주입 소스
│   ├── books-content.js            # 도서 탐색 content script 소스
│   ├── books-injected.js           # 도서 탐색 fetch/XHR 인터셉터 (page context)
│   └── students-content.js         # 학생 데이터 수집 content script
├── build/
│   ├── content/content.js          # src/content.js 빌드 결과물
│   ├── injected/injected.js        # src/injected.js 빌드 결과물
│   └── books/books-content.js      # src/books-content.js 빌드 결과물
├── content/
│   └── content.css                 # 웹 페이지 주입 스타일
├── build.js                        # esbuild 빌드 스크립트
└── icons/                          # 아이콘 (16x16, 48x48, 128x128 PNG)
```

## 주요 기능

### 학생 테이블 더블클릭
- `teachingocean.co.kr/personnel/students` 페이지에서 테이블 행을 더블클릭하면 해당 셀 값을 알림으로 표시합니다.
- SPA 네비게이션(`history-events` 라이브러리)을 감지해 동적으로 테이블에 이벤트를 적용합니다.

### 학생 데이터 갱신
- `teachingocean.co.kr/personnel/students` 페이지에서 팝업의 **학생 데이터 갱신** 버튼을 클릭하면 현재 페이지의 학생 목록을 수집하여 외부 API에 저장합니다.
- TeachingOcean은 Nuxt.js 앱으로, SSR 시 페이지 HTML에 `<script id="__NUXT_DATA__" type="application/json">` 태그로 초기 데이터를 내장합니다.
- 해당 태그를 직접 읽어 Nuxt devalue 포맷(flat array + 스키마 객체)을 파싱하여 학생 객체 배열로 복원합니다.
- 수집 중 전체 화면 스피너 오버레이를 표시하여 진행 상태를 안내합니다.
- **페이지 새로고침 후 사용을 권장합니다.** (`__NUXT_DATA__`는 최초 SSR 시점의 데이터를 담고 있습니다.)
- 다른 페이지에서 버튼 클릭 시 안내 문구를 팝업에 표시합니다.
  - (추가) 학생 관리 페이지에 새로고침/진입 시 `__NUXT_DATA__`가 존재하면 자동으로 저장 요청을 보내는 **자동 저장(auto-save)**가 포함되어 있습니다.

#### Nuxt devalue 파싱 방식
TeachingOcean의 학생 데이터는 아래와 같은 flat array 구조로 내장됩니다.

```json
[
  29960, "ssss", "WAIT", "sss@naver.com", "김길동", "땡떙중학교", "MIDDLE_2",
  { "accountNo": 41, "accountId": 42, "name": 44, "schoolName": 32, ... },
  29961, "ttt", "ttt@naver.com", "홍길동", ...
]
```

- flat array 안에서 `accountNo` 키를 가진 객체가 학생 1명을 나타냅니다.
- 객체의 각 필드 값은 flat array 내 실제 값의 인덱스입니다. (`array[41]` = 29960 → `accountNo: 29960`)
- 여러 필드가 같은 인덱스를 가리킬 수 있습니다. (동일 값을 devalue가 인덱스 재사용으로 압축)

#### 저장 필터 조건
외부 API에 전송하기 전에 아래 조건으로 필터링합니다.
- `accountType`이 `'CHIEF'`인 계정 제외 (값이 없는 경우는 포함)

### 도서 종류 갱신
- `teachingocean.co.kr/books` 페이지에서 팝업의 **책 종류 갱신** 버튼을 클릭하면 전체 보유 도서를 자동으로 수집합니다.
- fetch/XHR을 인터셉트해 API 응답 데이터를 수집하며, 페이지 조작 동안 전체 화면 오버레이로 안내합니다.
- 수집된 도서 목록은 `background.js`를 통해 외부 API(`http://localhost:8081/api/books`)로 전송합니다.
- 팝업에서 탐색 진행률(%)을 실시간으로 확인할 수 있으며, 팝업을 닫았다 열어도 상태가 복원됩니다.

### 대시보드(책 진행상황)
- 팝업의 **책 진행상황** 버튼을 누르면 확장 내부 페이지 `custom-tabs/dashboard.html`을 열어 **학생/책 목록을 조회**할 수 있습니다.
- 학생을 선택하면 해당 학생의 **읽은 책 목록 조회**가 가능하며, 검색으로 책을 찾아 **학생에게 책 추가**(관계 생성)할 수 있습니다.
- 대시보드 데이터는 TeachingOcean 페이지에서 직접 가져오는 것이 아니라, `background.js`를 통해 로컬 API를 호출해 가져옵니다.

## 빌드

```bash
npm install
npm run build    # 전체 빌드
npm run watch    # 파일 변경 감지 자동 빌드
```

### 빌드 대상

| 소스 | 출력 |
|---|---|
| `src/content.js` | `build/content/content.js` |
| `src/injected.js` | `build/injected/injected.js` |
| `src/books-content.js` | `build/books/books-content.js` |

> `src/books-injected.js`, `src/students-content.js`는 빌드 없이 직접 사용합니다. (`manifest.json`의 `content_scripts` / `web_accessible_resources` 등록)
>
> `build/`는 빌드 산출물 디렉토리이며, 현재 레포에서는 `.gitignore`로 추적하지 않습니다.

## 설치 방법

1. Chrome에서 `chrome://extensions` 접속
2. **개발자 모드** 활성화
3. **압축해제된 확장 프로그램을 로드합니다** 클릭
4. 이 프로젝트 폴더 선택

## 주요 구성 요소

| 파일 | 역할 |
|---|---|
| `manifest.json` | 확장프로그램 메타데이터, 권한, 스크립트 등록 |
| `background.js` | Service Worker - 로컬 API 호출(저장/조회/학생-책 추가) 처리 |
| `shared/constants.js` | chrome.storage.local 키 등 공통 상수 |
| `popup/` | 툴바 아이콘 클릭 시 표시되는 팝업 UI |
| `custom-tabs/` | 대시보드(확장 내부 페이지) UI |
| `src/content.js` | 학생 테이블 더블클릭 기능 |
| `src/books-content.js` | 도서 탐색 로직 (페이지 네비게이션, API 인터셉트) |
| `src/books-injected.js` | page context에서 도서 fetch/XHR 인터셉터 설치 |
| `src/students-content.js` | 학생 데이터 수집 (`__NUXT_DATA__` 파싱 + 외부 API 저장) |

## 외부 API

| 엔드포인트 | 메서드 | 설명 |
|---|---|---|
| `http://localhost:8081/api/books` | POST | 도서 목록 저장 |
| `http://localhost:8081/api/students` | POST | 학생 목록 저장 |
| `http://localhost:8081/api/students` | GET | 학생 목록 조회(대시보드) |
| `http://localhost:8081/api/books/by-difficulty` | GET | 책 목록 조회(대시보드) |
| `http://localhost:8081/api/student-books/students/:studentId` | GET | 학생별 읽은 책 조회 |
| `http://localhost:8081/api/student-books` | POST | 학생-책 관계 추가 |

## 권한

| 권한 | 용도 |
|---|---|
| `storage` | `chrome.storage.local` - 탐색 상태 저장 |
| `activeTab` | 현재 탭 정보 접근 |
| `tabs` | 탭 ID로 content script에 메시지 전송 |
| `windows` | 대시보드 탭이 이미 열려 있을 때 해당 창 포커싱 |
| `host_permissions` | teachingocean.co.kr content script 실행, localhost API 요청 |

## 아이콘 추가

Chrome Web Store 배포 시 `icons/` 폴더에 PNG 파일을 추가하고 `manifest.json`에 등록하세요.

```json
"icons": {
  "16": "icons/icon16.png",
  "48": "icons/icon48.png",
  "128": "icons/icon128.png"
}
```
