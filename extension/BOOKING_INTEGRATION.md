# Booking.com 객실 재고 연동 — 기술 사양

> 대상 호텔: 전주관광호텔 (hotel_id = 16458808)
> 사이트: `admin.booking.com` (Partner Extranet)
> 인증: 호텔 운영자 계정 로그인 (세션 쿠키 + ses 토큰)

---

## 1. 사이트 구조

### 1-1. 도메인 / 페이지
| 경로 | 용도 |
|---|---|
| `https://admin.booking.com/` | 익스트라넷 진입 |
| `/hotel/hoteladmin/extranet_ng/manage/calendar/index.html` | 객실 달력 (재고/요금 관리 UI) |
| `/dml/graphql.json` | **GraphQL 엔드포인트** (조회·수정 모두 동일) |

### 1-2. 페이지 URL 파라미터 (달력 페이지 기준)
```
hotel_id=16458808
lang=ko
ses=<32자 세션 토큰>
source=nav
view_mode=LIST
room_id=<선택 객실, 비어있을 수 있음>
from=YYYY-MM-DD
until=YYYY-MM-DD
```

### 1-3. 기술 스택 (관찰된 것)
- Apollo Client (GraphQL 클라이언트)
- Vue 앱 (`$apollo.defaultClient`)
- Apollo 인스턴스 위치: `window.__caplaDataStore.apollo`
- Module Federation (`b-partner-availability-extranet-mfe` 등 마이크로프론트엔드)

---

## 2. 인증

| 항목 | 값 |
|---|---|
| 세션 쿠키 | `credentials: "include"`로 자동 포함 |
| ses 토큰 | URL 쿼리파라미터 `?ses=<32자>` |
| 필수 헤더 | `apollographql-client-name: b-partner-availability-extranet-mfe` |
| Content-Type | `application/json` |

### ses 토큰 추출 경로 (확장프로그램에 구현됨)
1. 현재 페이지 `location.search`의 `ses` 파라미터
2. 페이지 내 `<a href*="ses=">` 링크
3. `window.__caplaDataStore` 전역 (BFS로 탐색)
4. `document.cookie`의 `ses=` 값

### 호출은 반드시 로그인된 부킹닷컴 탭 컨텍스트에서
- 같은 origin(admin.booking.com)에서 fetch해야 쿠키 인증 작동
- 확장프로그램은 `chrome.scripting.executeScript({ world: 'MAIN' })` 으로 탭 안에 함수 주입

---

## 3. 호텔 / 객실 / 요금제 ID

### 3-1. 호텔
- `hotelId`: **16458808**

### 3-2. 객실 (6개)
| 방 이름 | roomId |
|---|---|
| 더블룸 | 1645880801 |
| 트윈룸 | 1645880802 |
| 디럭스 더블룸 | 1645880803 |
| 스위트룸 | 1645880804 |
| 패밀리룸 | 1645880805 |
| 패밀리룸-사우나 | 1645880806 |

### 3-3. 요금제 (14개)
모든 파생 요금제는 Standard Rate(`65526888`)를 parent로 함.
Standard Rate 변경 시 파생 요금은 **서버가 자동 계산**.

| 요금제 | rateId | parentRateId | 적용 방 |
|---|---|---|---|
| Standard Rate | 65526888 | null (기준) | 공통 |
| Fully flexible | 65527957 | 65526888 | 공통 |
| Non-refundable (Double) | 65526889 | 65526888 | 더블룸 |
| Weekly (Double) | 65526892 | 65526888 | 더블룸 |
| Non-refundable (Twin) | 65526893 | 65526888 | 트윈룸 |
| Weekly (Twin) | 65526894 | 65526888 | 트윈룸 |
| Non-refundable (Deluxe Double) | 65526895 | 65526888 | 디럭스 더블 |
| Weekly (Deluxe Double) | 65526896 | 65526888 | 디럭스 더블 |
| Non-refundable (Suite) | 65526897 | 65526888 | 스위트 |
| Weekly (Suite) | 65526898 | 65526888 | 스위트 |
| Non-refundable (Family) | 65526903 | 65526888 | 패밀리 |
| Weekly (Family) | 65526904 | 65526888 | 패밀리 |
| Non-refundable (Family w/ Sauna) | 65526907 | 65526888 | 패밀리-사우나 |
| Weekly (Family w/ Sauna) | 65526908 | 65526888 | 패밀리-사우나 |

---

