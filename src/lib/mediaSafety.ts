export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
] as const;

export const ALLOWED_VIDEO_MIME_TYPES = [
  'video/mp4',
  'video/webm',
  'video/quicktime',
] as const;

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/zip',
  'application/x-zip-compressed',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
] as const;

export const ALLOWED_DOCUMENT_EXTENSIONS = [
  '.pdf',
  '.txt',
  '.csv',
  '.zip',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
] as const;

const BLOCKED_EXTENSIONS = [
  '.html',
  '.htm',
  '.xhtml',
  '.svg',
  '.svgz',
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.jsx',
  '.tsx',
  '.xml',
  '.php',
  '.exe',
  '.bat',
  '.cmd',
  '.sh',
  '.ps1',
  '.apk',
  '.msi',
  '.dll',
];

const SAFE_DATA_IMAGE_RE =
  /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
const SAFE_DATA_VIDEO_RE =
  /^data:video\/(mp4|webm|quicktime)(;[a-zA-Z0-9_=.-]+)*;base64,[A-Za-z0-9+/=]+$/i;
const SAFE_DATA_AUDIO_RE =
  /^data:audio\/(webm|ogg|mp4|mpeg|wav)(;[a-zA-Z0-9_=.-]+)*;base64,[A-Za-z0-9+/=]+$/i;
const SAFE_DATA_DOCUMENT_RE =
  /^data:(application\/pdf|text\/plain|text\/csv|application\/zip|application\/x-zip-compressed|application\/msword|application\/vnd\.openxmlformats-officedocument\.[a-zA-Z0-9._-]+|application\/vnd\.ms-excel|application\/vnd\.ms-powerpoint)(;[a-zA-Z0-9_=.-]+)*;base64,[A-Za-z0-9+/=]+$/i;

export type SafeUrlMode = 'media' | 'document' | 'http';

export function sanitizeSafeMediaUrl(
  rawUrl?: string | null,
  mode: SafeUrlMode = 'media'
): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:') ||
    lower.startsWith('data:text/html') ||
    lower.startsWith('data:image/svg') ||
    lower.startsWith('data:application/javascript') ||
    lower.startsWith('data:text/javascript')
  ) {
    return '';
  }

  if (mode !== 'http' && (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/'))) {
    if (!trimmed.includes('..') && !/\s/.test(trimmed)) {
      return trimmed;
    }
    return '';
  }

  if (lower.startsWith('https://') || lower.startsWith('http://')) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString();
      }
    } catch {
      return '';
    }
    return '';
  }

  if (mode === 'http') {
    return '';
  }

  if (
    SAFE_DATA_IMAGE_RE.test(trimmed) ||
    SAFE_DATA_VIDEO_RE.test(trimmed) ||
    SAFE_DATA_AUDIO_RE.test(trimmed)
  ) {
    return trimmed;
  }

  if (mode === 'document' && SAFE_DATA_DOCUMENT_RE.test(trimmed)) {
    return trimmed;
  }

  return '';
}

export function validateImageUploadMeta(file: { name: string; type: string; size: number }): string | null {
  const lowerName = file.name.toLowerCase();
  const mime = (file.type || '').toLowerCase();

  if (mime === 'image/svg+xml' || lowerName.endsWith('.svg') || lowerName.endsWith('.svgz')) {
    return 'SVG images are blocked for security. Please upload a JPEG, PNG, WebP, or GIF image.';
  }
  if (mime && !ALLOWED_IMAGE_MIME_TYPES.includes(mime as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return 'Unsupported image format. Please choose JPEG, PNG, WebP, or GIF.';
  }
  if (file.size > 15 * 1024 * 1024) {
    return 'Image file is larger than 15 MB. Please choose a smaller photo.';
  }
  return null;
}

export function validateVideoUploadMeta(file: { name: string; type: string; size: number }): string | null {
  const lowerName = file.name.toLowerCase();
  const mime = (file.type || '').toLowerCase();

  if (BLOCKED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
    return 'This file type is blocked for security.';
  }
  const hasAllowedMime = ALLOWED_VIDEO_MIME_TYPES.includes(
    mime as (typeof ALLOWED_VIDEO_MIME_TYPES)[number]
  );
  const hasAllowedExt = /\.(mp4|webm|mov|m4v)$/i.test(lowerName);
  if ((mime && !hasAllowedMime) || (!mime && !hasAllowedExt)) {
    return 'Unsupported video format. Please pick an MP4, WebM, or MOV clip.';
  }
  if (file.size > 560 * 1024) {
    return 'Direct Firestore clips support up to 550 KB (about 3-8 seconds). Larger HD videos require Firebase Storage or Mux, or you can paste a direct HTTPS MP4/WebM URL.';
  }
  return null;
}

export function validateDocumentUploadMeta(file: { name: string; type: string; size: number }): string | null {
  const lowerName = file.name.toLowerCase();
  const mime = (file.type || '').toLowerCase();

  if (BLOCKED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
    return 'Executable, HTML, script, and SVG files cannot be shared in chat for user safety.';
  }
  const mimeOk =
    Boolean(mime) &&
    ALLOWED_DOCUMENT_MIME_TYPES.includes(mime as (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number]);
  const extOk = ALLOWED_DOCUMENT_EXTENSIONS.some((ext) => lowerName.endsWith(ext));

  if (!mimeOk && !extOk) {
    return 'Only PDF, TXT, CSV, ZIP, and Office documents (.doc/.docx/.xls/.xlsx/.ppt/.pptx) are supported.';
  }
  if (file.size > 500 * 1024) {
    return 'Direct Firestore document sharing supports files up to 500 KB. Larger files require Firebase Storage.';
  }
  return null;
}
