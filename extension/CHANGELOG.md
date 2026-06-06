# CHANGELOG — Harmony PMS Sync Extension

All notable changes to this project will be documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).
Versioning follows [Semantic Versioning](https://semver.org/).

## [1.5.10] — 2026-06-06

### Fixed (긴급 롤백 — 매출 합 어긋남)
- **endpoint 롤백**: `selectCreditTranList.do` → `selectCommonMngPopupList.do` (v1.5.6~1.5.8 안정 endpoint)
- **body 구조 롤백**: `popType=tranCalender / trGubnCode=trCnt / tranRcvDate` 형식으로 복귀
- v1.5.9에서 selectCreditTranList.do로 전환 후 매출 합 어긋남 발견 (보스 보고) — 즉시 되돌림
- 거기 잡힌 거래 수 / 가맹점 필터링 동작이 기존과 달라 매출 합 결과가 변형됐던 것으로 추정 (응답 형식 추가 조사 필요)
- 매출 합산 정확성이 최우선 — 시간대별 위젯은 selectCommonMngPopupList.do 응답에 시간 필드 있는지 v1.5.8 진단 로그로 먼저 확인 후 결정

### Preserved
- `aggregateSemplusTransactions`의 `trTime`/`hour`/`details.hourly` 저장 로직은 유지 (시간 필드 있으면 자동 저장, 없으면 null/0)
- v1.5.8 진단 로그(`샘플 거래 전체 키`)도 유지 → 보스 동기화 1회 돌리면 selectCommonMngPopupList.do 응답에 시간 필드 있는지 확인 가능

---

## [1.5.9] — 2026-06-06

### Changed (SemPlus endpoint 전환 + 시간대 데이터 수집)
- **endpoint 전환**: `CommonMng/selectCommonMngPopupList.do` → **`TranLstMng/selectCreditTranList.do`** (보스 지시 — 시간내역리포트가 아닌 거래내역 endpoint)
- **body 구조 변경**: `popType/tranCalender` → `fromDate/toDate/fromTime/toTime/dayGubn=T/qKind=1/custClsf=1/userGubnCode=MER/crdfiGubn=1/ftKind=1/scrnNm=SP06010`
- **응답 필드 매핑**: 거래마다 `trTime`(HHMMSS), `trDate`(YYYYMMDD), `trAmt`(거래금액), `trGubnNm`(승인/취소) — 시간 정보 직접 사용 가능
- `aggregateSemplusTransactions`: `transactions[]`에 `trTime`(HHMMSS), `hour`(0~23) 저장
- 매장×일자별 `details.hourly` (24시간 매출 합) + `details.hourlyCount` (24시간 거래 건수) 누적 저장
- **취소건 시간대 누적에서 제외** (보스 지시: 취소 제외)

### Note
- 매출 합산 정확도는 기존 endpoint와 동일하게 유지될 예정 (validate 필요)
- 보스 다시 로드 후 동기화 한 번 돌리면 시간대 데이터 확보 → hotelsite 시간대별 매출 위젯 즉시 추가 가능

---

## [1.5.8] — 2026-06-06

### Added (SemPlus 시간대별 매출 진단)
- **샘플 거래 전체 키 dump 로그** — `Object.keys(sample).sort()` + 첫 2000자 raw 값 (시간 필드명 발견용)
- **시간 후보 키 자동 추출** — `/tm$|time$|hour|hh|승인.*시|tran.*tm|payTm|aprvTm|trTm|trnsacTm/i` 패턴으로 필터링해 콘솔 출력
- `aggregateSemplusTransactions`: 후보 필드(`aprvTm`/`tranTm`/`trnsacTm`/`trTm`/`payTm`/`tranTime`/`trTime`/`approvalTime`/`aprvTime`/`aprvDtTm`/`tranDtTm`) 중 첫 매치를 `transactions[].trTime`으로 저장
- **목적**: 동기화 한 번 돌려서 콘솔 로그로 정확한 시간 필드명 파악 → hotelsite 시간대별 매출 위젯 데이터 준비

---

## [1.5.7] — 2026-06-05

### Removed
- **부킹닷컴 재고 수정 TEST 버튼** — 팝업의 빨간 테두리 "재고 수정 TEST (6/1 더블룸 → 1)" 버튼/핸들러 제거. 운영 환경에 실수 클릭 시 실제 재고가 바뀔 위험 차단. service-worker의 `pushBookingInventory` 함수는 미래 자동화 위해 보존

### Added
- **SemPlus 로그인 페이지 자동 감지** — `semplusFetchInPage`가 시작 시 URL에 `login/signin/auth` 포함 또는 password 입력란/login 폼이 보이면 `loginRequired: true` 반환
- `performSemplusSync`가 `loginRequired` 응답 수신 시 sync_status에 `state: 'login_required'` 저장 + `Error('SEMPLUS_LOGIN_REQUIRED')` throw → hotelsite가 그 메시지 감지해 SemPlus 새 탭 자동 오픈

---

## [1.5.6] — 2026-06-02

### Fixed (PMS URL 보스 기본 화면과 일치)
- **`printDiv=saleCout` 파라미터 제거**: 기존 동기화 URL은 `?sosok=1&date=YYYYMMDD&printDiv=saleCout`였는데, 보스가 PMS 사이트에서 보시는 기본 URL은 `?sosok=1`. `printDiv=saleCout`이 일부 records를 제외하는 출력 모드로 추정됨 — 5/1 PMS 12,761,750 vs Firestore 11,499,250 차이의 직접 원인일 가능성 높음
- 수정 후 URL: `?sosok=1&date=YYYYMMDD` (보스 기본 화면과 동일)

---

## [1.5.5] — 2026-06-02

### Fixed (PMS records 누락·합계 행 손실 진단)
- **AJAX 로드 대기 1500ms → 3500ms**: PMS 객실판매 보고서가 records 많을 때(연휴 등) 1500ms 안에 DOM 완성 못 하던 문제 추정. 5월 동기화 시 5/1에 PMS 화면 합계(12,761,750)와 Firestore 저장값(11,499,250) 차이 1,262,500 발생 — records 일부 또는 합계 행 자체가 누락
- **scrapeRows 직전 스크롤 강제**: `.scroll-table` 컨테이너를 scrollHeight까지 스크롤해 가상 스크롤/지연 로딩 행도 DOM에 진입시킴
- **scrapeSummaryRow 셀렉터 다중 폴백**: 기존 `#list table.tb_style03:last-child tr` 단일 셀렉터 → `tr.totalrow/sumrow/total_row`, `tfoot tr` 등 다중 시도. td 수가 10개 이상인 첫 후보 채택
- **검증 로그**: handleScrapedData에서 records 합 vs PMS 화면 합계 행 비교, 차이 1000원 초과 시 console.warn. summaryRow 못 잡으면 별도 경고
- **요청**: 보스가 이 버전 로드 후 5월 BACKFILL 재실행 → Firestore 데이터가 PMS 화면 합계와 일치하는지 확인 가능

---

## [1.5.4] — 2026-06-02

### Fixed (과거 매출 동기화 가능)
- 엔드포인트 교체: `TranLstMng/selectUntyTranList.do`(최근 며칠만 가능) → **`CommonMng/selectCommonMngPopupList.do`**(과거 전체)
- 요청 구조: `popType="tranCalender"`, `trGubnCode="trCnt"`, `tranRcvDate=YYYYMMDD` 일자 1개씩 호출 + `pageInfo.totalPageCount`로 페이징
- 호출 방식: 날짜 범위를 일자 배열로 변환 후, 페이지 주입 함수가 **날짜별로 순차 호출** (1회 executeScript로 전체 처리)
- 응답 필드 변경 반영:
  - 취소 판별: `trGubnNm` 에서 "취소" 검색 (이전 `trGubnCode`/`resultCode` 폐기)
  - 날짜: 응답엔 없음 → 페이지 함수가 `_date` 필드로 태그
- 로그: 일자별 결과(성공/빈날/실패) 카운트 + 일자별 오류 목록 출력

---

## [1.5.3] — 2026-06-02

### Added
- 전산 페이지 매장 헤더에 **"과거 백필 (월별 순차)"** 버튼 — 시작 월 입력 → 현재 월까지 한 달씩 끊어서 순차 동기화
- 각 월별 2분 타임아웃, 일부 실패해도 나머지 진행, 실패 월 목록 알림
- 백필 진행 상황을 버튼 텍스트에 실시간 표시 (예: `2026-04 (1/3)`)
- 1회 동기화를 Promise로 래핑 → 월별 순차 await 처리

### Note
- 이전 "최근 2년 단일 호출" 백필은 SemPlus API가 큰 범위에서 응답 못 주는 케이스가 있어 월별 분할로 교체

---

## [1.5.2] — 2026-06-02

### Fixed (SemPlus 본격 동작)
- **실측 캡처 반영**: body 구조 `searchInfo`로 감싸기, 필수 필드 `selKind:"2"`, `custClsf:"1"`, `userGubnCode:"MER"`, `scrnNm:"SP06090"` 추가, `fromAmt/toAmt`는 number 0, `pageIndex`는 number
- 페이징: `pageInfo.totalPageCount`/`totalRecordCount` 기준으로 정확히 반복
- 취소 판별: 실제 값 형식(`trGubnCode="승인"/"취소"`, `resultCode="승    인"` 공백 포함) 기준으로 정정
- 서비스워커 콘솔에 샘플 거래·가맹점 분포·집계 결과 출력 추가 (디버깅 강화)

---

## [1.5.1] — 2026-05-30

### Added
- 브릿지(`bridge.js`)에 `SEMPLUS_SYNC_REQUEST`/`RESPONSE` 처리 추가 → 전산 페이지(hotelsite)에서 SemPlus 동기화 트리거 가능
- 전산 페이지 비호텔 매장(조식당/더 테라스/벙커 라운지) 헤더에 **POS 수동 동기화 버튼** + 동기화 현황(접힘) — 호텔의 PMS 패턴과 동일
- 비호텔 매장의 기존 수동 업로드 UI(엑셀/일괄 업로드/템플릿) 정리 — SemPlus 자동/수동 동기화로 대체

---

## [1.5.0] — 2026-05-30

### Added
- **SemPlus (KIS VAN POS) 매출 동기화 채널** — 3개 가맹점의 일별 매출을 자동/수동으로 Firestore `stores/{storeId}_{date}`에 저장
- 매핑: `국밥참맛있는집 전주중앙점`→`gukbap`, `더 테라스`→`lounge6`, `전주관광호텔-벙커라운지`→`loungeb1` (호텔은 제외)
- API: `POST /management/TranLstMng/selectUntyTranList.do`, 페이징 반복(500 단위), 가맹점×일자 집계, 취소 부호 처리(`sales = 정상승인 − 정상취소`)
- 저장 데이터: `{ sales, details: { orderCount, cancelCount, cancelAmount, transactions[] }, source: 'semplus' }`
- 자동 알람에 SemPlus 동기화 추가 — 매일 03:00 KST에 PMS + SemPlus 둘 다 어제 데이터 동기화
- 메시지 핸들러 `SEMPLUS_SYNC`
- 팝업 SEMPLUS 섹션: 어제/이번달/지난달 빠른 버튼 + 날짜 범위 + 동기화 버튼
- `writeStoreSales(storeId, date, data)`, `writeSemplusSyncStatus(status)` 추가 (`utils/firestore.js`)
- `manifest.json`에 `https://semplus.kisvan.co.kr/*` host_permission 추가

### Changed
- `firestore.rules`: `stores` 컬렉션 — 읽기는 인증 유지, 쓰기는 공개 (SemPlus 동기화 위해)

### Note
- 전산 사이트(hotelsite)는 **변경 없음**. 기존 `stores` 컬렉션을 읽으므로 SemPlus가 채우는 데이터 자동 반영됨.

---

## [1.4.1] — 2026-05-30

### Fixed
- **실제 mutation으로 교체** (캡처 결과 반영). 기존 `updatePartnerAvailability`는 존재하지 않는 필드였음
- 올바른 구조: `partnerAvailabilityMutations { partnerAvailabilityUpdate(input) { success, result {...} } }`
- input 구조: `{ hotelId, checkAddingAVToClosedProperty, preventAcav, statusReason, postProcessDataPlugins, updateAvailability: [{ roomId, fromDate, untilDate, roomsToSell }] }`
- 성공 판정: `data.partnerAvailabilityMutations.partnerAvailabilityUpdate.success === 1`, `result[].success`(적용 날짜) / `result[].errors`
- 팝업·서비스워커 로그를 새 응답 구조에 맞게 수정

---

## [1.4.0] — 2026-05-30

### Added
- **부킹닷컴 재고 수정(쓰기) TEST** — `updateRoomDateMutation`으로 단일 재고 변경
- `pushBookingInventory(roomId, date, roomsToSell)` + `bookingUpdateInPage()` 주입 함수
- 조회로 찾은 graphql 엔드포인트를 `chrome.storage`에 저장 → 쓰기 시 재사용 (없으면 조회로 자동 탐색)
- `BOOKING_SET_INVENTORY` 메시지 핸들러
- 팝업에 빨간 테두리 테스트 버튼 "재고 수정 TEST (6/1 더블룸 → 1)" — 클릭 시에만 실행 (실수 방지)
- 서비스워커 콘솔에 전 과정 출력: endpoint, ses 출처, 보낸 URL, HTTP status, 응답 JSON, 성공/오류 판정

### ⚠️ Warning
- 이 버튼은 **부킹닷컴 라이브 매물을 실제로 변경**함. 테스트 후 부킹닷컴에서 직접 원복 필요.

---

## [1.3.3] — 2026-05-30

### Changed
- 재고 조회 범위: 오늘+180일(181일) → **오늘 포함 정확히 180일** (오늘 + 179)

---

## [1.3.2] — 2026-05-30

### Fixed
- **404 원인 = 엔드포인트 경로 오류**. `/graphql.json` 루트 경로는 존재 안 함 (문서의 uri는 "확인 불가"였던 추정값)
- **graphql 엔드포인트 자동 탐색**: 페이지 객체 그래프(`__caplaDataStore`)를 BFS로 훑어 `graphql` 포함 URL 문자열 수집 (함수 toString 포함)
- **후보 엔드포인트 프로빙**: 발견된 URL + 알려진 추측들을 room[0]로 실제 호출해서 200+JSON 반환하는 엔드포인트를 자동 선택, 나머지 방은 그 엔드포인트로 조회
- 서비스워커 콘솔에 발견 후보 / 시도 결과(status·ok·json) / 선택된 endpoint 출력

---

## [1.3.1] — 2026-05-30

### Fixed / Debug
- 부킹닷컴 조회 404 디버깅: `executeScript`를 **MAIN world**로 변경 (페이지 Apollo store 접근)
- `ses` 토큰 다중 경로 탐색: URL → 페이지 링크(anchor) → 전역 store(`__caplaDataStore`) → 쿠키
- 실패 시 **응답 본문(bodySnippet) + finalUrl** 캡처해서 원인 파악 가능하게
- **서비스워커 콘솔에 상세 디버그 출력**: 페이지 URL, ses 출처, endpoint, 방별 성공/실패, 응답 본문
- 팝업 로그에도 ses 출처 + 에러 본문 요약 표시

---

## [1.3.0] — 2026-05-30

### Added
- **Booking.com 재고 조회 채널** (1단계: 조회만, 쓰기/PMS연동 없음)
- manifest host_permissions에 `https://admin.booking.com/*` 추가
- service-worker: `fetchBookingInventory(startDate, endDate)` — 로그인된 부킹닷컴 탭에서 `roomInventoryQuery` GraphQL 실행 (6개 방 순차 조회, `credentials: include` 쿠키 인증)
- `bookingInventoryInPage()` 주입 함수: 방별 날짜별 `roomsToSell`(재고) + `netBooked` 추출, `ses` 토큰 URL 자동 처리
- `BOOKING_FETCH_INVENTORY` 메시지 핸들러
- 팝업에 "부킹닷컴 재고 조회" 버튼 (오늘~+180일), 방별 재고합 로그 표시 + 콘솔에 전체 데이터 출력
- 부킹닷컴 호텔ID(16458808) / 6개 방 roomId 상수화
- 로그인 필요 / GraphQL 오류 / HTTP 오류 케이스별 처리

### Note
- 현재는 **부킹닷컴 재고 조회까지만**. PMS → 부킹닷컴 동기화(쓰기)는 다음 단계.

---

## [1.0.0] — 2026-05-14

### Added
- Initial release of Harmony PMS Sync Chrome Extension (Manifest V3)
- Content script injection on `pms.harmonyhotel.kr/kor/fo/report/RptDateReveChekListFrm.do`
- DOM scraping of 객실일일판매 table: 17 fields per row via `tr.chekrow` selector
- Summary row extraction from `#list table.tb_style03:last-child tr`
- Firebase Auth via REST API (no SDK): email/password sign-in, auto token refresh
- Firestore REST API write to `pms_room_daily_sales/{YYYY-MM-DD}`
- Firestore merge-write to `stores/hotel_{YYYY-MM-DD}` with ROOM total
- Daily auto-sync alarm at 03:00 KST (18:00 UTC) via `chrome.alarms`
- Manual sync button in popup
- Dark glassmorphism popup UI matching "Professional Nuclear Data" aesthetic
- Login detection: notification shown if PMS session has expired
- Sync status display: last sync time, date, record count, room total
- Activity log in popup with timestamps (max 50 lines)
- Next auto-sync time display in KST
- Version display from manifest
- SVG icon: dark indigo hotel building + sync arrows design
- Edge case handling: session expiry, AJAX render delay, token refresh, double injection guard

### Security
- Auth tokens stored in `chrome.storage.local` (persists across service worker restarts)
- Token auto-refresh 5 minutes before expiry
- No SDK bundled — pure REST API calls only

---

## [1.0.1] — 2026-05-14

### Removed
- Firebase Auth (로그인 기능) 제거 — PMS 사이트 로그인만으로 동작
- `utils/auth.js` 제거
- manifest.json에서 identitytoolkit / securetoken host_permissions 제거

### Changed
- Firestore 쓰기: Bearer 토큰 → API Key 방식 (인증 없이 pms_room_daily_sales 컬렉션에 직접 쓰기)
- `stores/hotel_{date}` 업데이트 제거 (auth 불필요한 컬렉션만 사용)
- 팝업에서 로그인 패널 제거, 동기화 상태 + 버튼만 표시

### Fixed
- Firestore rules: `pms_room_daily_sales` 컬렉션 unauthenticated write 허용

---

## [1.1.0] — 2026-05-14

### Added
- Date range (backfill) sync: BACKFILL / RANGE SYNC section in popup with start/end date pickers
- `RANGE_SYNC` message type: loops through each date, navigates PMS to `?date=YYYYMMDD`, scrapes, writes to Firestore
- Progress bar in popup for range sync (shows done/total count, animates per date)
- `writeSyncStatus()` in firestore.js: writes sync state to `sync_status/latest` document (unauthenticated)
- Dashboard sync failure alert banner in RoomDailySalesView: shows on `error` or `login_required` state, dismissible
- `subscribeSyncStatus()` in pmsService.ts: real-time `onSnapshot` listener on `sync_status/latest`
- `sync_status` collection added to firestore.rules with public read/write (extension-only)
- `RANGE_PROGRESS` broadcast message: popup receives per-date progress during range sync

### Changed
- `performRangeSync()`: opens one shared PMS tab for entire range, closes after completion
- Extension version bumped: manifest.json, popup.html, popup.js, firestore.js → 1.1.0
- `syncDateOnTab()` refactored as shared helper for both single and range sync

---

## [1.2.0] — 2026-05-15

### Changed
- 자동 동기화: 03:00 KST에 "오늘" 대신 **"어제"** 데이터 동기화 (전날 마감 완료 데이터 수집 목적)
- `getTodayKST()` 포맷팅 단순화 (`sv-SE` 로케일 사용)

### Added
- `getYesterdayKST()` 유틸 추가
- `content/bridge.js`: hotelsite-v1-012.web.app / firebaseapp.com / localhost 도메인용 메시지 브릿지
- 전산 페이지에서 PMS 수동 동기화 가능 — 호텔 운영 페이지 헤더에 "PMS 수동 동기화" 버튼
- manifest host_permissions에 hotelsite 도메인 추가
- 브릿지: `window.postMessage` 기반 양방향 통신 (PMS_PING, PMS_EXTENSION_READY, PMS_SYNC_REQUEST, PMS_SYNC_RESPONSE)

---

## [Unreleased]

### Planned
- Retry logic with exponential backoff on network failure
