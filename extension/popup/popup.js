// Harmony PMS Sync — Popup JS

const VERSION = '1.5.4';

const $ = (id) => document.getElementById(id);

const syncBtn       = $('syncBtn');
const syncBtnText   = $('syncBtnText');
const syncIcon      = $('syncIcon');
const statusDot     = $('statusDot');
const syncStateEl   = $('syncState');
const lastSyncTime  = $('lastSyncTime');
const lastSyncDate  = $('lastSyncDate');
const recordCount   = $('recordCount');
const roomSalesEl   = $('totalRoomSales');
const logBox        = $('logBox');
const nextAlarmEl   = $('nextAlarm');
const versionEl     = $('version');
const rangeStartEl  = $('rangeStart');
const rangeEndEl    = $('rangeEnd');
const rangeBtn      = $('rangeBtn');
const rangeBtnText  = $('rangeBtnText');
const rangeIcon     = $('rangeIcon');
const progressWrap  = $('progressWrap');
const progressBar   = $('progressBar');
const progressText  = $('progressText');
const qThisMonth    = $('qThisMonth');
const qLastMonth    = $('qLastMonth');
const qThisYear     = $('qThisYear');
const bookingBtn    = $('bookingBtn');
const bookingBtnText= $('bookingBtnText');
const bookingIcon   = $('bookingIcon');
const semStart       = $('semStart');
const semEnd         = $('semEnd');
const semBtn         = $('semBtn');
const semBtnText     = $('semBtnText');
const semIcon        = $('semIcon');
const semQYesterday  = $('semQYesterday');
const semQThisMonth  = $('semQThisMonth');
const semQLastMonth  = $('semQLastMonth');

// ── Init ──────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {
  versionEl.textContent = VERSION;

  const todayStr = getTodayInputValue();
  rangeStartEl.value = todayStr;
  rangeEndEl.value   = todayStr;
  rangeStartEl.max   = todayStr;
  rangeEndEl.max     = todayStr;

  updateRangeBtn();
  rangeStartEl.addEventListener('input', updateRangeBtn);
  rangeEndEl.addEventListener('input', updateRangeBtn);

  qThisMonth.addEventListener('click', () => {
    const { first, last } = getMonthRange(0);
    rangeStartEl.value = first;
    rangeEndEl.value   = last;
    updateRangeBtn();
  });
  qLastMonth.addEventListener('click', () => {
    const { first, last } = getMonthRange(-1);
    rangeStartEl.value = first;
    rangeEndEl.value   = last;
    updateRangeBtn();
  });
  qThisYear.addEventListener('click', () => {
    const today = getTodayInputValue();
    const year  = today.slice(0, 4);
    rangeStartEl.value = `${year}-01-01`;
    rangeEndEl.value   = today;
    updateRangeBtn();
  });

  const { syncStatus } = await chrome.storage.local.get('syncStatus');
  if (syncStatus) applyStatus(syncStatus);

  refreshNextAlarm();
});

// ── Manual Sync ───────────────────────────────────────────────────────────────

syncBtn.addEventListener('click', async () => {
  syncBtn.disabled = true;
  syncBtnText.textContent = 'SYNCING...';
  syncIcon.classList.add('spinning');
  addLog('수동 동기화 시작...', 'info');

  try {
    const res = await chrome.runtime.sendMessage({ type: 'MANUAL_SYNC' });
    if (res.success) {
      const r = res.result;
      const total = r.summary?.totalRoomSales || 0;
      addLog(`완료: ${r.recordCount}건 · ${r.date}`, 'success');
      addLog(`ROOM 합계: ₩${total.toLocaleString('ko-KR')}`, 'success');
    } else {
      addLog(`실패: ${res.error || '알 수 없는 오류'}`, 'error');
    }
  } catch (err) {
    addLog(`오류: ${err.message}`, 'error');
  } finally {
    syncBtn.disabled = false;
    syncBtnText.textContent = 'MANUAL SYNC NOW';
    syncIcon.classList.remove('spinning');
  }
});

// ── Range Sync ────────────────────────────────────────────────────────────────

