import type {
  ColoringBook,
  ColoringCategory,
  ColoringComplexity,
  ColoringPage,
  UserProfile,
} from '../types';

async function requestJson<T>(
  url: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (options.token) {
    headers.set('Authorization', `Bearer ${options.token}`);
  }

  const res = await fetch(url, { ...options, headers });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function registerAccount(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: UserProfile; token: string }> {
  return requestJson('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginAccount(payload: {
  email: string;
  password: string;
}): Promise<{ user: UserProfile; token: string }> {
  return requestJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function generateColoringPage(
  payload: {
    category: ColoringCategory;
    complexity: ColoringComplexity;
    customPrompt?: string;
  },
  token?: string | null
): Promise<{ page: ColoringPage; persisted: boolean }> {
  return requestJson('/api/pages/generate', {
    method: 'POST',
    body: JSON.stringify(payload),
    token,
  });
}

export function fetchSavedPages(token: string): Promise<{ pages: ColoringPage[] }> {
  return requestJson('/api/pages', { token });
}

export function savePageToCloud(
  page: ColoringPage,
  token: string
): Promise<{ page: ColoringPage }> {
  return requestJson('/api/pages', {
    method: 'POST',
    body: JSON.stringify(page),
    token,
  });
}

export function renamePageInCloud(
  pageId: string,
  title: string,
  token: string
): Promise<{ page: ColoringPage }> {
  return requestJson(`/api/pages/${encodeURIComponent(pageId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ title }),
    token,
  });
}

export function deletePageInCloud(pageId: string, token: string): Promise<{ ok: boolean }> {
  return requestJson(`/api/pages/${encodeURIComponent(pageId)}`, {
    method: 'DELETE',
    token,
  });
}

export function fetchSavedBooks(token: string): Promise<{ books: ColoringBook[] }> {
  return requestJson('/api/books', { token });
}

export function saveBookToCloud(
  book: ColoringBook,
  token: string
): Promise<{ book: ColoringBook }> {
  return requestJson('/api/books', {
    method: 'POST',
    body: JSON.stringify(book),
    token,
  });
}

export function deleteBookInCloud(bookId: string, token: string): Promise<{ ok: boolean }> {
  return requestJson(`/api/books/${encodeURIComponent(bookId)}`, {
    method: 'DELETE',
    token,
  });
}
