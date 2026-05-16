const DEFAULT_BASE_URL = "https://integrate.api.nvidia.com/v1";

export async function runOpenAiCompatibleChat({
  model,
  apiKey,
  baseUrl = DEFAULT_BASE_URL,
  system,
  prompt,
  maxOutputTokens = 600,
  temperature = 0.2,
  timeoutMs = 45000,
}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = Date.now();

  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature,
        max_tokens: maxOutputTokens,
        messages: [
          { role: "system", content: system },
          { role: "user", content: prompt },
        ],
      }),
      signal: controller.signal,
    });

    const text = await response.text();
    let payload = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = null;
    }

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        raw: payload ?? text,
        latencyMs: Date.now() - startedAt,
        error: payload?.error?.message ?? `LLM provider request failed with ${response.status}`,
      };
    }

    const message =
      payload?.choices?.[0]?.message?.content ??
      payload?.choices?.[0]?.text ??
      null;

    return {
      ok: true,
      status: response.status,
      raw: payload,
      text: typeof message === "string" ? message : JSON.stringify(message),
      usage: payload?.usage ?? null,
      latencyMs: Date.now() - startedAt,
    };
  } catch (error) {
    return {
      ok: false,
      status: null,
      raw: null,
      latencyMs: Date.now() - startedAt,
      error:
        error instanceof Error && error.name === "AbortError"
          ? `LLM request timed out after ${timeoutMs}ms`
          : error instanceof Error
            ? error.message
            : String(error),
    };
  } finally {
    clearTimeout(timer);
  }
}
