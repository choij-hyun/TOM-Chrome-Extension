'use strict';

/* ===== 책 검색·정렬 상태 ===== */

const bookSearchFn = {
  _query: '',
  _searchType: 'title', /* 검색 필드: 'title' | 'author' | 'publisher' */
  _sort: 'difficulty-asc',
  /** 파일 여부: 'all' | 'has-file' | 'no-file' */
  _filter: 'all',

  /** 현재 query 반환 */
  getQuery() { return this._query; },

  /** 현재 searchType 반환 */
  getSearchType() { return this._searchType; },

  /** 현재 sort key 반환 */
  getSort() { return this._sort; },

  /** 현재 필터 반환 */
  getFilter() { return this._filter; },

  /** query 설정 */
  setQuery(q) { this._query = (q ?? '').trim(); },

  /** searchType 설정 */
  setSearchType(t) { this._searchType = t ?? 'title'; },

  /** sort key 설정 */
  setSort(s) { this._sort = s ?? 'difficulty-asc'; },

  /** 필터 설정 */
  setFilter(f) { this._filter = f ?? 'all'; },

  /**
   * cachedBooks를 query + searchType + filter로 필터하고 sort로 정렬하여 반환
   * @param {Object[]} books
   * @returns {Object[]}
   */
  filter(books) {
    if (!Array.isArray(books)) return [];

    const q = this._query;
    let result = q
      ? books.filter((b) =>
        (b[this._searchType] ?? '').includes(q)
      )
      : [...books];

    if (this._filter === 'has-file') {
      result = result.filter((b) => !!b.file);
    } else if (this._filter === 'no-file') {
      result = result.filter((b) => !b.file);
    }

    switch (this._sort) {
      case 'difficulty-asc':
        result.sort((a, b) => (a.difficulty ?? 0) - (b.difficulty ?? 0));
        break;
      case 'difficulty-desc':
        result.sort((a, b) => (b.difficulty ?? 0) - (a.difficulty ?? 0));
        break;
      case 'title-asc':
        result.sort((a, b) => (a.title ?? '').localeCompare(b.title ?? '', 'ko'));
        break;
      case 'title-desc':
        result.sort((a, b) => (b.title ?? '').localeCompare(a.title ?? '', 'ko'));
        break;
    }

    return result;
  },
};

/* ===== 책 검색 UI DOM 조작 ===== */

const bookSearchUiFn = {
  SEARCH_TYPE_OPTIONS: [
    { value: 'title', label: '제목' },
    { value: 'author', label: '저자' },
    { value: 'publisher', label: '출판사' },
  ],

  SORT_OPTIONS: [
    { value: 'difficulty-asc', label: '난이도 오름차순' },
    { value: 'difficulty-desc', label: '난이도 내림차순' },
    { value: 'title-asc', label: '제목 오름차순' },
    { value: 'title-desc', label: '제목 내림차순' },
  ],

  FILTER_OPTIONS: [
    { value: 'all', label: '전체' },
    { value: 'has-file', label: '파일O' },
    { value: 'no-file', label: '파일X' },
  ],

  /**
   * 검색 바(검색타입 select + 입력창 + 필터 + 정렬 select) DOM 생성
   * @param {function} onChange - 입력·필터·정렬 변경 시 호출되는 콜백
   * @returns {HTMLElement}
   */
  createSearchBar(onChange) {
    const bar = document.createElement('div');
    bar.className = 'books-search-bar';

    /* 검색 타입 select */
    const typeSelect = document.createElement('select');
    typeSelect.className = 'books-page-search-type-select';
    this.SEARCH_TYPE_OPTIONS.forEach(({ value, label }) => {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = label;
      if (value === bookSearchFn.getSearchType()) opt.selected = true;
      typeSelect.appendChild(opt);
    });

    /* 검색 input */
    const input = document.createElement('input');
    input.type = 'search';
    input.className = 'books-page-search-input';
    input.placeholder = `${this.SEARCH_TYPE_OPTIONS.find(o => o.value === bookSearchFn.getSearchType())?.label ?? '제목'} 검색`;
    input.value = bookSearchFn.getQuery();

    typeSelect.addEventListener('change', () => {
      bookSearchFn.setSearchType(typeSelect.value);
      const label = this.SEARCH_TYPE_OPTIONS.find(o => o.value === typeSelect.value)?.label ?? '';
      input.placeholder = `${label} 검색`;
      onChange();
    });

    input.addEventListener('input', () => {
      bookSearchFn.setQuery(input.value);
      onChange();
    });

    /* 필터 select */
    const filterSelect = document.createElement('select');
    filterSelect.className = 'books-page-filter-select';
    this.FILTER_OPTIONS.forEach(({ value, label }) => {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = label;
      if (value === bookSearchFn.getFilter()) opt.selected = true;
      filterSelect.appendChild(opt);
    });
    filterSelect.addEventListener('change', () => {
      bookSearchFn.setFilter(filterSelect.value);
      onChange();
    });

    /* 정렬 select */
    const sortSelect = document.createElement('select');
    sortSelect.className = 'books-page-sort-select';
    this.SORT_OPTIONS.forEach(({ value, label }) => {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = label;
      if (value === bookSearchFn.getSort()) opt.selected = true;
      sortSelect.appendChild(opt);
    });
    sortSelect.addEventListener('change', () => {
      bookSearchFn.setSort(sortSelect.value);
      onChange();
    });

    bar.appendChild(typeSelect);
    bar.appendChild(input);
    bar.appendChild(filterSelect);
    bar.appendChild(sortSelect);
    return bar;
  },

  /**
   * 결과 수 라벨 DOM 생성
   * @param {number} total 전체 책 수
   * @param {number} filtered 필터 후 수
   * @returns {HTMLElement}
   */
  createCountLabel(total, filtered) {
    const el = document.createElement('p');
    el.className = 'books-page-count';
    const q = bookSearchFn.getQuery();
    const filterActive = bookSearchFn.getFilter() !== 'all';
    if (q || filterActive) {
      el.textContent = `결과 ${filtered}건 / 전체 ${total}건`;
    } else {
      el.textContent = `전체 ${total}건`;
    }
    return el;
  },
};

