import path from 'node:path';
import { fileTypeFromBuffer } from 'file-type';
import sharp from 'sharp';
import { CustomError } from '@/services/core/CustomResponse.js';

export const MEDIA_VAULT_KINDS = Object.freeze({
  IMAGE: 'IMAGE',
  DOCUMENT: 'DOCUMENT',
});

export const MEDIA_VAULT_LIMITS = Object.freeze({
  IMAGE_BYTES: 2 * 1024 * 1024,
  DOCUMENT_BYTES: 5 * 1024 * 1024,
  MAX_IMAGE_PIXELS: 24_000_000,
  MAX_IMAGE_EDGE: 1600,
  MAX_ACTIVE_IMAGE_JOBS: 2,
  MAX_QUEUED_IMAGE_JOBS: 8,
});

const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const DOCUMENT_TYPES = new Map([
  ['application/pdf', { extension: 'pdf', label: 'PDF' }],
  [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    { extension: 'docx', label: 'DOCX' },
  ],
  [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    { extension: 'xlsx', label: 'XLSX' },
  ],
  [
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    { extension: 'pptx', label: 'PPTX' },
  ],
]);

export const MEDIA_VAULT_ACCEPTED_MIME_TYPES = Object.freeze([
  ...IMAGE_MIME_TYPES,
  ...DOCUMENT_TYPES.keys(),
]);

let activeImageJobs = 0;
const imageWaiters = [];

const withImageJob = async (operation) => {
  if (activeImageJobs >= MEDIA_VAULT_LIMITS.MAX_ACTIVE_IMAGE_JOBS) {
    if (imageWaiters.length >= MEDIA_VAULT_LIMITS.MAX_QUEUED_IMAGE_JOBS) {
      throw new CustomError('Image processing is busy; retry shortly', 503);
    }
    await new Promise((resolve) => imageWaiters.push(resolve));
  }
  activeImageJobs += 1;
  try {
    return await operation();
  } finally {
    activeImageJobs -= 1;
    imageWaiters.shift()?.();
  }
};

const safeOriginalName = (value, fallback) => {
  const basename = path.basename(String(value ?? fallback)).replaceAll(/[\u0000-\u001f\u007f]/g, '');
  return basename.trim().slice(0, 160) || fallback;
};

const assertSize = (file, maximum, label) => {
  if (!file?.buffer || file.size < 1) {
    throw new CustomError(`Choose a non-empty ${label.toLowerCase()}`, 415);
  }
  if (file.size > maximum) {
    throw new CustomError(
      `${label}s must be ${maximum / (1024 * 1024)} MB or smaller`,
      413,
    );
  }
};

const prepareImage = async (file) => {
  assertSize(file, MEDIA_VAULT_LIMITS.IMAGE_BYTES, 'Media Vault image');
  if (!IMAGE_MIME_TYPES.has(file.mimetype)) {
    throw new CustomError('Upload a JPEG, PNG, or WebP image', 415);
  }
  try {
    const processed = await withImageJob(() =>
      sharp(file.buffer, {
        limitInputPixels: MEDIA_VAULT_LIMITS.MAX_IMAGE_PIXELS,
        sequentialRead: true,
      })
        .rotate()
        .resize({
          width: MEDIA_VAULT_LIMITS.MAX_IMAGE_EDGE,
          height: MEDIA_VAULT_LIMITS.MAX_IMAGE_EDGE,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: 80, effort: 4 })
        .toBuffer({ resolveWithObject: true }),
    );
    return {
      kind: MEDIA_VAULT_KINDS.IMAGE,
      buffer: processed.data,
      mimeType: 'image/webp',
      extension: 'webp',
      originalName: safeOriginalName(file.originalname, 'Vault image'),
      width: processed.info.width,
      height: processed.info.height,
      cacheControl: 'public, max-age=31536000, immutable',
      contentDisposition: 'inline',
    };
  } catch (error) {
    if (error instanceof CustomError) throw error;
    throw new CustomError('The uploaded Media Vault image is invalid', 415);
  }
};

const prepareDocument = async (file) => {
  assertSize(file, MEDIA_VAULT_LIMITS.DOCUMENT_BYTES, 'Media Vault document');
  const detected = await fileTypeFromBuffer(file.buffer);
  const supported = detected ? DOCUMENT_TYPES.get(detected.mime) : null;
  if (!supported || detected.mime !== file.mimetype) {
    throw new CustomError('Upload a PDF, DOCX, XLSX, or PPTX document', 415);
  }
  const originalName = safeOriginalName(file.originalname, `Vault document.${supported.extension}`);
  return {
    kind: MEDIA_VAULT_KINDS.DOCUMENT,
    buffer: file.buffer,
    mimeType: detected.mime,
    extension: supported.extension,
    originalName,
    width: null,
    height: null,
    cacheControl: 'private, max-age=86400',
    contentDisposition: `attachment; filename="${originalName.replaceAll('"', '')}"`,
  };
};

export const prepareMediaVaultUpload = async (file) => {
  if (IMAGE_MIME_TYPES.has(file?.mimetype)) return prepareImage(file);
  if (DOCUMENT_TYPES.has(file?.mimetype)) return prepareDocument(file);
  throw new CustomError(
    'Media Vault accepts images and PDF, DOCX, XLSX, or PPTX documents; video is not supported',
    415,
  );
};

export const mediaVaultKindForMimeType = (mimeType) =>
  IMAGE_MIME_TYPES.has(mimeType)
    ? MEDIA_VAULT_KINDS.IMAGE
    : DOCUMENT_TYPES.has(mimeType)
      ? MEDIA_VAULT_KINDS.DOCUMENT
      : null;
