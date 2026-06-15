(function () {
  'use strict';

  const { IN_PROGRESS: STORAGE_IN_PROGRESS } = BOOK_SEARCH_STORAGE_KEYS;

  /** 새로고침 후 책 탐색을 이어서 실행할 때 sessionStorage 플래그 */
  const SESSION_BOOK_SEARCH_PENDING = '__teachingOcean_bookSearchPending';

  // 페이지 새로고침 시 이전 탐색 상태 초기화
  chrome.storage.local.remove([STORAGE_IN_PROGRESS]);

  const BOOKS_PATH = '/books';
  const ITEMS_PER_PAGE = 20;
  const FIRST_LABELS = 'First Page';
  const NEXT_LABELS = 'Next Page';
  const MY_BOOK_LABELS = '보유도서만 보기';

  /** 취소 버튼 클릭 시 true → runBookSearch에서 탈출 후 false로 초기화 */
  let bookSearchCanceled = false;

  function resetBookSearchCancel() {
    bookSearchCanceled = false;
  }

  function consumeBookSearchCancel() {
    if (bookSearchCanceled) {
      bookSearchCanceled = false;
      return true;
    }
    return false;
  }

  /* API 유틸 함수 */
  const apiUtilFn = {

    // 책 리스트 가져오기
    getBookList: (data) => data?.list ?? [],

    // 전체 권수 가져오기
    getTotalBooks: (data) => data?.total ?? null,

    // /books 페이지 여부 확인
    isBooksPage: () => location.pathname.startsWith(BOOKS_PATH),

    // ms만큼 대기
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),

  };


  /* /books DOM 관련 함수 */
  const booksDomFn = {

    // 첫 페이지 버튼 찾기
    findFirstPageBtn: () => {
      const el = document.querySelector(`button[aria-label="${FIRST_LABELS}"]`);
      if (el) return el;
      return null;
    },

    // 다음 페이지 버튼 찾기
    findNextPageBtn: () => {
      const el = document.querySelector(`button[aria-label="${NEXT_LABELS}"]`);
      if (el) return el;
      return null;
    },

    // 버튼 클릭
    safeClick: (el) => {
      if (!el) return;
      el.click();
    },

    // 보유도서만 보기 버튼 찾기
    findMyBooksBtn: () => {
      const el = document.querySelector(`button[aria-label="${MY_BOOK_LABELS}"]`);
      if (el) return el;
      return null;
    },
  };


  /* ===== 페이지 오버레이 ===== */
  const overlayFn = {
    OVERLAY_ID: '__to_search_overlay',

    show() {
      if (document.getElementById(this.OVERLAY_ID)) return;
      const el = document.createElement('div');
      el.id = this.OVERLAY_ID;
      el.innerHTML = `
        <div style="
          position:fixed;inset:0;z-index:2147483647;
          background:rgba(0,0,0,0.72);
          display:flex;align-items:center;justify-content:center;">
          <div style="
            background:#1e1e1e;border-radius:12px;padding:32px 40px;
            min-width:350px;max-width:450px;text-align:center;
            box-shadow:0 8px 32px rgba(0,0,0,0.5);">
            <p style="
              margin:0 0 6px;font-size:14px;font-weight:700;
              color:#facc15;letter-spacing:0.3px;">
              ⚠ 탐색이 진행 중입니다
            </p>
            <p style="
              margin:0 0 20px;font-size:13px;color:#d4d4d4;line-height:1.6;">
              탐색이 완료될 때까지<br>웹 페이지를 조작하지 마세요.
            </p>
            <div style="
              background:#3a3a3a;border-radius:999px;height:10px;overflow:hidden;margin-bottom:10px;">
              <div id="__to_overlay_fill" style="
                height:100%;width:0%;border-radius:999px;
                background:linear-gradient(90deg,#3b82f6,#60a5fa);
                transition:width 0.4s ease;"></div>
            </div>
            <div style="
              display:flex;flex-direction:column;align-items:center;gap:14px;
              margin-top:4px;width:100%;">
              <span id="__to_overlay_text" style="
                display:block;font-size:14px;font-weight:700;color:#93c5fd;">0%</span>
              <button type="button" id="__to_overlay_cancel" style="
                padding:10px 28px;font-size:13px;font-weight:600;
                color:#e5e5e5;background:#404040;border:1px solid #525252;
                border-radius:8px;cursor:pointer;">
                취소
              </button>
            </div>
          </div>
        </div>`;
      document.body.appendChild(el);
      el.querySelector('#__to_overlay_cancel')?.addEventListener('click', () => {
        bookSearchCanceled = true;
        sendMessageFn.sendCancelled();
      });
    },

    update(percent) {
      const fill = document.getElementById('__to_overlay_fill');
      const text = document.getElementById('__to_overlay_text');
      if (fill) fill.style.width = `${percent}%`;
      if (text) text.textContent = `${percent}%`;
    },

    remove() {
      document.getElementById(this.OVERLAY_ID)?.remove();
    },
  };

  /* 메시지 전송 */
  const sendMessageFn = {

    // 진행 상태 전송
    sendProgress: (collected, total) => {
      if (bookSearchCanceled) return;
      const percent = total > 0 ? Math.min(100, Math.round((collected / total) * 100)) : 0;
      overlayFn.update(percent);
      chrome.storage.local.set({ [STORAGE_IN_PROGRESS]: true });
      chrome.runtime.sendMessage({ type: 'BOOK_SEARCH_PROGRESS', collected, total, percent });
    },

    // 완료 상태 전송
    sendDone: (total, insertedCount) => {
      overlayFn.remove();
      chrome.storage.local.remove([STORAGE_IN_PROGRESS]);
      const doneText = `탐색 완료 – 총 ${total ?? '?'}권\n저장된 책: ${insertedCount ?? '?'}권`;
      chrome.runtime.sendMessage({ type: 'BOOK_SEARCH_DONE', doneText });
    },

    // 오류 상태 전송
    sendError: (err) => {
      overlayFn.remove();
      chrome.storage.local.remove([STORAGE_IN_PROGRESS]);
      chrome.runtime.sendMessage({ type: 'BOOK_SEARCH_ERROR', error: err?.message ?? String(err) });
    },

    // 사용자 취소
    sendCancelled: () => {
      overlayFn.remove();
      chrome.storage.local.remove([STORAGE_IN_PROGRESS]);
      chrome.runtime.sendMessage({ type: 'BOOK_SEARCH_CANCELLED', message: '탐색이 취소되었습니다.' });
    },

    // API요청으로 책 저장 요청 – background의 응답을 받을 때까지 대기
    sendSaveBooksApiRequest: async (list) => {
      const response = await chrome.runtime.sendMessage({ type: 'SAVE_BOOKS_API_REQUEST', list });
      if (!response?.success) alert(response?.error ?? 'API 요청에 실패했습니다.');
      return response.data;
    },
  };

  /* 훅 주입 */
  function injectHook() {
    const script = document.createElement('script');
    script.src = chrome.runtime.getURL('src/books-injected.js');
    script.onload = () => script.remove();
    (document.head || document.documentElement).appendChild(script);
  }

  async function ensureHookReady(timeoutMs = 5000) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        window.removeEventListener('message', handler);
        console.warn('[TeachingOcean] 훅 ready 미수신 – 계속 진행');
        resolve(false);
      }, timeoutMs);
      const handler = (e) => {
        if (e.source !== window || e.data?.source !== 'teachingocean-books') return;
        if (e.data?.type === 'hook-ready') {
          clearTimeout(timer);
          window.removeEventListener('message', handler);
          console.log('[TeachingOcean] 훅 준비 완료', e.data.alreadyInstalled ? '(재사용)' : '(신규)');
          resolve(true);
        }
      };
      window.addEventListener('message', handler);
      injectHook();
    });
  }

  /* ===== API 응답 수신 ===== */

  async function waitForNextResponse(timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        window.removeEventListener('message', handler);
        reject(new Error('API 응답 대기 시간 초과'));
      }, timeoutMs);
      const handler = (e) => {
        if (e.source !== window || e.data?.source !== 'teachingocean-books') return;
        if (e.data?.type === 'api-response') {
          clearTimeout(timer);
          window.removeEventListener('message', handler);
          resolve(e.data.books);
        }
      };
      window.addEventListener('message', handler);
    });
  }





  /* ===== 메인 탐색 로직 ===== */

  async function runBookSearch() {
    if (!apiUtilFn.isBooksPage()) {
      sendMessageFn.sendError(new Error(`현재 페이지가 /books가 아닙니다. (현재: ${location.pathname})`));
      return;
    }

    // 훅 걸렸는지 확인
    const hookReady = await ensureHookReady();
    if (!hookReady) {
      alert('새로고침 후 다시 시도해주세요.');
      return;
    }

    // 페이징 버튼 찾기
    const firstBtn = booksDomFn.findFirstPageBtn();
    const nextBtn = booksDomFn.findNextPageBtn();
    if (!firstBtn || !nextBtn) {
      sendMessageFn.sendError(new Error('페이지네이션 버튼을 찾을 수 없습니다.'));
      return;
    }
    console.log('[TeachingOcean] 버튼 발견 ✓', firstBtn.getAttribute('aria-label'), '/', nextBtn.getAttribute('aria-label'));

    // 보유도서만 보기 체크하기
    const myBooksBtn = booksDomFn.findMyBooksBtn();
    if (!myBooksBtn) {
      sendMessageFn.sendError(new Error('보유도서만 보기 버튼을 찾을 수 없습니다.'));
      return;
    }
    if (myBooksBtn.getAttribute('aria-checked') !== 'true') {
      booksDomFn.safeClick(myBooksBtn);

      // 책 전체 삽입할 때 사용하기
      // await apiUtilFn.sleep(1000);
      // booksDomFn.safeClick(myBooksBtn);
    }

    let currentBookCount = 0;

    // 리스너를 먼저 등록한 뒤 클릭해야 빠른 응답을 놓치지 않는다
    let responsePending = waitForNextResponse();
    // 첫 페이지가 아닐수도 있으니 클릭 한번 하기
    booksDomFn.safeClick(firstBtn);
    if (consumeBookSearchCancel()) return;
    let responseBooks = await responsePending;
    if (consumeBookSearchCancel()) return;
    let list = apiUtilFn.getBookList(responseBooks);
    const allBooks = [...list];

    const total = apiUtilFn.getTotalBooks(responseBooks);
    sendMessageFn.sendProgress(0, total);
    console.log('[TeachingOcean] 첫 응답 – total:', total, '/ list:', list.length);

    while (list && list.length > 0) {
      if (consumeBookSearchCancel()) return;
      currentBookCount += list.length;
      sendMessageFn.sendProgress(currentBookCount, total);

      if (list.length < ITEMS_PER_PAGE) break;
      if (currentBookCount >= total) break;

      await apiUtilFn.sleep(1000);
      if (consumeBookSearchCancel()) return;
      responsePending = waitForNextResponse();
      booksDomFn.safeClick(nextBtn);
      responseBooks = await responsePending;

      console.log('[TeachingOcean] 다음 응답 – list:', responseBooks);
      list = apiUtilFn.getBookList(responseBooks);
      if (list?.length) allBooks.push(...list);
    }

    if (consumeBookSearchCancel()) return;

    const responseData = (await sendMessageFn.sendSaveBooksApiRequest(allBooks))?.data;


    sendMessageFn.sendDone(currentBookCount, responseData.insertedCount);
    chrome.storage.local.set({ booksExecutedAt: responseData?.executedAt });
    console.log('[TeachingOcean] 탐색 완료 – 수집:', currentBookCount);

    await apiUtilFn.sleep(100);
    alert(`탐색 완료 – ${currentBookCount ?? '?'}권\n저장한 책: ${responseData.insertedCount ?? '?'}권\n기존 책: ${responseData.skippedCount ?? '?'}권`);
  }

  /* ===== SPA 진입 대응 ===== */

  // 이전 경로를 기억해두고, 실제로 /books 진입/이탈이 발생했을 때만 처리
  let prevPath = location.pathname;
  function onURLChange() {
    const currentPath = location.pathname;
    if (currentPath === prevPath) return;
    const wasBooks = prevPath.startsWith(BOOKS_PATH);
    const isBooks = currentPath.startsWith(BOOKS_PATH);
    prevPath = currentPath;

    if (!wasBooks && isBooks) {
      // 다른 페이지 → /books 진입
      if (!window.__teachingOceanBooksHooked) {
        console.log('[TeachingOcean] SPA /books 진입 – 훅 주입');
        injectHook();
      }
    } else if (wasBooks && !isBooks) {
      // /books → 다른 페이지 이탈: 플래그 초기화 → 재진입 시 훅 재주입 가능
      console.log('[TeachingOcean] SPA /books 이탈 – 훅 플래그 초기화');
      window.__teachingOceanBooksHooked = false;
    }
  }
  window.addEventListener('changestate', onURLChange);

  /* ===== 새로고침 후 책 탐색 재개 ===== */

  function runBookSearchAfterReloadFlow() {
    resetBookSearchCancel();
    overlayFn.show();
    chrome.storage.local.set({ [STORAGE_IN_PROGRESS]: true });
    runBookSearch().catch((err) => {
      if (bookSearchCanceled) {
        bookSearchCanceled = false;
        return;
      }
      sendMessageFn.sendError(err);
    });
  }

  function onDomReadyForBookSearchResume(cb) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', cb, { once: true });
    } else {
      cb();
    }
  }

  onDomReadyForBookSearchResume(() => {
    try {
      if (window.sessionStorage.getItem(SESSION_BOOK_SEARCH_PENDING) !== 'true') return;
      window.sessionStorage.removeItem(SESSION_BOOK_SEARCH_PENDING);
      setTimeout(runBookSearchAfterReloadFlow, 500);
    } catch (_) {
      /* sessionStorage 불가 환경 */
      alert('sessionStorage 사용 도중 오류가 발생했습니다. 새로고침 후 다시 시도해주세요.');
    }
  });

  /* ===== 메시지 수신 ===== */

  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'START_BOOK_SEARCH') {
      try {
        window.sessionStorage.setItem(SESSION_BOOK_SEARCH_PENDING, 'true');
      } catch (_) {
        /* sessionStorage 불가 환경 */
      }
      window.location.reload();
    }
  });

  // /books 직접 진입 시 즉시 훅 주입
  if (apiUtilFn.isBooksPage()) {
    injectHook();
  }
})();
