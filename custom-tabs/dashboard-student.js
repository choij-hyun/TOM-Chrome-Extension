'use strict';

/**  학생 초기 레벨 편집 모달 조작 함수  */
const firstLevelEditFn = {
  _modalId: '__to_setting_modal_student_level',
  _overlayId: '__to_setting_overlay_student_level',

  /* 레벨 값 변환 함수 / ex : A_0 */
  /** @param {string} letter @param {number} number */
  toValue(letter, number) {
    return `${letter}_${number}`;
  },

  /* 레벨 편집 모달 표시 */
  /** @param {Object} student */
  show(student) {
    // 기존 모달과 오버레이 제거
    const existing = document.getElementById(this._modalId);
    if (existing) existing.remove();
    const overlay = document.getElementById(this._overlayId);
    if (overlay) overlay.remove();

    const studentId = student.id;
    if (!studentId) return;

    const formatted = utilFn.formatLevel(student.firstLevel || 'A_0');
    const letter = formatted ? formatted.slice(-1) : 'A';
    const number = formatted ? (parseInt(formatted.slice(0, -1)) || 0) : 0;
    const numbers = Array.from({ length: 11 }, (_, i) => i);
    const letters = ['A', 'B'];

    const overlayEl = document.createElement('div');
    overlayEl.id = this._overlayId;
    overlayEl.className = 'setting-overlay';
    overlayEl.innerHTML = `
      <div id="${this._modalId}" class="setting-modal">
        <div class="setting-modal-header">[${student.name ?? '?'}] 정보 수정</div>
        <div class="setting-modal-body">
          <div class="setting-section-title">시작 레벨 수정</div>
          <div class="setting-form-row">
            <label class="setting-label">숫자</label>
            <select id="setting-number" class="setting-select setting-number" data-role="number">
              ${numbers.map((n) => `<option value="${n}" ${n === number ? 'selected' : ''}>${n}</option>`).join('')}
            </select>
          </div>
          <div class="setting-form-row">
            <label class="setting-label">문자</label>
            <select id="setting-letter" class="setting-select setting-letter" data-role="letter">
              ${letters.map((l) => `<option value="${l}" ${l === letter ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
          </div>
          <div class="setting-form-row setting-level-reset-row">
            <label class="setting-label setting-checkbox-label">
              <input type="checkbox" class="setting-level-reset" />
              <span class="setting-level-reset-text">레벨 초기화</span>
            </label>
          </div>
        </div>
        <div class="setting-modal-footer">
          <button type="button" class="setting-btn setting-delete">삭제</button>
          <div class="setting-footer-right">
            <button type="button" class="setting-btn setting-cancel">닫기</button>
            <button type="button" class="setting-btn setting-save">저장</button>
          </div>
        </div>
      </div>
    `;

    // 클릭한게 모달이 아니면 닫기 리스너
    overlayEl.addEventListener('click', (e) => {
      if (e.target === overlayEl) this.close();
    });
    // 모달 닫기 리스너
    overlayEl.querySelector('.setting-cancel')?.addEventListener('click', () => this.close());

    const numSelectEl = /** @type {HTMLSelectElement | null} */ (overlayEl.querySelector('#setting-number'));
    const letterSelectEl = /** @type {HTMLSelectElement | null} */ (overlayEl.querySelector('#setting-letter'));
    overlayEl.querySelector('.setting-level-reset')?.addEventListener('change', (e) => {
      const checked = /** @type {HTMLInputElement} */ (e.target).checked;
      if (numSelectEl) numSelectEl.disabled = checked;
      if (letterSelectEl) letterSelectEl.disabled = checked;
    });

    // 학생 삭제 리스너
    overlayEl.querySelector('.setting-delete')?.addEventListener('click', async () => {
      if (!confirm(`'${student.name ?? '해당 학생'}'을(를) 삭제하시겠습니까?`)) return;

      const deleteBtn = /** @type {HTMLButtonElement} */ (overlayEl.querySelector('.setting-delete'));
      deleteBtn.disabled = true;
      deleteBtn.textContent = '삭제 중...';

      const res = await chrome.runtime.sendMessage({
        type: 'DELETE_STUDENT',
        studentId,
      });

      if (!res?.success) {
        deleteBtn.disabled = false;
        deleteBtn.textContent = '삭제';
        alert('삭제에 실패했습니다.');
        return;
      }

      await init();
      this.close();
    });

    // 모달 저장 리스너
    overlayEl.querySelector('.setting-save')?.addEventListener('click', async () => {
      const resetCheckbox = /** @type {HTMLInputElement | null} */ (overlayEl.querySelector('.setting-level-reset'));
      const numSelect = /** @type {HTMLSelectElement} */ (overlayEl.querySelector('.setting-number'));
      const letterSelect = /** @type {HTMLSelectElement} */ (overlayEl.querySelector('.setting-letter'));
      const number = parseInt(numSelect?.value ?? '0');
      const letter = letterSelect?.value ?? 'A';
      const firstLevel = resetCheckbox?.checked ? null : this.toValue(letter, number);

      const saveBtn = /** @type {HTMLButtonElement} */ (overlayEl.querySelector('.setting-save'));
      saveBtn.disabled = true;
      saveBtn.textContent = '저장 중...';

      // 학생 시작 레벨 수정 요청
      const res = await chrome.runtime.sendMessage({
        type: 'PATCH_STUDENT_FIRST_LEVEL',
        studentId,
        firstLevel,
      });

      // 저장 실패 시 버튼 활성화 및 에러 메시지 표시
      if (!res?.success) {
        saveBtn.disabled = false;
        saveBtn.textContent = '저장';
        alert('저장에 실패했습니다.');
      }

      // 저장 성공 시 모달 닫기 및 학생 목록 갱신
      await init();
      this.close();
    });

    /* 오버레이 실제로 추가*/
    document.body.appendChild(overlayEl);
  },

  /* 오버레이 닫기 */
  close() {
    document.getElementById(this._overlayId)?.remove();
  },
};

/** 읽은 책 상태·읽은 날짜 편집 모달 */
const studentBookSettingFn = {
  _modalId: '__to_setting_modal_student_book',
  _overlayId: '__to_setting_overlay_student_book',

  /**
   * @param {Object} opts
   * @param {Object} opts.item 읽은 책 행 (API 필드: state 또는 stateStr, readAt, bookId 등)
   * @param {string|number} opts.studentId
   * @param {string|number} opts.bookId
   */
  show(opts) {
    const existing = document.getElementById(this._modalId);
    if (existing) existing.remove();
    document.getElementById(this._overlayId)?.remove();

    const { item, studentId, bookId } = opts;
    if (studentId == null || bookId == null) return;

    const state = item?.state ?? 0;
    const readAtInput = utilFn.formatLocalDateForInput(item?.readAt);

    const overlayEl = document.createElement('div');
    overlayEl.id = this._overlayId;
    overlayEl.className = 'setting-overlay';
    overlayEl.innerHTML = `
      <div id="${this._modalId}" class="setting-modal">
        <div class="setting-modal-header"></div>
        <div class="setting-modal-body">
          <div class="setting-section-title">상태</div>
          <div class="setting-form-row">
            <label class="setting-label">상태</label>
            <select class="setting-select setting-book-state">
              <option value="READING" ${state === 0 ? 'selected' : ''}>읽는중</option>
              <option value="WRITING" ${state === 1 ? 'selected' : ''}>쓰는중</option>
              <option value="DONE" ${state === 2 ? 'selected' : ''}>완료</option>
            </select>
          </div>
          <div class="setting-section-title">읽은 날짜</div>
          <div class="setting-form-row">
            <label class="setting-label">날짜</label>
            <input type="date" class="setting-input setting-book-read-date" value="${readAtInput}">
          </div>
        </div>
        <div class="setting-modal-footer">
          <button type="button" class="setting-btn setting-delete">삭제</button>
          <div class="setting-footer-right">
            <button type="button" class="setting-btn setting-cancel">닫기</button>
            <button type="button" class="setting-btn setting-save">저장</button>
          </div>
        </div>
      </div>
    `;

    const headerEl = /** @type {HTMLElement} */ (overlayEl.querySelector('.setting-modal-header'));
    const title = item?.title ? String(item.title) : '읽은 책';
    headerEl.textContent = `[${title}] 수정`;

    overlayEl.addEventListener('click', (e) => {
      if (e.target === overlayEl) this.close();
    });
    overlayEl.querySelector('.setting-cancel')?.addEventListener('click', () => this.close());

    overlayEl.querySelector('.setting-delete')?.addEventListener('click', async () => {
      const titleHint = item?.title ? `'${item.title}'` : '이 책';
      if (!confirm(`${titleHint}을(를) 읽은 목록에서 삭제하시겠습니까?`)) return;

      const deleteBtn = /** @type {HTMLButtonElement} */ (overlayEl.querySelector('.setting-delete'));
      deleteBtn.disabled = true;
      deleteBtn.textContent = '삭제 중...';

      const res = await chrome.runtime.sendMessage({
        type: 'DELETE_STUDENT_BOOK',
        studentId,
        bookId,
      });

      if (!res?.success) {
        deleteBtn.disabled = false;
        deleteBtn.textContent = '삭제';
        alert(res?.error ?? '삭제에 실패했습니다.');
        return;
      }

      await studentDetailFn._refreshReadBooks?.();
      this.close();
    });

    overlayEl.querySelector('.setting-save')?.addEventListener('click', async () => {
      const stateSel = /** @type {HTMLSelectElement} */ (overlayEl.querySelector('.setting-book-state'));
      const dateInp = /** @type {HTMLInputElement} */ (overlayEl.querySelector('.setting-book-read-date'));
      const nextState = stateSel?.value ?? 'READING';
      const readAtRaw = (dateInp?.value ?? '').trim();
      const readAt = readAtRaw === '' ? null : readAtRaw;

      const saveBtn = /** @type {HTMLButtonElement} */ (overlayEl.querySelector('.setting-save'));
      saveBtn.disabled = true;
      saveBtn.textContent = '저장 중...';

      const res = await chrome.runtime.sendMessage({
        type: 'PATCH_STUDENT_BOOK',
        body: { studentId, bookId, state: nextState, readAt },
      });

      if (!res?.success) {
        saveBtn.disabled = false;
        saveBtn.textContent = '저장';
        alert(res?.error ?? '저장에 실패했습니다.');
        return;
      }

      await studentDetailFn._refreshReadBooks?.();
      this.close();
    });

    document.body.appendChild(overlayEl);
  },

  close() {
    document.getElementById(this._overlayId)?.remove();
  },
};




/* 유저 목록 DOM 조작 함수 (검색·정렬·상태 섹션 포함) */
const userListFn = {
  _rootId: 'student-list-view-root',
  _sort: { field: 'joinedAt', dir: 'asc' },
  _searchType: 'name',
  _searchQuery: '',
  _activeOnly: false,
  /** @type {string|null} 학생 저장 실행 시각 (ISO 문자열) */
  _executedAt: null,

  /* 학생 리스트 아이템 생성 */
  /** @param {Object} student */
  _createStudentListItem(student) {
    // 학생 상태
    const stateInfo = utilFn.getStateInfo(student.state);
    // 학생 아이템 생성
    const item = document.createElement('div');
    // 학생 아이템 클래스 설정
    item.className = 'user-item';
    // 학생 가입일
    const joinedAtStr = utilFn.formatDateTime(student.joinedAt);
    // 학생 시작 레벨
    const firstLevelStr = (student.firstLevel != null) ? utilFn.formatLevel(student.firstLevel) : 'X';
    // 설정 아이콘
    const settingIconUrl = chrome.runtime.getURL('image/setting_64x64.png');
    // 요청값에 없는 학생이 db에 존재
    const isOld = this._executedAt != null &&
      student.updatedAt != null &&
      new Date(student.updatedAt).getTime() < new Date(this._executedAt).getTime();
    // 학생 아이템 내용 생성
    item.innerHTML = `
      <div class="user-item-header">
        <div class="user-name">
          <span class="user-name-inner">
            ${isOld ? '<span class="user-old-badge" title="수료한 학생인지 확인 요망">!</span>' : ''}
            <span class="user-name-text">${student.name ?? ''}</span>
          </span>
          <span class="user-phone">(${student.phone})</span>
        </div>
        <div class="user-first-level">시작 레벨: ${firstLevelStr}</div>
        ${joinedAtStr ? `<div class="user-joined">가입일: ${joinedAtStr}</div>` : ''}
      </div>
      <span class="user-tags">
        <span class="tag-grade" style="background:${utilFn.getGradeColor(student.grade)}">${utilFn.formatGrade(student.grade)}</span>
        <span class="tag-level" style="background:${utilFn.getLevelColor(student.level)}">${utilFn.formatLevel(student.level)}</span>
        <span class="tag-state ${stateInfo.className}">${stateInfo.label}</span>
        <img src="${settingIconUrl}" alt="설정" class="user-tags-setting-icon" title="학생 정보 수정">
      </span>
    `;

    // 아이템 클릭 시 학생 세부 정보 표시
    item?.addEventListener('click', () => {
      document.querySelectorAll('.user-item.selected').forEach((el) => el.classList.remove('selected'));
      item.classList.add('selected');
      studentDetailFn.render(student);
    });
    // 설정 아이콘 클릭 시 시작 레벨 수정 모달 표시
    const settingIcon = item.querySelector('.user-tags-setting-icon');
    settingIcon?.addEventListener('click', (e) => {
      e.stopPropagation();
      firstLevelEditFn.show(student);
    });

    // 학생 아이템 반환
    return item;
  },

  /* 필터링된 학생 목록 조회 */
  /** @returns {Object[]} */
  _getFiltered() {
    const { _sort, _searchType, _searchQuery, _activeOnly } = this;
    let result = (cachedStudents ?? []).slice();

    if (_activeOnly) {
      result = result.filter((s) => s.state === "ACTIVE");
    }

    if (_searchQuery.trim() !== '') {
      const q = _searchQuery.trim().toLowerCase();
      result = result.filter((s) => {
        if (_searchType === 'name') return (s.name ?? '').toLowerCase().includes(q);
        if (_searchType === 'phone') return String(s.phone ?? '').includes(q);
        return true;
      });
    }

    result.sort((a, b) => {
      let va; let vb;
      if (_sort.field === 'name') {
        va = a.name ?? ''; vb = b.name ?? '';
        return _sort.dir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      if (_sort.field === 'grade') {
        va = a.grade ?? ''; vb = b.grade ?? '';
        return _sort.dir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      if (_sort.field === 'level') {

        va = utilFn.formatLevel(a.level) ?? '';
        vb = utilFn.formatLevel(b.level) ?? '';
        return _sort.dir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      if (_sort.field === 'joinedAt') {
        va = a.joinedAt ?? ''; vb = b.joinedAt ?? '';
        return _sort.dir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return 0;
    });

    return result;
  },

  /** 검색 및 정렬 결과 표시*/
  /** @param {HTMLElement} view */
  _renderSearchList(view) {
    const container = view.querySelector('#student-search-list');
    if (!container) return;
    container.innerHTML = '';
    const filtered = this._getFiltered();
    filtered.forEach((s) => container.appendChild(this._createStudentListItem(s)));
    const countEl = view.querySelector('#student-search-count');
    if (countEl) countEl.textContent = `검색결과 ${filtered.length}명`;
  },

  /** 정렬 버튼 동작 업데이트 */
  _updateSortButtonsUi() {
    const root = document.getElementById(this._rootId);
    if (!root) return;
    const { _sort } = this;
    const fieldLabels = /** @type {Record<string,string>} */({ name: '이름순', grade: '학년순', level: '레벨순', joinedAt: '가입순' });
    root.querySelectorAll('.sort-btn').forEach((btn) => {
      const el = /** @type {HTMLButtonElement} */ (btn);
      const field = el.dataset.field ?? '';
      const isActive = field === _sort.field;
      el.classList.toggle('active', isActive);
      el.textContent = isActive
        ? `${fieldLabels[field]} ${_sort.dir === 'asc' ? '↑' : '↓'}`
        : fieldLabels[field];
    });
  },

  /**
   * 상태별 섹션 리스트에 데이터 채우기
   * @param {HTMLElement} listEl
   * @param {Object[]} students
   */
  _fillStateSectionList(listEl, students) {
    listEl.innerHTML = '';
    students.forEach((s) => listEl.appendChild(this._createStudentListItem(s)));
  },

  /**
   * 상태별 섹션 리스트 데이터 초기갑 설정
   * @param {HTMLElement} view `.student-view` 루트
   */
  _renderInitialStudentListsInView(view) {
    const students = cachedStudents ?? [];
    const pending = students.filter((s) => s.state === "WAIT");
    const active = students.filter((s) => s.state === "ACTIVE");
    const others = students.filter((s) => s.state !== "WAIT" && s.state !== "ACTIVE");

    const hPending = view.querySelector('#student-state-pending-header');
    const hActive = view.querySelector('#student-state-active-header');
    const hOther = view.querySelector('#student-state-other-header');
    if (hPending) hPending.textContent = `승인대기 (${pending.length}명)`;
    if (hActive) hActive.textContent = `활성화 (${active.length}명)`;
    if (hOther) hOther.textContent = `기타 (${others.length}명)`;

    const listPending = view.querySelector('#student-state-pending-list');
    const listActive = view.querySelector('#student-state-active-list');
    const listOther = view.querySelector('#student-state-other-list');
    if (listPending) this._fillStateSectionList(/** @type {HTMLElement} */(listPending), pending);
    if (listActive) this._fillStateSectionList(/** @type {HTMLElement} */(listActive), active);
    if (listOther) this._fillStateSectionList(/** @type {HTMLElement} */(listOther), others);

    this._renderSearchList(view);
  },

  /** 상태별 섹션 리스트 생성 */
  /** @param {Object[]} students */
  createStudentLists(students) {
    this._students = students;
    this._sort = { field: 'joinedAt', dir: 'asc' };
    this._searchType = 'name';
    this._searchQuery = '';
    this._activeOnly = false;

    const view = document.createElement('div');
    view.className = 'student-view';
    view.id = this._rootId;

    view.innerHTML = `
      <div class="student-search-controls">
        <div class="search-bar-row">
          <button class="search-type-btn active" data-type="name">이름</button>
          <button class="search-type-btn" data-type="phone">전화번호</button>
          <input type="search" class="search-input" placeholder="검색어 입력">
        </div>
        <div class="sort-btn-row">
          <button class="sort-btn active" data-field="joinedAt">가입순 ↑</button>
          <button class="sort-btn" data-field="name">이름순</button>
          <button class="sort-btn" data-field="grade">학년순</button>
          <button class="sort-btn" data-field="level">레벨순</button>
          <button class="active-only-btn" data-active="false" style="margin-left: 8px;">활성화만</button>
        </div>
      </div>
      <div class="user-list-by-state">
        <div class="user-list-section student-search-section">
          <div class="user-list-section-header student-search-header">전체 학생 (${students.length}명)</div>
          <div id="student-search-count" class="student-search-count">검색결과 ${students.length}명</div>
          <div id="student-search-list" class="user-list student-search-list"></div>
        </div>
        <div class="user-list-section state-pending">
          <div class="user-list-section-header" id="student-state-pending-header">승인대기 (0명)</div>
          <div class="user-list" id="student-state-pending-list"></div>
        </div>
        <div class="user-list-section state-active">
          <div class="user-list-section-header" id="student-state-active-header">활성화 (0명)</div>
          <div class="user-list" id="student-state-active-list"></div>
        </div>
        <div class="user-list-section state-other">
          <div class="user-list-section-header" id="student-state-other-header">기타 (0명)</div>
          <div class="user-list" id="student-state-other-list"></div>
        </div>
      </div>
    `;

    const searchInput = /** @type {HTMLInputElement} */ (view.querySelector('.search-input'));

    /* 검색 타입 버튼 이벤트 바인딩 / 이름, 전화번호 */
    view.querySelectorAll('.search-type-btn').forEach((b) => {
      const btn = /** @type {HTMLButtonElement} */ (b);
      btn.addEventListener('click', () => {
        if (!btn.dataset.type) return;
        this._searchType = btn.dataset.type;
        this._searchQuery = searchInput.value;
        view.querySelectorAll('.search-type-btn').forEach((x) =>
          x.classList.toggle('active', x === btn)
        );
        this._renderSearchList(view);
      });
    });

    /* 검색 입력 필드 이벤트 바인딩 */
    searchInput.addEventListener('input', () => {
      this._searchQuery = searchInput.value;
      this._renderSearchList(view);
    });

    /* 활성화만 보기 버튼 이벤트 바인딩 */
    const activeOnlyBtn = /** @type {HTMLButtonElement} */ (view.querySelector('.active-only-btn'));
    activeOnlyBtn?.addEventListener('click', () => {
      this._activeOnly = !this._activeOnly;
      activeOnlyBtn.dataset.active = String(this._activeOnly);
      activeOnlyBtn.classList.toggle('on', this._activeOnly);
      this._renderSearchList(view);
    });

    /* 정렬 버튼 이벤트 바인딩 */
    view.querySelectorAll('.sort-btn').forEach((b) => {
      const btn = /** @type {HTMLButtonElement} */ (b);
      btn.addEventListener('click', () => {
        const cur = this._sort;
        const btnField = btn.dataset.field;
        if (!btnField) return;
        this._sort = {
          field: btnField,
          dir: cur.field === btnField && cur.dir === 'asc' ? 'desc' : 'asc',
        };
        /* 정렬 버튼 UI 업데이트 */
        this._updateSortButtonsUi();
        /* 검색 결과 렌더링 */
        this._renderSearchList(view);
      });
    });

    /* 초기 학생 목록 렌더링 */
    this._renderInitialStudentListsInView(view);

    return view;
  },
};











/* ===== 학생 상세 뷰 DOM 조작 ===== */

/** 읽을 책 추천 패널 — GET /students/{id}/books/recommend 응답 → 좌측 카드 UI */
const studentBookRecommendFn = {
  SLOT_LABELS: ['마지막으로 읽었던 책', '읽어야 하는 책', '다음에 읽어야 하는 책'],

  /**
   * API 응답 → 문학/비문학 각 3슬롯.
   * 형식: { data: [ [문학 책×3], [비문학 책×3] ] } (칸은 null 가능) 또는 data만 전달된 배열 동일 구조.
   * @param {unknown} raw
   * @returns {{ literature: unknown[], nonLiterature: unknown[] }}
   */
  normalizePayload(raw) {
    let grid = null;
    if (Array.isArray(raw)) {
      grid = raw;
    } else if (raw != null && typeof raw === 'object' && 'data' in raw) {
      const d = /** @type {Record<string, unknown>} */ (raw).data;
      if (Array.isArray(d)) grid = d;
    }
    if (!grid) {
      return { literature: [null, null, null], nonLiterature: [null, null, null] };
    }
    const litRow = Array.isArray(grid[0]) ? grid[0] : [];
    const nonRow = Array.isArray(grid[1]) ? grid[1] : [];
    return {
      literature: this._threeSlots(litRow),
      nonLiterature: this._threeSlots(nonRow),
    };
  },

  /** 길이 3으로 맞춤 (null·빈 칸 허용) */
  /** @param {unknown} node */
  _threeSlots(node) {
    if (node == null || !Array.isArray(node)) return [null, null, null];
    return [node[0] ?? null, node[1] ?? null, node[2] ?? null];
  },

  /**
   * 최상위 카드만 createElement → 본문(.book-info)은 innerHTML → 표지는 prepend로 삽입
   * @param {unknown} book
   * @returns {HTMLElement}
   */
  _createCard(book) {
    if (book == null || typeof book !== 'object') {
      const card = document.createElement('div');
      card.className = 'book-card books-left-card books-left-card--empty';
      const levelText = utilFn.formatLevel('');
      card.innerHTML = `
                    <div class="book-info">
                      <p class="book-title">...</p>
                      <p class="book-meta">...</p>
                      <p class="book-meta">...</p>
                      <p class="book-badge">...</p>
                    </div>`;
      card.prepend(bookCoverPreviewFn.createCoverImg({}, false));

      return card;
    }
    const b = /** @type {Record<string, unknown>} */ (book);
    const title = b.title ?? '';
    const author = b.author ?? '';
    const publisher = b.publisher ?? '';
    const level = b.level != null ? String(b.level) : '';
    const difficulty = b.difficulty != null ? String(b.difficulty) : '';
    const levelStyle = level ? ` style="background:${utilFn.getLevelColor(level)}"` : '';
    const levelText = utilFn.formatLevel(level);
    const readAt = b.readAt;
    const readDateBadge =
      utilFn.formatLocalDateForInput(readAt) !== ''
        ? `<span class="badge-read-date">${utilFn.formatDateTime(readAt)}</span>`
        : '';
    const progressLabel = utilFn.formatStudentBookProgressState(b.state);
    const progressClass = utilFn.studentBookProgressBadgeClass(b.state);
    const stateBadge =
      progressLabel !== ''
        ? `<span class="badge-book-progress ${progressClass}">${progressLabel}</span>`
        : '';
    const metaBadgesRow =
      readDateBadge !== '' || stateBadge !== ''
        ? `<div class="book-read-badges book-read-badges-meta"><div class="book-read-badges-tags">${stateBadge}${readDateBadge}</div></div>`
        : '';
    const card = document.createElement('div');
    card.className = 'book-card books-left-card';
    card.innerHTML = `
                    <div class="book-info">
                      <p class="book-title">${title}</p>
                      <p class="book-meta">${author}</p>
                      <p class="book-meta">${publisher}</p>
                      ${metaBadgesRow}
                      <p class="book-badge">
                        <span class="badge-level"${levelStyle}>${levelText}</span>
                        <span class="badge-difficulty">난이도 ${difficulty}</span>
                      </p>
                    </div>`;
    card.prepend(bookCoverPreviewFn.createCoverImg(b, false));

    return card;
  },

  /**
   * @param {string} slotLabel
   * @param {unknown} book
   */
  _createWrap(slotLabel, book) {
    const wrap = document.createElement('div');
    wrap.className = 'books-left-card-wrap';
    const label = document.createElement('span');
    label.className = 'books-left-card-label';
    label.textContent = slotLabel;
    wrap.appendChild(label);
    wrap.appendChild(this._createCard(book));
    return wrap;
  },

  /**
   * @param {string} groupLabel
   * @param {unknown[]} books3
   */
  _createGroup(groupLabel, books3) {
    const group = document.createElement('div');
    group.className = 'books-left-group';
    const gl = document.createElement('div');
    gl.className = 'books-left-group-label';
    gl.textContent = groupLabel;
    group.appendChild(gl);
    const row = document.createElement('div');
    row.className = 'books-left-cards-row';
    row.appendChild(this._createWrap(this.SLOT_LABELS[0], books3[0]));
    row.appendChild(this._createWrap(this.SLOT_LABELS[1], books3[1]));
    row.appendChild(this._createWrap(this.SLOT_LABELS[2], books3[2]));
    group.appendChild(row);
    return group;
  },

  /** 문학·비문학 빈 슬롯 (실패 시에도 동일 레이아웃 유지) */
  emptyGridNormalized() {
    return { literature: [null, null, null], nonLiterature: [null, null, null] };
  },

  /**
   * @param {HTMLElement} el `.books-recommend-grid` 또는 루트
   * @param {{ literature: unknown[], nonLiterature: unknown[] }} normalized
   */
  renderInto(el, normalized) {
    el.replaceChildren(
      this._createGroup('문학', normalized.literature),
      this._createGroup('비문학', normalized.nonLiterature),
    );
  },

  /**
   * 상단 배너 + 아래 고정 틀(빈 카드 6칸). 실패해도 그리드는 이 형태 유지.
   * @param {HTMLElement} container `.books-recommend-root`
   */
  mountLayout(container) {
    const empty = this.emptyGridNormalized();
    container.innerHTML = `
      <div class="books-recommend-banner" hidden></div>
      <div class="books-recommend-grid"></div>
    `;
    const grid = /** @type {HTMLElement|null} */ (container.querySelector('.books-recommend-grid'));
    if (grid) this.renderInto(grid, empty);
  },

  /**
   * @param {HTMLElement|null} banner
   * @param {'loading'|'error'|'warn'|''} kind
   * @param {string} [text]
   */
  setBanner(banner, kind, text) {
    if (!banner) return;
    banner.className = 'books-recommend-banner';
    if (!text) {
      banner.innerHTML = '';
      banner.hidden = true;
      return;
    }
    banner.hidden = false;
    if (kind === 'error') {
      banner.classList.add('books-recommend-banner--error');
    } else if (kind === 'warn') {
      banner.classList.add('books-recommend-banner--warn');
    } else {
      banner.classList.add('books-recommend-banner--info');
    }
    if (kind === 'loading') {
      banner.innerHTML = `<span class="books-loading-spinner"></span>${text}`;
    } else {
      banner.textContent = text;
    }
  },

  /**
   * 백엔드 공통 래퍼 { result, message, data } 검사
   * @param {unknown} env
   */
  interpretRecommendEnvelope(env) {
    if (env == null || typeof env !== 'object') {
      return { ok: false, message: '응답이 없습니다.' };
    }
    const r = /** @type {Record<string, unknown>} */ (env);
    const result = r.result;
    const d = r.data;
    const hasGrid = Array.isArray(d) && d.length >= 2;

    if (result != null && result !== 'SUCCESS') {
      const msg = typeof r.message === 'string' && r.message !== '' ? r.message : '추천 조회에 실패했습니다.';
      return { ok: false, message: msg };
    }
    if (!hasGrid) {
      const msg =
        typeof r.message === 'string' && r.message !== ''
          ? r.message
          : '추천 데이터 형식이 올바르지 않습니다.';
      return { ok: false, message: msg };
    }
    return { ok: true, message: '' };
  },

  /**
   * @param {string|number} studentId
   * @param {HTMLElement} container
   */
  async loadAndRender(studentId, container) {
    if (studentId == null || !container) return;
    this.mountLayout(container);
    const banner = /** @type {HTMLElement|null} */ (container.querySelector('.books-recommend-banner'));
    const grid = /** @type {HTMLElement|null} */ (container.querySelector('.books-recommend-grid'));
    this.setBanner(banner, 'loading', '추천 도서를 불러오는 중...');

    const res = await chrome.runtime.sendMessage({
      type: 'GET_STUDENT_BOOK_RECOMMEND',
      studentId,
    });

    if (!res?.success) {
      this.setBanner(banner, 'error', res?.error ?? '책 추천을 불러오지 못했습니다.');
      return;
    }

    const parsed = this.interpretRecommendEnvelope(res.data);
    if (!parsed.ok) {
      this.setBanner(banner, 'error', parsed.message);
      return;
    }

    const normalized = this.normalizePayload(res.data);
    if (grid) this.renderInto(grid, normalized);
    this.setBanner(banner, '', '');
  },
};

/** 읽은 책 더보기 버튼 DOM id (스타일은 `.books-read-load-more`) */
const STUDENT_DETAIL_BOOKS_LOAD_MORE_ID = 'student-books-load-more';

const studentDetailFn = {
  _bookFilter: 'ALL',
  _bookSearchQuery: '',
  /** @type {unknown[]} */
  _cachedBooks: [],
  _booksHasNext: false,
  _booksPageNumber: 0,
  _selectedBook: null,
  _currentStudent: null,
  _postingBook: false,
  /** @type {(() => Promise<void>)|null} 읽은 책 목록만 다시 불러오기 (상세 `render` 시 갱신) */
  _refreshReadBooks: null,

  /**
   * @returns {HTMLButtonElement | null}
   */
  getBooksLoadMoreBtn() {
    return /** @type {HTMLButtonElement | null} */ (document.getElementById(STUDENT_DETAIL_BOOKS_LOAD_MORE_ID));
  },

  _formatBookItem(item) {
    const categoryLabel = item.category === 'LITERATURE' ? '문학' : '비문학';
    const categoryClass = item.category === 'LITERATURE' ? 'badge-category-literature' : 'badge-category-nonliterature';
    const student = studentDetailFn._currentStudent;
    const studentId = student?.id ?? '';
    const bookId = item.id ?? '';
    const settingIconUrl = chrome.runtime.getURL('image/setting_64x64.png');

    const readDateBadge =
      utilFn.formatLocalDateForInput(item.readAt) !== ''
        ? `<span class="badge-read-date">${utilFn.formatDateTime(item.readAt)}</span>`
        : '';
    const progressLabel = utilFn.formatStudentBookProgressState(item.state);
    const progressClass = utilFn.studentBookProgressBadgeClass(item.state);
    const stateBadge =
      progressLabel !== ''
        ? `<span class="badge-book-progress ${progressClass}">${progressLabel}</span>`
        : '';
    const metaBadgesRow =
      readDateBadge !== '' || stateBadge !== ''
        ? `<div class="book-read-badges book-read-badges-meta"><div class="book-read-badges-tags">${stateBadge}${readDateBadge}</div></div>`
        : '';

    return `
      <div class="book-read-item">
        <div class="book-read-info">
          <span class="book-read-title">${item.title ?? ''}</span>
          <span class="book-read-author">${item.author ?? ''}</span>
          <span class="book-read-publisher">${item.publisher ?? ''}</span>
          ${metaBadgesRow}
          <div class="book-read-badges">
            <div class="book-read-badges-tags">
              <span class="badge-category ${categoryClass}">${categoryLabel}</span>
              <span class="badge-level" style="background:${utilFn.getLevelColor(item.level)}">${utilFn.formatLevel(item.level)}</span>
              <span class="badge-difficulty">난이도 ${item.difficulty ?? ''}</span>
            </div>
            <img src="${settingIconUrl}" alt="" class="book-read-setting-icon" role="button" tabindex="0" title="상태·읽은 날짜 수정" data-student-id="${studentId}" data-book-id="${bookId}">
          </div>
        </div>
      </div>
    `;
  },

  /** 읽은 책 행 설정 아이콘 클릭 — `content`는 학생 상세 루트, 한 번만 위임 바인딩 */
  _bindBookReadSettingDelegation(content) {
    if (content.dataset.toBookReadSettingBound === '1') return;
    content.dataset.toBookReadSettingBound = '1';
    content.addEventListener('click', (e) => {
      const icon = e.target.closest('.book-read-setting-icon');
      if (!icon || !content.contains(icon) || !icon.closest('.books-read-panel')) return;
      e.preventDefault();
      e.stopPropagation();
      const bookId = icon.dataset.bookId;
      const sid = studentDetailFn._currentStudent?.id ?? studentDetailFn._currentStudent?.accountNo;
      if (!bookId || sid == null) return;
      const item = (studentDetailFn._cachedBooks ?? []).find(
        (b) => String(b.bookId ?? b.book?.id ?? b.id ?? '') === String(bookId)
      );
      if (!item) return;
      studentBookSettingFn.show({
        item,
        studentId: sid,
        bookId,
      });
    });
  },

  /**
   * @param {HTMLElement|null} searchListEl
   * @param {HTMLElement|null} allListEl
   * @param {unknown[]|null|undefined} books
   * @param {string} filter
   * @param {string} [searchQuery]
   * @param {HTMLButtonElement|null} [loadMoreBtn] `hasNext`일 때 `allListEl` 마지막 자식으로 붙임
   */
  _renderReadBooks(searchListEl, allListEl, books, filter, searchQuery, loadMoreBtn) {
    const applyFilter = (list) => {
      if (filter === 'LITERATURE') return list.filter((b) => b.category === 'LITERATURE');
      if (filter === 'NON_LITERATURE') return list.filter((b) => b.category !== 'LITERATURE');
      return list;
    };

    const setEmpty = (el, msg) => {
      if (!el) return;
      el.classList.remove('books-read-list-loading', 'books-read-list-error');
      el.classList.add('books-read-list-empty');
      el.innerHTML = msg;
    };

    const setContent = (el, items) => {
      if (!el) return;
      el.classList.remove('books-read-list-loading', 'books-read-list-empty', 'books-read-list-error');
      el.innerHTML = items.map((item) => this._formatBookItem(item)).join('');
    };

    const setLoading = (el) => {
      if (!el) return;
      el.classList.remove('books-read-list-empty', 'books-read-list-error');
      el.classList.add('books-read-list-loading');
      el.innerHTML = '<span class="books-loading-spinner"></span>불러오는 중...';
    };

    if (!books || books.length === 0) {
      setEmpty(searchListEl, '검색어를 입력하세요.');
      setEmpty(allListEl, '읽은 책이 없습니다.');
      if (loadMoreBtn) loadMoreBtn.style.display = 'none';
      return;
    }

    const filtered = applyFilter(books);
    if (filtered.length === 0) {
      setEmpty(searchListEl, '검색어를 입력하세요.');
      setEmpty(allListEl, '읽은 책이 없습니다.');
      if (loadMoreBtn) loadMoreBtn.style.display = 'none';
      return;
    }

    setContent(allListEl, filtered);

    if (loadMoreBtn) {
      if (allListEl && studentDetailFn._booksHasNext) {
        loadMoreBtn.style.display = 'block';
        allListEl.appendChild(loadMoreBtn);
      } else {
        loadMoreBtn.style.display = 'none';
      }
    }

    const q = (searchQuery ?? '').trim().toLowerCase();
    if (q === '') {
      setEmpty(searchListEl, '검색어를 입력하세요.');
    } else {
      const searchFiltered = filtered.filter((b) => (b.title ?? '').toLowerCase().includes(q));
      if (searchFiltered.length === 0) {
        setEmpty(searchListEl, '검색 결과가 없습니다.');
      } else {
        setContent(searchListEl, searchFiltered);
      }
    }
  },

  async render(student) {
    const wrap = document.getElementById('student-detail-content-wrap');
    if (!wrap) return;
    wrap.style.display = 'block';
    const content = /** @type {HTMLElement} */ (wrap.querySelector('.student-detail-content'));
    if (!content) return;

    studentDetailFn._bookFilter = 'ALL';
    studentDetailFn._bookSearchQuery = '';
    studentDetailFn._cachedBooks = [];
    studentDetailFn._booksHasNext = false;
    studentDetailFn._booksPageNumber = 0;

    const stateInfo = utilFn.getStateInfo(student.state);

    content.innerHTML = `
      <div class="detail-header">
        <div class="detail-header-name">${student.name ?? ''}</div>
        <div class="detail-header-phone">${student.phone ?? ''}</div>
        <div class="detail-header-tags">
          <span class="tag-grade" style="background:${utilFn.getGradeColor(student.grade)}">${utilFn.formatGrade(student.grade)}</span>
          <span class="tag-level" style="background:${utilFn.getLevelColor(student.level)}">${utilFn.formatLevel(student.level)}</span>
          <span class="tag-state ${stateInfo.className}">${stateInfo.label}</span>
        </div>
      </div>

      <div class="books-section">
        <div class="books-main-row">

          <div class="books-left-panel">
            <div class="books-left-header">
              <span class="books-left-title">[시작레벨: ${utilFn.formatLevel(student.firstLevel ?? 'X')}] 읽을 책 추천</span>
            </div>
            <div class="books-recommend-root"></div>
          </div>

          <div class="books-right-panel">

            <!-- 책 추가 -->
            <div class="books-add-panel">
              <div class="books-add-panel-title">책 추가</div>
              <div class="books-add-search">
                <input type="search" class="books-add-input" placeholder="책 제목 검색">
                <div class="books-search-result-list" style="display:none;"></div>
              </div>
              <div class="books-add-error" style="display:none;"></div>
            </div>

            <!-- 읽은 책 목록 -->
            <div class="books-read-panel">
              <div class="books-read-header">
                <span class="books-section-title">읽은 책</span>
                <input type="search" class="books-read-search-input" placeholder="책 제목 검색">
                <div class="books-filter-row">
                  <button class="books-filter-btn active" data-filter="ALL">전체</button>
                  <button class="books-filter-btn" data-filter="LITERATURE">문학</button>
                  <button class="books-filter-btn" data-filter="NON_LITERATURE">비문학</button>
                </div>
              </div>
              <div class="books-read-split">
                <div class="books-read-search-column">
                  <div class="books-read-search-label">검색 결과</div>
                  <div class="books-read-search-list"></div>
                </div>
                <div class="books-read-all-column">
                  <div class="books-read-all-label">전체 목록</div>
                  <div class="books-read-list books-read-list-loading"><span class="books-loading-spinner"></span>불러오는 중...</div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    `;

    studentDetailFn._currentStudent = student;
    studentDetailFn._bindBookReadSettingDelegation(content);
    const studentId = student.id ?? student.accountNo ?? null;
    const searchListEl = /** @type {HTMLElement} */ (content.querySelector('.books-read-search-list'));
    const allListEl = /** @type {HTMLElement} */ (content.querySelector('.books-read-list'));
    const readSearchInput = /** @type {HTMLInputElement} */ (content.querySelector('.books-read-search-input'));

    const createLoadMoreBtn = () => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = STUDENT_DETAIL_BOOKS_LOAD_MORE_ID;
      btn.className = 'books-read-load-more';
      btn.textContent = '더보기';
      return btn;
    };

    const removeLoadMoreBtn = (btn) => {
      if (!btn) return;
      btn.remove();
    };

    const syncLoadMoreBtn = (btn) => {
      if (!btn) return;
      btn.disabled = false;
      btn.textContent = '더보기';
    };

    /** @param {HTMLButtonElement | null} [loadMoreBtnEl] */
    const renderFromCache = (loadMoreBtnEl) => {
      const books = studentDetailFn._cachedBooks ?? [];
      studentDetailFn._renderReadBooks(
        searchListEl,
        allListEl,
        books,
        studentDetailFn._bookFilter,
        studentDetailFn._bookSearchQuery,
        loadMoreBtnEl ?? null
      );
    };

    /**
     * @param {number} [minLoadingMs]
     * @param {boolean} [lockFilterBtns] 필터 클릭 시 전체 필터 버튼 비활성화
     * @param {boolean} [appendPage] true면 page = 이전 pageNumber + 1 로 이어 받아 캐시에 append
     */
    const refreshReadBooks = async (minLoadingMs = 0, lockFilterBtns = false, appendPage = false) => {
      if (!studentId) {
        if (allListEl) {
          allListEl.classList.remove('books-read-list-loading', 'books-read-list-error');
          allListEl.classList.add('books-read-list-empty');
          allListEl.textContent = '학생 ID를 확인할 수 없습니다.';
        }
        if (searchListEl) {
          searchListEl.classList.remove('books-read-list-loading', 'books-read-list-error');
          searchListEl.classList.add('books-read-list-empty');
          searchListEl.textContent = '검색어를 입력하세요.';
        }
        return;
      }

      const filterBtns = lockFilterBtns ? content.querySelectorAll('.books-filter-btn') : null;
      if (filterBtns?.length) utilFn.buttonUi.disableAll(filterBtns);

      if (appendPage) {
        const b = studentDetailFn.getBooksLoadMoreBtn();
        if (b) {
          b.disabled = true;
          b.textContent = '불러오는 중...';
        }
      }

      try {
        if (!appendPage && allListEl) {
          allListEl.classList.remove('books-read-list-empty', 'books-read-list-error');
          allListEl.classList.add('books-read-list-loading');
          allListEl.innerHTML = '<span class="books-loading-spinner"></span>불러오는 중...';
        }
        if (!appendPage && searchListEl && minLoadingMs > 0) {
          searchListEl.classList.remove('books-read-list-empty', 'books-read-list-error');
          searchListEl.classList.add('books-read-list-loading');
          searchListEl.innerHTML = '<span class="books-loading-spinner"></span>불러오는 중...';
        }
        if (!appendPage && searchListEl && minLoadingMs <= 0) {
          searchListEl.classList.remove('books-read-list-loading', 'books-read-list-error');
          searchListEl.classList.add('books-read-list-empty');
          searchListEl.textContent = '검색어를 입력하세요.';
        }

        const page = appendPage ? studentDetailFn._booksPageNumber + 1 : undefined;
        const bookFilterForApi = studentDetailFn._bookFilter ?? 'ALL';
        const category = {
          NON_LITERATURE: 'non-literature',
          LITERATURE: 'literature',
        }[bookFilterForApi];
        const apiPromise = chrome.runtime.sendMessage({
          type: 'GET_STUDENT_BOOKS',
          studentId,
          ...(category ? { category } : {}),
          ...(page != null ? { page } : {}),
        });

        const recommendRootEl = /** @type {HTMLElement|null} */ (content.querySelector('.books-recommend-root'));
        const recommendPromise =
          !appendPage && recommendRootEl != null
            ? studentBookRecommendFn.loadAndRender(studentId, recommendRootEl)
            : Promise.resolve();

        const minDelayPromise =
          minLoadingMs > 0 && !appendPage ? new Promise((r) => setTimeout(r, minLoadingMs)) : null;

        let res;
        if (minDelayPromise) {
          const [booksRes] = await Promise.all([apiPromise, recommendPromise, minDelayPromise]);
          res = booksRes;
        } else if (!appendPage) {
          const [booksRes] = await Promise.all([apiPromise, recommendPromise]);
          res = booksRes;
        } else {
          res = await apiPromise;
        }

        if (!res?.success) {
          if (appendPage) return;
          studentDetailFn._booksHasNext = false;
          removeLoadMoreBtn(studentDetailFn.getBooksLoadMoreBtn());
          if (allListEl) {
            allListEl.classList.remove('books-read-list-loading');
            allListEl.classList.add('books-read-list-empty', 'books-read-list-error');
            allListEl.innerHTML = `<span>${res?.error ?? '목록을 불러오지 못했습니다.'}</span><button class="books-retry-btn" type="button">다시 시도</button>`;
          }
          allListEl?.querySelector('.books-retry-btn')?.addEventListener('click', () => {
            if (!allListEl) return;
            allListEl.classList.remove('books-read-list-empty', 'books-read-list-error');
            allListEl.classList.add('books-read-list-loading');
            allListEl.innerHTML = '<span class="books-loading-spinner"></span>불러오는 중...';
            refreshReadBooks();
          });
          if (searchListEl) {
            searchListEl.classList.remove('books-read-list-loading', 'books-read-list-error');
            searchListEl.classList.add('books-read-list-empty');
            searchListEl.textContent = '검색어를 입력하세요.';
          }
          return;
        }

        const payload = res.data;
        const books = Array.isArray(payload?.books)
          ? payload.books
          : (Array.isArray(payload) ? payload : []);
        const hasNext = payload?.hasNext === true;
        const pageNumber =
          typeof payload?.pageNumber === 'number'
            ? payload.pageNumber
            : (appendPage ? studentDetailFn._booksPageNumber : 0);

        studentDetailFn._booksHasNext = hasNext;
        studentDetailFn._booksPageNumber = pageNumber;

        if (appendPage) {
          studentDetailFn._cachedBooks = [...(studentDetailFn._cachedBooks ?? []), ...books];
        } else {
          studentDetailFn._cachedBooks = books;
        }

        /** @type {HTMLButtonElement | null} */
        let loadMoreBtnEl = studentDetailFn.getBooksLoadMoreBtn();
        if (hasNext) {
          if (!loadMoreBtnEl) {
            loadMoreBtnEl = createLoadMoreBtn();
            loadMoreBtnEl.addEventListener('click', () => refreshReadBooks(0, false, true));
          }
        } else {
          removeLoadMoreBtn(loadMoreBtnEl);
          loadMoreBtnEl = null;
        }

        renderFromCache(loadMoreBtnEl);
        syncLoadMoreBtn(loadMoreBtnEl);
      } finally {
        if (filterBtns?.length) utilFn.buttonUi.enableAll(filterBtns);

        if (appendPage) syncLoadMoreBtn(studentDetailFn.getBooksLoadMoreBtn());
      }
    };

    studentDetailFn._refreshReadBooks = () => refreshReadBooks();

    await refreshReadBooks();

    readSearchInput?.addEventListener('input', () => {
      studentDetailFn._bookSearchQuery = readSearchInput.value;
      renderFromCache(studentDetailFn.getBooksLoadMoreBtn());
    });

    // 읽은 책 필터 버튼
    content.querySelectorAll('.books-filter-btn').forEach((b) => {
      const btn = /** @type {HTMLButtonElement} */ (b);
      btn.addEventListener('click', () => {
        studentDetailFn._bookFilter = btn.dataset.filter ?? 'ALL';
        content.querySelectorAll('.books-filter-btn')
          .forEach((x) => x.classList.toggle('active', x === btn));
        refreshReadBooks(500, true, false);
      });
    });

    // 책 검색
    const addInput = /** @type {HTMLInputElement} */ (content.querySelector('.books-add-input'));
    const resultList = /** @type {HTMLElement} */ (content.querySelector('.books-search-result-list'));

    const addErrorEl = /** @type {HTMLElement} */ (content.querySelector('.books-add-error'));

    const bindSearchResults = (matched) => {
      resultList.querySelectorAll('.books-search-result-item').forEach((el, i) => {
        el.addEventListener('click', async () => {
          if (studentDetailFn._postingBook) return;
          const book = matched[i];
          if (!studentId || !book?.id) return;

          studentDetailFn._postingBook = true;
          el.classList.add('books-search-result-item-loading');
          resultList.style.pointerEvents = 'none';
          if (addErrorEl) { addErrorEl.style.display = 'none'; addErrorEl.textContent = ''; }

          const postRes = await chrome.runtime.sendMessage({
            type: 'POST_STUDENT_BOOK',
            body: { studentId, bookId: book.id, stateStr: 'READING' },
          });

          studentDetailFn._postingBook = false;
          el.classList.remove('books-search-result-item-loading');
          resultList.style.pointerEvents = '';

          // 실패
          if (!postRes?.success) {
            const response = postRes.data;
            let message;

            switch (response.errorCode) {
              case 'S001':
                message = '해당 학생이 존재하지 않습니다.';
                break;
              case 'B001':
                message = '해당 책이 존재하지 않습니다.';
                break;
              case 'RB003':
                message = '이미 읽은 책입니다.';
                break;
              default:
                message = '요청에 실패했습니다.';
                break;
            }

            alert(message);

            if (addErrorEl) {
              addErrorEl.textContent = message;
              addErrorEl.style.display = 'block';
            }

            addInput.value = book.title ?? '';
            return;
          }

          // 성공
          resultList.style.display = 'none';
          addInput.value = '';
          await refreshReadBooks();
        });
      });
    };

    const syncAddBookSearchFromInput = () => {
      if (!addInput) return;
      if (addErrorEl) { addErrorEl.style.display = 'none'; addErrorEl.textContent = ''; }
      const q = addInput.value.trim().toLowerCase();
      if (!q) {
        resultList.style.display = 'none';
        resultList.innerHTML = '';
        return;
      }
      const matched = (cachedBooks ?? []).filter((b) =>
        (b.title ?? '').toLowerCase().includes(q)
      ).slice(0, 10);

      if (matched.length === 0) {
        resultList.innerHTML = '<div class="books-search-result-empty">검색 결과가 없습니다.</div>';
      } else {
        resultList.innerHTML = matched.map((b, i) => `
          <div class="books-search-result-item" data-idx="${i}">
            <span class="books-result-title">${b.title ?? ''}</span>
            <span class="books-result-meta">${b.author ?? ''} · ${b.publisher ?? ''}</span>
            <span class="badge-level" style="background:${utilFn.getLevelColor(b.level)};font-size:11px;padding:1px 5px;border-radius:4px;color:#fff">${utilFn.formatLevel(b.level)}</span>
            <span class="badge-category ${b.category === 'LITERATURE' ? 'badge-category-literature' : 'badge-category-nonliterature'}">
              ${b.category === 'LITERATURE' ? '문학' : '비문학'}
            </span>
          </div>
        `).join('');
        bindSearchResults(matched);
      }
      resultList.style.display = 'block';
    };

    addInput?.addEventListener('input', syncAddBookSearchFromInput);
    addInput?.addEventListener('focus', syncAddBookSearchFromInput);

    // 외부 클릭 시 결과 리스트 닫기
    document.addEventListener('click', (e) => {
      if (!addInput?.contains(/** @type {Node} */(e.target)) &&
        !resultList?.contains(/** @type {Node} */(e.target))) {
        resultList.style.display = 'none';
      }
    }, { once: false });
  },
};

/* ===== mainContentFn.renderStudents ===== */

mainContentFn.renderStudents = async function () {
  const container = document.getElementById('main-content');
  if (!container) return;

  if (!cachedStudents) {
    mainContentFn.showLoading();
    const studentsRes = await utilFn.withMinDelay(
      chrome.runtime.sendMessage({ type: 'GET_STUDENTS_API_REQUEST' }),
      1000
    );
    mainContentFn.hideLoading();
    if (!studentsRes?.success) {
      container.innerHTML = '';
      mainContentFn.showContentMessage(container, '학생 목록을 불러오지 못했습니다.');
      return;
    }
    cachedStudents = studentsRes.data?.data ?? null;
  }

  container.innerHTML = '';

  if (!cachedStudents) {
    mainContentFn.showContentMessage(container, '데이터를 불러오지 못했습니다.');
    return;
  }

  if (cachedStudents.length === 0) {
    mainContentFn.showContentMessage(container, '등록된 학생이 없습니다.');
    return;
  }

  const { studentsExecutedAt } = await chrome.storage.local.get('studentsExecutedAt');
  userListFn._executedAt = studentsExecutedAt ?? null;

  const wrap = document.createElement('div');
  wrap.className = 'student-list-wrap';
  wrap.appendChild(userListFn.createStudentLists(cachedStudents));
  container.appendChild(wrap);

  const detailWrap = document.createElement('div');
  detailWrap.id = 'student-detail-content-wrap';
  detailWrap.className = 'student-detail-content-wrap';
  detailWrap.style.display = 'none';
  detailWrap.innerHTML = '<div class="student-detail-content"></div>';
  container.appendChild(detailWrap);
};
