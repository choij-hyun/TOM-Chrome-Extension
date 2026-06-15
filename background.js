importScripts('shared/api-config.js');
importScripts('shared/no-console.js');


const API_AUTH_HEADERS = { 'X-Api-Token': API_TOKEN };
const API_URL = BASE_API_URL;
const FETCH_TIMEOUT_MS = 15000;

function fetchWithTimeout(url, options = {}, timeoutMs = FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  const { headers, ...rest } = options;
  return fetch(url, {
    ...rest,
    signal: controller.signal,
    headers: { ...API_AUTH_HEADERS, ...headers },
  }).finally(() => clearTimeout(id));
}

function normalizeFetchError(err) {
  if (err?.name === 'AbortError') return '요청 시간이 초과되었습니다.';
  return err?.message ?? '알 수 없는 오류가 발생했습니다.';
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

  if (message.type === 'SAVE_BOOKS_API_REQUEST') {
    console.log('[TeachingOcean] 책 저장 API 요청 수신 – 건수:', message.list?.length);

    const formattedBooks = (message.list || []).map(t => ({
      title: t.bookNm || t.bookName || t.title || "제목없음",
      author: t.author || t.writer || t.authorName || "작자미상",
      publisher: t.publisher || t.publisherName || "출판사미상",
      category: t.bookSubSectionType || t.bookSectionType || t.category || "카테고리미상",
      level: t.stepName || t.readingLevel || t.level || t.step || "미정",
      difficulty: t.bookPoint || t.raq || t.difficulty || 0,
      bookNo: t.bookNo || t.id || 0,
      imageUrl: t.bookImagePath || t.imageUrl || "" // 💡 누락되었던 사진 주소 매핑 추가!
    }));

    fetch(`${API_URL}/books/bulk`, {
      method: 'POST',
      headers: { ...API_AUTH_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify(formattedBooks),
    })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json(); // 💡 백엔드가 예쁘게 포장해준 JSON 응답을 그대로 받음
        })
        .then((data) => {
          console.log('[TeachingOcean] 책 저장 API 응답 성공', data);
          sendResponse({ success: true, data });
        })
        .catch((err) => {
          console.log('[TeachingOcean] 책 저장 API 오류', err);
          sendResponse({ success: false, error: "책 저장에 실패했습니다." });
        });

    return true;
  }

  // 학생 저장 API 요청
  else if (message.type === 'SAVE_STUDENTS_API_REQUEST') {
    console.log('[TeachingOcean] 학생 저장 API 요청 수신 – 건수:', message.list?.length);

    fetch(`${API_URL}/students`, {
      method: 'POST',
      headers: { ...API_AUTH_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify(
        message.list?.filter(({ accountType }) => (accountType == null || accountType !== 'CHIEF')).map(({ name, accountId, protectorMobileNo, schoolGrade, readingLevel, accountNo, accountStatus, registerDatetime }) => ({
          name: name,
          loginId: accountId,
          phone: protectorMobileNo,
          grade: schoolGrade,
          level: readingLevel,
          accountNo: accountNo,
          stateStr: accountStatus,
          joinedAt: registerDatetime,
        })),
      ),
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        console.log('[TeachingOcean] 학생 저장 API 응답 성공', data);
        sendResponse({ success: true, data });
      })
      .catch((err) => {
        console.log('[TeachingOcean] 학생 저장 API 오류', err);
        sendResponse({ success: false, error: err.message });
      });
    return true;
  }

  // 학생 목록 조회
  else if (message.type === 'GET_STUDENTS_API_REQUEST') {
    console.log('[TeachingOcean] 학생 목록 조회 요청 수신');

    fetchWithTimeout(`${API_URL}/students`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        console.log('[TeachingOcean] 학생 목록 조회 성공');
        sendResponse({ success: true, data });
      })
      .catch((err) => {
        console.log('[TeachingOcean] 학생 목록 조회 오류', err);
        sendResponse({ success: false, error: normalizeFetchError(err) });
      });
    return true;
  }

  // 난이도순 도서 조회
  else if (message.type === 'GET_BOOKS_BY_DIFFICULTY') {
    console.log('[TeachingOcean] 난이도순 도서 조회 요청 수신');

    fetchWithTimeout(`${API_URL}/books/by-difficulty`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        console.log('[TeachingOcean] 난이도순 도서 조회 성공');
        sendResponse({ success: true, data });
      })
      .catch((err) => {
        console.log('[TeachingOcean] 난이도순 도서 조회 오류', err);
        sendResponse({ success: false, error: normalizeFetchError(err) });
      });
    return true;
  }

  // 학생별 읽은 책 조회 (JPA Page 등 — ?page= 다음 페이지, 응답 data: books, hasNext, pageNumber, studentId)
  else if (message.type === 'GET_STUDENT_BOOKS') {
    const studentId = message.studentId;
    if (studentId == null) {
      sendResponse({ success: false, error: 'studentId가 필요합니다.' });
      return false;
    }
    const page = message.page;
    const categoryRaw = message.category;
    const params = new URLSearchParams();
    if (page != null && page !== '') params.set('page', String(page));
    if (categoryRaw === 'literature') params.set('category', 'literature');
    else if (categoryRaw === 'non-literature') params.set('category', 'non_literature');

    const qs = params.toString() ? `?${params}` : '';
    console.log('[TeachingOcean] 학생별 읽은 책 조회 요청 수신 – studentId:', studentId, 'page:', page ?? '(기본)', 'category:', categoryRaw ?? '(없음)');

    fetchWithTimeout(`${API_URL}/student-books/students/${studentId}${qs}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json) => {
        const dataObj = json?.data;
        let list = [];
        let hasNext = false;
        let pageNumber = 0;
        let sid = studentId;
        if (Array.isArray(dataObj)) {
          list = dataObj;
        } else if (dataObj != null && typeof dataObj === 'object') {
          list = Array.isArray(dataObj.books) ? dataObj.books : [];
          hasNext = dataObj.hasNext === true;
          if (typeof dataObj.pageNumber === 'number') pageNumber = dataObj.pageNumber;
          if (dataObj.studentId != null) sid = dataObj.studentId;
        }
        console.log('[TeachingOcean] 학생별 읽은 책 조회 성공 – 건수:', list.length, 'hasNext:', hasNext, 'pageNumber:', pageNumber);
        sendResponse({
          success: true,
          data: { books: list, hasNext, pageNumber, studentId: sid },
        });
      })
      .catch((err) => {
        console.log('[TeachingOcean] 학생별 읽은 책 조회 오류', err);
        sendResponse({ success: false, error: normalizeFetchError(err) });
      });
    return true;
  }

  // 학생 책 추가
  else if (message.type === 'POST_STUDENT_BOOK') {
    const body = message.body;
    if (!body?.studentId || !body?.bookId) {
      sendResponse({ success: false, error: 'studentId, bookId가 필요합니다.' });
      return false;
    }
    console.log('[TeachingOcean] 학생 책 추가 요청 수신 –', body);

    fetchWithTimeout(`${API_URL}/student-books`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentId: body.studentId,
        bookId: body.bookId,
        stateStr: body.stateStr ?? 'READING',
      }),
    })
      .then((res) => {
        return res.json();
      })
      .then((resJson) => {
        if (resJson.result === 'SUCCESS') {
          console.log('[TeachingOcean] 학생 책 추가 성공', resJson);
          sendResponse({ success: true, data: resJson });
        } else {
          console.log('[TeachingOcean] 학생 책 추가 실패', resJson);
          sendResponse({ success: false, data: resJson });
        }
      })
      .catch((err) => {
        console.log('[TeachingOcean] 학생 책 추가 오류', err);
        sendResponse({ success: false, error: normalizeFetchError(err) });
      });
    return true;
  }

  // 학생 읽은 책 상태·읽은 날짜 수정 — PATCH /api/students/{studentId}/books/{bookId}, 본문 { state, readAt }
  else if (message.type === 'PATCH_STUDENT_BOOK') {
    const body = message.body;
    if (!body?.studentId || !body?.bookId) {
      sendResponse({ success: false, error: 'studentId, bookId가 필요합니다.' });
      return false;
    }
    const studentIdEnc = encodeURIComponent(String(body.studentId));
    const bookIdEnc = encodeURIComponent(String(body.bookId));
    const payload = {
      state: body.state,
      readAt: body.readAt === undefined ? null : body.readAt,
    };
    console.log('[TeachingOcean] 학생 책 수정 요청 수신 –', { studentId: body.studentId, bookId: body.bookId, payload });

    fetchWithTimeout(`${API_URL}/students/${studentIdEnc}/books/${bookIdEnc}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json) => {
        console.log('[TeachingOcean] 학생 책 수정 성공', json);
        sendResponse({ success: true, data: json });
      })
      .catch((err) => {
        console.log('[TeachingOcean] 학생 책 수정 오류', err);
        sendResponse({ success: false, error: "읽은 책 정보 수정에 실패했습니다." });
      });
    return true;
  }

  // 학생 읽은 책 삭제 — DELETE /api/students/{studentId}/books/{bookId}
  else if (message.type === 'DELETE_STUDENT_BOOK') {
    const { studentId, bookId } = message;
    if (!studentId || !bookId) {
      sendResponse({ success: false, error: 'studentId, bookId가 필요합니다.' });
      return false;
    }
    const studentIdEnc = encodeURIComponent(String(studentId));
    const bookIdEnc = encodeURIComponent(String(bookId));
    console.log('[TeachingOcean] 학생 책 삭제 요청 수신 –', { studentId, bookId });

    fetchWithTimeout(`${API_URL}/students/${studentIdEnc}/books/${bookIdEnc}`, {
      method: 'DELETE',
    })
      .then((res) => {
        return res.json();
      })
      .then((data) => {
        console.log('[TeachingOcean] 학생 책 삭제 성공');
        sendResponse({ success: true, data });
      })
      .catch((err) => {
        console.log('[TeachingOcean] 학생 책 삭제 오류', err);
        sendResponse({ success: false, error: "읽은 책 삭제에 실패했습니다." });
      });
    return true;
  }

  // 학생 읽을 책 추천 — GET /api/students/{studentId}/books/recommend
  else if (message.type === 'GET_STUDENT_BOOK_RECOMMEND') {
    const studentId = message.studentId;
    if (studentId == null) {
      sendResponse({ success: false, error: 'studentId가 필요합니다.' });
      return false;
    }
    const studentIdEnc = encodeURIComponent(String(studentId));
    console.log('[TeachingOcean] 학생 책 추천 조회 요청 수신 – studentId:', studentId);

    fetchWithTimeout(`${API_URL}/students/${studentIdEnc}/books/recommend`)
      .then((res) => {
        return res.json();
      })
      .then((data) => {
        console.log('[TeachingOcean] 학생 책 추천 조회 성공');
        sendResponse({ success: true, data });
      })
      .catch((err) => {
        console.log('[TeachingOcean] 학생 책 추천 조회 오류', err);
        sendResponse({ success: false, error: '책 추천을 불러오지 못했습니다.' });
      });
    return true;
  }

  // 책 파일 URL 조회
  else if (message.type === 'GET_BOOK_FILE_URL') {
    const bookId = message.bookId;
    if (bookId == null) {
      sendResponse({ success: false, error: 'bookId가 필요합니다.' });
      return false;
    }
    console.log('[TeachingOcean] 책 파일 URL 조회 요청 수신 – bookId:', bookId);

    fetchWithTimeout(`${API_URL}/books/${bookId}/file-url`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        console.log('[TeachingOcean] 책 파일 URL 조회 성공', data);
        sendResponse({ success: true, data });
      })
      .catch((err) => {
        console.log('[TeachingOcean] 책 파일 URL 조회 오류', err);
        sendResponse({ success: false, error: normalizeFetchError(err) });
      });
    return true;
  }

  // 학생 삭제
  else if (message.type === 'DELETE_STUDENT') {
    const { studentId } = message;
    if (!studentId) {
      sendResponse({ success: false, error: 'studentId가 필요합니다.' });
      return false;
    }
    console.log('[TeachingOcean] 학생 삭제 요청 수신 – studentId:', studentId);

    fetchWithTimeout(`${API_URL}/students/${studentId}`, {
      method: 'DELETE',
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        console.log('[TeachingOcean] 학생 삭제 성공', data);
        sendResponse({ success: true, data });
      })
      .catch((err) => {
        console.log('[TeachingOcean] 학생 삭제 오류', err);
        sendResponse({ success: false, error: normalizeFetchError(err) });
      });
    return true;
  }

  // 학생 firstLevel 수정
  else if (message.type === 'PATCH_STUDENT_FIRST_LEVEL') {
    const { studentId, firstLevel } = message;
    if (!studentId || firstLevel === undefined) {
      sendResponse({ success: false, error: 'studentId와 firstLevel이 필요합니다.' });
      return false;
    }
    console.log('[TeachingOcean] 학생 firstLevel 수정 요청 수신 –', { studentId, firstLevel });

    fetchWithTimeout(`${API_URL}/students/${studentId}/first-level`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstLevel }),
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        console.log('[TeachingOcean] 학생 firstLevel 수정 성공', data);
        sendResponse({ success: true, data });
      })
      .catch((err) => {
        console.log('[TeachingOcean] 학생 firstLevel 수정 오류', err);
        sendResponse({ success: false, error: normalizeFetchError(err) });
      });
    return true;
  }
});