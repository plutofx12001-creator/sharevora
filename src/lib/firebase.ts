import { initializeApp } from 'firebase/app';
import {
  User,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { DateFormatPreference, LanguageCode } from '../types';
import { formatLocaleDateTime } from './global';
import {
  sanitizeSafeMediaUrl,
  validateDocumentUploadMeta,
  validateImageUploadMeta,
  validateVideoUploadMeta,
} from './mediaSafety';

export { sanitizeSafeMediaUrl };

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const OWNER_ADMIN_EMAIL = 'plutofx12001@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

void testConnection();

export async function signInWithGooglePopup() {
  return signInWithPopup(auth, googleProvider);
}

export async function registerWithEmail(
  email: string,
  password: string,
  displayName: string
) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (displayName.trim()) {
    await updateProfile(cred.user, { displayName: displayName.trim() });
  }
  await sendEmailVerification(cred.user);
  return cred.user;
}

export async function loginWithEmail(email: string, password: string) {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function sendPasswordReset(email: string) {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail(user: User) {
  await sendEmailVerification(user);
}

export async function signOutUser() {
  return signOut(auth);
}

export function sanitizeId(input: string, fallback = 'item'): string {
  const cleaned = input.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function sanitizeHandle(input: string, fallback = 'creator'): string {
  const cleaned = input.toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 36);
  return cleaned.length >= 2 ? cleaned : fallback;
}

export function clampString(input: string, maxLen: number): string {
  return input.trim().slice(0, maxLen);
}

export function isVideoMediaUrl(url: string): boolean {
  const safe = sanitizeSafeMediaUrl(url, 'media');
  if (!safe) return false;
  return (
    safe.startsWith('data:video/') ||
    /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(safe)
  );
}

export async function compressImageToDataUrl(
  file: File,
  maxDimension = 720,
  maxChars = 180000
): Promise<string> {
  const metaErr = validateImageUploadMeta(file);
  if (metaErr) throw new Error(metaErr);

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Invalid image file.'));
    image.src = dataUrl;
  });

  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');
  ctx.drawImage(img, 0, 0, width, height);

  let quality = 0.82;
  let result = canvas.toDataURL('image/jpeg', quality);
  while (result.length > maxChars && quality > 0.35) {
    quality -= 0.12;
    result = canvas.toDataURL('image/jpeg', quality);
  }
  if (result.length > maxChars) {
    throw new Error('Image is too large even after compression. Please pick a smaller image.');
  }
  return result;
}

export async function readShortVideoToDataUrl(
  file: File,
  maxChars = 760000
): Promise<string> {
  const metaErr = validateVideoUploadMeta(file);
  if (metaErr) throw new Error(metaErr);

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read video file.'));
    reader.readAsDataURL(file);
  });
  const safe = sanitizeSafeMediaUrl(dataUrl, 'media');
  if (!safe || safe.length > maxChars) {
    throw new Error('Video exceeds Firestore document limit or uses an unsupported format.');
  }
  return safe;
}

export async function readAudioBlobToDataUrl(
  blob: Blob,
  maxChars = 720000
): Promise<string> {
  if (blob.size > 520 * 1024) {
    throw new Error('Voice note exceeds 520 KB direct Firestore limit. Keep clips under ~45 seconds.');
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to encode voice recording.'));
    reader.readAsDataURL(blob);
  });
  const safe = sanitizeSafeMediaUrl(dataUrl, 'media');
  if (!safe || safe.length > maxChars) {
    throw new Error('Voice note is too large or uses an unsupported audio codec for storage.');
  }
  return safe;
}

export async function readDocumentToDataUrl(
  file: File,
  maxChars = 720000
): Promise<string> {
  const metaErr = validateDocumentUploadMeta(file);
  if (metaErr) throw new Error(metaErr);

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read document file.'));
    reader.readAsDataURL(file);
  });
  const safe = sanitizeSafeMediaUrl(dataUrl, 'document');
  if (!safe || safe.length > maxChars) {
    throw new Error('Document exceeds Firestore limit or its encoded type is not permitted.');
  }
  return safe;
}

