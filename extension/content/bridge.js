// Harmony PMS Sync — Hotelsite Dashboard Bridge
// 전산 페이지(hotelsite-v1-012.web.app)와 확장프로그램 service-worker 간 메시지 브릿지

(function () {
  'use strict';

  if (window.__pmsBridgeInjected) return;
  window.__pmsBridgeInjected = true;

  const BRIDGE_VERSION = '1.5.1';

  // 페이지에 확장프로그램 설치 여부 알림
  window.postMessage({ type: 'PMS_EXTENSION_READY', version: BRIDGE_VERSION }, window.location.origin);

  // 페이지에서 오는 요청 처리
  window.addEventListener('message', (event) => {
    if (event.source !== window) return;
    if (!event.data || typeof event.data !== 'object') return;

    const { type, requestId } = event.data;

    if (type === 'PMS_SYNC_REQUEST') {
      chrome.runtime.sendMessage({ type: 'MANUAL_SYNC' }, (res) => {
        const err = chrome.runtime.lastError;
        window.postMessage({
          type: 'PMS_SYNC_RESPONSE',
          requestId,
          success: !err && res?.success,
          result: res?.result,
          error: err?.message || res?.error,
        }, window.location.origin);
      });
    }

    if (type === 'PMS_PING') {
      window.postMessage({ type: 'PMS_EXTENSION_READY', requestId, version: BRIDGE_VERSION }, window.location.origin);
    }

    if (type === 'SEMPLUS_SYNC_REQUEST') {
      const { startDate, endDate } = event.data;
      chrome.runtime.sendMessage({ type: 'SEMPLUS_SYNC', startDate, endDate }, (res) => {
        const err = chrome.runtime.lastError;
        window.postMessage({
          type: 'SEMPLUS_SYNC_RESPONSE',
          requestId,
          success: !err && res?.success,
          result: res?.result,
          error: err?.message || res?.error,
        }, window.location.origin);
      });
    }
  });
})();