## 4. 재고 조회 (READ) — `roomInventoryQuery`

### 4-1. 호출 정보
| 항목 | 값 |
|---|---|
| Endpoint | `https://admin.booking.com/dml/graphql.json?ses=<토큰>` |
| Method | POST |
| operationName | `roomInventoryQuery` |
| 호출 방식 | 방별 1개씩 (roomIds 배열이지만 실측상 1개씩 보냄) |
| 응답 경로 | `data.partnerAvailability.partnerAvailabilityFetch.hotel[0].rooms[0]` |

### 4-2. Variables
```json
{
  "input": {
    "roomIds": [1645880801],
    "hotelId": 16458808,
    "dates": ["2026-06-01", "2026-06-02"],
    "rateIds": [],
    "additional": {
      "useInventorySvc": true,
      "statusReason": true,
      "xmlTransformFplosInCalendar": false,
      "includeFakePrice": true
    },
    "options": {
      "checkEmptyPrice": true,
      "mlosStatusReason": true,
      "checkDynamicRestrictions": true
    }
  }
}
```

`dates`: 조회할 날짜 배열 (YYYY-MM-DD).
`rateIds: []`: 빈 배열이면 해당 방의 전체 요금제 반환.

### 4-3. Query 본문
```graphql
query roomInventoryQuery($input: PartnerAvailabilityFetchInput!) {
  partnerAvailability {
    partnerAvailabilityFetch(input: $input) {
      hotel {
        rooms {
          roomId
          name
          numGuests
          rateIds
          permissions { name edit }
          dates {
            date
            status
            statusReason
            hidden
            netBooked
            roomsToSell
          }
          rates {
            rateId
            name
            parentRateId
            occupancies
            derivedPrices
            xml
            permissions { name edit enabled }
            pricePermissions { occupancy edit }
            defaults { name value }
            restrictionAdvice { date minStayThrough }
            dates {
              date
              roomsToSell
              netBooked
              status
              statusReason
              closed
              closedOnArrival
              closedOnDeparture
              exactStayArrival
              lengthOfStay
              maxAdvanceRes
              maxStayArrival
              maxStayThrough
              minAdvanceRes
              minStayArrival
              minStayThrough
              policygroupId
              priceSingleUse
              price { occupancy value }
            }
          }
        }
      }
    }
  }
}
```

### 4-4. 응답 핵심 필드
```
rooms[0].dates[]
├── date           : "YYYY-MM-DD"
├── roomsToSell    : String — 재고. ⚠️ parseInt 필요
├── netBooked      : Int — 이미 예약된 수
├── status         : String (예: "closed")
├── statusReason   : Int[]
└── hidden         : Boolean

rooms[0].rates[].dates[]
├── date
├── roomsToSell    : null (요금제 dates에서는 null)
├── status, closed, closedOnArrival, closedOnDeparture
├── price[]
│   ├── occupancy  : Int (예: 2)
│   └── value      : String — 가격. ⚠️ parseInt 필요
├── minStayArrival, minStayThrough, maxStayArrival, …
└── (기타 제한 조건)
```

### 4-5. 타입 주의
- `roomsToSell` 응답값은 **String** (`"10"`) → `parseInt` 필요
- `price.value` 응답값도 **String** (`"187000"`) → `parseInt` 필요

---

## 5. 재고 수정 (WRITE) — `updateRoomDateMutation`

### 5-1. 호출 정보
| 항목 | 값 |
|---|---|
| Endpoint | `https://admin.booking.com/dml/graphql.json?ses=<토큰>` (조회와 동일) |
| Method | POST |
| operationName | `updateRoomDateMutation` |
| input 타입 | `PartnerAvailabilityUpdateInput` (non-null 아님, `!` 없음) |
| 최상위 mutation 필드 | `partnerAvailabilityMutations.partnerAvailabilityUpdate` |

### 5-2. Variables — 단일 날짜
```json
{
  "input": {
    "checkAddingAVToClosedProperty": true,
    "hotelId": 16458808,
    "postProcessDataPlugins": ["mlos_status_reason"],
    "preventAcav": true,
    "statusReason": true,
    "updateAvailability": [
      {
        "roomId": 1645880801,
        "fromDate": "2026-06-19",
        "untilDate": "2026-06-19",
        "roomsToSell": 11
      }
    ]
  }
}
```

