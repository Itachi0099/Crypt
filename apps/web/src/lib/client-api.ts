export async function apiRequest<T>(
  url: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal
): Promise<T> {
  const response = await fetch(url, {
    method,
    signal,
    cache: "no-store",
    ...(body !== undefined && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message ?? "The request failed. Try again.");
  }
  return response.json() as Promise<T>;
}

export function describeError(error: unknown) {
  return error instanceof Error ? error.message : "The request failed. Try again.";
}
