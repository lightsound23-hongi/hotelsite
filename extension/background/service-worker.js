// Harmony PMS Sync — Service Worker v1.5.10

importScripts('../utils/firestore.js');

const SW_VERSION    = '1.5.10';
const ALARM_NAME    = 'daily-pms-sync';
const PMS_BASE_URL  = 'https://pms.harmonyhotel.kr/kor/fo/report/RptDateReveChekListFrm.do';
const SYNC_HOUR_UTC = 18; // 03:00 KST

// ── Booking.com 채널 설정 (재고 조회) ──
const BOOKING_HOTEL_ID = 16458808;
const BOOKING_BASE_URL = 'https://admin.booking.com/';
const BOOKING_ROOMS = [
  { roomId: 1645880801, name: '더블룸' },
  { roomId: 1645880802, name: '트윈룸' },
  { roomId: 1645880803, name: '디럭스 더블룸' },
  { roomId: 1645880804, name: '스위트룸' },
  { roomId: 1645880805, name: '패밀리룸' },
  { roomId: 1645880806, name: '패밀리룸-사우나' },
];

// ── SemPlus (KIS VAN POS) 채널 설정 ──
const SEMPLUS_BASE_URL = 'https://semplus.kisvan.co.kr/';
// 과거 포함 가맹점별 일별 거래 — 캘린더 popup 엔드포인트가 정답 (통합조회는 최근 며칠만 줌)
// v1.5.10: 매출 합산 안정성 위해 v1.5.6~1.5.8 endpoint로 롤백 (selectCommonMngPopupList).
// v1.5.9의 selectCreditTranList.do 전환 후 매출 합 어긋남 발견 — 보스 보고.
// 시간대 데이터는 응답에 시간 필드 있는지 v1.5.8 진단 로그로 확인 후 결정.
const SEMPLUS_DAILY_API = 'https://semplus.kisvan.co.kr/management/CommonMng/selectCommonMngPopupList.do';
// 셈플러스 가맹점명 → hotelsite storeId 매핑 (호텔은 PMS에서 따로 가져오므로 제외)
const SEMPLUS_MERCHANT_MAP = {
  '국밥참맛있는집 전주중앙점':  'gukbap',
  '더 테라스':                'lounge6',
  '전주관광호텔-벙커라운지':    'loungeb1',
};

console.log(`[PMS] Service worker started — v${SW_VERSION}`);

// ── Lifecycle ────────────────────────────────────────────────────────────────

chrome.runtime.onInstalled.addListener(() => scheduleDailyAlarm());
chrome.runtime.onStartup.addListener(() => {
  chrome.alarms.get(ALARM_NAME, (a) => { if (!a) scheduleDailyAlarm(); });
});

function scheduleDailyAlarm() {
  const now      = new Date();
  const nextFire = new Date();
  nextFire.setUTCHours(SYNC_HOUR_UTC, 0, 0, 0);
  if (nextFire <= now) nextFire.setUTCDate(nextFire.getUTCDate() + 1);
  chrome.alarms.create(ALARM_NAME, { when: nextFire.getTime(), periodInMinutes: 24 * 60 });
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_NAME) {
    console.log(`[Alarm] fired at ${new Date().toISOString()}`);
    // PMS — 어제 데이터
    performSyncToday('alarm').catch((err) => {
      console.error('[PMS] Auto-sync failed:', err.message);
      console.error('[PMS] Stack:', err.stack);
    });
    // SemPlus — 어제 매출
    const yesterday = getYesterdayKST();
    performSemplusSync(yesterday, yesterday, 'alarm').catch((err) => {
      console.error('[SemPlus] Auto-sync failed:', err.message);
      console.error('[SemPlus] Stack:', err.stack);
    });
  }
});

// ── Messages ─────────────────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === 'MANUAL_SYNC') {
    performSyncToday('manual')
      .then((r)   => sendResponse({ success: true, result: r }))
      .catch((e)  => sendResponse({ success: false, error: e.message }));
    return true;
  }

  if (msg.type === 'RANGE_SYNC') {
    performRangeSync(msg.startDate, msg.endDate)
      .then((r)   => sendResponse({ success: true, result: r }))
      .catch((e)  => sendResponse({ success: false, error: e.message }));
    return true;
  }

  if (msg.type === 'GET_SYNC_STATUS') {
    chrome.storage.local.get('syncStatus', (r) => sendResponse(r.syncStatus || null));
    return true;
  }

  if (msg.type === 'PMS_NOT_LOGGED_IN') {
    notifyLoginRequired();
    sendResponse({ received: true });
  }

  if (msg.type === 'BOOKING_FETCH_INVENTORY') {
    fetchBookingInventory(msg.startDate, msg.endDate)
      .then((r)   => sendResponse({ success: true, result: r }))
      .catch((e)  => sendResponse({ success: false, error: e.message }));
    return true;
  }

  if (msg.type === 'BOOKING_SET_INVENTORY') {
    pushBookingInventory(msg.roomId, msg.date, msg.roomsToSell)
      .then((r)   => sendResponse({ success: true, result: r }))
      .catch((e)  => sendResponse({ success: false, error: e.message }));
    return true;
  }

  if (msg.type === 'SEMPLUS_SYNC') {
    performSemplusSync(msg.startDate, msg.endDate, 'manual')
      .then((r)   => sendResponse({ success: true, result: r }))
      .catch((e)  => sendResponse({ success: false, error: e.message }));
    return true;
  }
});

// ── Today Sync ────────────────────────────────────────────────────────────────

async function performSyncToday(trigger) {
  // alarm 트리거(매일 03:00 KST)는 어제 데이터를 동기화 — 전날 마감 완료된 데이터 수집
  // manual 트리거는 오늘 데이터 동기화 — 영업 중 최신 매출 확인용
  const targetStr = trigger === 'alarm' ? getYesterdayKST() : getTodayKST();
  return performSyncForDate(targetStr, trigger);
}

