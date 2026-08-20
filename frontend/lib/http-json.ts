import { apiUrl } from "./api-config"

/**
 * A JSON POST whose failures say what went wrong.
 *
 * Calling `response.json()` without looking at the status parses the error page
 * as though it were the answer. A dropped connection between the dev proxy and
 * the backend produces the body "Internal Server Error", so the student is
 * shown `Unexpected token 'I', "Internal S"... is not valid JSON` - a message
 * about the first letter of an error page, which tells nobody anything.
 */
export class HttpJsonError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly bodyPreview: string
  ) {
    super(message)
    this.name = "HttpJsonError"
  }
}

export interface PostJsonOptions {
  /**
   * Extra attempts after a transient failure. Safe only where the request is a
   * pure read: recognising handwriting and evaluating an expression change
   * nothing, so repeating them is free. Saving a correction does not qualify.
   */
  retries?: number
  signal?: AbortSignal
}

/** A dropped socket or a 5xx is worth one more try. A 4xx or an abort is not. */
const isWorthRetrying = (error: unknown): boolean => {
  if (error instanceof HttpJsonError) return error.status >= 500
  if (error instanceof Error && error.name === "AbortError") return false

  // fetch reports a connection that never completed as a bare TypeError.
  return error instanceof TypeError
}

const describeStatus = (status: number, statusText: string) =>
  statusText ? `${status} ${statusText}` : String(status)

const attempt = async <T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> => {
  const response = await fetch(apiUrl(path), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify(body)
  })

  // Read as text first. An error page is not JSON, and parsing it directly is
  // what turns a clear server failure into a mystery about tokens.
  const text = await response.text()

  if (!response.ok) {
    throw new HttpJsonError(
      `${path} failed with ${describeStatus(response.status, response.statusText)}`,
      response.status,
      text.slice(0, 200)
    )
  }

  try {
    return JSON.parse(text) as T
  } catch {
    throw new HttpJsonError(
      `${path} returned a non-JSON body`,
      response.status,
      text.slice(0, 200)
    )
  }
}

export async function postJson<T>(
  path: string,
  body: unknown,
  { retries = 0, signal }: PostJsonOptions = {}
): Promise<T> {
  let lastError: unknown

  for (let remaining = retries; ; remaining -= 1) {
    try {
      return await attempt<T>(path, body, signal)
    } catch (error) {
      lastError = error
      if (remaining <= 0 || !isWorthRetrying(error)) break
    }
  }

  throw lastError
}
