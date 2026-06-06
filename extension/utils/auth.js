// Harmony PMS Sync — Firebase Auth (REST API, no SDK)
// Loaded via importScripts() in service-worker.js

const FIREBASE_API_KEY = 'AIzaSyCMZ3jw6M2uqFLxnjWWPTFKmjb7F40bbWw';
const SIGN_IN_URL = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_API_KEY}`;
const REFRESH_URL = `https://securetoken.googleapis.com/v1/token?key=${FIREBASE_API_KEY}`;
const TOKEN_KEY = 'firebase_auth';
const REFRESH_BUFFER_MS = 5 * 60 * 1000; // 5 minutes

// ── Sign In ──────────────────────────────────────────────────────────────────

async function signIn(email, password) {
  const response = await fetch(SIGN_IN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });

  const data = await response.json();

  if (!response.ok) {
    const code = data?.error?.message || 'UNKNOWN_ERROR';
    throw new Error(translateFirebaseError(code));
  }

  const auth = {
    idToken:      data.idToken,
    refreshToken: data.refreshToken,
    expiresAt:    Date.now() + parseInt(data.expiresIn, 10) * 1000,
    email:        data.email,
    localId:      data.localId,
  };

  await chrome.storage.local.set({ [TOKEN_KEY]: auth });
  return auth;
}

// ── Sign Out ─────────────────────────────────────────────────────────────────

async function signOut() {
  await chrome.storage.local.remove(TOKEN_KEY);
}

// ── Token Refresh ────────────────────────────────────────────────────────────

async function refreshIdToken(storedRefreshToken) {
  const response = await fetch(REFRESH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(storedRefreshToken)}`,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error('Token refresh failed: ' + (data?.error?.message || 'UNKNOWN'));
  }

  return {
    idToken:      data.id_token,
    refreshToken: data.refresh_token,
    expiresAt:    Date.now() + parseInt(data.expires_in, 10) * 1000,
  };
}

// ── Get Valid Token (auto-refresh) ───────────────────────────────────────────

async function getValidToken() {
  const result = await chrome.storage.local.get(TOKEN_KEY);
  const auth = result[TOKEN_KEY];

  if (!auth) return null;

  // Token still valid
  if (Date.now() < auth.expiresAt - REFRESH_BUFFER_MS) {
    return auth.idToken;
  }

  // Refresh
  try {
    const refreshed = await refreshIdToken(auth.refreshToken);
    const updated = { ...auth, ...refreshed };
    await chrome.storage.local.set({ [TOKEN_KEY]: updated });
    return updated.idToken;
  } catch (err) {
    console.error('[PMS Auth] Token refresh failed:', err.message);
    await chrome.storage.local.remove(TOKEN_KEY);
    return null;
  }
}

// ── Current User ─────────────────────────────────────────────────────────────

async function getCurrentUser() {
  const result = await chrome.storage.local.get(TOKEN_KEY);
  const auth = result[TOKEN_KEY];
  if (!auth) return null;
  return { email: auth.email, localId: auth.localId, expiresAt: auth.expiresAt };
}

// ── Error Translation ────────────────────────────────────────────────────────

function translateFirebaseError(code) {
  const map = {
    EMAIL_NOT_FOUND:            '존재하지 않는 이메일입니다.',
    INVALID_PASSWORD:           '비밀번호가 틀렸습니다.',
    USER_DISABLED:              '비활성화된 계정입니다.',
    INVALID_EMAIL:              '이메일 형식이 올바르지 않습니다.',
    TOO_MANY_ATTEMPTS_TRY_LATER:'로그인 시도 횟수 초과. 잠시 후 재시도하십시오.',
    INVALID_LOGIN_CREDENTIALS:  '이메일 또는 비밀번호가 올바르지 않습니다.',
  };
  return map[code] || `인증 오류: ${code}`;
}
