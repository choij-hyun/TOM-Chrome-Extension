const { IN_PROGRESS: STORAGE_IN_PROGRESS } = BOOK_SEARCH_STORAGE_KEYS;

document.addEventListener('DOMContentLoaded', () => {
  const bookSearchBtn = /** @type {HTMLButtonElement} */ (document.getElementById('bookSearchBtn'));
  const studentSearchBtn = /** @type {HTMLButtonElement} */ (document.getElementById('studentSearchBtn'));
  const busyOverlay = /** @type {HTMLElement} */ (document.getElementById('bookSearchBusyOverlay'));
  const bookSearchDone = document.getElementById('bookSearchDone');
  const bookSearchError = document.getElementById('bookSearchError');

  const BOOKS_URL = 'https://www.teachingocean.co.kr/books';

  /** @param {boolean} on */
  function setBusyOverlay(on) {
    if (busyOverlay) {
      busyOverlay.style.display = on ? 'flex' : 'none';
      busyOverlay.setAttribute('aria-hidden', on ? 'false' : 'true');
    }
  }

  function applyInProgressFromStorage(inProgress) {
    const on = inProgress === true;
    setBusyOverlay(on);
    if (bookSearchBtn) bookSearchBtn.disabled = on;
    if (studentSearchBtn) studentSearchBtn.disabled = on;
  }

  /* ── chrome.storage.local: 진행 중만 복원 ── */
  chrome.storage.local.get([STORAGE_IN_PROGRESS], (result) => {
    applyInProgressFromStorage(/** @type {boolean} */ (result[STORAGE_IN_PROGRESS]));
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || changes[STORAGE_IN_PROGRESS] === undefined) return;
    const nv = changes[STORAGE_IN_PROGRESS].newValue;
    applyInProgressFromStorage(nv === true);
  });

  /* ── 책 탐색 버튼 ── */
  bookSearchBtn?.addEventListener('click', async () => {
    bookSearchError.style.display = 'none';
    bookSearchError.textContent = '';
    bookSearchDone.style.display = 'none';
    if (bookSearchDone) bookSearchDone.style.color = '';

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) { showError('탭을 찾을 수 없습니다.'); return; }

      const url = tab.url ?? '';
      if (!url.startsWith(BOOKS_URL)) {
        showError('해당 기능은 \'도서관리/도서 목록\'에서만 사용 가능합니다.');
        return;
      }

      applyInProgressFromStorage(true);

      chrome.tabs.sendMessage(tab.id, { type: 'START_BOOK_SEARCH' }).catch((err) => {
        chrome.storage.local.remove([STORAGE_IN_PROGRESS]);
        applyInProgressFromStorage(false);
        showError(err?.message ?? '책 탐색 시작 실패');
      });
    } catch (err) {
      showError(err?.message ?? '오류가 발생했습니다.');
    }
  });

  /* ── 전체 진행상황 버튼 ── */
  const openProgressBtn = document.getElementById('openBookProgressBtn');
  const progressError = document.getElementById('progressError');

  openProgressBtn?.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url?.includes('/personnel/students')) {
      if (progressError) {
        progressError.textContent = '해당 기능은 \'학사관리/학생 관리\'에서만 사용 가능합니다.';
        progressError.style.display = 'block';
      }
      return;
    }
    if (progressError) progressError.style.display = 'none';

    const progressUrl = chrome.runtime.getURL('custom-tabs/dashboard.html');
    const [existing] = await chrome.tabs.query({ url: progressUrl + '*' });
    if (existing?.id != null) {
      chrome.tabs.update(existing.id, { active: true });
      chrome.windows.update(existing.windowId, { focused: true });
      chrome.tabs.reload(existing.id, { bypassCache: true });
    } else {
      chrome.tabs.create({ url: progressUrl + '?nocache=' + Date.now() });
    }
  });

  /* ── 학생 탐색 버튼 ── */
  const studentSearchDone = document.getElementById('studentSearchDone');
  const studentSearchError = document.getElementById('studentSearchError');

  const STUDENTS_URL = 'https://www.teachingocean.co.kr/personnel/students';

  studentSearchBtn?.addEventListener('click', async () => {
    studentSearchError.style.display = 'none';
    studentSearchError.textContent = '';
    studentSearchDone.style.display = 'none';

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) { showStudentError('탭을 찾을 수 없습니다.'); return; }

      const url = tab.url ?? '';
      if (!url.startsWith(STUDENTS_URL)) {
        showStudentError('해당 기능은 \'학사관리/학생 관리\'에서만 사용 가능합니다.');
        return;
      }

      studentSearchBtn.disabled = true;

      chrome.tabs.sendMessage(tab.id, { type: 'START_STUDENT_SEARCH' }).catch((err) => {
        studentSearchBtn.disabled = false;
        showStudentError(err?.message ?? '학생 탐색 시작 실패');
      });
    } catch (err) {
      showStudentError(err?.message ?? '오류가 발생했습니다.');
    }
  });

  /* ── 진행상황 수신 ── */
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'BOOK_SEARCH_PROGRESS') {
      applyInProgressFromStorage(true);
    } else if (message.type === 'BOOK_SEARCH_DONE') {
      applyInProgressFromStorage(false);
      showDone(message.doneText ?? '탐색 완료');
    } else if (message.type === 'BOOK_SEARCH_ERROR') {
      applyInProgressFromStorage(false);
      showError(message.error ?? '오류가 발생했습니다.');
    } else if (message.type === 'BOOK_SEARCH_CANCELLED') {
      applyInProgressFromStorage(false);
      showDone(message.message ?? '탐색이 취소되었습니다.');
      if (bookSearchDone) bookSearchDone.style.color = '#b45309';
    } else if (message.type === 'STUDENT_SEARCH_DONE') {
      studentSearchBtn.disabled = false;
      showStudentDone(message.doneText ?? '탐색 완료');
    } else if (message.type === 'STUDENT_SEARCH_ERROR') {
      studentSearchBtn.disabled = false;
      showStudentError(message.error ?? '오류가 발생했습니다.');
    }
  });

  function showDone(msg) {
    bookSearchDone.textContent = msg;
    bookSearchDone.style.display = 'block';
  }

  function showError(msg) {
    bookSearchError.textContent = msg;
    bookSearchError.style.display = 'block';
  }

  function showStudentDone(msg) {
    studentSearchDone.textContent = msg;
    studentSearchDone.style.display = 'block';
  }

  function showStudentError(msg) {
    studentSearchError.textContent = msg;
    studentSearchError.style.display = 'block';
  }
});
