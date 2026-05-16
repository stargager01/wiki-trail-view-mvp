import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";
import { ALLOWED_FILE_DIRECTORIES } from "./constants.mjs";

function normalizeVirtualDir(dir) {
  return dir.replace(/\\/g, "/");
}

export function createFileGuard({ projectRoot }) {
  const root = resolve(projectRoot);
  const previouslyRead = new Set();

  function toAbsolutePath(filePath) {
    if (typeof filePath !== "string" || !filePath.trim()) {
      throw new Error("filePath must be a non-empty string.");
    }
    const sanitized = filePath.replace(/\\/g, "/");
    const normalized = sanitized.startsWith("/") ? sanitized.slice(1) : sanitized;
    const absolutePath = resolve(root, normalized);
    const relativePath = `/${relative(root, absolutePath).replace(/\\/g, "/")}`;
    return { absolutePath, relativePath };
  }

  function assertAllowedPath(filePath) {
    const { absolutePath, relativePath } = toAbsolutePath(filePath);
    const isAllowed = ALLOWED_FILE_DIRECTORIES.some((dir) =>
      normalizeVirtualDir(relativePath).startsWith(normalizeVirtualDir(dir)),
    );
    if (!isAllowed) {
      throw new Error(`Path is outside allowed directories: ${relativePath}`);
    }
    return { absolutePath, relativePath };
  }

  async function readAllowedFile(filePath) {
    const { absolutePath, relativePath } = assertAllowedPath(filePath);
    const content = await readFile(absolutePath, "utf8");
    previouslyRead.add(relativePath);
    return {
      filePath: relativePath,
      content,
    };
  }

  async function writeAllowedFile(filePath, content, mode = "overwrite") {
    if (mode !== "overwrite") {
      throw new Error('Only mode "overwrite" is allowed.');
    }
    if (typeof content !== "string") {
      throw new Error("content must be a string.");
    }

    const { absolutePath, relativePath } = assertAllowedPath(filePath);
    const fileInfo = await stat(absolutePath).catch(() => null);
    if (fileInfo?.isFile() && !previouslyRead.has(relativePath)) {
      throw new Error(`Existing files must be read before write: ${relativePath}`);
    }

    await mkdir(dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, content, "utf8");
    previouslyRead.add(relativePath);

    return {
      filePath: relativePath,
      mode: "overwrite",
      bytesWritten: Buffer.byteLength(content, "utf8"),
    };
  }

  return {
    readAllowedFile,
    writeAllowedFile,
  };
}
