// Harmony PMS Sync — Scraper Utilities (shared helpers)

function parseKoreanNumber(str) {
  if (!str) return 0;
  const n = parseInt(String(str).replace(/,|\s/g, ''), 10);
  return isNaN(n) ? 0 : n;
}

function formatCurrency(value) {
  return `₩${parseKoreanNumber(value).toLocaleString('ko-KR')}`;
}

function formatSyncTime(isoString) {
  if (!isoString) return 'Never';
  return new Date(isoString).toLocaleString('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function parseStayPeriod(str) {
  const match = str && str.match(/(\d{4}-\d{2}-\d{2})\s*~\s*(\d{4}-\d{2}-\d{2})\((\d+)박\)/);
  if (!match) return null;
  return { checkIn: match[1], checkOut: match[2], nights: parseInt(match[3], 10) };
}
