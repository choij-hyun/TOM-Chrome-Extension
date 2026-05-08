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