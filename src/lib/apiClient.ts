/**
 * API client keeping bearer JWT strictly inside module memory (never localStorage).
 */
let memoryToken: string | null = null;
let onUnauthorizedHandler: ((message: string) => void) | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export function setUnauthorizedHandler(handler: ((message: string) => void) | null): void {
  onUnauthorizedHandler = handler;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  options: { skipAuthRedirect?: boolean } = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body && typeof init.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const res = await fetch(path, { ...init, headers });
  const contentType = res.headers.get('content-type') || '';

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let code: string | undefined;
    if (contentType.includes('application/json')) {
      try {
        const body = (await res.json()) as { error?: string; code?: string };
        if (body.error) message = body.error;
        code = body.code;
      } catch {
        // ignore JSON parse failure
      }
    }
    if (res.status === 401 && !options.skipAuthRedirect && onUnauthorizedHandler) {
      onUnauthorizedHandler(message);
    }
    throw new ApiError(message, res.status, code);
  }

  if (contentType.includes('application/json')) {
    return (await res.json()) as T;
  }
  return (await res.text()) as unknown as T;
}

export async function downloadAuthenticatedFile(url: string, fallbackFilename: string): Promise<void> {
  const headers = new Headers();
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  const res = await fetch(url, { headers });
  if (!res.ok) {
    if (res.status === 401 && onUnauthorizedHandler) {
      onUnauthorizedHandler('Session expired. Please sign in again to export reports.');
    }
    throw new ApiError(`Export failed (${res.status})`, res.status);
  }
  const disposition = res.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/);
  const filename = match?.[1] ?? fallbackFilename;
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
