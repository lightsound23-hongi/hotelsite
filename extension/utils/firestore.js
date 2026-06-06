// Harmony PMS Sync — Firestore REST API (인증 없음, pms_room_daily_sales 전용)

const FIRESTORE_PROJECT = 'hotelsite-v1-012';
const FIRESTORE_API_KEY = 'AIzaSyCMZ3jw6M2uqFLxnjWWPTFKmjb7F40bbWw';
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT}/databases/(default)/documents`;
const EXTENSION_VERSION = '1.5.10';

// ── Type Converter ───────────────────────────────────────────────────────────

function toFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean')          return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val)
      ? { integerValue: String(val) }
      : { doubleValue: val };
  }
  if (typeof val === 'string')  return { stringValue: val };
  if (val instanceof Date)      return { timestampValue: val.toISOString() };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(toFirestoreValue) } };
  }
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function toFirestoreDoc(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) fields[k] = toFirestoreValue(v);
  }
  return { fields };
}

// ── HTTP ─────────────────────────────────────────────────────────────────────

async function firestoreSet(docId, data) {
  const url = `${FIRESTORE_BASE}/pms_room_daily_sales/${docId}?key=${FIRESTORE_API_KEY}`;
  const body = toFirestoreDoc(data);

  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(`Firestore write failed [${res.status}]: ${err?.error?.message || 'unknown'}`);
  }

  return res.json();
}

// ── Domain Write ─────────────────────────────────────────────────────────────

async function writeSyncStatus(status) {
  const url = `${FIRESTORE_BASE}/sync_status/latest?key=${FIRESTORE_API_KEY}`;
  const body = toFirestoreDoc({ ...status, updatedAt: new Date().toISOString() });

  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    console.warn(`[Firestore] sync_status write failed [${res.status}]: ${err?.error?.message || 'unknown'}`);
  }
}

async function writeRoomDailySales(date, records, summary, summaryRow) {
  const data = {
    date,
    records,
    summary,
    summaryRow: summaryRow || null,
    syncedAt:   new Date().toISOString(),
    version:    EXTENSION_VERSION,
    recordCount: records.length,
  };

  await firestoreSet(date, data);
  console.log(`[Firestore] pms_room_daily_sales/${date} 저장 완료 (${records.length}건)`);
}

// ── SemPlus 매출 쓰기 (stores/{storeId}_{date}) ─────────────────────────────

async function writeStoreSales(storeId, date, salesData) {
  const docId = `${storeId}_${date}`;
  const url = `${FIRESTORE_BASE}/stores/${docId}?key=${FIRESTORE_API_KEY}`;
  const body = toFirestoreDoc({
    storeId,
    date,
    sales: salesData.sales,
    details: salesData.details || {},
    syncedAt: new Date().toISOString(),
    source: 'semplus',
    version: EXTENSION_VERSION,
  });

  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(`Firestore stores/${docId} write failed [${res.status}]: ${err?.error?.message || 'unknown'}`);
  }
  console.log(`[Firestore] stores/${docId} 저장 완료 (sales ₩${salesData.sales.toLocaleString()})`);
}

async function writeSemplusSyncStatus(status) {
  const url = `${FIRESTORE_BASE}/sync_status/semplus?key=${FIRESTORE_API_KEY}`;
  const body = toFirestoreDoc({ ...status, updatedAt: new Date().toISOString() });

  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    console.warn(`[Firestore] sync_status/semplus write failed [${res.status}]: ${err?.error?.message || 'unknown'}`);
  }
}
