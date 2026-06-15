(function () {
  'use strict';

  // 동일 페이지에서 스크립트가 두 번 실행되는 것을 방지
  // 이미 설치된 경우 'hook-ready(alreadyInstalled)' 메시지만 보내고 종료
  if (window.__teachingOceanBooksHooked) {
    window.postMessage({ source: 'teachingocean-books', type: 'hook-ready', alreadyInstalled: true }, '*');
    return;
  }
  window.__teachingOceanBooksHooked = true;

  /**
   * API 응답(payload)에 books 데이터가 포함되어 있으면
   * window.postMessage로 content script에 전달한다.
   * payload 구조가 { data: { books } } 또는 { books } 두 가지 형태를 모두 처리한다.
   */
  function emitIfBooks(payload) {
    const books = payload?.data?.books ?? null;
    if (!!books) {
      window.postMessage({ source: 'teachingocean-books', type: 'api-response', books }, '*');
    }
  }

  // ── fetch 인터셉터 ──────────────────────────────────────────────────────────
  // 원본 fetch를 저장한 뒤 오버라이드하여 모든 응답을 감시한다.
  // response를 clone()하는 이유: 원본 스트림은 호출자가 그대로 사용할 수 있도록 유지하기 위함.
  const originalFetch = window.fetch;
  window.fetch = function (...args) {
    return originalFetch.apply(this, args).then((response) => {
      response.clone().json().then(emitIfBooks).catch(() => { });
      return response;
    });
  };

  // ── XMLHttpRequest 인터셉터 ─────────────────────────────────────────────────
  // fetch를 사용하지 않는 레거시 XHR 요청도 동일하게 감시한다.
  const originalSend = window.XMLHttpRequest.prototype.send;
  window.XMLHttpRequest.prototype.send = function () {
    this.addEventListener('load', function () {
      try { emitIfBooks(JSON.parse(this.responseText)); } catch (_) { }
    });
    return originalSend.apply(this, arguments);
  };

  // 훅 설치 완료 신호를 content script로 전송
  window.postMessage({ source: 'teachingocean-books', type: 'hook-ready' }, '*');
  console.log('[TeachingOcean] API 훅 설치 완료');
})();
