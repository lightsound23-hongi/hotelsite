# Harmony PMS Sync — Chrome 확장프로그램

전주관광호텔 통합 데이터 동기화 도구. PMS / SemPlus(POS) / Booking.com에서 데이터를 가져와 Firestore에 저장합니다.

- **현재 버전**: v1.5.10
- **대상 PMS**: Harmony Hotel PMS (`pms.harmonyhotel.kr`)
- **POS 채널**: KIS VAN SemPlus (`semplus.kisvan.co.kr`)
- **부킹닷컴 채널**: 재고 조회 + 재고 수정
- **백엔드**: Firebase (Firestore Hosting)

---

## 1. 빠른 설치 (3단계, 약 2분)

### 1-1. 코드 받기
GitHub에서 `extension` 폴더만 다운로드:

```bash
# 전체 리포지토리 클론
git clone https://github.com/lightsound23-hongi/hotelsite.git
cd hotelsite/extension

# 또는 GitHub 웹 → Code → Download ZIP → 압축 풀고 extension 폴더 사용
```

### 1-2. Chrome에 로드
1. Chrome 주소창에 `chrome://extensions` 입력 후 Enter
2. 우측 상단 **개발자 모드** 토글 켜기
3. 좌측 상단 **압축해제된 확장 프로그램을 로드합니다** 클릭
4. 방금 받은 `extension` 폴더 선택

설치 완료. 우측 상단 퍼즐 아이콘에 **Harmony PMS Sync** 표시됩니다. 자주 쓰시면 핀(고정) 권장.

### 1-3. 첫 사용 전 로그인
3개 사이트가 모두 **현재 브라우저에서 로그인된 상태**여야 동작합니다:

| 사이트 | URL | 용도 |
|--------|-----|------|
| PMS | https://pms.harmonyhotel.kr | 객실 일일 판매 자료 |
| SemPlus | https://semplus.kisvan.co.kr | POS 매출 자료 |
| Booking.com | https://admin.booking.com | 재고 조회 (선택) |

각각 한 번씩 들어가 로그인하시면 세션 쿠키가 잡혀서 확장이 자동으로 사용합니다.

---

## 2. 주요 기능

### 2-1. PMS 매출 자동 수집
- 매일 **03:00 KST** 자동 알람 → 어제 PMS 데이터 동기화
- 수동 동기화 버튼(`MANUAL SYNC NOW`)으로 오늘 즉시 동기화 가능
- 백필 기능으로 과거 데이터 일괄 수집 (BACKFILL/RANGE SYNC)
- Firestore 저장 위치: `pms_room_daily_sales/{YYYY-MM-DD}`

### 2-2. SemPlus POS 매출 동기화
- 매일 03:00 KST 자동 알람과 함께 어제 데이터 동기화
- 가맹점 매핑:
  - `국밥참맛있는집 전주중앙점` → `gukbap` (조식당)
  - `더 테라스` → `lounge6` (더 테라스)
  - `전주관광호텔-벙커라운지` → `loungeb1` (벙커 라운지)
- 빠른 버튼 (어제 / 이번달 / 지난달)
- 취소 거래 자동 인식 (매출 차감 처리)
- Firestore 저장 위치: `stores/{storeId}_{YYYY-MM-DD}`

### 2-3. Booking.com 재고 조회
- 오늘 포함 180일 재고 한 번에 조회
- 객실 타입별 잔여 객실 수 + 예약 수
- GraphQL `roomInventoryQuery` 호출 (Apollo 자동 endpoint 탐색)

### 2-4. hotelsite 브리지
- `hotelsite-v1-012.web.app` 페이지에서 확장 팝업 안 열고도 동기화 트리거 가능
- 매장 페이지 진입 시 자동 동기화 흐름 지원

---

## 3. 사용 흐름 (보스 운영 기준)

