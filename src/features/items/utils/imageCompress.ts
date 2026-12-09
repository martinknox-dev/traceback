/**
 * Resizes and compresses an uploaded image file in the browser (max 1024px, JPEG/WebP)
 * to keep API payloads and Gemini multimodal token usage minimal.
 */
export async function compressImageFile(
  file: File,
  maxDimension = 1024,
  quality = 0.84,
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

  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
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
  const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  const compressed = canvas.toDataURL(outputMime, quality);
  const approxBytes = Math.round((compressed.length * 3) / 4);

  return { dataUrl: compressed, byteLength: approxBytes };
}