// ── Range Sync ────────────────────────────────────────────────────────────────

async function performRangeSync(startDate, endDate) {
  const dates = getDatesInRange(startDate, endDate);
  if (dates.length === 0) throw new Error('날짜 범위가 올바르지 않습니다.');

  await setStatus({ state: 'syncing', trigger: 'range', total: dates.length, done: 0, startedAt: Date.now() });

  const { tabId, createdTab, createdWindow } = await openPmsTab(false);

  const results = [];
  let done = 0;

  try {
    for (const date of dates) {
      try {
        const r = await syncDateOnTab(tabId, date);
        results.push({ date, success: true, recordCount: r.recordCount });
        done++;

        broadcastProgress({ done, total: dates.length, lastDate: date });
        await setStatus({ state: 'syncing', trigger: 'range', total: dates.length, done, lastDate: date });

      } catch (err) {
        results.push({ date, success: false, error: err.message });
        done++;

        if (err.message.includes('로그인')) {
          notifyLoginRequired();
          await writeSyncStatus({ state: 'login_required', error: 'PMS 로그인 필요', trigger: 'range' });
          await setStatus({ state: 'error', error: 'PMS 로그인 필요', timestamp: Date.now() });
          break;
        }
      }
    }
  } finally {
    if (createdWindow) {
      chrome.windows.remove(createdWindow).catch(() => {});
    } else if (createdTab) {
      chrome.tabs.remove(tabId).catch(() => {});
    }
  }

  const successCount = results.filter(r => r.success).length;
  const summary = { total: dates.length, success: successCount, failed: dates.length - successCount };

  await writeSyncStatus({ state: 'success', trigger: 'range', syncedAt: new Date().toISOString(), summary });
  await setStatus({
    state:         'success',
    lastSyncTime:  new Date().toISOString(),
    lastSyncDate:  results.filter(r => r.success).pop()?.date || '',
    recordCount:   successCount,
    totalRoomSales: null,
    timestamp:     Date.now(),
  });

  return { results, summary };
}

// ── Per-Date Sync ─────────────────────────────────────────────────────────────

async function performSyncForDate(dateStr, trigger) {
  await setStatus({ state: 'syncing', trigger, startedAt: Date.now() });

  const { tabId, createdTab, createdWindow } = await openPmsTab(trigger === 'manual');

  try {
    return await syncDateOnTab(tabId, dateStr);
  } catch (err) {
    const isLogin = err.message.includes('로그인');

    await writeSyncStatus({
      state:    isLogin ? 'login_required' : 'error',
      error:    err.message,
      trigger,
      syncedAt: new Date().toISOString(),
    });
    await setStatus({ state: 'error', error: err.message, timestamp: Date.now() });

    if (isLogin) notifyLoginRequired();
    throw err;
  } finally {
    // alarm 또는 임시 생성된 백그라운드 창은 사용 후 정리
    if (createdWindow && trigger !== 'manual') {
      chrome.windows.remove(createdWindow).catch(() => {});
    } else if (createdTab && trigger === 'alarm') {
      chrome.tabs.remove(tabId).catch(() => {});
    }
  }
}

async function syncDateOnTab(tabId, dateStr) {
  const dateParam = dateStr.replace(/-/g, ''); // YYYY-MM-DD → YYYYMMDD
  // v1.5.6: printDiv=saleCout 제거 — 보스가 보시는 기본 화면(?sosok=1)과 동일한 보고서를 가져오기 위해
  // 기존 printDiv=saleCout 모드는 records 일부를 제외하는 출력 모드로 추정 (5/1 PMS 12,761,750 vs 우리 11,499,250 차이 원인)
  const url = `${PMS_BASE_URL}?sosok=1&date=${dateParam}`;

  await chrome.tabs.update(tabId, { url });
  await waitForTabLoad(tabId);

  const results = await chrome.scripting.executeScript({ target: { tabId }, func: requestScrape });
  const scrapeResult = results?.[0]?.result;

  if (!scrapeResult)                throw new Error('스크래핑 결과 없음');
  if (scrapeResult.loginRequired)   throw new Error('PMS 로그인 필요 — pms.harmonyhotel.kr에 로그인하십시오.');
  if (!scrapeResult.data?.length)   throw new Error(`${dateStr} 데이터 없음`);

  // 스크래핑된 실제 날짜 사용 (URL 날짜와 일치 확인)
  const actualDate = scrapeResult.date || dateStr;
  return await handleScrapedData(scrapeResult.data, actualDate, scrapeResult.summaryRow);
}

// ── Data Handler ──────────────────────────────────────────────────────────────

async function handleScrapedData(records, date, summaryRow) {
  const summary = computeSummary(records);

  // v1.5.5: records 합 vs PMS 합계 행 검증 — 불일치 시 console에 경고 (Firestore에는 그대로 저장)
  if (summaryRow && summaryRow.totalSale) {
    const rowTotal = parseInt((summaryRow.totalSale || '0').replace(/,/g, ''), 10) || 0;
    const recTotal = summary.totalSale;
    if (rowTotal > 0 && Math.abs(rowTotal - recTotal) > 1000) {
      console.warn(
        `[PMS ${date}] records 합 ≠ PMS 화면 합계 — records:${records.length}건 ${recTotal.toLocaleString()} / PMS:${rowTotal.toLocaleString()} (차이 ${(rowTotal - recTotal).toLocaleString()})`
      );
    } else {
      console.log(`[PMS ${date}] records 합 = PMS 화면 합계 (${records.length}건 ${recTotal.toLocaleString()})`);
    }
  } else {
    console.warn(`[PMS ${date}] summaryRow 못 잡음 — records ${records.length}건 ${summary.totalSale.toLocaleString()} 단독 저장`);
  }

  await writeRoomDailySales(date, records, summary, summaryRow);
  await writeSyncStatus({
    state:       'success',
    trigger:     'single',
    syncedAt:    new Date().toISOString(),
    lastDate:    date,
    recordCount: records.length,
    totalRoomSales: summary.totalRoomSales,
  });

  const syncedAt = new Date().toISOString();
  await setStatus({
    state:          'success',
    lastSyncDate:   date,
    lastSyncTime:   syncedAt,
    recordCount:    records.length,
    totalRoomSales: summary.totalRoomSales,
    timestamp:      Date.now(),
  });

  return { date, recordCount: records.length, summary };
}