/* ===== 책 파일 업로드 UI ===== */

const bookFileUploadFn = {
  /**
   * 업로드 UI를 생성해 pdfArea에 삽입
   * @param {HTMLElement} pdfArea
   * @param {Object} book
   */
  render(pdfArea, book, coverImgEl) {
    const uploadWrap = document.createElement('div');
    uploadWrap.className = 'book-preview-upload-wrap';

    const uploadLabel = document.createElement('p');
    uploadLabel.className = 'book-preview-upload-label';
    uploadLabel.textContent = '등록된 파일이 없습니다. PDF 파일을 업로드해 주세요.';

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.pdf,application/pdf';
    fileInput.className = 'book-preview-upload-input';
    fileInput.id = '__to_book_file_input';

    const fileInputLabel = document.createElement('label');
    fileInputLabel.htmlFor = '__to_book_file_input';
    fileInputLabel.className = 'book-preview-upload-btn';
    fileInputLabel.textContent = '파일 선택';

    const fileNameDisplay = document.createElement('span');
    fileNameDisplay.className = 'book-preview-upload-filename';
    fileNameDisplay.textContent = '선택된 파일 없음';

    const submitBtn = document.createElement('button');
    submitBtn.type = 'button';
    submitBtn.className = 'book-preview-upload-submit';
    submitBtn.textContent = '업로드';
    submitBtn.disabled = true;

    const uploadStatusMsg = document.createElement('span');
    uploadStatusMsg.className = 'book-preview-upload-status';

    const refreshBtn = document.createElement('button');
    refreshBtn.type = 'button';
    refreshBtn.className = 'book-preview-upload-refresh';
    refreshBtn.textContent = '새로고침';
    refreshBtn.hidden = true;
    refreshBtn.addEventListener('click', () => bookPreviewFn.show(book, coverImgEl));

    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      fileNameDisplay.textContent = file ? file.name : '선택된 파일 없음';
      submitBtn.disabled = !file;
      uploadStatusMsg.textContent = '';
      uploadStatusMsg.className = 'book-preview-upload-status';
      refreshBtn.hidden = true;
    });

    submitBtn.addEventListener('click', () => this._handleUpload({
      book,
      fileInput,
      fileInputLabel,
      submitBtn,
      uploadStatusMsg,
      refreshBtn,
      coverImgEl,
    }));

    uploadWrap.appendChild(uploadLabel);
    uploadWrap.appendChild(fileInputLabel);
    uploadWrap.appendChild(fileInput);
    uploadWrap.appendChild(fileNameDisplay);
    uploadWrap.appendChild(submitBtn);
    uploadWrap.appendChild(uploadStatusMsg);
    uploadWrap.appendChild(refreshBtn);
    pdfArea.appendChild(uploadWrap);
  },

  /** 업로드 요청 처리 */
  async _handleUpload({ book, fileInput, fileInputLabel, submitBtn, uploadStatusMsg, refreshBtn, coverImgEl }) {
    const file = fileInput.files?.[0];
    if (!file) return;

    submitBtn.disabled = true;
    fileInputLabel.style.pointerEvents = 'none';
    refreshBtn.hidden = true;
    uploadStatusMsg.className = 'book-preview-upload-status';
    uploadStatusMsg.textContent = '업로드 중...';

    try {
      const formData = new FormData();
      formData.append('file', file, file.name);

      const res = await fetch(`${BASE_API_URL}/books/${book.id}/files`, {
        method: 'POST',
        headers: { 'X-Api-Token': API_TOKEN },
        body: formData,
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      uploadStatusMsg.className = 'book-preview-upload-status book-preview-upload-status-success';
      uploadStatusMsg.textContent = '업로드가 완료되었습니다.';
      refreshBtn.hidden = false;
      const card = coverImgEl?.closest('.book-card');
      if (card) card.style.border = '1px solid black';
    } catch (err) {
      uploadStatusMsg.className = 'book-preview-upload-status book-preview-upload-status-error';
      uploadStatusMsg.textContent = '파일 업로드를 실패하였습니다.';
      submitBtn.disabled = false;
      fileInputLabel.style.pointerEvents = '';
    }
  },
};

/* ===== 책 미리보기 모달 ===== */

const bookPreviewFn = {
  _overlayId: '__to_book_preview_overlay',

  /** 모달 열기 @param {HTMLImageElement} [coverImgEl] 목록에서 클릭한 표지 img — 업로드 성공 시 해당 카드 강조용 */
  async show(book, coverImgEl) {
    this.close();
    document.body.style.overflowY = 'hidden';

    const overlay = document.createElement('div');
    overlay.id = this._overlayId;
    overlay.className = 'book-preview-overlay';

    const modal = document.createElement('div');
    modal.className = 'book-preview-modal';

    /* ── 헤더 ── */
    const header = document.createElement('div');
    header.className = 'book-preview-header';
    header.innerHTML = `<span class="book-preview-header-title">책 미리보기</span>`;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'book-preview-close-btn';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', () => this.close());
    header.appendChild(closeBtn);

    /* ── 책 정보 바 ── */
    const infoBar = document.createElement('div');
    infoBar.className = 'book-preview-info-bar';
    infoBar.innerHTML = `
      <div class="book-preview-thumb-wrap">
        <img src="${book.imageUrl ?? ''}" alt="${book.title ?? ''}" class="book-preview-thumb">
      </div>
      <div class="book-preview-info">
        <p class="book-preview-title">${book.title ?? ''}</p>
        <div class="book-preview-meta-list">
          <div class="book-preview-meta-row">
            <span class="book-preview-meta-label">저자</span>
            <span class="book-preview-meta-value">${book.author ?? '-'}</span>
          </div>
          <div class="book-preview-meta-row">
            <span class="book-preview-meta-label">출판사</span>
            <span class="book-preview-meta-value">${book.publisher ?? '-'}</span>
          </div>
          <div class="book-preview-meta-row">
            <span class="book-preview-meta-label">레벨</span>
            <span class="book-preview-meta-value">
              <span class="badge-level" style="background:${utilFn.getLevelColor(book.level)}">${utilFn.formatLevel(book.level)}</span>
            </span>
          </div>
          <div class="book-preview-meta-row">
            <span class="book-preview-meta-label">난이도</span>
            <span class="book-preview-meta-value">${book.difficulty ?? '-'}</span>
          </div>
        </div>
      </div>
    `;

    const fileChangeInput = document.createElement('input');
    fileChangeInput.type = 'file';
    fileChangeInput.accept = '.pdf,application/pdf';
    fileChangeInput.style.display = 'none';
    fileChangeInput.id = '__to_book_file_change_input';

    const fileChangeWrap = document.createElement('div');
    fileChangeWrap.className = 'book-preview-file-change-wrap';
    fileChangeWrap.style.display = 'none';

    const fileChangeBtn = document.createElement('label');
    fileChangeBtn.htmlFor = '__to_book_file_change_input';
    fileChangeBtn.className = 'book-preview-file-change-btn';
    fileChangeBtn.textContent = '파일변경';

    fileChangeWrap.appendChild(fileChangeInput);
    fileChangeWrap.appendChild(fileChangeBtn);
    infoBar.appendChild(fileChangeWrap);

    const downloadWrap = document.createElement('div');
    downloadWrap.className = 'book-preview-download-wrap';
    downloadWrap.style.display = 'none';

    const downloadBtn = document.createElement('a');
    downloadBtn.className = 'book-preview-download-btn';
    downloadBtn.textContent = '다운로드';

    downloadWrap.appendChild(downloadBtn);
    infoBar.appendChild(downloadWrap);

    /* ── PDF 뷰어 영역 ── */
    const pdfArea = document.createElement('div');
    pdfArea.className = 'book-preview-pdf-area';

    const pdfStatus = document.createElement('div');
    pdfStatus.className = 'book-preview-pdf-status';
    pdfStatus.textContent = 'PDF 불러오는 중...';
    pdfArea.appendChild(pdfStatus);

    modal.appendChild(header);
    modal.appendChild(infoBar);
    modal.appendChild(pdfArea);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    /* 오버레이 바깥 클릭 시 닫기 */
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) this.close();
    });

    /* ── 파일 URL 조회 ── */
    const res = await chrome.runtime.sendMessage({
      type: 'GET_BOOK_FILE_URL',
      bookId: book.id,
    });

    const setError = (msg) => {
      pdfStatus.textContent = msg;
      pdfStatus.classList.add('book-preview-pdf-status-error');
    };

    if (!res?.success || !res.data) {
      setError('파일을 불러오지 못했습니다.');
      return;
    }

    if (res.data.result === 'FAIL') {
      pdfStatus.remove();
      bookFileUploadFn.render(pdfArea, book, coverImgEl);
      return;
    }

    const fileUrl = res.data.data?.url;
    const originalName = res.data.data?.originalName;

    if (!fileUrl) {
      setError('파일 URL을 확인할 수 없습니다.');
      return;
    }

    /* 파일변경 리스너 */
    fileChangeInput.addEventListener('change', async () => {
      const file = fileChangeInput.files?.[0];
      if (!file) return;

      fileChangeBtn.textContent = '변경중...';
      fileChangeBtn.style.opacity = '0.6';
      fileChangeBtn.style.pointerEvents = 'none';

      try {
        const formData = new FormData();
        formData.append('file', file, file.name);

        const patchRes = await fetch(`${BASE_API_URL}/books/${book.id}/files`, {
          method: 'PATCH',
          headers: { 'X-Api-Token': API_TOKEN },
          body: formData,
        });

        if (!patchRes.ok) throw new Error(`HTTP ${patchRes.status}`);

        bookPreviewFn.show(book);
      } catch (err) {
        fileChangeBtn.textContent = '파일변경';
        fileChangeBtn.style.opacity = '';
        fileChangeBtn.style.pointerEvents = '';
        fileChangeInput.value = '';
        alert(`파일 변경에 실패했습니다. ${err.message}`);
      }
    });

    fileChangeWrap.style.display = 'block';

    /* 다운로드 리스너 */
    let isDownloading = false;
    downloadBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (isDownloading) return;

      isDownloading = true;
      downloadBtn.textContent = '다운중...';
      downloadBtn.style.opacity = '0.6';

      chrome.downloads.download({
        url: fileUrl,
        filename: originalName ?? `${book.title ?? 'document'}.pdf`,
      }, () => {
        isDownloading = false;
        downloadBtn.textContent = '다운로드';
        downloadBtn.style.opacity = '';
      });
    });

    downloadWrap.style.display = 'block';

    /* PDF iframe 삽입 */
    pdfStatus.remove();
    const iframe = document.createElement('iframe');
    iframe.className = 'book-preview-pdf-iframe';
    iframe.src = fileUrl;
    iframe.title = `${book.title ?? 'PDF'} 미리보기`;
    pdfArea.appendChild(iframe);
  },

  /** 모달 닫기 */
  close() {
    document.getElementById(this._overlayId)?.remove();
    document.body.style.overflowY = '';
  },
};

