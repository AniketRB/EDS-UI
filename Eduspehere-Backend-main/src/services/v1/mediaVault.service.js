import crypto from 'node:crypto';
import { prisma } from '@/config/app.config.js';
import {
  mediaVaultKindForMimeType,
  prepareMediaVaultUpload,
} from '@/domain/media/mediaVaultPolicy.js';
import { AwsS3Service } from '@/services/core/AwsS3.service.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const TENANT_KINDS = new Set(['STUDENT', 'TEACHER', 'PRINCIPAL', 'SCHOOL_ADMIN']);

const identityFor = (actor) => ({
  userId: actor?.id ?? actor?.userId,
  schoolId: actor?.schoolId,
  kind: actor?.kind ?? actor?.userType,
  permissions: actor?.permissions ?? [],
});

const assertMediaIdentity = (actor) => {
  const identity = identityFor(actor);
  if (
    !identity.userId ||
    !identity.schoolId ||
    !TENANT_KINDS.has(identity.kind) ||
    !identity.permissions.includes('media:manage-own')
  ) {
    throw new CustomError('Media Vault access is required', 403);
  }
  return identity;
};

const pagination = ({ page, limit, total, count }) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
  hasNext: (page - 1) * limit + count < total,
  hasPrevious: page > 1,
});

const toMediaItem = (libraryItem) => ({
  id: libraryItem.asset.id,
  url: libraryItem.asset.url,
  label: libraryItem.label,
  kind: libraryItem.asset.kind,
  originalName: libraryItem.asset.originalName,
  mimeType: libraryItem.asset.mimeType,
  byteSize: libraryItem.asset.byteSize,
  width: libraryItem.asset.width,
  height: libraryItem.asset.height,
  createdAt: libraryItem.createdAt,
});

const mediaItemSelect = {
  label: true,
  createdAt: true,
  asset: {
    select: {
      id: true,
      url: true,
      kind: true,
      originalName: true,
      mimeType: true,
      byteSize: true,
      width: true,
      height: true,
    },
  },
};

export class MediaVaultService {
  static async list(query, actor) {
    const identity = assertMediaIdentity(actor);
    const where = {
      schoolId: identity.schoolId,
      userId: identity.userId,
      ...(query.kind ? { asset: { kind: query.kind } } : {}),
    };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await prisma.$transaction([
      prisma.mediaLibraryItem.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: query.limit,
        select: mediaItemSelect,
      }),
      prisma.mediaLibraryItem.count({ where }),
    ]);
    return {
      items: items.map(toMediaItem),
      pagination: pagination({
        page: query.page,
        limit: query.limit,
        total,
        count: items.length,
      }),
    };
  }

  static async upload(file, actor) {
    const identity = assertMediaIdentity(actor);
    const processed = await prepareMediaVaultUpload(file);

    const checksum = crypto.createHash('sha256').update(processed.buffer).digest('hex');
    let asset = await prisma.mediaAsset.findUnique({
      where: { schoolId_checksum: { schoolId: identity.schoolId, checksum } },
    });
    const reused = Boolean(asset);
    if (!asset) {
      const key = `media-vault/${identity.schoolId}/${checksum}.${processed.extension}`;
      const url = await AwsS3Service.uploadBufferAtKey(
        processed.buffer,
        processed.mimeType,
        key,
        {
          cacheControl: processed.cacheControl,
          contentDisposition: processed.contentDisposition,
        },
      );
      asset = await prisma.mediaAsset.upsert({
        where: { schoolId_checksum: { schoolId: identity.schoolId, checksum } },
        update: {},
        create: {
          schoolId: identity.schoolId,
          checksum,
          url,
          kind: processed.kind,
          originalName: processed.originalName,
          mimeType: processed.mimeType,
          byteSize: processed.buffer.length,
          width: processed.width,
          height: processed.height,
        },
      });
    }

    const libraryItem = await prisma.mediaLibraryItem.upsert({
      where: { userId_assetId: { userId: identity.userId, assetId: asset.id } },
      update: {},
      create: {
        schoolId: identity.schoolId,
        userId: identity.userId,
        assetId: asset.id,
        label: processed.originalName,
      },
      select: mediaItemSelect,
    });

    await prisma.auditLog.create({
      data: {
        schoolId: identity.schoolId,
        actorUserId: identity.userId,
        action: 'CREATE',
        entityType: 'MediaAsset',
        entityId: asset.id,
        after: {
          id: asset.id,
          reused,
          kind: asset.kind ?? mediaVaultKindForMimeType(asset.mimeType),
          mimeType: asset.mimeType,
          byteSize: asset.byteSize,
          width: asset.width,
          height: asset.height,
        },
        metadata: { source: 'media-vault' },
      },
    });
    return { item: toMediaItem(libraryItem), reused };
  }
}