function computeSummary(records) {
  const p = (v) => parseInt((String(v || '0')).replace(/,/g, ''), 10) || 0;
  return records.reduce(
    (acc, r) => ({
      totalRoomSales:  acc.totalRoomSales  + p(r.room),
      totalOtherSales: acc.totalOtherSales + p(r.otherSale),
      totalCash:       acc.totalCash       + p(r.cash),
      totalCard:       acc.totalCard       + p(r.card),
      totalDeposit:    acc.totalDeposit    + p(r.deposit),
      totalBalance:    acc.totalBalance    + p(r.balance),
      totalSale:       acc.totalSale       + p(r.totalSale),
      totalPaid:       acc.totalPaid       + p(r.totalPaid),
      roomCount:       acc.roomCount       + 1,
    }),
    { totalRoomSales: 0, totalOtherSales: 0, totalCash: 0, totalCard: 0,
      totalDeposit: 0, totalBalance: 0, totalSale: 0, totalPaid: 0, roomCount: 0 }
  );
}

// ── Booking.com Inventory Fetch (재고 조회) ────────────────────────────────────

async function openBookingTab() {
  // 로그인된 부킹닷컴 탭 재사용 우선 (세션 쿠키 필요)
  const tabs = await chrome.tabs.query({ url: 'https://admin.booking.com/*' });
  if (tabs.length > 0) {
    return { tabId: tabs[0].id, createdTab: false, createdWindow: null };
  }
  // 없으면 새로 염 (로그인 안 돼있으면 조회 실패 → 에러 반환)
  const windows = await chrome.windows.getAll({ windowTypes: ['normal'] });
  if (windows.length === 0) {
    const win = await chrome.windows.create({ url: BOOKING_BASE_URL, state: 'minimized' });
    const tab = win.tabs?.[0];
    if (!tab) throw new Error('부킹닷컴 창 생성 실패');
    return { tabId: tab.id, createdTab: true, createdWindow: win.id };
  }
  const tab = await chrome.tabs.create({ url: BOOKING_BASE_URL, active: false, windowId: windows[0].id });
  return { tabId: tab.id, createdTab: true, createdWindow: null };
}

