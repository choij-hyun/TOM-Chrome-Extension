(function () {
  'use strict';

  /* 상수 */
  const TARGET_URL = 'https://www.teachingocean.co.kr/personnel/students';
  const DBLCLICK_LISTENER_FLAG = 'data-teaching-ocean-dblclick';

  /* 전역 상태 */
  let targetTable = null;
  let targetTbody = null;
  let tableObserver = null;
  let domWatchObserver = null;
  let checkIntervalId = null;
  let urlChangeTimerId = null;

  /* 타임 관련 (setTimeout, setInterval) */
  const TIME = {
    //URL 변경 후 init 지연 (ms)
    URL_CHANGE_DELAY: 200,
    // table observer 내부 debounce (ms)
    TABLE_OBSERVER_DEBOUNCE: 50,
    // table 탐색 폴링 주기 (ms)
    TABLE_CHECK_INTERVAL: 200,
    // table 대기 타임아웃 (ms) 
    TABLE_WATCH_TIMEOUT: 15000,
  };

  /* 타이머 */
  const timerFn = {
    onURLChange: (fn) => setTimeout(fn, TIME.URL_CHANGE_DELAY),
    watcherTimeout: (fn) => setTimeout(fn, TIME.TABLE_WATCH_TIMEOUT),
  };

  /* CSS/스타일 관련  */
  const domFn = {
    // ready 클래스 추가
    addReadyClass: (tbody) => tbody.classList.add('teaching-ocean-ready'),
    // ready 클래스 제거 (500ms 동안 100ms 간격으로 5회 시도)
    removeReadyClass: (tbody) => {
      const intervalId = setInterval(() => {
        tbody.classList.remove('teaching-ocean-ready');
      }, 100);
      setTimeout(() => clearInterval(intervalId), 500);
    },
    // dblclick 리스너 추가
    addDblclick: (tbody) => {
      if (tbody?.getAttribute(DBLCLICK_LISTENER_FLAG)) return;
      tbody.addEventListener('dblclick', handleTbodyDblclick);
      tbody.setAttribute(DBLCLICK_LISTENER_FLAG, 'true');
    },
    // dblclick 리스너 제거
    removeDblclick: (tbody) => {
      if (!tbody?.getAttribute(DBLCLICK_LISTENER_FLAG)) return;
      tbody.removeEventListener('dblclick', handleTbodyDblclick);
      tbody.removeAttribute(DBLCLICK_LISTENER_FLAG);
    },
  };

  /* 행 액션 추가 */
  const addRowAction = (tbody) => {
    domFn.addReadyClass(tbody);
    domFn.addDblclick(tbody);
  };

  /* 행 액션 제거 */
  const removeRowAction = (tbody) => {
    domFn.removeReadyClass(tbody);
    domFn.removeDblclick(tbody);
  };

  /* ========== 옵저버 관련 ========== */
  const observersFn = {
    /** table observer 해제 */
    clearTable: () => {
      if (tableObserver) {
        tableObserver.disconnect();
        tableObserver = null;
      }
    },
    /** dom watch observer, checkInterval 해제 */
    clearWatchers: () => {
      if (domWatchObserver) {
        domWatchObserver.disconnect();
        domWatchObserver = null;
      }
      if (checkIntervalId) {
        clearInterval(checkIntervalId);
        checkIntervalId = null;
      }
    },
    /** table 내부 DOM 변경 감시 (tbody 교체 시 스타일 재적용) */
    setupTable: (table, onTbodyChange) => {
      observersFn.clearTable();
      let debounceId = null;
      // 콜백 지정
      tableObserver = new MutationObserver(() => {
        if (debounceId) clearTimeout(debounceId);
        debounceId = setTimeout(() => {
          debounceId = null;
          onTbodyChange();
        }, TIME.TABLE_OBSERVER_DEBOUNCE);
      });
      // 타겟 지정
      tableObserver.observe(table, { childList: true, subtree: true });
    },
    /* 주기적으로 table 있는지 확인 */
    setupWatchers: (onCheck) => {
      observersFn.clearWatchers();
      const target = document.body ?? document.documentElement;
      domWatchObserver = new MutationObserver(onCheck);
      domWatchObserver.observe(target, { childList: true, subtree: true });
      checkIntervalId = setInterval(onCheck, TIME.TABLE_CHECK_INTERVAL);
      timerFn.watcherTimeout(observersFn.clearWatchers);
    },
  };

  /* dblclick 이벤트 핸들러 */
  function handleTbodyDblclick(e) {
    const tr = e.target.closest('tr');
    if (!tr || tr.closest('tbody') !== targetTbody) return;

    const secondChild = tr.children[1];
    if (!secondChild) return;

    const p = secondChild.querySelector(':scope > p');
    const value = p?.textContent?.trim();
    if (value != null) alert(value);
  }

  /* 타겟 페이지인지 확인 */
  function isTargetPage(href) {
    const url = href ?? location.href;
    return url === TARGET_URL || url.startsWith(TARGET_URL + '?') || url.startsWith(TARGET_URL + '#');
  }

  /* 타겟 테이블 초기설정 및 옵저버 설정 */
  function setupTableAndTBody() {

    const table = document.querySelector('table[data-slot="base"]');
    if (!table) return;

    const tbody = table.querySelector('tbody[data-slot="tbody"]');
    if (!tbody) return;

    targetTable = table;
    targetTbody = tbody;
    addRowAction(tbody);

    observersFn.clearWatchers();
    observersFn.setupTable(table, () => {
      if (tbody && !tbody.classList.contains('teaching-ocean-ready')) {
        addRowAction(tbody);
      }
    });
    observersFn.setupWatchers(setupTableAndTBody);

  }

  /* url 기준으로 초기화 */
  function init(url) {

    targetTable = null;
    targetTbody = null;

    const targetUrl = url ?? location.href;
    observersFn.clearTable();
    observersFn.clearWatchers();

    if (!isTargetPage(targetUrl)) return;

    setupTableAndTBody();
  }

  /* 주소 변경 핸들러 */
  function onURLChangeHandler(e) {
    if (urlChangeTimerId) clearTimeout(urlChangeTimerId);

    urlChangeTimerId = setTimeout(() => {
      urlChangeTimerId = null;
      const url = location.href;
      const shouldRemove = targetTbody && !isTargetPage(url);

      if (shouldRemove) {
        observersFn.clearWatchers(); // interval이 addRowAction 재호출하는 것 방지
        observersFn.clearTable();
        removeRowAction(targetTbody);
      }

      init(url);
      console.log('url : ' + url)
    }, TIME.URL_CHANGE_DELAY);
  }

  /* ========== 진입점 ========== */
  /* 사이트에 import 'history-events'; 주입 */
  const script = document.createElement('script');
  script.src = chrome.runtime.getURL('build/injected/injected.js');
  script.onload = () => script.remove();
  (document.head || document.documentElement).appendChild(script);

  // 최초 초기화
  init();

  // 주소 변경 리스너 등록
  window.addEventListener('changestate', onURLChangeHandler);

})();