### 5-3. Variables — 날짜 범위 + 요일 필터 (일괄)
```json
{
  "input": {
    "checkAddingAVToClosedProperty": true,
    "hotelId": 16458808,
    "postProcessDataPlugins": ["mlos_status_reason"],
    "preventAcav": true,
    "statusReason": true,
    "updateAvailability": [
      {
        "roomId": 1645880801,
        "roomsToSell": 10,
        "fromDate": "2026-06-15",
        "untilDate": "2026-06-20",
        "limitToWeekDays": ["MON","TUE","WED","THU","FRI","SAT","SUN"]
      }
    ]
  }
}
```

### 5-4. Variables 필드 타입
| 필드 | 타입 | 설명 |
|---|---|---|
| `hotelId` | Int | 호텔 ID |
| `checkAddingAVToClosedProperty` | Boolean | 닫힘 상태 AV 추가 체크 |
| `preventAcav` | Boolean | ACAV(Auto Close After Visit) 방지 |
| `statusReason` | Boolean | statusReason 포함 |
| `postProcessDataPlugins` | [String] | 후처리 플러그인 (`"mlos_status_reason"`) |
| `updateAvailability` | [Object] | 변경 대상 배열 (여러 건 가능) |
| `.roomId` | Int | 객실 ID |
| `.fromDate` / `.untilDate` | String "YYYY-MM-DD" | 시작/종료일 |
| `.roomsToSell` | **Int** | 판매가능 객실 수 — **요청은 정수** |
| `.limitToWeekDays` | [String] | 요일 필터 (선택, 일괄 시) |
| `.rateId` | Int | 요금제 (요금 변경 시) |

### 5-5. Mutation 본문 (전체)
```graphql
mutation updateRoomDateMutation($input: PartnerAvailabilityUpdateInput) {
  partnerAvailabilityMutations {
    partnerAvailabilityUpdate(input: $input) {
      success
      hotel {
        rooms {
          roomId
          dates {
            date
            hidden
            roomsToSell { changed value }
            status { changed value }
            statusReason { changed value }
          }
          rates {
            rateId
            restrictionAdvice { date minStayThrough }
            dates {
              date status statusReason
              roomsToSell { changed value }
              priceSingleUse { changed value }
              price { occupancy value }
              minStayThrough { changed value }
              minStayArrival { changed value }
              minAdvanceRes { changed value }
              maxStayThrough { changed value }
              maxStayArrival { changed value }
              maxAdvanceRes { changed value }
              lengthOfStay { changed value }
              exactStayArrival { changed value }
              closedOnDeparture { changed value }
              closedOnArrival { changed value }
              closed
            }
          }
        }
      }
      result {
        warnings { message dates code }
        untilDate
        success
        fromDate
        errors { dates message }
      }
    }
  }
}
```

### 5-6. Mutation 본문 (경량 — 응답에 hotel/rooms 생략, 확장프로그램 사용본)
```graphql
mutation updateRoomDateMutation($input: PartnerAvailabilityUpdateInput) {
  partnerAvailabilityMutations {
    partnerAvailabilityUpdate(input: $input) {
      success
      result {
        success
        fromDate
        untilDate
        errors { dates message }
        warnings { message dates code }
      }
    }
  }
}
```

> 경량 버전 operationName 변형 `updateRoomDateLiteMutation`도 존재. 동작 동일.

### 5-7. 응답 (HTTP 200)
```json
{
  "data": {
    "partnerAvailabilityMutations": {
      "partnerAvailabilityUpdate": {
        "success": 1,
        "result": [{
          "warnings": [],
          "fromDate": "2026-06-19",
          "untilDate": "2026-06-19",
          "success": ["2026-06-19"],
          "errors": []
        }]
      }
    }
  }
}
```

### 5-8. 성공 / 실패 판별
- `data.partnerAvailabilityMutations.partnerAvailabilityUpdate.success === 1` → **성공**
- `result[].success` = 실제 적용된 날짜 배열 (`["2026-06-19", ...]`)
- `result[].errors` = 오류 배열 (`[{ dates: [...], message: "..." }]`) — 비어있으면 무오류
- `result[].warnings` = 경고 배열
- 응답의 `roomsToSell.value`는 **String** (`"11"`) — 요청은 Int지만 응답은 String

---

## 6. 통합 코드 패턴

