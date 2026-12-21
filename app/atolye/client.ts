import { useEffect, useReducer, useState } from 'react';

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : 'Bağlantı kurulamadı. Tekrar dene.';
}

export async function api<T>(resource: string, options?: RequestInit): Promise<T> {
  const response = await fetch('/atolye/api/' + resource, {
    ...options,
    cache: 'no-store',
    signal: options?.signal
      ? AbortSignal.any([options.signal, AbortSignal.timeout(12000)])
      : AbortSignal.timeout(12000),
    headers: options?.body ? { 'Content-Type': 'application/json' } : undefined,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(data?.error ?? 'Atölyeye şu anda erişilemiyor.', response.status);
  return data as T;
}

export function useLive<T>(resource: string, onExpired: () => void) {
  const [result, setResult] = useState<{ resource: string; data: T }>();
  const [error, setError] = useState('');
  const [revision, refresh] = useReducer((value: number) => value + 1, 0);

  useEffect(() => {
    const controller = new AbortController();
    let timer: number | undefined;

    async function poll() {
      try {
        const data = await api<T>(resource, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setResult({ resource, data });
        setError('');
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError && error.status === 401) {
          onExpired();
          return;
        }
        setError(errorMessage(error));
      }
      timer = window.setTimeout(poll, 3000);
    }

    void poll();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [resource, revision, onExpired]);

  return { data: result?.data, current: result?.resource === resource, error, refresh };
}