/** 책 표지 img 생성 (책 목록·학생 추천 등 공통) */
const bookCoverPreviewFn = {
  /**
   * @param {{ id?: unknown, imageUrl?: unknown, image?: unknown, title?: unknown } & Record<string, unknown>} book
   * @returns {HTMLImageElement}
   */
  createCoverImg(book, addBorder = true) {
    const img = document.createElement('img');
    img.src = book.imageUrl ?? book.image ?? '';
    img.alt = book.title != null ? String(book.title) : '';
    img.className = 'book-cover';
    if (book.id != null && book.id !== '') {
      img.classList.add('book-cover-clickable');
      img.title = '클릭하면 미리보기';
      if (addBorder) {
        img.addEventListener('click', () => bookPreviewFn.show(book, img));
      }
      else {
        img.addEventListener('click', () => bookPreviewFn.show(book, undefined));
      }
    }
    return img;
  },
};

/* ===== 책 카드 DOM 조작 ===== */

const bookCardFn = {
  _executedAt: null,

  create(book) {
    const isOld = this._executedAt != null &&
      book.type === 0 &&
      book.updatedAt != null &&
      new Date(book.updatedAt).getTime() < new Date(this._executedAt).getTime();

    const card = document.createElement('div');
    card.className = 'book-card';
    if (!!book.file) {
      card.style.border = '1px solid black';
    }

    const img = bookCoverPreviewFn.createCoverImg(book);
    card.appendChild(img);

    const info = document.createElement('div');
    info.className = 'book-info';
    info.innerHTML = `
      <span class="book-title">
        ${isOld ? '<span class="user-old-badge" title="등록한 책이 맞는지 확인 요망">!</span>' : ''}
        ${book.title ?? ''}
      </span>
      <span class="book-meta">${book.author ?? ''}</span>
      <span class="book-meta">${book.publisher ?? ''}</span>
      <span class="book-badge">
        <span class="badge-level" style="background:${utilFn.getLevelColor(book.level)}">${utilFn.formatLevel(book.level)}</span>
        <span class="badge-difficulty">난이도 ${book.difficulty ?? ''}</span>
      </span>
    `;
    card.appendChild(info);

    return card;
  },

  createBookList(books) {
    const wrap = document.createElement('div');
    wrap.className = 'book-list-wrap';
    const list = document.createElement('div');
    list.className = 'book-list';
    books.forEach((book) => list.appendChild(bookCardFn.create(book)));
    wrap.appendChild(list);
    return wrap;
  },
};