rangeBtn.addEventListener('click', async () => {
  const start = rangeStartEl.value;
  const end   = rangeEndEl.value;
  if (!start || !end || start > end) return;

  const dayCount = daysBetween(start, end) + 1;

  rangeBtn.disabled = true;
  syncBtn.disabled  = true;
  rangeBtnText.textContent = 'SYNCING...';
  rangeIcon.classList.add('spinning');
  progressWrap.style.display = 'block';
  setProgress(0, dayCount);
  addLog(`범위 동기화 시작: ${start} ~ ${end} (${dayCount}일)`, 'info');

  try {
    const res = await chrome.runtime.sendMessage({ type: 'RANGE_SYNC', startDate: start, endDate: end });
    if (res.success) {
      const { summary } = res.result;
      addLog(`범위 동기화 완료: ${summary.success}/${summary.total}일 성공`, 'success');
      if (summary.failed > 0) addLog(`실패: ${summary.failed}일`, 'warn');
    } else {
      addLog(`범위 동기화 실패: ${res.error || '알 수 없는 오류'}`, 'error');
    }
  } catch (err) {
    addLog(`오류: ${err.message}`, 'error');
  } finally {
    rangeBtn.disabled = false;
    syncBtn.disabled  = false;
    rangeBtnText.textContent = 'SYNC RANGE';
    rangeIcon.classList.remove('spinning');
    progressWrap.style.display = 'none';
  }
});

// ── Booking.com 재고 조회 ───────────────────────────────────────────────────────

bookingBtn.addEventListener('click', async () => {
  bookingBtn.disabled = true;
  bookingIcon.classList.add('spinning');
  bookingBtnText.textContent = '조회 중...';

  // 오늘 포함 180일 (오늘 + 179)
  const today = getTodayInputValue();
  const end = new Date(today + 'T00:00:00');
  end.setDate(end.getDate() + 179);
  const endStr = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;

  addLog(`부킹닷컴 재고 조회: ${today} ~ ${endStr}`, 'info');

  try {
    const res = await chrome.runtime.sendMessage({ type: 'BOOKING_FETCH_INVENTORY', startDate: today, endDate: endStr });
    if (res.success) {
      const { summary } = res.result;
      addLog(`조회 완료: ${summary.dateCount}일 · 방 ${summary.rooms.length}개`, 'success');
      // ses 출처 표시 (디버그)
      if (summary.debug) {
        addLog(`ses 출처: ${summary.debug.sesSource || '못찾음'} · ${summary.debug.endpointMasked}`, 'info');
      }
      summary.rooms.forEach((r) => {
        if (r.error) {
          addLog(`· ${r.name}: ${r.error}`, 'error');
          if (r.bodySnippet) addLog(`  ↳ ${r.bodySnippet.slice(0, 80)}`, 'warn');
        } else {
          addLog(`· ${r.name}: ${r.days}일 · 재고합 ${r.totalRoomsToSell}`, 'success');
        }
      });
      console.log('[Booking] 전체 결과:', res.result);
      addLog('상세 디버그 → 서비스워커 콘솔 확인', 'muted');
    } else {
      addLog(`조회 실패: ${res.error || '알 수 없는 오류'}`, 'error');
    }
  } catch (err) {
    addLog(`오류: ${err.message}`, 'error');
  } finally {
    bookingBtn.disabled = false;
    bookingIcon.classList.remove('spinning');
    bookingBtnText.textContent = '부킹닷컴 재고 조회';
  }
});

// ── SemPlus POS 매출 동기화 ──────────────────────────────────────────────────

(function initSemPlus() {
  const today = getTodayInputValue();
  semStart.value = today;
  semEnd.value   = today;
  semStart.max   = today;
  semEnd.max     = today;

  function setRange(s, e) { semStart.value = s; semEnd.value = e; }

  semQYesterday.addEventListener('click', () => {
    const d = new Date(today + 'T00:00:00'); d.setDate(d.getDate() - 1);
    const y = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    setRange(y, y);
  });
  semQThisMonth.addEventListener('click', () => {
    const { first, last } = getMonthRange(0);
    setRange(first, last);
  });
  semQLastMonth.addEventListener('click', () => {
    const { first, last } = getMonthRange(-1);
    setRange(first, last);
  });
})();

