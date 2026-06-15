'use strict';

/* ===== 유틸 ===== */

const utilFn = {
  // "A_0" → "0A"
  formatLevel: (level) => {
    if (!level) return '';
    return level.split('_').reverse().join('');
  },

  // "010-1234-5678" → "5678" (숫자만 추출 후 끝 4자리)
  formatPhone: (phone) => (phone ?? '').replace(/\D/g, '').slice(-4),

  // "MIDDLE_1" → "중1", "ELEMENTARY_6" → "초6", "HIGH_2" → "고2"
  formatGrade: (grade) => {
    if (!grade) return '';
    const map = { MIDDLE: '중', ELEMENTARY: '초', HIGH: '고' };
    const [type, num] = grade.split('_');
    return `${map[type] ?? grade}${num ?? ''}`;
  },

  gradeColorMap: {
    '초1': '--color-orange-500', '초2': '--color-amber-500',
    '초3': '--color-yellow-500', '초4': '--color-lime-500',
    '초5': '--color-green-500', '초6': '--color-teal-500',
    '중1': '--color-sky-500', '중2': '--color-blue-500',
    '중3': '--color-indigo-500',
    '고1': '--color-purple-500', '고2': '--ui-color-neutral-400',
    '고3': '--ui-color-neutral-400',
  },

  levelColorMap: {
    '0A': '--color-red-400', '0B': '--color-red-500',
    '1A': '--color-orange-400', '1B': '--color-orange-500',
    '2A': '--color-yellow-400', '2B': '--color-yellow-500',
    '3A': '--color-green-400', '3B': '--color-green-500',
    '4A': '--color-teal-400', '4B': '--color-teal-500',
    '5A': '--color-cyan-400', '5B': '--color-cyan-500',
    '6A': '--color-sky-400', '6B': '--color-sky-500',
    '7A': '--color-blue-400', '7B': '--color-blue-500',
    '8A': '--color-indigo-400', '8B': '--color-indigo-500',
    '9A': '--color-purple-400', '9B': '--color-purple-500',
  },

  // "MIDDLE_1" → var(--color-sky-500)
  getGradeColor: (grade) => {
    const key = utilFn.formatGrade(grade);
    return `var(${utilFn.gradeColorMap[key] ?? '--color-gray-300'})`;
  },

  // "B_2" → var(--color-yellow-500)
  getLevelColor: (level) => {
    const key = utilFn.formatLevel(level);
    return `var(${utilFn.levelColorMap[key] ?? '--color-gray-300'})`;
  },

  // state → { label, bgColor }
  getStateInfo: (state) => {
    if (state === "WAIT") return { label: '승인대기', className: 'state-pending' };
    if (state === "ACTIVE") return { label: '활성화', className: 'state-active' };
    if (state === "INACTIVE") return { label: '비활성화', className: 'state-inactive' };
    return { label: '알 수 없음', className: 'state-unknown' };
  },

  // "2024-01-15T00:00:00" → "2024.01.15"
  formatDateTime: (joinedAt) => {
    if (!joinedAt) return '알 수 없음';
    const str = String(joinedAt);
    const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return match ? `${match[1]}.${match[2]}.${match[3]}` : str;
  },

  /** LocalDate / ISO 시작 부분 → `<input type="date">` 값 (yyyy-MM-dd) */
  formatLocalDateForInput: (value) => {
    if (value == null || value === '') return '';
    const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${m[1]}-${m[2]}-${m[3]}` : '';
  },

  /** 읽은 책 진행 상태 코드 → 문구 (0 읽는중, 1 쓰는중, 2 완료) */
  formatStudentBookProgressState: (state) => {
    const n = state === '' || state == null ? NaN : Number(state);
    if (n === 0) return '읽는중';
    if (n === 1) return '쓰는중';
    if (n === 2) return '완료';
    return '';
  },

  /** 읽은 책 진행 상태 배지용 클래스 접미사 */
  studentBookProgressBadgeClass: (state) => {
    const n = state === '' || state == null ? NaN : Number(state);
    if (n === 0) return 'badge-book-progress-reading';
    if (n === 1) return 'badge-book-progress-writing';
    if (n === 2) return 'badge-book-progress-done';
    return '';
  },

  /**
   * 최소 대기 시간 이후 비동기 작업 결과 반환
   * @template T
   * @param {Promise<T>} promise
   * @param {number} minMs
   * @returns {Promise<T>}
   */
  withMinDelay: async (promise, minMs) => {
    const [result] = await Promise.all([
      promise,
      new Promise((resolve) => setTimeout(resolve, minMs)),
    ]);
    return result;
  },

  /** 버튼 disabled 토글 (화면별 도메인과 무관) */
  buttonUi: {
    /** @param {HTMLButtonElement|null|undefined} btn */
    disable(btn) {
      if (btn) btn.disabled = true;
    },
    /** @param {HTMLButtonElement|null|undefined} btn */
    enable(btn) {
      if (btn) btn.disabled = false;
    },
    /** @param {Iterable<Element>|NodeListOf<Element>|null|undefined} elements */
    disableAll(elements) {
      if (!elements) return;
      for (const el of elements) {
        if (el instanceof HTMLButtonElement) el.disabled = true;
      }
    },
    /** @param {Iterable<Element>|NodeListOf<Element>|null|undefined} elements */
    enableAll(elements) {
      if (!elements) return;
      for (const el of elements) {
        if (el instanceof HTMLButtonElement) el.disabled = false;
      }
    },
  },
};
