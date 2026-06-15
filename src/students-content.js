(function () {
  'use strict';

  const STUDENTS_PATH = '/personnel/students';
  const AUTO_SAVE_RELOAD_KEY = '__to_students_autoSaveReload';
  const AUTO_SAVE_RELOAD_MAX = 3;

  function getAutoSaveReloadCount() {
    const v = sessionStorage.getItem(AUTO_SAVE_RELOAD_KEY);
    const n = parseInt(v);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }

  function clearAutoSaveReloadCount() {
    sessionStorage.removeItem(AUTO_SAVE_RELOAD_KEY);
  }

  /** 자동 저장 전용: 실패 시 최대 AUTO_SAVE_RELOAD_MAX회까지만 새로고침한다. */
  function reloadOnceForAutoSave(reasonLabel) {
    const n = getAutoSaveReloadCount();
    if (n >= AUTO_SAVE_RELOAD_MAX) {
      console.log(
        `[TeachingOcean Students] 자동 저장 중단 – ${reasonLabel} (새로고침 ${AUTO_SAVE_RELOAD_MAX}회 한도 초과)`
      );
      return;
    }
    sessionStorage.setItem(AUTO_SAVE_RELOAD_KEY, String(n + 1));
    console.log(`[TeachingOcean Students] 자동 저장 건너뜀 – ${reasonLabel}`);
    window.location.reload();
  }

  /* ===== Nuxt devalue 파싱 ===== */

  /**
   * Nuxt devalue 포맷의 flat array에서 학생 객체 목록을 복원한다.
   *
   * flat array 안에는 각 학생마다 스키마 객체가 하나씩 존재한다.
   * 스키마 객체 형태: { accountNo: 41, name: 44, ... }
   * → 각 숫자 값이 flat array 내 실제 값의 인덱스를 가리킨다.
   *
   * 예) array[41] = 29960 → student.accountNo = 29960
   *
   * 여러 필드가 같은 인덱스를 공유할 수 있다 (값이 동일한 경우 devalue가 인덱스를 재사용).
   */
  function parseStudents(raw) {
    if (!Array.isArray(raw)) return [];
    return raw
      .filter(
        (item) =>
          item !== null &&
          typeof item === 'object' &&
          !Array.isArray(item) &&
          'accountNo' in item
      )
      .map((item) => {
        const student = {};
        for (const [field, idx] of Object.entries(item)) {
          student[field] =
            typeof idx === 'number' && idx >= 0 && idx < raw.length
              ? raw[idx]
              : idx;
        }
        return student;
      });
  }

  /* ===== 유틸 ===== */

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ===== 오버레이 + 스피너 ===== */

  const overlayFn = {
    OVERLAY_ID: '__to_student_overlay',
    STYLE_ID: '__to_student_style',

    show() {
      if (document.getElementById(this.OVERLAY_ID)) return;
      document.head.insertAdjacentHTML('beforeend', `
        <style id="${this.STYLE_ID}">
          @keyframes __to_spin { to { transform: rotate(360deg); } }
          #__to_student_spinner {
            width:48px; height:48px;
            border:4px solid rgba(255,255,255,0.2);
            border-top-color:#60a5fa;
            border-radius:50%;
            animation:__to_spin 0.8s linear infinite;
          }
        </style>
      `);
      document.body.insertAdjacentHTML('beforeend', `
        <div id="${this.OVERLAY_ID}" style="position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,0.7);display:flex;align-items:center;justify-content:center;">
          <div id="__to_student_spinner"></div>
        </div>
      `);
    },

    remove() {
      document.getElementById(this.OVERLAY_ID)?.remove();
      document.getElementById(this.STYLE_ID)?.remove();
    },
  };

  /* ===== 토스트 알림 ===== */

  const toastFn = {
    TOAST_ID: '__to_student_toast',
    TOAST_STYLE_ID: '__to_student_toast_style',
    _timer: null,
    _rafId: null,

    _injectStyle() {
      if (document.getElementById(this.TOAST_STYLE_ID)) return;
      document.head.insertAdjacentHTML('beforeend', `
        <style id="${this.TOAST_STYLE_ID}">
          #__to_student_toast {
            position: fixed;
            bottom: 24px;
            right: 24px;
            z-index: 2147483647;
            width: 400px;
            background: #1e293b;
            color: #f1f5f9;
            border-radius: 12px;
            box-shadow: 0 8px 32px rgba(0,0,0,0.45);
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            overflow: hidden;
            opacity: 0;
            transform: translateY(12px);
            transition: opacity 0.25s ease, transform 0.25s ease;
          }
          #__to_student_toast.--visible {
            opacity: 1;
            transform: translateY(0);
          }
          #__to_student_toast .toast-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 12px 12px 8px 16px;
            border-bottom: 1px solid #334155;
          }
          #__to_student_toast .toast-title {
            font-size: 22px;
            font-weight: 600;
            color: #60a5fa;
            letter-spacing: 0.01em;
          }
          #__to_student_toast .toast-close {
            width: 22px;
            height: 22px;
            border: none;
            background: transparent;
            color: #94a3b8;
            font-size: 20px;
            line-height: 1;
            cursor: pointer;
            border-radius: 4px;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 0;
            flex-shrink: 0;
          }
          #__to_student_toast .toast-close:hover {
            background: rgba(255,255,255,0.1);
            color: #f1f5f9;
          }
          #__to_student_toast .toast-body {
            padding: 12px 16px 14px 16px;
            line-height: 1.7;
            white-space: pre-line;
            color: #cbd5e1;
            font-size: 20px;
          }
          #__to_student_toast .toast-progress {
            height: 3px;
            background: #334155;
          }
          #__to_student_toast .toast-progress-bar {
            height: 100%;
            background: #60a5fa;
            width: 100%;
            transform-origin: left;
            transition: none;
          }
        </style>
      `);
    },

    show(message, duration = 5000) {
      this._clear();
      this._injectStyle();

      const existing = document.getElementById(this.TOAST_ID);
      if (existing) existing.remove();

      document.body.insertAdjacentHTML('beforeend', `
        <div id="${this.TOAST_ID}">
          <div class="toast-progress"><div class="toast-progress-bar"></div></div>
          <div class="toast-header">
            <span class="toast-title">학생 탐색 성공</span>
            <button class="toast-close" title="닫기">✕</button>
          </div>
          <div class="toast-body">${message}</div>
        </div>
      `);

      const el = document.getElementById(this.TOAST_ID);
      const bar = el.querySelector('.toast-progress-bar');
      el.querySelector('.toast-close').addEventListener('click', () => this._dismiss());

      requestAnimationFrame(() => {
        el.classList.add('--visible');
      });

      const startTime = performance.now();
      const tick = (now) => {
        const elapsed = now - startTime;
        const remaining = Math.max(0, 1 - elapsed / duration);
        bar.style.transform = `scaleX(${remaining})`;
        if (elapsed < duration) {
          this._rafId = requestAnimationFrame(tick);
        }
      };
      this._rafId = requestAnimationFrame(tick);

      this._timer = setTimeout(() => this._dismiss(), duration);
    },

    _dismiss() {
      this._clear();
      const el = document.getElementById(this.TOAST_ID);
      if (!el) return;
      el.classList.remove('--visible');
      setTimeout(() => el.remove(), 280);
    },

    _clear() {
      if (this._timer) { clearTimeout(this._timer); this._timer = null; }
      if (this._rafId) { cancelAnimationFrame(this._rafId); this._rafId = null; }
    },
  };

  /* ===== 메시지 전송 ===== */

  const sendMessageFn = {
    sendDone: (total) => {
      const doneText = `탐색 완료 – 총 ${total ?? '?'}명`;
      chrome.runtime.sendMessage({ type: 'STUDENT_SEARCH_DONE', doneText });
    },
    sendError: (err) => {
      chrome.runtime.sendMessage({ type: 'STUDENT_SEARCH_ERROR', error: err?.message ?? String(err) });
    },
  };

  /* ===== 메인 탐색 로직 ===== */

  async function runStudentSearch() {
    if (!location.pathname.startsWith(STUDENTS_PATH)) {
      sendMessageFn.sendError(new Error(`현재 페이지가 /personnel/students가 아닙니다. (현재: ${location.pathname})`));
      return;
    }

    const nuxtDataEl = document.getElementById('__NUXT_DATA__');
    if (!nuxtDataEl) {
      sendMessageFn.sendError(new Error('페이지에서 __NUXT_DATA__ 를 찾을 수 없습니다.'));
      return;
    }

    let raw;
    try {
      raw = JSON.parse(nuxtDataEl.textContent);
    } catch (e) {
      sendMessageFn.sendError(new Error('__NUXT_DATA__ JSON 파싱 실패: ' + e.message));
      return;
    }

    const students = parseStudents(raw);
    console.log(`[TeachingOcean Students] (${students.length}명):`, students);

    overlayFn.show();

    let apiResult;
    await Promise.all([
      Promise.race([
        chrome.runtime.sendMessage({ type: 'SAVE_STUDENTS_API_REQUEST', list: students })
          .then((r) => { apiResult = r; }),
        sleep(5000),
      ]),
      sleep(1000),
    ]);

    overlayFn.remove();

    if (apiResult === undefined) {
      console.warn('[TeachingOcean Students] API 저장 요청 타임아웃 (5초 초과)');
    } else if (!apiResult.success) {
      console.log('[TeachingOcean Students] API 저장 실패:', apiResult.error);
      sendMessageFn.sendError(new Error(apiResult.error ?? 'API 저장 실패'));
      return;
    } else {
      console.log('[TeachingOcean Students] API 저장 성공:', apiResult.data);
    }

    sendMessageFn.sendDone(students.length);
  }

  /* ===== 자동 저장 ===== */

  function autoSaveStudents() {
    const nuxtDataEl = document.getElementById('__NUXT_DATA__');
    if (!nuxtDataEl) {
      reloadOnceForAutoSave('__NUXT_DATA__ 없음');
      return;
    }

    let raw;
    try { raw = JSON.parse(nuxtDataEl.textContent); }
    catch (e) {
      console.log('[TeachingOcean Students] __NUXT_DATA__ 파싱 실패', e);
      reloadOnceForAutoSave('__NUXT_DATA__ 파싱 실패');
      return;
    }

    const students = parseStudents(raw);
    if (students.length <= 1) {
      reloadOnceForAutoSave('학생 데이터 없음');
      return;
    }

    clearAutoSaveReloadCount();

    console.log(`[TeachingOcean Students] 자동 저장 요청 전송 (${students.length - 1}명)`);
    console.log('[TeachingOcean Students] 자동 저장 요청:', students);

    chrome.runtime.sendMessage({ type: 'SAVE_STUDENTS_API_REQUEST', list: students })
      .then((r) => {
        if (!r?.success) {
          console.log('[TeachingOcean Students] 자동 저장 실패:', r?.error);
        } else {
          console.log('[TeachingOcean Students] 자동 저장 성공:', r.data);
          toastFn.show(`전체 학생 - ${students.length - 1}명\n추가한 학생: ${r.data?.data?.insertedCount}명\n업데이트한 학생: ${r.data?.data?.updatedCount}명`);
          chrome.storage.local.set({ studentsExecutedAt: r.data?.data?.executedAt });
        }
      })
      .catch((err) => {
        console.log('[TeachingOcean Students] 자동 저장 오류:', err);
      });
  }

  /* ===== SPA 진입 대응 ===== */

  let prevStudentPath = location.pathname;
  function onURLChange() {
    const currentPath = location.pathname;
    if (currentPath === prevStudentPath) return;
    const toStudents = currentPath === STUDENTS_PATH;
    prevStudentPath = currentPath;

    if (!toStudents) return;
    autoSaveStudents();
  }
  window.addEventListener('changestate', onURLChange);
  window.addEventListener('popstate', onURLChange);

  // 직접 진입(새로고침) 시 즉시 실행
  if (location.pathname === STUDENTS_PATH) {
    autoSaveStudents();
  }

  /* ===== 메시지 수신 ===== */

  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'START_STUDENT_SEARCH') {
      runStudentSearch();
    }
  });

})();
