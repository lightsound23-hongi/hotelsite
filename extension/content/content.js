// Harmony PMS Sync — Content Script
// Injected declaratively on: pms.harmonyhotel.kr/kor/fo/report/RptDateReveChekListFrm.do*

(function () {
  'use strict';

  if (window.__pmsContentInjected) return;
  window.__pmsContentInjected = true;

  const TD_FIELDS = [
    'roomType',   // 0  객실타입
    'roomNo',     // 1  객실번호
    'guestName',  // 2  고객명
    'agent',      // 3  거래처
    'phone',      // 4  연락처
    'stayPeriod', // 5  숙박기간
    'status',     // 6  상태 (CHECK IN / CHECK OUT)
    'totalSale',  // 7  총매출
    'totalPaid',  // 8  총입금
    'balance',    // 9  Balance
    'room',       // 10 ROOM
    'otherSale',  // 11 기타매출
    'cash',       // 12 CASH
    'card',       // 13 CARD
    'deposit',    // 14 예약금
    'otherPaid',  // 15 기타입금
    'memo',       // 16 비고
  ];

  // ── Login Detection ────────────────────────────────────────────────────────

  function isLoggedIn() {
    const loginForm =
      document.querySelector('form[action*="login"]') ||
      document.querySelector('input[name="userId"]') ||
      document.querySelector('input[name="password"]');

    const reportTable = document.querySelector('table.scroll-table.tb_style03');

    if (loginForm && !reportTable) return false;
    if (!window.location.pathname.includes('RptDateReveChekListFrm.do')) return false;
    return true;
  }

  // ── Date Extraction ────────────────────────────────────────────────────────

  function getDate() {
    const el = document.getElementById('txtDate');
    if (!el) return null;
    const raw = el.value.trim();

    // "2026-05-13" format
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
    // "20260513" format
    if (/^\d{8}$/.test(raw)) {
      return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
    }
    return null;
  }

  // ── Row Scraping ───────────────────────────────────────────────────────────

  function scrapeRows() {
    // v1.5.5: 가상 스크롤/지연 로딩 대응 — 스크래핑 직전에 스크롤 컨테이너를 끝까지 내려서 DOM에 모든 행 로드
    const scrollContainers = document.querySelectorAll('.scroll-table, [class*="scroll"], #list');
    scrollContainers.forEach((el) => {
      try { el.scrollTop = el.scrollHeight; } catch (_) {}
    });

    const rows = document.querySelectorAll('table.scroll-table.tb_style03 tr.chekrow');
    const records = [];

    rows.forEach((row) => {
      const tds = row.querySelectorAll('td');
      if (tds.length < 17) return;

      const record = {};
      TD_FIELDS.forEach((field, idx) => {
        record[field] = tds[idx] ? tds[idx].innerText.trim() : '';
      });

      if (!record.roomNo) return;
      records.push(record);
    });

    console.log(`[PMS Content] scrapeRows: ${records.length}건 (raw tr.chekrow ${rows.length}개 중)`);
    return records;
  }

  function scrapeSummaryRow() {
    // v1.5.5: 합계 행 셀렉터 다중 폴백 — PMS 마크업이 페이지 상태에 따라 달라지는 경우 대응
    // 우선순위: 1) #list table.tb_style03:last-child tr  2) tr.totalrow  3) tr.sumrow  4) #list tfoot tr
    const candidates = [];

    const lastTables = document.querySelectorAll('#list table.tb_style03');
    if (lastTables.length > 0) {
      const lastTr = lastTables[lastTables.length - 1].querySelector('tr');
      if (lastTr) candidates.push({ src: 'last-table-tr', el: lastTr });
    }

    document.querySelectorAll('tr.totalrow, tr.sumrow, tr.total_row, tr.foot_total').forEach((tr) => {
      candidates.push({ src: tr.className, el: tr });
    });

    document.querySelectorAll('#list tfoot tr, tfoot tr.tb_style03').forEach((tr) => {
      candidates.push({ src: 'tfoot', el: tr });
    });

    let chosen = null;
    for (const c of candidates) {
      const tds = c.el.querySelectorAll('td');
      if (tds.length >= 10) {
        chosen = { src: c.src, tds };
        break;
      }
    }

    if (!chosen) {
      console.warn('[PMS Content] scrapeSummaryRow: 합계 행 못 찾음. 후보:', candidates.length);
      return null;
    }

    console.log(`[PMS Content] scrapeSummaryRow OK (소스: ${chosen.src}, td ${chosen.tds.length}개)`);

    const tds = chosen.tds;
    return {
      label:      tds[0]?.innerText.trim(),
      count:      tds[1]?.innerText.trim(),
      totalSale:  tds[7]?.innerText.trim(),
      totalPaid:  tds[8]?.innerText.trim(),
      balance:    tds[9]?.innerText.trim(),
      room:       tds[10]?.innerText.trim(),
      otherSale:  tds[11]?.innerText.trim(),
      cash:       tds[12]?.innerText.trim(),
      card:       tds[13]?.innerText.trim(),
      deposit:    tds[14]?.innerText.trim(),
      otherPaid:  tds[15]?.innerText.trim(),
    };
  }

  // ── Main Scrape ────────────────────────────────────────────────────────────

  function performScrape() {
    if (!isLoggedIn()) {
      return { loginRequired: true, data: null, date: null, summaryRow: null };
    }

    const date = getDate();
    if (!date) {
      return {
        loginRequired: false,
        data: [],
        date: null,
        summaryRow: null,
        error: '날짜 필드(#txtDate) 없음',
      };
    }

    const data = scrapeRows();
    const summaryRow = scrapeSummaryRow();

    return { loginRequired: false, data, date, summaryRow, error: null };
  }

  // ── Event Communication ────────────────────────────────────────────────────
  // service-worker.js의 executeScript 함수가 보내는 CustomEvent에 응답

  document.addEventListener('__pms_scrape_request__', () => {
    const result = performScrape();

    document.dispatchEvent(
      new CustomEvent('__pms_scrape_done__', { detail: result })
    );

    // 병렬로 chrome.runtime.sendMessage도 발송 (popup 직접 접근 시 사용)
    chrome.runtime
      .sendMessage({
        type: 'SCRAPE_RESULT',
        data: result.data,
        date: result.date,
        summaryRow: result.summaryRow,
        loginRequired: result.loginRequired,
      })
      .catch(() => {});
  });

  // ── Auto Notify on Load ────────────────────────────────────────────────────

  if (!isLoggedIn()) {
    chrome.runtime.sendMessage({ type: 'PMS_NOT_LOGGED_IN' }).catch(() => {});
  }
})();
