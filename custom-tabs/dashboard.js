'use strict';

document.addEventListener('DOMContentLoaded', init);

let cachedStudents = null;
let cachedBooks = null;




/* #main-content DOM 조작 함수  */

const mainContentFn = {

  showContentMessage(container, msg) {
    const el = document.createElement('p');
    el.className = 'content-empty-msg';
    el.textContent = msg;
    container.appendChild(el);
  },

  showLoading() {
    const container = document.getElementById('main-content');
    if (!container) return;
    container.innerHTML = '';
    const el = document.createElement('p');
    el.className = 'content-loading-msg';
    el.textContent = '불러오는 중...';
    container.appendChild(el);
  },

  hideLoading() {
    const container = document.getElementById('main-content');
    if (!container) return;
    const loadingEl = container.querySelector('.content-loading-msg');
    if (loadingEl) loadingEl.remove();
  },
};

/* ===== 페이지 상태 DOM 조작 ===== */
/* 
  처음 로딩시 알림형 DOM 조작 함수
*/
const pageFn = {

  showError(msg) {
    const el = document.getElementById('errorMsg');
    if (!el) return;
    el.textContent = msg ?? '알 수 없는 오류가 발생했습니다.';
    el.style.display = 'block';
  },

  showLoading() {
    document.getElementById('loadingMsg')?.style.setProperty('display', 'block');
  },

  hideLoading() {
    document.getElementById('loadingMsg')?.style.setProperty('display', 'none');
  },
};

/* 탭 조작 함수 */
const tabFn = {

  _storageKey: 'dashboard_active_tab',

  /** 마지막으로 활성화된 탭 키 반환 (없으면 'students') */
  getSavedTab() {
    return sessionStorage.getItem(this._storageKey) ?? 'students';
  },

  /** 활성 탭 저장 */
  saveTab(tab) {
    sessionStorage.setItem(this._storageKey, tab);
  },

  /* 탭 활성화 하기 */
  /** @param {string} dataTabStr */
  setActive(dataTabStr) {
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      const el = /** @type {HTMLButtonElement} */ (btn);
      el.classList.toggle('active', el.dataset.tab === dataTabStr);
    });
  },

  /* 탭 클릭 리스너 추가*/
  bindHandlers() {
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      const el = /** @type {HTMLButtonElement} */ (btn);

      el.addEventListener('click', async () => {
        const tab = el.dataset.tab ?? '';
        if (!tab) return;

        tabFn.setActive(tab);
        tabFn.saveTab(tab);

        switch (tab) {
          case 'students':
            await mainContentFn.renderStudents(cachedStudents);
            break;
          case 'books':
            await mainContentFn.renderBooks();
            break;
        }
      });
    });
  },
};

/* 최초 실행되는 함수 (확장 페이지 로딩 시 최초 실행) */
async function init() {

  /* 로딩 표시 */
  pageFn.showLoading();
  const savedTab = tabFn.getSavedTab();
  tabFn.setActive(savedTab);

  /* 탭 클릭 리스너 추가 */
  tabFn.bindHandlers();
  try {
    const [studentsRes, booksRes] = await Promise.all([
      chrome.runtime.sendMessage({ type: 'GET_STUDENTS_API_REQUEST' }),
      chrome.runtime.sendMessage({ type: 'GET_BOOKS_BY_DIFFICULTY' }),
    ]);

    if (!studentsRes?.success || !booksRes?.success) {
      pageFn.hideLoading();
      pageFn.showError('학생 또는 책 목록을 불러오지 못했습니다.');
      return;
    }

    /* 학생/책 목록 캐싱 */
    cachedStudents = studentsRes.data?.data ?? null;
    cachedBooks = booksRes.data?.data ?? null;
  } catch (err) {
    pageFn.hideLoading();
    pageFn.showError('학생 또는 책 목록을 불러오지 못했습니다.');
    return;
  }

  /* 로딩 숨기기 */
  pageFn.hideLoading();

  /* 저장된 탭으로 렌더링 */
  switch (savedTab) {
    case 'books':
      await mainContentFn.renderBooks();
      break;
    default:
      await mainContentFn.renderStudents();
  }
}
