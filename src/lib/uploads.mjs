import { createWriteStream } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { extname, join, resolve } from "node:path";
import Busboy from "busboy";
import sharp from "sharp";

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
]);

export const UPLOADS_DIR = resolve("runtime", "uploads");

function toNumberOrNull(value) {
  if (value === undefined || value === null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function ensureUploadsDir() {
  await mkdir(UPLOADS_DIR, { recursive: true });
}

export async function parseContributionMultipart(request) {
  await ensureUploadsDir();

  return new Promise((resolveResult, rejectResult) => {
    const fields = {};
    let fileInfo = null;
    let settled = false;
    let fileProcessingPromise = Promise.resolve();

    const fail = async (error, cleanupDir) => {
      if (settled) return;
      settled = true;
      if (cleanupDir) {
        await rm(cleanupDir, { recursive: true, force: true }).catch(() => {});
      }
      rejectResult(error);
    };

    const busboy = Busboy({
      headers: request.headers,
      limits: {
        files: 1,
        fileSize: MAX_FILE_SIZE_BYTES,
      },
    });

    busboy.on("field", (name, value) => {
      fields[name] = value;
    });

    busboy.on("file", (name, file, info) => {
      if (name !== "image") {
        file.resume();
        return;
      }

      const extension = ALLOWED_MIME_TYPES.get(info.mimeType);
      if (!extension) {
        file.resume();
        void fail(new Error("Only JPEG, PNG, and WEBP images are supported."));
        return;
      }

      const uploadId = `contrib-${randomUUID()}`;
      const contributionDir = join(UPLOADS_DIR, uploadId);
      const originalPath = join(contributionDir, `original${extension}`);
      const thumbnailPath = join(contributionDir, "thumbnail.webp");
      let thumbnailWarning = null;
      let truncated = false;

      file.on("limit", () => {
        truncated = true;
      });

      fileProcessingPromise = (async () => {
        await mkdir(contributionDir, { recursive: true });
        await new Promise((resolveWrite, rejectWrite) => {
          const writeStream = createWriteStream(originalPath);
          file.pipe(writeStream);

          writeStream.on("error", rejectWrite);
          writeStream.on("finish", resolveWrite);
        });

        if (truncated) {
          throw new Error("Uploaded file exceeds 25MB limit.");
        }

        try {
          await sharp(originalPath, { failOn: "none" })
            .rotate()
            .resize(480, 320, { fit: "inside", withoutEnlargement: true })
            .webp({ quality: 82 })
            .toFile(thumbnailPath);
        } catch (error) {
          thumbnailWarning =
            error instanceof Error ? error.message : String(error);
        }

        fileInfo = {
          uploadId,
          originalPath,
          thumbnailPath,
          imagePath: `/uploads/${uploadId}/original${extension}`,
          thumbnailUrl: thumbnailWarning
            ? null
            : `/uploads/${uploadId}/thumbnail.webp`,
          mimeType: info.mimeType,
          filename: info.filename,
          thumbnailWarning,
        };
      })().catch((error) => {
        void fail(error, contributionDir);
      });
    });

    busboy.on("error", (error) => {
      void fail(error);
    });

    busboy.on("finish", async () => {
      if (settled) return;
      await fileProcessingPromise;
      if (settled) return;
      if (!fileInfo) {
        await fail(new Error("Image file is required."));
        return;
      }

      const placeNodeId = typeof fields.placeNodeId === "string" ? fields.placeNodeId : null;
      const captureType =
        typeof fields.captureType === "string" && fields.captureType.trim()
          ? fields.captureType.trim()
          : "upload";
      const lat = toNumberOrNull(fields.lat);
      const lng = toNumberOrNull(fields.lng);
      const heading = toNumberOrNull(fields.heading);
      const pitch = toNumberOrNull(fields.pitch);
      const qualityScore = toNumberOrNull(fields.qualityScore) ?? 0;
      const qualityTags =
        typeof fields.qualityTags === "string" && fields.qualityTags.trim()
          ? fields.qualityTags
              .split(",")
              .map((tag) => tag.trim())
              .filter(Boolean)
          : [];

      if (!placeNodeId || lat === null || lng === null) {
        await fail(
          new Error("placeNodeId, lat, and lng are required multipart fields."),
          join(UPLOADS_DIR, fileInfo.uploadId),
        );
        return;
      }

      settled = true;
      resolveResult({
        id: fileInfo.uploadId,
        placeNodeId,
        captureType,
        imagePath: fileInfo.imagePath,
        thumbnailPath: fileInfo.thumbnailUrl,
        lat,
        lng,
        heading,
        pitch,
        qualityScore,
        qualityTags,
        deviceMeta: {
          filename: fileInfo.filename,
          mimeType: fileInfo.mimeType,
          source: "multipart-upload",
          thumbnailWarning: fileInfo.thumbnailWarning,
        },
      });
    });

    request.pipe(busboy);
  });
}