**매일 출근 시**:
1. PMS / SemPlus 사이트 한 번씩 클릭해 세션 유지 (선택 — 자동 동기화 안정성 향상)
2. hotelsite 매장 페이지 들어가면 자동으로 동기화 트리거됨
3. 헤더의 PMS/POS 동기화 시각 뱃지로 마지막 동기화 확인

**과거 데이터 보강**:
1. 확장 팝업 열기
2. BACKFILL/RANGE SYNC 섹션에서 시작·끝 날짜 입력
3. SYNC RANGE 클릭 (월별 순차 처리)

---

## 4. 자동 알람이 작동하지 않을 때

`chrome.alarms`는 Chrome이 살아있어야 발동합니다. 다음 조건 확인:

- **PC가 켜져 있어야 함** (또는 자동 깨우기 설정)
- **Chrome이 백그라운드 실행 허용** 설정돼 있어야 함 (Chrome 설정 → 고급 → 시스템)
- **macOS의 경우** 잠자기 시 알람 발동 안 함 → "디스플레이 끄지 않기" 또는 "잠자기 안 함"
- **세션 만료** 시 동기화 실패 → 사이트 한 번 들어가 로그인 갱신

자동 동기화 흔적은 `sync_status/latest` (PMS) / `sync_status/semplus` (SemPlus) Firestore 문서에서 확인 가능.

---

## 5. 보안

- Firebase API 키는 클라이언트 측 키 (도메인 제한된 공개 키)
- Firestore 보안 규칙으로 매장 데이터 보호 (`stores`, `pms_room_daily_sales` 등은 인증 필요)
- 확장은 사용자 브라우저 세션 쿠키만 활용 (자체 비밀번호 저장 안 함)
- 부킹닷컴 GraphQL 호출은 페이지의 `ses` 토큰 활용 (자동 탐색)

---

## 6. 폴더 구조

```
extension/
├── manifest.json              ← MV3 설정 + 권한 + 콘텐츠 스크립트 매칭
├── background/
│   └── service-worker.js      ← 알람, 메시지 핸들러, PMS·SemPlus·Booking 처리
├── content/
│   ├── content.js             ← PMS 페이지 스크래핑 (pms.harmonyhotel.kr)
│   └── bridge.js              ← hotelsite ↔ 확장 메시지 브리지
├── popup/
│   ├── popup.html             ← 팝업 UI
│   ├── popup.js               ← 팝업 동작 로직
│   └── popup.css              ← 팝업 스타일
├── utils/
│   └── firestore.js           ← Firestore REST API helper (인증 없는 PATCH)
├── icons/
│   ├── icon16.svg
│   ├── icon48.svg
│   └── icon128.svg
├── CHANGELOG.md               ← 버전별 변경 이력
├── BOOKING_INTEGRATION.md     ← 부킹닷컴 GraphQL 상세
└── README.md                  ← 이 문서
```

---

## 7. 업데이트

새 버전이 GitHub에 올라오면:
1. `git pull` 또는 다시 다운로드
2. `chrome://extensions` → Harmony PMS Sync 카드의 **새로고침 화살표** 클릭
3. 팝업 헤더의 버전 숫자가 새 버전으로 갱신됐는지 확인

---

## 8. 변경 이력

자세한 버전별 변경 내역은 [CHANGELOG.md](./CHANGELOG.md) 참조.

---

## 9. 문제 발생 시 진단

**Chrome 확장 콘솔 열기**:
1. `chrome://extensions` → Harmony PMS Sync 카드
2. **"서비스 워커"** 링크 클릭 → DevTools 열림
3. Console 탭에서 `[PMS]`, `[SemPlus]`, `[Booking]` 로그 확인

**Firestore 직접 확인**:
- [Firebase Console](https://console.firebase.google.com/project/hotelsite-v1-012/firestore) → Firestore Database
- `sync_status/latest`, `sync_status/semplus` 문서 확인

---

## 10. 라이센스

내부 운영 도구. 외부 배포 금지.
