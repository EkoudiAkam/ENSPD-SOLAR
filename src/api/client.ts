const defaultBaseUrl = 'http://localhost:5000'

export const apiBaseUrl =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? defaultBaseUrl

type Json = Record<string, unknown>

export class ApiError extends Error {
  status: number
  payload?: unknown

  constructor(message: string, status: number, payload?: unknown) {
    super(message)
    this.status = status
    this.payload = payload
  }
}

export async function apiFetch<TResponse>(
  path: string,
  options?: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
    body?: Json
    headers?: Record<string, string>
  },
): Promise<TResponse> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: options?.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    credentials: 'include',
    body: options?.body ? JSON.stringify(options.body) : undefined,
  })

  const contentType = response.headers.get('content-type') ?? ''
  const isJson = contentType.includes('application/json')
  const payload = isJson ? await response.json().catch(() => null) : await response.text()

  if (!response.ok) {
    const message =
      typeof payload === 'object' && payload && 'erreur' in payload
        ? String((payload as { erreur?: unknown }).erreur)
        : `Erreur API (${response.status})`
    throw new ApiError(message, response.status, payload)
  }

  return payload as TResponse
}

export async function apiFetchBlob(path: string): Promise<Blob> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: 'GET',
    credentials: 'include',
  })

  if (!response.ok) {
    throw new ApiError(`Erreur API (${response.status})`, response.status)
  }

  return response.blob()
}

