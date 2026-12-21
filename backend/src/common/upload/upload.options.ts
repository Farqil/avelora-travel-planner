import { BadRequestException, Logger } from '@nestjs/common';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { diskStorage } from 'multer';

/** Allowed file types for each kind of upload, by MIME type and extension. */
export const IMAGE_TYPES: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

export const RECEIPT_TYPES: Record<string, string[]> = {
  ...IMAGE_TYPES,
  'application/pdf': ['.pdf'],
};

export const MB = 1024 * 1024;

/**
 * Builds multer options for one upload endpoint.
 * - Files are saved to <UPLOAD_DIR>/<folder>/<random uuid>.<ext> so names can't collide or be guessed.
 * - Wrong type -> 400 Bad Request (fileFilter).
 * - Too big    -> 413 Payload Too Large (Nest turns multer's LIMIT_FILE_SIZE into that).
 */
export function uploadOptions(
  folder: string,
  allowed: Record<string, string[]>,
  maxBytes: number,
): MulterOptions {
  return {
    storage: diskStorage({
      destination: (_req, _file, cb) => {
        const dir = join(resolve(process.env.UPLOAD_DIR ?? 'uploads'), folder);
        mkdirSync(dir, { recursive: true });
        cb(null, dir);
      },
      filename: (_req, file, cb) => {
        cb(null, `${randomUUID()}${extname(file.originalname).toLowerCase()}`);
      },
    }),
    limits: { fileSize: maxBytes, files: 1 },
    fileFilter: (_req, file, cb) => {
      const extensions = allowed[file.mimetype];
      const ext = extname(file.originalname).toLowerCase();
      if (!extensions || !extensions.includes(ext)) {
        const list = Object.values(allowed).flat().join(', ');
        return cb(new BadRequestException(`File type not allowed. Use: ${list}`), false);
      }
      cb(null, true);
    },
  };
}

/** The public URL path for a stored file, e.g. "/uploads/avatars/<uuid>.png". */
export function publicPath(folder: string, file: Express.Multer.File): string {
  return `/uploads/${folder}/${file.filename}`;
}

/** Removes a file stored earlier (e.g. an old cover or receipt). A missing file is not an error. */
export async function deleteUpload(url: string | null): Promise<void> {
  if (!url?.startsWith('/uploads/')) return;
  const path = join(resolve(process.env.UPLOAD_DIR ?? 'uploads'), url.slice('/uploads/'.length));
  try {
    await rm(path, { force: true });
  } catch (error) {
    new Logger('Uploads').warn(`Could not delete ${path}: ${String(error)}`);
  }
}
