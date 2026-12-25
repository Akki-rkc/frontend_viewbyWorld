import { HttpErrorResponse, HttpEvent, HttpHandlerFn, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { Observable, catchError, last, map, switchMap, throwError } from 'rxjs';

declare global {
  interface Window { VBW_CONFIG?: { apiOrigin?: string } }
}

const apiOrigin = (window.VBW_CONFIG?.apiOrigin || '').trim().replace(/\/+$/, '');
let csrfToken = '';

export function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const apiPath = path.startsWith('/api/') ? path : '/api' + (path.startsWith('/') ? path : '/' + path);
  return apiOrigin + apiPath;
}

function normalizeResponse(value: unknown): unknown {
  if (typeof value === 'string') return value.startsWith('/api/') ? apiUrl(value) : value;
  if (Array.isArray(value)) return value.map(normalizeResponse);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalizeResponse(item)]));
  return value;
}

export const apiInterceptor: HttpInterceptorFn = (request, next): Observable<HttpEvent<unknown>> => {
  const isApiPath = request.url.startsWith('/api/');
  const api = isApiPath || (!!apiOrigin && request.url.startsWith(apiOrigin + '/api/'));
  if (!api) return next(request);
  const url = isApiPath ? apiUrl(request.url) : request.url;
  const unsafe = !['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(request.method.toUpperCase());
  const captureToken = (event: HttpEvent<unknown>) => {
    if (!(event instanceof HttpResponse)) return event;
    const returnedToken = event.headers.get('X-CSRFToken');
    if (returnedToken) csrfToken = returnedToken;
    const bodyToken = (event.body as { csrf_token?: unknown } | null)?.csrf_token;
    if (typeof bodyToken === 'string' && bodyToken) csrfToken = bodyToken;
    return event;
  };
  const refreshCsrf = () => next(request.clone({url: apiUrl('/auth/session'), method: 'GET', body: null, withCredentials: true})).pipe(
    map(captureToken), last()
  );
  const isCsrfRejection = (error: unknown) => {
    if (!(error instanceof HttpErrorResponse) || error.status !== 403) return false;
    const body = typeof error.error === 'string' ? error.error : JSON.stringify(error.error || {});
    return /csrf verification failed|csrf cookie not set/i.test(body);
  };
  const send = (allowCsrfRetry = true): Observable<HttpEvent<unknown>> => {
    const headers: Record<string, string> = {};
    if (unsafe && csrfToken) headers['X-CSRFToken'] = csrfToken;
    const configured = request.clone({ url, withCredentials: true, setHeaders: headers });
    return next(configured).pipe(map(captureToken), catchError(error => {
      if (!unsafe || !allowCsrfRetry || !isCsrfRejection(error)) return throwError(() => error);
      return refreshCsrf().pipe(switchMap(() => send(false)));
    }));
  };
  const sendWithToken = unsafe && !csrfToken ? refreshCsrf().pipe(switchMap(() => send())) : send();
  return sendWithToken.pipe(map(event => {
    if (!(event instanceof HttpResponse)) return event;
    if (event.body instanceof Blob || event.body instanceof ArrayBuffer) return event;
    return event.body && typeof event.body === 'object' ? event.clone({ body: normalizeResponse(event.body) }) : event;
  }));
};
