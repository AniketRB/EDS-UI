import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import {
  MEDIA_VAULT_LIMITS,
  prepareMediaVaultUpload,
} from '@/domain/media/mediaVaultPolicy.js';

test('Media Vault images are bounded, normalized, and dimension-limited', async () => {
  const input = await sharp({
    create: {
      width: 2000,
      height: 1000,
      channels: 3,
      background: '#336699',
    },
  })
    .png()
    .toBuffer();
  const result = await prepareMediaVaultUpload({
    buffer: input,
    size: input.length,
    mimetype: 'image/png',
    originalname: 'sample.png',
  });
  assert.equal(result.kind, 'IMAGE');
  assert.equal(result.mimeType, 'image/webp');
  assert.equal(result.width, MEDIA_VAULT_LIMITS.MAX_IMAGE_EDGE);
  assert.equal(result.height, 800);
  assert.match(result.cacheControl, /immutable/);
});
test('Media Vault accepts genuine PDFs but rejects MIME spoofing and video', async () => {
  const pdf = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF');
  const document = await prepareMediaVaultUpload({
    buffer: pdf,
    size: pdf.length,
    mimetype: 'application/pdf',
    originalname: 'evidence.pdf',
  });
  assert.equal(document.kind, 'DOCUMENT');
  assert.equal(document.extension, 'pdf');
  assert.equal(document.width, null);

  await assert.rejects(
    prepareMediaVaultUpload({
      buffer: Buffer.from('not a pdf'),
      size: 9,
      mimetype: 'application/pdf',
      originalname: 'spoofed.pdf',
    }),
    /PDF, DOCX, XLSX, or PPTX/,
  );
  await assert.rejects(
    prepareMediaVaultUpload({
      buffer: Buffer.from('video'),
      size: 5,
      mimetype: 'video/mp4',
      originalname: 'clip.mp4',
    }),
    /video is not supported/,
  );
});

test('Media Vault enforces separate image and document byte ceilings', async () => {
  await assert.rejects(
    prepareMediaVaultUpload({
      buffer: Buffer.alloc(MEDIA_VAULT_LIMITS.IMAGE_BYTES + 1),
      size: MEDIA_VAULT_LIMITS.IMAGE_BYTES + 1,
      mimetype: 'image/png',
      originalname: 'large.png',
    }),
    (error) => error.statusCode === 413 && /2 MB/.test(error.message),
  );
  await assert.rejects(
    prepareMediaVaultUpload({
      buffer: Buffer.alloc(MEDIA_VAULT_LIMITS.DOCUMENT_BYTES + 1),
      size: MEDIA_VAULT_LIMITS.DOCUMENT_BYTES + 1,
      mimetype: 'application/pdf',
      originalname: 'large.pdf',
    }),
    (error) => error.statusCode === 413 && /5 MB/.test(error.message),
  );
});