### 6-1. 조회 (JavaScript)
```javascript
const QUERY = `query roomInventoryQuery($input: PartnerAvailabilityFetchInput!) {
  partnerAvailability { partnerAvailabilityFetch(input: $input) {
    hotel { rooms { roomId name dates { date roomsToSell netBooked status } } } } } }`;

const ses = new URLSearchParams(location.search).get('ses');
const url = 'https://admin.booking.com/dml/graphql.json?ses=' + encodeURIComponent(ses);

const res = await fetch(url, {
  method: 'POST',
  credentials: 'include',
  headers: {
    'Content-Type': 'application/json',
    'apollographql-client-name': 'b-partner-availability-extranet-mfe',
  },
  body: JSON.stringify({
    operationName: 'roomInventoryQuery',
    variables: { input: {
      roomIds: [roomId], hotelId: 16458808,
      dates: ['2026-06-01', '2026-06-02'],
      rateIds: [],
      additional: { useInventorySvc: true, statusReason: true, xmlTransformFplosInCalendar: false, includeFakePrice: true },
      options: { checkEmptyPrice: true, mlosStatusReason: true, checkDynamicRestrictions: true },
    } },
    query: QUERY,
  }),
});

const json = await res.json();
const room = json.data.partnerAvailability.partnerAvailabilityFetch.hotel[0].rooms[0];
room.dates.forEach(d => console.log(d.date, parseInt(d.roomsToSell), 'booked:', d.netBooked));
```

### 6-2. 수정 (JavaScript)
```javascript
const MUTATION = `mutation updateRoomDateMutation($input: PartnerAvailabilityUpdateInput) {
  partnerAvailabilityMutations { partnerAvailabilityUpdate(input: $input) {
    success
    result { success fromDate untilDate errors { dates message } warnings { message dates code } }
  } } }`;

const res = await fetch(url, {  // 조회와 동일 endpoint
  method: 'POST', credentials: 'include',
  headers: {
    'Content-Type': 'application/json',
    'apollographql-client-name': 'b-partner-availability-extranet-mfe',
  },
  body: JSON.stringify({
    operationName: 'updateRoomDateMutation',
    variables: { input: {
      checkAddingAVToClosedProperty: true,
      hotelId: 16458808,
      postProcessDataPlugins: ['mlos_status_reason'],
      preventAcav: true,
      statusReason: true,
      updateAvailability: [
        { roomId: 1645880801, fromDate: '2026-06-19', untilDate: '2026-06-19', roomsToSell: 11 },
      ],
    } },
    query: MUTATION,
  }),
});

const json = await res.json();
const upd = json.data.partnerAvailabilityMutations.partnerAvailabilityUpdate;
if (upd.success === 1) {
  const applied = upd.result.flatMap(r => r.success);
  console.log('성공:', applied);
} else {
  const errors = upd.result.flatMap(r => r.errors);
  console.warn('실패:', errors);
}
```

### 6-3. 확장프로그램 호출 (Chrome MV3)
```javascript
// background/service-worker.js
const results = await chrome.scripting.executeScript({
  target: { tabId },         // admin.booking.com 로그인된 탭
  world: 'MAIN',             // 페이지 Apollo store 접근 위해
  func: bookingInventoryInPage,
  args: [{ hotelId: 16458808, rooms, dates }],
});
```

탭은 반드시 **admin.booking.com 로그인된 상태**여야 함.

---

## 7. 매핑 (PMS ↔ Booking.com)

> PMS 측 객실 이름·ID와 매핑 필요. 현재 미확정.

| Booking.com 방 | roomId | PMS 객실타입 (미확정) |
|---|---|---|
| 더블룸 | 1645880801 | ? |
| 트윈룸 | 1645880802 | ? |
| 디럭스 더블룸 | 1645880803 | ? |
| 스위트룸 | 1645880804 | ? |
| 패밀리룸 | 1645880805 | ? |
| 패밀리룸-사우나 | 1645880806 | ? |

매핑 확정되면 표를 채워서 사용.

---

## 8. 타입 요약 (요청/응답 차이)

| 필드 | 요청(보낼 때) | 응답(받을 때) |
|---|---|---|
| `roomsToSell` (재고) | **Int** | **String** → parseInt |
| `price.value` (가격) | String | String → parseInt |
| `hotelId`, `roomId`, `rateId`, `occupancy` | Int | Int |
| `date`, `fromDate`, `untilDate` | String "YYYY-MM-DD" | String |

---

## 9. Chrome 확장프로그램 구현 가이드 (MV3)