// 부킹닷컴 탭 안에서 실행 (MAIN world — 페이지 Apollo store 접근). GraphQL roomInventoryQuery.
function bookingInventoryInPage(args) {
  const { hotelId, rooms, dates } = args;
  return (async () => {
    const debug = { pageUrl: location.href, sesSource: null, sesPreview: null, candidates: [], tried: [], chosen: null, notes: [] };

    // ── ses 토큰 탐색 ──
    let ses = new URLSearchParams(location.search).get('ses');
    if (ses) debug.sesSource = 'url';
    if (!ses) {
      const cm = document.cookie.match(/(?:^|;\s*)ses=([^;]+)/);
      if (cm) { ses = decodeURIComponent(cm[1]); debug.sesSource = 'cookie'; }
    }
    debug.sesPreview = ses ? (String(ses).slice(0, 6) + '…(' + String(ses).length + ')') : null;

    // ── 실제 graphql 엔드포인트 자동 탐색: 페이지 객체 그래프에서 graphql URL 문자열 수집 ──
    function collectGraphqlUrls() {
      const found = new Set();
      const seen = new Set();
      const roots = [window.__caplaDataStore, window.caplaDataStore].filter(Boolean);
      const stack = roots.map((v) => ({ v, d: 0 }));
      let nodes = 0;
      while (stack.length && nodes < 8000) {
        const { v, d } = stack.pop();
        if (v == null || d > 7) continue;
        const t = typeof v;
        if (t === 'string') {
          if (/graphql/i.test(v)) {
            const m = v.match(/https?:\/\/[^\s"'`\\]*graphql[^\s"'`\\]*/i);
            if (m) found.add(m[0].split('?')[0]);
            else if (v.startsWith('/') && /graphql/i.test(v)) found.add('https://admin.booking.com' + v.split('?')[0]);
          }
          continue;
        }
        if (t === 'function') {
          try { const s = Function.prototype.toString.call(v); const m = s.match(/https?:\/\/[^\s"'`\\]*graphql[^\s"'`\\]*/i) || s.match(/['"`](\/[^\s"'`]*graphql[^\s"'`]*)['"`]/i); if (m) { const u = m[0].replace(/['"`]/g, ''); found.add((u.startsWith('/') ? 'https://admin.booking.com' + u : u).split('?')[0]); } } catch (e) {}
          continue;
        }
        if (t !== 'object') continue;
        if (seen.has(v)) continue;
        seen.add(v); nodes++;
        let keys = [];
        try { keys = Object.keys(v); } catch (e) { continue; }
        for (const k of keys) {
          if (/graphql|uri|endpoint|link/i.test(k)) {
            try { const val = v[k]; if (typeof val === 'string' && /graphql/i.test(val)) { const u = val.split('?')[0]; found.add(u.startsWith('/') ? 'https://admin.booking.com' + u : u); } } catch (e) {}
          }
          try { stack.push({ v: v[k], d: d + 1 }); } catch (e) {}
        }
      }
      debug.notes.push('graph nodes scanned=' + nodes);
      return [...found];
    }

    const discovered = collectGraphqlUrls();
    // 후보 = 발견된 것 + 알려진 추측들 (중복 제거)
    const guesses = [
      'https://admin.booking.com/dml/graphql.json',
      'https://admin.booking.com/fresa/extranet/v2/graphql',
      'https://admin.booking.com/hotel/hoteladmin/extranet_ng/manage/graphql.json',
      'https://admin.booking.com/graphql.json',
    ];
    const candidates = [...new Set([...discovered, ...guesses])];
    debug.candidates = candidates;

    const QUERY = `query roomInventoryQuery($input: PartnerAvailabilityFetchInput!) {
  partnerAvailability { partnerAvailabilityFetch(input: $input) {
    hotel { rooms { roomId name numGuests rateIds
      dates { date status statusReason hidden netBooked roomsToSell } } } } } }`;

    function buildBody(room) {
      return JSON.stringify({
        operationName: 'roomInventoryQuery',
        variables: { input: {
          roomIds: [room.roomId], hotelId, dates, rateIds: [],
          additional: { useInventorySvc: true, statusReason: true, xmlTransformFplosInCalendar: false, includeFakePrice: true },
          options: { checkEmptyPrice: true, mlosStatusReason: true, checkDynamicRestrictions: true },
        } },
        query: QUERY,
      });
    }
    function withSes(base) { return base + (base.includes('?') ? '&' : '?') + (ses ? 'ses=' + encodeURIComponent(ses) : ''); }
    async function doFetch(url, room) {
      return fetch(url, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'apollographql-client-name': 'b-partner-availability-extranet-mfe' },
        body: buildBody(room),
      });
    }

    // ── 1단계: 후보 엔드포인트를 room[0]로 찔러서 동작하는 것 찾기 ──
    let chosen = null;
    let firstJson = null;
    for (const base of candidates) {
      const url = withSes(base);
      try {
        const res = await doFetch(url, rooms[0]);
        const text = await res.text();
        let parsed = null;
        try { parsed = JSON.parse(text); } catch (e) {}
        debug.tried.push({ base, status: res.status, ok: res.ok, json: !!parsed, snippet: parsed ? null : text.slice(0, 80) });
        if (res.ok && parsed && (parsed.data || parsed.errors)) { chosen = base; firstJson = parsed; break; }
      } catch (e) {
        debug.tried.push({ base, err: String((e && e.message) || e) });
      }
    }
    debug.chosen = chosen;

    if (!chosen) {
      return { debug, out: rooms.map((room) => ({ roomId: room.roomId, name: room.name, error: '동작하는 graphql 엔드포인트 못 찾음' })) };
    }

    // ── 2단계: 찾은 엔드포인트로 전체 방 조회 ──
    function parseRoom(json, room) {
      if (json.errors) return { roomId: room.roomId, name: room.name, error: 'GraphQL 오류', bodySnippet: JSON.stringify(json.errors).slice(0, 300) };
      const r = json?.data?.partnerAvailability?.partnerAvailabilityFetch?.hotel?.[0]?.rooms?.[0];
      if (!r) return { roomId: room.roomId, name: room.name, error: 'no data' };
      return {
        roomId: room.roomId, name: r.name || room.name,
        inventory: (r.dates || []).map((d) => ({ date: d.date, roomsToSell: parseInt(d.roomsToSell) || 0, netBooked: d.netBooked, status: d.status })),
      };
    }

    const out = [];
    for (let i = 0; i < rooms.length; i++) {
      const room = rooms[i];
      if (i === 0 && firstJson) { out.push(parseRoom(firstJson, room)); continue; }
      try {
        const res = await doFetch(withSes(chosen), room);
        const text = await res.text();
        if (!res.ok) { out.push({ roomId: room.roomId, name: room.name, error: 'HTTP ' + res.status, bodySnippet: text.slice(0, 200) }); continue; }
        let json; try { json = JSON.parse(text); } catch (e) { out.push({ roomId: room.roomId, name: room.name, error: 'JSON 파싱 실패', bodySnippet: text.slice(0, 200) }); continue; }
        out.push(parseRoom(json, room));
      } catch (e) {
        out.push({ roomId: room.roomId, name: room.name, error: 'fetch 예외: ' + String((e && e.message) || e) });
      }
    }
    return { debug, out };
  })();
}

async function fetchBookingInventory(startDate, endDate) {
  const dates = getDatesInRange(startDate, endDate);
  if (dates.length === 0) throw new Error('날짜 범위가 올바르지 않습니다.');

  console.log(`[Booking] ===== 재고 조회 시작 ${dates[0]} ~ ${dates[dates.length - 1]} (${dates.length}일) =====`);

  const { tabId, createdTab, createdWindow } = await openBookingTab();
  console.log(`[Booking] 사용 탭 #${tabId} (createdTab=${createdTab}, createdWindow=${createdWindow})`);

  try {
    await waitForTabLoad(tabId);

    const tab = await chrome.tabs.get(tabId);
    console.log(`[Booking] 탭 URL: ${tab.url}`);

    const results = await chrome.scripting.executeScript({
      target: { tabId },
      world: 'MAIN', // 페이지 Apollo store/ses 접근 위해 MAIN world
      func: bookingInventoryInPage,
      args: [{ hotelId: BOOKING_HOTEL_ID, rooms: BOOKING_ROOMS, dates }],
    });

    const payload = results?.[0]?.result;
    if (!payload) {
      console.error('[Booking] executeScript 결과 비어있음', results);
      throw new Error('부킹닷컴 응답 없음 (executeScript 결과 비어있음)');
    }

    const { debug, out } = payload;
    console.log('[Booking] ── DEBUG ──');
    console.log('[Booking] 페이지 URL :', debug.pageUrl);
    console.log('[Booking] ses 출처   :', debug.sesSource, '| preview:', debug.sesPreview);
    console.log('[Booking] 발견 후보   :', debug.candidates);
    console.log('[Booking] 시도 결과   :', debug.tried);
    console.log('[Booking] 선택 endpoint:', debug.chosen);
    console.log('[Booking] notes      :', debug.notes);
    if (debug.chosen) {
      chrome.storage.local.set({ bookingEndpoint: debug.chosen });
      console.log('[Booking] endpoint 저장됨 → 추후 쓰기에 재사용');
    }
    console.log('[Booking] ── 방별 결과 ──');
    out.forEach((d) => {
      if (d.error) {
        console.warn(`[Booking] ✗ ${d.name} (${d.roomId}): ${d.error}`);
        if (d.finalUrl)    console.warn(`           finalUrl: ${d.finalUrl}`);
        if (d.bodySnippet) console.warn(`           body: ${d.bodySnippet}`);
      } else {
        const total = d.inventory.reduce((s, x) => s + x.roomsToSell, 0);
        console.log(`[Booking] ✓ ${d.name} (${d.roomId}): ${d.inventory.length}일, 재고합 ${total}`);
      }
    });
    console.log('[Booking] 전체 원본:', JSON.stringify({ debug, out }).slice(0, 2000));

    const summary = {
      dateCount: dates.length,
      startDate: dates[0],
      endDate: dates[dates.length - 1],
      debug,
      rooms: out.map((d) => ({
        roomId: d.roomId,
        name: d.name,
        error: d.error || null,
        bodySnippet: d.bodySnippet || null,
        totalRoomsToSell: d.inventory ? d.inventory.reduce((s, x) => s + x.roomsToSell, 0) : null,
        days: d.inventory ? d.inventory.length : 0,
      })),
    };
    return { summary, data: out };
  } finally {
    if (createdWindow) chrome.windows.remove(createdWindow).catch(() => {});
    else if (createdTab) chrome.tabs.remove(tabId).catch(() => {});
  }
}

// ── Booking.com 재고 수정 (쓰기, updateRoomDateMutation) ───────────────────────

// 부킹닷컴 탭 안에서 실행 — 재고 1건 수정
function bookingUpdateInPage(args) {
  const { endpointBase, hotelId, roomId, date, roomsToSell } = args;
  return (async () => {
    const debug = { pageUrl: location.href, endpointBase, sesSource: null };
    let ses = new URLSearchParams(location.search).get('ses');
    if (ses) debug.sesSource = 'url';
    if (!ses) { const cm = document.cookie.match(/(?:^|;\s*)ses=([^;]+)/); if (cm) { ses = decodeURIComponent(cm[1]); debug.sesSource = 'cookie'; } }
    const url = endpointBase + (endpointBase.includes('?') ? '&' : '?') + (ses ? ('ses=' + encodeURIComponent(ses)) : '');

    // 실측 캡처된 진짜 mutation (partnerAvailabilityMutations.partnerAvailabilityUpdate)
    const MUTATION = `mutation updateRoomDateMutation($input: PartnerAvailabilityUpdateInput) {
  partnerAvailabilityMutations {
    partnerAvailabilityUpdate(input: $input) {
      success
      result { success fromDate untilDate errors { dates message } warnings { message dates code } }
    }
  }
}`;

    // ⚠️ roomsToSell은 정수. input.updateAvailability 배열 구조
    const body = JSON.stringify({
      operationName: 'updateRoomDateMutation',
      variables: {
        input: {
          checkAddingAVToClosedProperty: true,
          hotelId,
          postProcessDataPlugins: ['mlos_status_reason'],
          preventAcav: true,
          statusReason: true,
          updateAvailability: [
            { roomId, fromDate: date, untilDate: date, roomsToSell: parseInt(roomsToSell, 10) },
          ],
        },
      },
      query: MUTATION,
    });

    try {
      const res = await fetch(url, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'apollographql-client-name': 'b-partner-availability-extranet-mfe' },
        body,
      });
      const text = await res.text();
      let json = null; try { json = JSON.parse(text); } catch (e) {}
      return { debug, sentUrl: url.replace(ses || '___nomatch___', '***'), status: res.status, ok: res.ok, json, bodySnippet: json ? null : text.slice(0, 400) };
    } catch (e) {
      return { debug, error: 'fetch 예외: ' + String((e && e.message) || e) };
    }
  })();
}

async function pushBookingInventory(roomId, date, roomsToSell) {
  console.log(`[Booking][UPDATE] ===== 재고 수정 시작: roomId=${roomId} date=${date} → roomsToSell=${roomsToSell} =====`);

  // 저장된 엔드포인트 우선, 없으면 조회로 탐색
  let endpointBase = (await chrome.storage.local.get('bookingEndpoint')).bookingEndpoint;
  if (!endpointBase) {
    console.log('[Booking][UPDATE] 저장된 endpoint 없음 → 조회로 먼저 탐색');
    await fetchBookingInventory(date, date);
    endpointBase = (await chrome.storage.local.get('bookingEndpoint')).bookingEndpoint;
  }
  if (!endpointBase) throw new Error('graphql 엔드포인트를 못 찾음 — 먼저 "부킹닷컴 재고 조회"를 1회 성공시키십시오.');
  console.log('[Booking][UPDATE] 사용 endpoint:', endpointBase);

  const { tabId, createdTab, createdWindow } = await openBookingTab();
  try {
    await waitForTabLoad(tabId);
    const tab = await chrome.tabs.get(tabId);
    console.log('[Booking][UPDATE] 탭 URL:', tab.url);

    const results = await chrome.scripting.executeScript({
      target: { tabId },
      world: 'MAIN',
      func: bookingUpdateInPage,
      args: [{ endpointBase, hotelId: BOOKING_HOTEL_ID, roomId, date, roomsToSell }],
    });
    const payload = results?.[0]?.result;
    console.log('[Booking][UPDATE] ── 결과 ──');
    console.log('[Booking][UPDATE] ses 출처:', payload?.debug?.sesSource);
    console.log('[Booking][UPDATE] 보낸 URL:', payload?.sentUrl);
    console.log('[Booking][UPDATE] HTTP status:', payload?.status, 'ok:', payload?.ok);
    console.log('[Booking][UPDATE] 응답 JSON:', JSON.stringify(payload?.json || payload?.bodySnippet || payload?.error).slice(0, 1500));

    const upd = payload?.json?.data?.partnerAvailabilityMutations?.partnerAvailabilityUpdate;
    if (upd && upd.success === 1) {
      const applied = (upd.result || []).flatMap((r) => r.success || []);
      const errs = (upd.result || []).flatMap((r) => r.errors || []);
      if (errs.length) console.warn(`[Booking][UPDATE] ⚠ 부분 오류:`, errs);
      console.log(`[Booking][UPDATE] ✓ 성공: 적용 날짜 ${JSON.stringify(applied)}`);
    } else {
      const errs = (upd?.result || []).flatMap((r) => r.errors || []);
      console.warn('[Booking][UPDATE] ✗ 실패:', errs.length ? errs : (payload?.json?.errors || payload?.bodySnippet || payload));
    }
    return payload;
  } finally {
    if (createdWindow) chrome.windows.remove(createdWindow).catch(() => {});
    else if (createdTab) chrome.tabs.remove(tabId).catch(() => {});
  }
}

// ── SemPlus (KIS VAN POS) 매출 동기화 ─────────────────────────────────────────

async function openSemplusTab() {
  const tabs = await chrome.tabs.query({ url: 'https://semplus.kisvan.co.kr/*' });
  if (tabs.length > 0) {
    return { tabId: tabs[0].id, createdTab: false, createdWindow: null };
  }
  const windows = await chrome.windows.getAll({ windowTypes: ['normal'] });
  if (windows.length === 0) {
    const win = await chrome.windows.create({ url: SEMPLUS_BASE_URL, state: 'minimized' });
    const tab = win.tabs?.[0];
    if (!tab) throw new Error('SemPlus 창 생성 실패');
    return { tabId: tab.id, createdTab: true, createdWindow: win.id };
  }
  const tab = await chrome.tabs.create({ url: SEMPLUS_BASE_URL, active: false, windowId: windows[0].id });
  return { tabId: tab.id, createdTab: true, createdWindow: null };
}

// 셈플러스 탭 안에서 일자별 캘린더 popup API 호출 (날짜 루프 + 페이징)
// 실측(2026): popType=tranCalender, trGubnCode=trCnt, tranRcvDate=YYYYMMDD. 응답에 가맹점별 거래 다 들어옴.
function semplusFetchInPage(args) {
  const { dates, apiUrl } = args;
  return (async () => {
    // v1.5.7: 로그인 페이지 감지 — URL/HTML에 login 흔적 있으면 LOGIN_REQUIRED 반환
    const url = location.href;
    if (/login|signin|auth/i.test(url)) {
      return { loginRequired: true, transactions: [], debug: { pageUrl: url, reason: 'URL contains login' } };
    }
    const hasLoginForm = !!(document.querySelector('input[type="password"]') || document.querySelector('form[action*="login" i]'));
    if (hasLoginForm) {
      return { loginRequired: true, transactions: [], debug: { pageUrl: url, reason: 'Login form detected' } };
    }

    const debug = { pageUrl: location.href, dayCount: dates.length, daysOk: 0, daysFail: 0, daysEmpty: 0, errors: [] };
    const allTxns = [];

    for (const dateStr of dates) {
      const tranRcvDate = dateStr.replace(/-/g, '');
      let pageIndex = 1;
      let dayOk = true;
      let dayTxnCount = 0;

      while (true) {
        // v1.5.10: selectCommonMngPopupList.do body 구조로 롤백 (매출 합 정확)
        const body = {
          searchInfo: {
            popType:         'tranCalender',
            trGubnCode:      'trCnt',
            tranRcvDate,
            excelYn:         'N',
            pageIndex,
            pageSize:        '',
            pageUnit:        '',
            custType:        '',
            custId:          '',
            custInfo:        '',
            merchtNo:        '',
            accptCode:       '',
            actionCode:      '',
            issuerCode:      '',
            payDate:         '',
            trDate:          '',
            paymPrargDate:   '',
            startDate:       '',
            endDate:         '',
            grdCustId:       '',
            param1:          '',
            param2:          '',
            testVal:         '',
          },
        };

        let res;
        try {
          res = await fetch(apiUrl, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify(body),
          });
        } catch (e) {
          debug.errors.push(`${dateStr} p${pageIndex} fetch: ${(e && e.message) || e}`);
          dayOk = false;
          break;
        }

        if (!res.ok) {
          debug.errors.push(`${dateStr} p${pageIndex} HTTP ${res.status}`);
          dayOk = false;
          break;
        }

        let json;
        try { json = await res.json(); }
        catch (e) {
          debug.errors.push(`${dateStr} p${pageIndex} JSON parse`);
          dayOk = false;
          break;
        }

        const data = json.data || [];
        const totalPages = json.pageInfo?.totalPageCount ?? 1;

        for (const row of data) {
          row._date = dateStr; // 날짜 태그 (응답엔 일별 필드 없음)
          allTxns.push(row);
        }
        dayTxnCount += data.length;

        if (pageIndex >= totalPages || data.length === 0) break;
        pageIndex++;
        if (pageIndex > 50) { debug.errors.push(`${dateStr} 페이지 한도(50)`); break; }
      }

      if (dayOk) {
        if (dayTxnCount === 0) debug.daysEmpty++;
        else debug.daysOk++;
      } else {
        debug.daysFail++;
      }
    }

    return { transactions: allTxns, debug };
  })();
}

// 거래내역을 가맹점별·일자별로 집계 (selectCommonMngPopupList.do 응답 기준)
function aggregateSemplusTransactions(transactions) {
  const result = {}; // storeId -> dateStr(YYYY-MM-DD) -> 집계

  const isCancellation = (tx) => {
    const nm = String(tx.trGubnNm || '').replace(/\s+/g, '');
    return /취소/.test(nm) || /cancel/i.test(nm);
  };

  for (const tx of transactions) {
    const merchant = String(tx.merchtNm || '').trim();
    const storeId  = SEMPLUS_MERCHANT_MAP[merchant];
    if (!storeId) continue; // 호텔 또는 모르는 가맹점 제외

    const date = tx._date; // 페이지 주입 함수에서 태그한 YYYY-MM-DD
    if (!date) continue;

    if (!result[storeId]) result[storeId] = {};
    if (!result[storeId][date]) {
      result[storeId][date] = {
        sales: 0,
        details: { orderCount: 0, cancelCount: 0, cancelAmount: 0, transactions: [] },
      };
    }
    const agg = result[storeId][date];
    const amt = parseInt(String(tx.trAmt || '0').replace(/,/g, ''), 10) || 0;
    const cancel = isCancellation(tx);

    if (cancel) {
      agg.sales -= amt;
      agg.details.cancelCount += 1;
      agg.details.cancelAmount += amt;
    } else {
      agg.sales += amt;
      agg.details.orderCount += 1;
    }

    // v1.5.9: selectCreditTranList.do 응답 — trTime(HHMMSS) 직접 사용
    const trTime = tx.trTime || tx.aprvTm || tx.tranTm || null;
    const hour = trTime ? parseInt(String(trTime).slice(0, 2), 10) : null;

    agg.details.transactions.push({
      amount:      amt,
      cancel,
      gubnNm:      tx.trGubnNm,
      merchtNo:    tx.merchtNo,
      catId:       tx.catId,
      fee:         tx.fee,
      payAmount:   tx.payAmount,
      settleYn:    tx.crntStatusSettleYn,
      payDate:     tx.paymPrargDate,
      trTime,                          // HHMMSS
      hour,                            // 0~23 시간대 (시간대별 위젯용)
    });

    // 시간대 히스토그램도 별도 누적 (24시간 버킷)
    if (!agg.details.hourly) agg.details.hourly = Array(24).fill(0);
    if (!agg.details.hourlyCount) agg.details.hourlyCount = Array(24).fill(0);
    if (hour !== null && hour >= 0 && hour < 24 && !cancel) {
      agg.details.hourly[hour] += amt;
      agg.details.hourlyCount[hour] += 1;
    }
  }
  return result;
}

async function performSemplusSync(startDate, endDate, trigger) {
  console.log(`[SemPlus] ===== 동기화 시작 ${startDate} ~ ${endDate} (trigger=${trigger}) =====`);

  const dates = getDatesInRange(startDate, endDate);
  if (dates.length === 0) throw new Error('날짜 범위가 올바르지 않습니다.');
  console.log(`[SemPlus] 조회 일자 ${dates.length}개`);

  const { tabId, createdTab, createdWindow } = await openSemplusTab();
  try {
    await waitForTabLoad(tabId);
    const tab = await chrome.tabs.get(tabId);
    console.log('[SemPlus] 탭 URL:', tab.url);

    const results = await chrome.scripting.executeScript({
      target: { tabId },
      func: semplusFetchInPage,
      args: [{ dates, apiUrl: SEMPLUS_DAILY_API }],
    });
    const payload = results?.[0]?.result;
    if (!payload) throw new Error('SemPlus 응답 없음 (executeScript 결과 비어있음)');

    // v1.5.7: 로그인 필요 감지
    if (payload.loginRequired) {
      console.warn('[SemPlus] 로그인 필요 감지:', payload.debug?.reason);
      await writeSemplusSyncStatus({
        state:    'login_required',
        trigger,
        error:    'SemPlus 로그인 필요',
        startDate, endDate,
        syncedAt: new Date().toISOString(),
      });
      const err = new Error('SEMPLUS_LOGIN_REQUIRED');
      err.loginRequired = true;
      throw err;
    }

    const txns = payload.transactions || [];
    const dbg  = payload.debug || {};
    console.log(`[SemPlus] 수집 거래 ${txns.length}건. 일자 결과 — 성공 ${dbg.daysOk} / 빈날 ${dbg.daysEmpty} / 실패 ${dbg.daysFail} (총 ${dbg.dayCount})`);
    if (dbg.errors?.length) console.warn('[SemPlus] 일자별 오류:', dbg.errors.slice(0, 10));

    if (txns.length > 0) {
      const sample = txns[0];
      // v1.5.8: 시간 필드 진단 — 전체 키 dump + 시간 관련 후보 추출
      console.log('[SemPlus] 샘플 거래 전체 키:', Object.keys(sample).sort());
      console.log('[SemPlus] 샘플 거래 전체 값:', JSON.stringify(sample).slice(0, 2000));
      const timeKeyCandidates = Object.keys(sample).filter(k =>
        /tm$|time$|hour|hh|승인.*시|tran.*tm|payTm|aprvTm|trTm|trnsacTm/i.test(k)
      );
      console.log('[SemPlus] 시간 후보 키:', timeKeyCandidates, '→ 값:',
        timeKeyCandidates.map(k => `${k}=${sample[k]}`).join(', '));
      console.log('[SemPlus] 샘플 거래 요약:', JSON.stringify({
        _date: sample._date, merchtNm: sample.merchtNm, trAmt: sample.trAmt, trGubnNm: sample.trGubnNm,
      }));
      const byMerchant = {};
      txns.forEach((t) => { byMerchant[t.merchtNm] = (byMerchant[t.merchtNm] || 0) + 1; });
      console.log('[SemPlus] 가맹점별 거래:', byMerchant);
    }

    const aggregated = aggregateSemplusTransactions(txns);
    console.log('[SemPlus] 집계 결과:', Object.keys(aggregated).map((sid) => `${sid}: ${Object.keys(aggregated[sid]).length}일`).join(', ') || '(없음)');

    // Firestore 쓰기
    const writes = [];
    const summary = [];
    for (const [storeId, dateMap] of Object.entries(aggregated)) {
      for (const [date, data] of Object.entries(dateMap)) {
        // 저장 전 transactions 너무 길면 잘라내기 (Firestore 1MB 한도 대비)
        const safe = { ...data };
        if (safe.details.transactions.length > 1000) {
          safe.details.transactionsTruncated = safe.details.transactions.length;
          safe.details.transactions = safe.details.transactions.slice(0, 1000);
        }
        writes.push(writeStoreSales(storeId, date, safe));
        summary.push({ storeId, date, sales: data.sales, orderCount: data.details.orderCount, cancelCount: data.details.cancelCount });
      }
    }
    await Promise.all(writes);
    console.log(`[SemPlus] Firestore 저장 ${writes.length}건 완료`);
    summary.forEach((s) => console.log(`  · ${s.storeId} ${s.date}: ₩${s.sales.toLocaleString()} (주문 ${s.orderCount} / 취소 ${s.cancelCount})`));

    await writeSemplusSyncStatus({
      state:    'success',
      trigger,
      startDate, endDate,
      syncedAt: new Date().toISOString(),
      summary:  { stores: writes.length, transactions: txns.length },
    });

    return { summary, totalTransactions: txns.length };
  } catch (err) {
    await writeSemplusSyncStatus({
      state:    'error',
      trigger,
      error:    err.message,
      syncedAt: new Date().toISOString(),
    });
    throw err;
  } finally {
    if (createdWindow) chrome.windows.remove(createdWindow).catch(() => {});
    else if (createdTab && trigger === 'alarm') chrome.tabs.remove(tabId).catch(() => {});
  }
}

// ── Tab Helpers ───────────────────────────────────────────────────────────────

async function createBackgroundWindow() {
  const win = await chrome.windows.create({
    url:   PMS_BASE_URL,
    state: 'minimized',
  });
  const tab = win.tabs?.[0];
  if (!tab) throw new Error('Background window created but no tab returned');
  console.log(`[PMS] Created background window #${win.id} with tab #${tab.id}`);
  return { tabId: tab.id, createdTab: true, createdWindow: win.id };
}

async function openPmsTab(active) {
  // 1) 이미 PMS 탭이 열려있으면 재사용
  try {
    const tabs = await chrome.tabs.query({ url: 'https://pms.harmonyhotel.kr/*' });
    if (tabs.length > 0) {
      console.log(`[PMS] Reusing existing PMS tab #${tabs[0].id}`);
      return { tabId: tabs[0].id, createdTab: false, createdWindow: null };
    }
  } catch (err) {
    console.warn('[PMS] tabs.query 실패, 무시하고 진행:', err.message);
  }

  // 2) 창 조회 + 기존 창에 탭 추가 시도
  try {
    const windows = await chrome.windows.getAll({ windowTypes: ['normal'] });
    console.log(`[PMS] Found ${windows.length} normal window(s)`);

    if (windows.length === 0) {
      // 창 없음 → 백그라운드 창 생성
      return await createBackgroundWindow();
    }

    // 기존 창에 탭 추가
    const newTab = await chrome.tabs.create({
      url:      PMS_BASE_URL,
      active,
      windowId: windows[0].id,
    });
    console.log(`[PMS] Created tab #${newTab.id} in window #${windows[0].id}`);
    return { tabId: newTab.id, createdTab: true, createdWindow: null };

  } catch (err) {
    // 어떤 이유든 실패하면 무조건 새 창 생성으로 폴백
    console.warn(`[PMS] openPmsTab 표준 경로 실패 (${err.message}), 새 창 생성으로 폴백`);
    return await createBackgroundWindow();
  }
}

function waitForTabLoad(tabId) {
  // v1.5.5: PMS AJAX 로드 대기 1500ms → 3500ms로 늘림 (records 누락 방지)
  return new Promise((resolve) => {
    const listener = (id, changeInfo) => {
      if (id === tabId && changeInfo.status === 'complete') {
        chrome.tabs.onUpdated.removeListener(listener);
        setTimeout(resolve, 3500);
      }
    };
    chrome.tabs.onUpdated.addListener(listener);
    chrome.tabs.get(tabId, (tab) => {
      if (tab?.status === 'complete') {
        chrome.tabs.onUpdated.removeListener(listener);
        setTimeout(resolve, 3500);
      }
    });
  });
}

// content.js의 CustomEvent 응답 대기 (페이지 컨텍스트에서 실행)
function requestScrape() {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => resolve({ loginRequired: true, data: null, date: null }), 12000);
    document.addEventListener('__pms_scrape_done__', (e) => {
      clearTimeout(timeout);
      resolve(e.detail);
    }, { once: true });
    document.dispatchEvent(new CustomEvent('__pms_scrape_request__'));
  });
}

