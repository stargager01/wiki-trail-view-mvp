import { runOpenAiCompatibleChat } from "./providers/openai_compatible.mjs";

const DEFAULT_PROVIDER = process.env.LLM_PROVIDER ?? "openai_compatible";
const DEFAULT_MODEL = process.env.LLM_MODEL ?? "google/gemma-4-31b-it";
const DEFAULT_BASE_URL =
  process.env.LLM_BASE_URL ?? "https://integrate.api.nvidia.com/v1";
const DEFAULT_TIMEOUT_MS = Number.parseInt(process.env.LLM_TIMEOUT_MS ?? "45000", 10);

function extractJsonObject(text) {
  if (!text || typeof text !== "string") return null;
  const trimmed = text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "");
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      const candidate = trimmed.slice(start, end + 1);
      try {
        return JSON.parse(candidate);
      } catch {
        const repaired = candidate
          .replace(/([{,]\s*)"([^"]+):\s*\[/g, '$1"$2": [')
          .replace(/([{,]\s*)(suggested_tags|remove_tags|reason)\s*:/g, '$1"$2":');
        try {
          return JSON.parse(repaired);
        } catch {
          return null;
        }
      }
    }
    return null;
  }
}

function validatePrimitive(schemaType, value) {
  switch (schemaType) {
    case "string":
      return typeof value === "string";
    case "number":
      return typeof value === "number" && Number.isFinite(value);
    case "boolean":
      return typeof value === "boolean";
    case "array":
      return Array.isArray(value);
    case "object":
      return typeof value === "object" && value !== null && !Array.isArray(value);
    default:
      return true;
  }
}

function validateAgainstSchema(schema, value) {
  if (!schema || typeof schema !== "object") return { ok: true, errors: [] };
  const errors = [];

  if (schema.type && !validatePrimitive(schema.type, value)) {
    errors.push(`Expected root type ${schema.type}`);
    return { ok: false, errors };
  }

  if (schema.type === "object" && schema.properties) {
    for (const requiredKey of schema.required ?? []) {
      if (!(requiredKey in value)) {
        errors.push(`Missing required key: ${requiredKey}`);
      }
    }
    for (const [key, propertySchema] of Object.entries(schema.properties)) {
      if (!(key in value)) continue;
      if (propertySchema?.type === "array") {
        if (!Array.isArray(value[key])) {
          errors.push(`Key ${key} must be array`);
        } else if (propertySchema.items?.type) {
          const invalid = value[key].find(
            (item) => !validatePrimitive(propertySchema.items.type, item),
          );
          if (invalid !== undefined) {
            errors.push(`Key ${key} contains invalid item type`);
          }
        }
        continue;
      }
      if (propertySchema?.type && !validatePrimitive(propertySchema.type, value[key])) {
        errors.push(`Key ${key} must be ${propertySchema.type}`);
      }
    }
  }

  return { ok: errors.length === 0, errors };
}

export async function runStructuredLlmJob({
  system,
  prompt,
  schema,
  maxOutputTokens = 600,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  metadata = {},
}) {
  const provider = DEFAULT_PROVIDER;
  const model = process.env.LLM_MODEL ?? DEFAULT_MODEL;
  const apiKey = process.env.LLM_API_KEY ?? "";

  if (!apiKey) {
    return {
      ok: false,
      provider,
      model,
      output: null,
      rawText: null,
      usage: null,
      latencyMs: 0,
      error: "LLM_API_KEY is not configured.",
      metadata,
    };
  }

  let providerResult;
  switch (provider) {
    case "openai_compatible":
    case "nvidia":
      providerResult = await runOpenAiCompatibleChat({
        model,
        apiKey,
        baseUrl: DEFAULT_BASE_URL,
        system,
        prompt,
        maxOutputTokens,
        timeoutMs,
      });
      break;
    default:
      return {
        ok: false,
        provider,
        model,
        output: null,
        rawText: null,
        usage: null,
        latencyMs: 0,
        error: `Unsupported LLM provider: ${provider}`,
        metadata,
      };
  }

  if (!providerResult.ok) {
    return {
      ok: false,
      provider,
      model,
      output: null,
      rawText: null,
      usage: providerResult.usage ?? null,
      latencyMs: providerResult.latencyMs,
      error: providerResult.error,
      raw: providerResult.raw ?? null,
      metadata,
    };
  }

  const parsed = extractJsonObject(providerResult.text);
  if (!parsed) {
    return {
      ok: false,
      provider,
      model,
      output: null,
      rawText: providerResult.text,
      usage: providerResult.usage ?? null,
      latencyMs: providerResult.latencyMs,
      error: "LLM returned non-JSON output.",
      raw: providerResult.raw ?? null,
      metadata,
    };
  }

  const validation = validateAgainstSchema(schema, parsed);
  if (!validation.ok) {
    return {
      ok: false,
      provider,
      model,
      output: parsed,
      rawText: providerResult.text,
      usage: providerResult.usage ?? null,
      latencyMs: providerResult.latencyMs,
      error: `Structured output validation failed: ${validation.errors.join("; ")}`,
      raw: providerResult.raw ?? null,
      metadata,
    };
  }

  return {
    ok: true,
    provider,
    model,
    output: parsed,
    rawText: providerResult.text,
    usage: providerResult.usage ?? null,
    latencyMs: providerResult.latencyMs,
    error: null,
    raw: providerResult.raw ?? null,
    metadata,
  };
}
