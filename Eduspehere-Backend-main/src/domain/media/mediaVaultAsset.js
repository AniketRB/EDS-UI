import { CustomError } from '@/services/core/CustomResponse.js';

export const mediaAssetSelect = Object.freeze({
  id: true,
  url: true,
  kind: true,
  originalName: true,
  mimeType: true,
  byteSize: true,
  width: true,
  height: true,
});

export const resolveOwnedMediaAsset = async (
  client,
  { schoolId, userId, assetId, allowedKinds = ['IMAGE', 'DOCUMENT'] },
) => {
  if (!assetId) return null;
  const item = await client.mediaLibraryItem.findFirst({
    where: {
      schoolId,
      userId,
      assetId,
      asset: { kind: { in: allowedKinds } },
    },
    select: { asset: { select: mediaAssetSelect } },
  });
  if (!item) {
    throw new CustomError(
      'Choose an allowed file from your own school Media Vault',
      400,
    );
  }
  return item.asset;
};

export const vaultBackedUrl = (legacyUrl, asset) => asset?.url ?? legacyUrl ?? null;