semBtn.addEventListener('click', async () => {
  const start = semStart.value;
  const end   = semEnd.value;
  if (!start || !end || start > end) {
    addLog('날짜 범위가 올바르지 않습니다.', 'error');
    return;
  }

  semBtn.disabled = true;
  semIcon.classList.add('spinning');
  semBtnText.textContent = '동기화 중...';
  addLog(`SemPlus 동기화 시작: ${start} ~ ${end}`, 'info');

  try {
    const res = await chrome.runtime.sendMessage({ type: 'SEMPLUS_SYNC', startDate: start, endDate: end });
    if (res.success) {
      const r = res.result;
      addLog(`SemPlus 완료: 거래 ${r.totalTransactions}건, 저장 ${r.summary.length}건`, 'success');
      r.summary.forEach((s) => {
        addLog(`· ${s.storeId} ${s.date}: ₩${s.sales.toLocaleString()} (주문 ${s.orderCount}/취소 ${s.cancelCount})`, 'success');
      });
    } else {
      addLog(`SemPlus 실패: ${res.error || '알 수 없는 오류'}`, 'error');
    }
  } catch (err) {
    addLog(`오류: ${err.message}`, 'error');
  } finally {
    semBtn.disabled = false;
    semIcon.classList.remove('spinning');
    semBtnText.textContent = 'SemPlus 매출 동기화';
  }
});

// ── Background Messages ───────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'STATUS_UPDATE') applyStatus(msg.status);

  if (msg.type === 'RANGE_PROGRESS') {
    const { done, total, lastDate } = msg.progress;
    setProgress(done, total);
    if (lastDate) addLog(`동기화 완료: ${lastDate} (${done}/${total})`, 'success');
  }
});

// ── Status ────────────────────────────────────────────────────────────────────

function applyStatus(s) {
  if (!s) return;

  statusDot.className = 'status-dot ' + (s.state || 'idle');

  const labels = { idle: 'Idle', syncing: 'Syncing...', success: 'Success', error: 'Error', login_required: 'Login Required' };
  syncStateEl.textContent = labels[s.state] || s.state;

  if (s.lastSyncTime)        lastSyncTime.textContent = fmtDateTime(s.lastSyncTime);
  if (s.lastSyncDate)        lastSyncDate.textContent = s.lastSyncDate;
  if (s.recordCount != null) recordCount.textContent = s.recordCount + ' rows';
  if (s.totalRoomSales != null) {
    roomSalesEl.textContent = '₩' + s.totalRoomSales.toLocaleString('ko-KR');
  }
  if (s.error) addLog('오류: ' + s.error, 'error');
}

// ── Progress ──────────────────────────────────────────────────────────────────

function setProgress(done, total) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  progressBar.style.width  = pct + '%';
  progressText.textContent = `${done} / ${total}`;
}

// ── Next Alarm ────────────────────────────────────────────────────────────────

async function refreshNextAlarm() {
  try {
    const alarm = await chrome.alarms.get('daily-pms-sync');
    if (alarm) {
      nextAlarmEl.textContent = new Date(alarm.scheduledTime).toLocaleString('ko-KR', {
        timeZone: 'Asia/Seoul',
        month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit',
        hour12: false,
      }) + ' KST';
    } else {
      nextAlarmEl.textContent = '미예약';
    }
  } catch {
    nextAlarmEl.textContent = '—';
  }
}

// ── Log ───────────────────────────────────────────────────────────────────────

function addLog(text, type = 'info') {
  const line = document.createElement('div');
  line.className = `log-line log-${type}`;
  const ts = new Date().toLocaleTimeString('ko-KR', { hour12: false });
  line.textContent = `[${ts}] ${text}`;
  logBox.appendChild(line);
  logBox.scrollTop = logBox.scrollHeight;
  while (logBox.children.length > 50) logBox.removeChild(logBox.firstChild);
}

function fmtDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  });
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function getTodayInputValue() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
}

function daysBetween(start, end) {
  return Math.round((new Date(end) - new Date(start)) / 86400000);
}

function getMonthRange(offset) {
  const now = new Date(new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }) + 'T00:00:00');
  now.setMonth(now.getMonth() + offset);
  const year  = now.getFullYear();
  const month = now.getMonth();
  const first = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(year, month + 1, 0).getDate();
  const today   = getTodayInputValue();
  // 이번달이면 last = 오늘, 지난달이면 last = 말일
  const last = offset === 0 ? today : `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return { first, last };
}

function updateRangeBtn() {
  const s = rangeStartEl.value;
  const e = rangeEndEl.value;
  rangeBtn.disabled = !(s && e && s <= e);
}
