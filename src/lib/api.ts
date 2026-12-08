export async function postJson<T>(
  url: string,
  body: unknown,
  timeoutMs = 45000
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const rawText = await res.text();
    let parsed: Record<string, unknown> | null = null;
    if (rawText) {
      try {
        parsed = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        parsed = null;
      }
    }

    if (!res.ok) {
      const serverMsg =
        parsed && typeof parsed.error === 'string'
          ? parsed.error
          : `Request failed (HTTP ${res.status}). Please try again.`;
      throw new Error(serverMsg);
    }

    if (!parsed) {
      throw new Error('Received an unexpected response format from the server.');
    }

    return parsed as T;
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('The request timed out. Please try again with a shorter snippet.');
    }
    if (err instanceof TypeError && err.message.toLowerCase().includes('fetch')) {
      throw new Error('Network error: unable to reach the server. Check your connection.');
    }
    throw err instanceof Error ? err : new Error('An unexpected error occurred.');
  } finally {
    clearTimeout(timer);
  }
}
