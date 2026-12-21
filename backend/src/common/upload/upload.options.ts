import { BadRequestException, Logger } from '@nestjs/common';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { diskStorage } from 'multer';

// allowed files per upload kind: mime type -> extensions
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

/** the folder every upload lives in */
const uploadRoot = () => resolve(process.env.UPLOAD_DIR ?? 'uploads');

/** multer options: random file names, wrong type -> 400, too big -> 413 */
export function uploadOptions(
  folder: string,
  allowed: Record<string, string[]>,
  maxBytes: number,
): MulterOptions {
  return {
    storage: diskStorage({
      destination: (_req, _file, cb) => {
        const dir = join(uploadRoot(), folder);
        mkdirSync(dir, { recursive: true });
        cb(null, dir);
      },
      filename: (_req, file, cb) => {
        cb(null, `${randomUUID()}${extname(file.originalname).toLowerCase()}`);
      },
    }),
    limits: { fileSize: maxBytes, files: 1 },
    // both the mime type and the extension must match the allowed list
    fileFilter: (_req, file, cb) => {
      const extensions = allowed[file.mimetype];
      const ext = extname(file.originalname).toLowerCase();
      if (!extensions || !extensions.includes(ext)) {
        const list = Object.values(allowed).flat().join(', ');
        return cb(
          new BadRequestException(`File type not allowed. Use: ${list}`),
          false,
        );
      }
      cb(null, true);
    },
  };
}

/** public url of a stored file, e.g. "/uploads/avatars/<uuid>.png" */
export function publicPath(folder: string, file: Express.Multer.File): string {
  return `/uploads/${folder}/${file.filename}`;
}

/** removes a stored file; a missing file is fine, a path outside uploads is ignored */
export async function deleteUpload(url: string | null): Promise<void> {
  if (!url?.startsWith('/uploads/')) return;
  const root = uploadRoot();
  const path = resolve(root, url.slice('/uploads/'.length));
  // never delete outside the upload folder, even with "../" in the url
  if (!path.startsWith(root + sep)) return;
  try {
    await rm(path, { force: true });
  } catch (error) {
    new Logger('Uploads').warn(`Could not delete ${path}: ${String(error)}`);
  }
}