export const TIMEZONE_OPTIONS = [
  { value: 'Africa/Lagos', label: 'West Africa (WAT · Lagos)' },
  { value: 'Africa/Accra', label: 'Ghana (GMT · Accra)' },
  { value: 'Africa/Dakar', label: 'Senegal (GMT · Dakar)' },
  { value: 'Africa/Cairo', label: 'Egypt (EET · Cairo)' },
  { value: 'Africa/Casablanca', label: 'Morocco (WET · Casablanca)' },
  { value: 'Africa/Nairobi', label: 'East Africa (EAT · Nairobi)' },
  { value: 'Africa/Dar_es_Salaam', label: 'Tanzania (EAT · Dar es Salaam)' },
  { value: 'Africa/Kigali', label: 'Rwanda (CAT · Kigali)' },
  { value: 'Africa/Johannesburg', label: 'South Africa (SAST · Johannesburg)' },
  { value: 'Europe/London', label: 'United Kingdom (GMT/BST · London)' },
  { value: 'Europe/Lisbon', label: 'Portugal (WET/WEST · Lisbon)' },
  { value: 'Europe/Paris', label: 'Central Europe (CET · Paris)' },
  { value: 'Europe/Berlin', label: 'Germany (CET · Berlin)' },
  { value: 'Europe/Madrid', label: 'Spain (CET · Madrid)' },
  { value: 'America/New_York', label: 'US Eastern (EST · New York)' },
  { value: 'America/Toronto', label: 'Canada Eastern (EST · Toronto)' },
  { value: 'America/Sao_Paulo', label: 'Brazil (BRT · São Paulo)' },
  { value: 'America/Mexico_City', label: 'Mexico (CST · Mexico City)' },
  { value: 'Asia/Dubai', label: 'Gulf Standard (GST · Dubai)' },
  { value: 'Asia/Riyadh', label: 'Saudi Arabia (AST · Riyadh)' },
  { value: 'Asia/Kolkata', label: 'India (IST · Mumbai / Delhi)' },
  { value: 'Asia/Singapore', label: 'Singapore (SGT · Singapore)' },
  { value: 'Asia/Shanghai', label: 'China (CST · Shanghai)' },
  { value: 'Asia/Tokyo', label: 'Japan (JST · Tokyo)' },
  { value: 'Australia/Sydney', label: 'Australia (AEST · Sydney)' },
  { value: 'UTC', label: 'Coordinated Universal Time (UTC)' },
];

export function formatTimeInTimezone(
  createdAt: unknown,
  timezone?: string,
  fallbackLabel?: string,
  options?: {
    language?: LanguageCode;
    dateFormat?: DateFormatPreference;
    mode?: 'time' | 'date' | 'datetime';
  }
): string {
  return formatLocaleDateTime(createdAt, {
    timezone,
    fallback: fallbackLabel,
    language: options?.language,
    dateFormat: options?.dateFormat,
    mode: options?.mode,
  });
}

export function isProfileOnline(profile?: { lastSeenAt?: number; uid?: string } | null): boolean {
  if (!profile || !profile.lastSeenAt) return false;
  return Date.now() - profile.lastSeenAt < 3 * 60 * 1000;
}

export function formatLastSeenLabel(profile?: { lastSeenAt?: number; uid?: string } | null): string {
  if (!profile) return 'Offline';
  if (profile.uid?.startsWith('showcase_')) return 'Showcase Creator';
  if (!profile.lastSeenAt) return 'Recently active';
  const diffMs = Math.max(0, Date.now() - profile.lastSeenAt);
  if (diffMs < 3 * 60 * 1000) return 'Online now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `Active ${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Active ${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `Active ${days}d ago`;
}

export function extractMentionHandles(text: string): string[] {
  const matches = text.match(/@([a-zA-Z0-9_.]{2,40})/g) || [];
  return Array.from(new Set(matches.map((m) => m.slice(1).toLowerCase())));
}