### 9-1. manifest.json 필수 항목
```json
{
  "manifest_version": 3,
  "permissions": ["scripting", "tabs", "storage"],
  "host_permissions": ["https://admin.booking.com/*"],
  "background": { "service_worker": "background/service-worker.js" }
}
```
- `host_permissions`에 `admin.booking.com` 없으면 `chrome.scripting.executeScript` 호출 시 권한 에러
- `scripting`, `tabs` 권한 필수

### 9-2. 부킹닷컴 탭 검색 / 생성 / 로딩 대기
```javascript
async function openBookingTab() {
  // 로그인된 부킹닷컴 탭 재사용 우선 (세션 쿠키 필요)
  const tabs = await chrome.tabs.query({ url: 'https://admin.booking.com/*' });
  if (tabs.length > 0) {
    return { tabId: tabs[0].id, createdTab: false };
  }
  // 없으면 새로 — 단, 로그인 안 돼있으면 API 호출 실패함
  const tab = await chrome.tabs.create({
    url: 'https://admin.booking.com/',
    active: false,
  });
  return { tabId: tab.id, createdTab: true };
}

function waitForTabLoad(tabId) {
  return new Promise((resolve) => {
    const listener = (id, info) => {
      if (id === tabId && info.status === 'complete') {
        chrome.tabs.onUpdated.removeListener(listener);
        setTimeout(resolve, 1000); // 페이지 안정화 1초 버퍼
      }
    };
    chrome.tabs.onUpdated.addListener(listener);
    chrome.tabs.get(tabId, (t) => {
      if (t?.status === 'complete') {
        chrome.tabs.onUpdated.removeListener(listener);
        setTimeout(resolve, 1000);
      }
    });
  });
}
```

### 9-3. `executeScript` MAIN world 주입 패턴
```javascript
const { tabId } = await openBookingTab();
await waitForTabLoad(tabId);

const results = await chrome.scripting.executeScript({
  target: { tabId },
  world: 'MAIN',            // ← 페이지의 __caplaDataStore 접근 위해 필수 (ISOLATED 아님)
  func: pageFunction,       // 페이지에서 실행될 함수
  args: [{ hotelId, rooms, dates }], // JSON 직렬화 가능한 값만 전달
});

const payload = results[0].result; // pageFunction의 return 값 (Promise 반환 가능)
```
- `func` 안에서 `async/await` + return 가능 (Promise 자동 await)
- MAIN world 안에선 `chrome.*` API 사용 불가 → `fetch` + `window.*` 만 사용
- 같은 origin(admin.booking.com)이라 `credentials: 'include'`로 쿠키 자동 포함

### 9-4. 추천 호출 흐름
```
1. openBookingTab() → tabId
2. waitForTabLoad(tabId)
3. chrome.scripting.executeScript(world:'MAIN', func, args)
4. 임시 탭이었으면 chrome.tabs.remove(tabId)
```

---

## 10. 동적 값 추출 (다른 호텔 대응)

`hotelId=16458808`, 객실/요금제 ID 들은 이 호텔 전용. 다른 호텔 계정에서 쓰려면 동적 추출.

### 10-1. 호텔 ID 추출 (페이지 URL에서)
```javascript
const hotelId = parseInt(new URLSearchParams(location.search).get('hotel_id'), 10);
```

### 10-2. ses 토큰 추출 (4경로 fallback)
```javascript
function getSes() {
  // 1) 현재 URL
  let ses = new URLSearchParams(location.search).get('ses');
  if (ses) return ses;
  // 2) 페이지 내 ses 포함 링크
  const a = document.querySelector('a[href*="ses="]');
  if (a) {
    const v = new URLSearchParams((a.getAttribute('href') || '').split('?')[1] || '').get('ses');
    if (v) return v;
  }
  // 3) 전역 store 문자열화 후 정규식
  try {
    const s = JSON.stringify(window.__caplaDataStore || {});
    const m = s.match(/[?&"]ses["=:\s]+([a-zA-Z0-9_-]{8,})/);
    if (m) return m[1];
  } catch (e) {}
  // 4) 쿠키
  const cm = document.cookie.match(/(?:^|;\s*)ses=([^;]+)/);
  if (cm) return decodeURIComponent(cm[1]);
  return null;
}
```

### 10-3. GraphQL 엔드포인트 자동 탐색
`/dml/graphql.json`이 기본이지만, 부킹닷컴이 변경하거나 다른 계정에서 다를 수 있음.
페이지 Apollo store(`__caplaDataStore`)를 BFS로 훑어 `graphql` 포함 URL 수집:

```javascript
function discoverGraphqlEndpoints() {
  const found = new Set();
  const seen = new Set();
  const stack = [{ v: window.__caplaDataStore, d: 0 }];
  let nodes = 0;

  while (stack.length && nodes < 8000) {
    const { v, d } = stack.pop();
    if (v == null || d > 7) continue;
    const t = typeof v;

    if (t === 'string') {
      const m = v.match(/https?:\/\/[^\s"'`\\]*graphql[^\s"'`\\]*/i);
      if (m) found.add(m[0].split('?')[0]);
      else if (v.startsWith('/') && /graphql/i.test(v))
        found.add('https://admin.booking.com' + v.split('?')[0]);
      continue;
    }
    if (t === 'function') {
      try {
        const s = Function.prototype.toString.call(v);
        const m = s.match(/https?:\/\/[^\s"'`\\]*graphql[^\s"'`\\]*/i)
              || s.match(/['"`](\/[^\s"'`]*graphql[^\s"'`]*)['"`]/i);
        if (m) {
          const u = m[0].replace(/['"`]/g, '');
          found.add((u.startsWith('/') ? 'https://admin.booking.com' + u : u).split('?')[0]);
        }
      } catch (e) {}
      continue;
    }
    if (t !== 'object' || seen.has(v)) continue;
    seen.add(v); nodes++;
    try {
      for (const k of Object.keys(v)) {
        try { stack.push({ v: v[k], d: d + 1 }); } catch (e) {}
      }
    } catch (e) {}
  }
  return [...found];
}
```

### 10-4. 후보 검증 (실제 호출해서 동작하는 것 선택)
```javascript
const candidates = [
  ...discoverGraphqlEndpoints(),
  'https://admin.booking.com/dml/graphql.json', // 검증된 기본값
];
const ses = getSes();

let workingEndpoint = null;
for (const base of candidates) {
  const url = base + (base.includes('?') ? '&' : '?') + 'ses=' + encodeURIComponent(ses);
  try {
    const res = await fetch(url, {
      method: 'POST', credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'apollographql-client-name': 'b-partner-availability-extranet-mfe',
      },
      body: JSON.stringify({
        operationName: 'roomInventoryQuery',
        variables: { /* 최소 input */ },
        query: ROOM_INVENTORY_QUERY,
      }),
    });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch (e) {}
    if (res.ok && json && (json.data || json.errors)) {
      workingEndpoint = base;
      break;
    }
  } catch (e) {}
}
```

### 10-5. 객실 / 요금제 ID 추출
조회(`roomInventoryQuery`)를 모르는 hotelId에 대해 돌리면 응답에서 자동 수집:
- `hotel[0].rooms[].roomId` — 객실 ID
- `hotel[0].rooms[].rateIds` — 그 방의 요금제 ID 배열
- `hotel[0].rooms[].rates[].rateId`, `.parentRateId` — 요금제 구조

> ⚠️ 실측상 이 호텔은 `roomIds`를 1개씩 보내야 정상 응답. 다른 계정은 빈 배열로 전체 받기 가능한지 확인 필요.

---

## 11. 빠른 체크리스트 (새 확장에서 만들 때)

- [ ] `manifest.json`에 `host_permissions: ["https://admin.booking.com/*"]` + `permissions: ["scripting","tabs"]`
- [ ] 부킹닷컴 탭 찾기/생성 함수 (`openBookingTab`)
- [ ] 탭 로딩 대기 함수 (`waitForTabLoad`)
- [ ] 페이지 주입 함수: `world: 'MAIN'`, `credentials: 'include'`, 헤더 `apollographql-client-name`
- [ ] ses 자동 추출 (`getSes`)
- [ ] 엔드포인트 자동 탐색 (`discoverGraphqlEndpoints` + 후보 검증)
- [ ] 호텔 ID 동적 추출 (페이지 URL `hot el_id`)
- [ ] 응답 파싱:
  - 조회: `data.partnerAvailability.partnerAvailabilityFetch.hotel[0].rooms[0].dates[].roomsToSell` → `parseInt`
  - 수정: `data.partnerAvailabilityMutations.partnerAvailabilityUpdate.success === 1` + `result[].success/errors`
- [ ] 사용자 안내: 부킹닷컴 탭이 **로그인된 상태**여야 함
