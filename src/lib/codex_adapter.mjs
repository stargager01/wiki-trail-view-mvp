import { spawn } from "node:child_process";
import { writeFile, mkdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

const DEFAULT_CODEX_JS_FALLBACK = join(
  process.env.APPDATA ?? "",
  "npm",
  "node_modules",
  "@openai",
  "codex",
  "bin",
  "codex.js",
);

const DEFAULT_CODEX_JS =
  process.env.CODEX_JS ?? DEFAULT_CODEX_JS_FALLBACK;

export async function runCodexStructuredJob({
  cwd,
  prompt,
  schema,
  resultPath,
  timeoutMs = 180000,
}) {
  const workdir = resolve(cwd);
  const schemaPath = resolve(join(workdir, ".tmp", `schema-${Date.now()}.json`));
  await mkdir(dirname(schemaPath), { recursive: true });
  await writeFile(schemaPath, JSON.stringify(schema, null, 2), "utf8");

  const args = [
    DEFAULT_CODEX_JS,
    "exec",
    "--json",
    "--ephemeral",
    "--skip-git-repo-check",
    "--output-schema",
    schemaPath,
    "-",
  ];

  const child = spawn(process.execPath, args, {
    cwd: workdir,
    shell: false,
    windowsHide: true,
    stdio: ["pipe", "pipe", "pipe"],
  });

  const events = [];
  let stderr = "";
  let timedOut = false;
  const killTimer = setTimeout(() => {
    timedOut = true;
    child.kill("SIGTERM");
  }, timeoutMs);

  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    for (const line of chunk.split(/\r?\n/)) {
      if (!line.trim()) continue;
      try {
        events.push(JSON.parse(line));
      } catch {
        // Ignore non-JSON fragments.
      }
    }
  });
  child.stderr.on("data", (chunk) => {
    stderr += chunk;
  });

  child.stdin.setDefaultEncoding("utf8");
  child.stdin.end(prompt);

  const exitCode = await new Promise((resolveExit) => {
    child.on("close", resolveExit);
  });
  clearTimeout(killTimer);

  const finalMessage = [...events]
    .reverse()
    .find(
      (event) =>
        event.type === "item.completed" &&
        event.item?.type === "agent_message" &&
        typeof event.item.text === "string",
    )?.item?.text;

  let parsed = null;
  try {
    parsed = finalMessage ? JSON.parse(finalMessage) : null;
  } catch {
    parsed = null;
  }

  const normalized = {
    ok:
      exitCode === 0 &&
      events.some((event) => event.type === "turn.completed") &&
      !events.some((event) => event.type === "turn.failed" || event.type === "error") &&
      parsed !== null,
    exitCode,
    timedOut,
    threadId:
      events.find((event) => event.type === "thread.started")?.thread_id ?? null,
    result: parsed,
    stderr: stderr.trim() || null,
    eventTypes: events.map((event) => event.type),
  };

  if (resultPath) {
    const absolute = resolve(resultPath);
    await mkdir(dirname(absolute), { recursive: true });
    await writeFile(absolute, JSON.stringify(normalized, null, 2), "utf8");
  }

  return normalized;
}

export function buildNodeSummaryPrompt(node, contribution, recentEdits) {
  return `Generate a concise place summary for a community-maintained trail panorama node.

Node:
${JSON.stringify(node, null, 2)}

Representative contribution:
${JSON.stringify(contribution, null, 2)}

Recent edits:
${JSON.stringify(recentEdits, null, 2)}

Return only JSON matching the schema.`;
}
