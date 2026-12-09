import { AppError } from './errors';

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB for Gemini vision analysis
export const MAX_PERSISTED_IMAGE_BYTES = 550 * 1024; // 550 KB binary (<= 750 KB base64) for Firestore 1 MiB doc safety

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type AllowedImageMime = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export interface ValidatedImage {
  mimeType: AllowedImageMime;
  base64Data: string;
  byteLength: number;
  dataUrl: string;
}

export class ImageValidationError extends AppError {
  constructor(message: string) {
    super(400, message, 'IMAGE_VALIDATION_ERROR');
    this.name = 'ImageValidationError';
  }
}

function detectMimeFromMagicBytes(bytes: Uint8Array): AllowedImageMime | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: "RIFF" .... "WEBP"
  const riff =
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46;
  const webp =
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;
  if (riff && webp) {
    return 'image/webp';
  }

  return null;
}

export type ImageValidationMode = 'analyze' | 'persist';

export function validateUploadedImageDataUrl(
  dataUrl: string,
  mode: ImageValidationMode = 'analyze',
): ValidatedImage {
  const match =
    /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(
      dataUrl.trim(),
    );
  if (!match) {
    throw new ImageValidationError(
      'Invalid image format. Upload a JPEG, PNG, or WebP image.',
    );
  }

  const declaredMime = match[1] as string;
  const base64Data = match[2] as string;

  if (!ALLOWED_IMAGE_MIME_TYPES.includes(declaredMime as AllowedImageMime)) {
    throw new ImageValidationError(
      `Unsupported image MIME type "${declaredMime}". Allowed types: JPEG, PNG, WebP.`,
    );
  }

  let buffer: Buffer;
  try {
    buffer = Buffer.from(base64Data, 'base64');
  } catch {
    throw new ImageValidationError('Malformed base64 image payload.');
  }

  if (buffer.byteLength === 0) {
    throw new ImageValidationError('Uploaded image is empty.');
  }

  const maxBytes =
    mode === 'persist' ? MAX_PERSISTED_IMAGE_BYTES : MAX_IMAGE_BYTES;
  if (buffer.byteLength > maxBytes) {
    const maxLabel = mode === 'persist' ? '550 KB' : '4 MB';
    throw new ImageValidationError(
      `Image exceeds the ${maxLabel} limit (${(buffer.byteLength / 1024).toFixed(0)} KB).`,
    );
  }

  const detectedMime = detectMimeFromMagicBytes(new Uint8Array(buffer));
  if (!detectedMime) {
    throw new ImageValidationError(
      'Image binary signature failed magic-byte validation.',
    );
  }

  if (detectedMime !== declaredMime) {
    throw new ImageValidationError(
      `Image signature (${detectedMime}) does not match declared MIME type (${declaredMime}).`,
    );
  }

  return {
    mimeType: detectedMime,
    base64Data,
    byteLength: buffer.byteLength,
    dataUrl: `data:${detectedMime};base64,${base64Data}`,
  };
}