// ── Utilities ─────────────────────────────────────────────────────────────────

function getTodayKST() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
}

function getYesterdayKST() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
}

function getDatesInRange(startDate, endDate) {
  const dates = [];
  const cur = new Date(startDate + 'T00:00:00'); // 로컬 시각으로 파싱
  const end = new Date(endDate   + 'T00:00:00');
  while (cur <= end) {
    // toISOString()은 UTC 기준이라 KST에서 하루 밀림 → 로컬 메서드 사용
    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, '0');
    const d = String(cur.getDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${d}`);
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

function notifyLoginRequired() {
  chrome.notifications.create('pms-login', {
    type:    'basic',
    iconUrl: '../icons/icon48.svg',
    title:   'Harmony PMS Sync — 로그인 필요',
    message: 'PMS 세션이 만료됐습니다. pms.harmonyhotel.kr에 먼저 로그인하십시오.',
  });
}

// ── Storage / Broadcast ───────────────────────────────────────────────────────

async function setStatus(status) {
  await chrome.storage.local.set({ syncStatus: status });
  chrome.runtime.sendMessage({ type: 'STATUS_UPDATE', status }).catch(() => {});
}

function broadcastProgress(progress) {
  chrome.runtime.sendMessage({ type: 'RANGE_PROGRESS', progress }).catch(() => {});
}
