const MAX_PERSISTED_BINARY_BYTES = 550 * 1024;

function estimateBase64BinaryBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const b64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
}

/**
 * Resizes and compresses an uploaded image file in the browser (max 1024px, WebP/JPEG)
 * with adaptive quality stepping so persisted uploads remain <= 550 KB binary
 * (safe for Cloud Firestore's 1 MiB document size limit and Gemini token efficiency).
 */
export async function compressImageFile(
  file: File,
  maxDimension = 1024,
  initialQuality = 0.84,
): Promise<{ dataUrl: string; byteLength: number }> {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Please upload a JPEG, PNG, or WebP image.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  // Fallback for test environments without canvas 2D support
  if (typeof document === 'undefined') {
    return { dataUrl: rawDataUrl, byteLength: file.size };
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode uploaded image.'));
    el.src = rawDataUrl;
  });

  const dimensionSteps = [maxDimension, Math.min(maxDimension, 768), 512];
  const qualitySteps = [initialQuality, 0.7, 0.55, 0.42];

  let bestDataUrl = rawDataUrl;
  let bestBytes = estimateBase64BinaryBytes(rawDataUrl);

  for (const dim of dimensionSteps) {
    const scale = Math.min(1, dim / Math.max(img.width, img.height));
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { dataUrl: rawDataUrl, byteLength: file.size };
    }

    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Prefer WebP if supported by browser canvas; otherwise fall back to JPEG (never PNG for persisted blobs)
    const webpProbe = canvas.toDataURL('image/webp', initialQuality);
    const outputMime = webpProbe.startsWith('data:image/webp')
      ? 'image/webp'
      : 'image/jpeg';

    for (const q of qualitySteps) {
      const candidate =
        outputMime === 'image/webp' && q === initialQuality
          ? webpProbe
          : canvas.toDataURL(outputMime, q);
      const bytes = estimateBase64BinaryBytes(candidate);
      bestDataUrl = candidate;
      bestBytes = bytes;
      if (bytes <= MAX_PERSISTED_BINARY_BYTES) {
        return { dataUrl: candidate, byteLength: bytes };
      }
    }
  }

  return { dataUrl: bestDataUrl, byteLength: bestBytes };
}