/* ===== mainContentFn.renderBooks ===== */

mainContentFn.renderBooks = async function () {
  const container = document.getElementById('main-content');
  if (!container) return;

  if (cachedBooks == null) {
    container.innerHTML = '';
    mainContentFn.showContentMessage(container, '책 가져오기에 실패했습니다.');
    return;
  }

  const allBooks = Array.isArray(cachedBooks) ? cachedBooks : [];
  if (allBooks.length === 0) {
    container.innerHTML = '';
    mainContentFn.showContentMessage(container, '등록된 책이 없습니다.');
    return;
  }

  /* 비우기·append 사이에 await가 있으면 겹쳐 호출 시 wrap이 2벌이 될 수 있어, await 뒤에 비우기 */
  const { booksExecutedAt } = await chrome.storage.local.get('booksExecutedAt');
  bookCardFn._executedAt = booksExecutedAt ?? null;

  container.innerHTML = '';

  const wrap = document.createElement('div');
  wrap.className = 'books-page-wrap';

  /* 리스트 영역 (검색 바 콜백에서 교체) */
  const listArea = document.createElement('div');
  listArea.className = 'books-page-list-area';

  /** 리스트 영역 갱신 */
  const renderList = () => {
    listArea.innerHTML = '';
    const filtered = bookSearchFn.filter(allBooks);
    listArea.appendChild(bookSearchUiFn.createCountLabel(allBooks.length, filtered.length));
    if (filtered.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'content-empty-msg';
      empty.textContent = '검색 결과가 없습니다.';
      listArea.appendChild(empty);
    } else {
      listArea.appendChild(bookCardFn.createBookList(filtered));
    }
  };

  const searchBar = bookSearchUiFn.createSearchBar(renderList);
  wrap.appendChild(searchBar);
  wrap.appendChild(listArea);
  container.appendChild(wrap);

  renderList();
};
