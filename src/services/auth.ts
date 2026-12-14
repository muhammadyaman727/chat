import {
  createUserWithEmailAndPassword,
  deleteUser,
  GoogleAuthProvider,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile as updateFirebaseUserProfile,
  type User,
  type UserCredential,
} from 'firebase/auth';
import { auth, authPersistenceReady, googleProvider } from '../firebase';
import type { UserProfile } from '../types/chat';
import { persistence } from './persistence';

export const MIN_FULL_NAME_LENGTH = 2;
export const MAX_FULL_NAME_LENGTH = 100;
export const MAX_EMAIL_LENGTH = 160;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let pendingDisplayName: string | null = null;

export function consumePendingDisplayName(): string | null {
  const val = pendingDisplayName;
  pendingDisplayName = null;
  return val;
}

export function validateFullName(raw: string): string | null {
  const value = raw.trim();
  if (!value) {
    return 'Please enter your full name.';
  }
  if (value.length < MIN_FULL_NAME_LENGTH) {
    return `Full name must be at least ${MIN_FULL_NAME_LENGTH} characters.`;
  }
  if (value.length > MAX_FULL_NAME_LENGTH) {
    return `Full name must be ${MAX_FULL_NAME_LENGTH} characters or fewer.`;
  }
  return null;
}

export function validateEmail(raw: string): string | null {
  const value = raw.trim().toLowerCase();
  if (!value) {
    return 'Please enter your email address.';
  }
  if (value.length > MAX_EMAIL_LENGTH) {
    return `Email must be ${MAX_EMAIL_LENGTH} characters or fewer.`;
  }
  if (!EMAIL_PATTERN.test(value)) {
    return 'Please enter a valid email address.';
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) {
    return 'Please enter a password.';
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return `Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.`;
  }
  return null;
}

export function isPasswordAuthUser(fbUser: User | null): boolean {
  if (!fbUser) return false;
  return fbUser.providerData.some((p) => p.providerId === 'password');
}

export function isCloudSyncEligibleUser(fbUser: User | null): boolean {
  if (!fbUser) return false;
  return Boolean(fbUser.emailVerified || isPasswordAuthUser(fbUser));
}

export interface AuthService {
  getDefaultProfile(): UserProfile;
  getCurrentProfile(): UserProfile;
  updateProfile(
    updates: Partial<Pick<UserProfile, 'name' | 'email' | 'avatarUrl' | 'roleTitle' | 'syncEnabled'>>
  ): UserProfile;
  signInWithGoogle(): Promise<UserCredential>;
  signInWithGoogleIdToken(idToken: string): Promise<UserCredential>;
  signUpWithEmail(email: string, password: string, fullName?: string): Promise<UserCredential>;
  signInWithEmail(email: string, password: string, fullName?: string): Promise<UserCredential>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<UserProfile>;
}

export function createDefaultProfile(): UserProfile {
  return {
    id: `user_${crypto.randomUUID().slice(0, 8)}`,
    name: 'Muhammad Yaman',
    email: 'Local Workspace',
    avatarUrl: null,
    roleTitle: 'Local Mode',
    provider: 'local',
    syncEnabled: false,
    createdAt: Date.now(),
  };
}

export function getFirebaseAuthErrorMessage(
  err: unknown,
  context: 'google' | 'email' = 'google'
): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by your browser. Please allow popups for this site and try again.';
    case 'auth/cancelled-popup-request':
      return 'Another Google sign-in request is already in progress.';
    case 'auth/network-request-failed':
      return 'Network error while signing in. Please check your internet connection.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for sign-in in Firebase Authentication settings.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Invalid email or password.';
    case 'auth/invalid-credential':
      return context === 'email'
        ? 'Invalid email or password.'
        : 'Your Google sign-in credential is invalid or expired. Please sign in again.';
    case 'auth/invalid-user-token':
    case 'auth/user-token-expired':
      return 'Your sign-in session is invalid or expired. Please sign in again.';
    case 'auth/weak-password':
      return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a moment and try again.';
    case 'auth/email-already-in-use':
      return context === 'email'
        ? 'An account with this email already exists.'
        : 'An account already exists with this email under a different sign-in method.';
    case 'auth/account-exists-with-different-credential':
    case 'auth/credential-already-in-use':
      return 'An account already exists with this email under a different sign-in method.';
    case 'auth/operation-not-allowed':
      return context === 'email'
        ? 'Email/Password sign-in is not enabled yet. Enable Email/Password in Firebase Console → Authentication → Sign-in method.'
        : 'Google Sign-In is not enabled for this Firebase project. Enable Google in Firebase Console → Authentication → Sign-in method.';
    case 'auth/user-disabled':
      return 'This Firebase user account has been disabled.';
    case 'auth/internal-error':
      return 'Firebase Authentication encountered an internal error. Please try again.';
    case 'auth/requires-recent-login':
      return 'Please sign in again to complete this sensitive action.';
    default:
      return err instanceof Error ? err.message : 'Unable to complete authentication right now.';
  }
}

class FirebaseBackedAuthService implements AuthService {
  getDefaultProfile(): UserProfile {
    return createDefaultProfile();
  }

  getCurrentProfile(): UserProfile {
    const existing = persistence.loadProfile();
    if (existing) return existing;
    const fresh = createDefaultProfile();
    persistence.saveProfile(fresh);
    return fresh;
  }

  updateProfile(
    updates: Partial<Pick<UserProfile, 'name' | 'email' | 'avatarUrl' | 'roleTitle' | 'syncEnabled'>>
  ): UserProfile {
    const current = this.getCurrentProfile();
    const next: UserProfile = {
      ...current,
      ...updates,
    };
    persistence.saveProfile(next);
    return next;
  }

  async signInWithGoogle(): Promise<UserCredential> {
    await authPersistenceReady;
    const result = await signInWithPopup(auth, googleProvider);
    if (!result.user?.uid) {
      throw new Error('Firebase Authentication did not return a valid user.');
    }
    return result;
  }

  async signInWithGoogleIdToken(idToken: string): Promise<UserCredential> {
    if (!idToken || !idToken.trim()) {
      throw Object.assign(new Error('Missing Google ID token.'), {
        code: 'auth/invalid-credential',
      });
    }
    await authPersistenceReady;
    const credential = GoogleAuthProvider.credential(idToken.trim());
    const result = await signInWithCredential(auth, credential);
    if (!result.user?.uid) {
      throw new Error('Firebase Authentication did not return a valid user.');
    }
    return result;
  }

  async signUpWithEmail(email: string, password: string, fullName?: string): Promise<UserCredential> {
    const normalizedEmail = email.trim().toLowerCase();
    const trimmedName = (fullName ?? '').trim();
    if (fullName !== undefined) {
      const nameErr = validateFullName(trimmedName);
      if (nameErr) {
        throw new Error(nameErr);
      }
    }
    const emailErr = validateEmail(normalizedEmail);
    if (emailErr) {
      throw new Error(emailErr);
    }
    const passwordErr = validatePassword(password);
    if (passwordErr) {
      throw new Error(passwordErr);
    }

    await authPersistenceReady;
    const resolvedName = trimmedName || normalizedEmail.split('@')[0] || 'CHAT User';
    pendingDisplayName = resolvedName;
    try {
      const result = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
      if (!result.user?.uid) {
        throw new Error('Firebase Authentication did not return a valid user.');
      }
      try {
        await updateFirebaseUserProfile(result.user, { displayName: resolvedName });
      } catch {
        // Non-fatal if displayName update is delayed
      }
      return result;
    } catch (err) {
      pendingDisplayName = null;
      throw err;
    }
  }

  async signInWithEmail(email: string, password: string, fullName?: string): Promise<UserCredential> {
    const normalizedEmail = email.trim().toLowerCase();
    const trimmedName = (fullName ?? '').trim();
    if (trimmedName) {
      const nameErr = validateFullName(trimmedName);
      if (nameErr) {
        throw new Error(nameErr);
      }
    }
    const emailErr = validateEmail(normalizedEmail);
    if (emailErr) {
      throw new Error(emailErr);
    }
    const passwordErr = validatePassword(password);
    if (passwordErr) {
      throw new Error(passwordErr);
    }

    await authPersistenceReady;
    pendingDisplayName = trimmedName || null;
    try {
      const result = await signInWithEmailAndPassword(auth, normalizedEmail, password);
      if (!result.user?.uid) {
        throw new Error('Firebase Authentication did not return a valid user.');
      }
      if (trimmedName && result.user.displayName !== trimmedName) {
        try {
          await updateFirebaseUserProfile(result.user, { displayName: trimmedName });
        } catch {
          // Non-fatal
        }
      }
      return result;
    } catch (err) {
      pendingDisplayName = null;
      throw err;
    }
  }

  async signOut(): Promise<void> {
    persistence.saveSessionActive(false);
    if (auth.currentUser) {
      await firebaseSignOut(auth);
    }
  }

  async deleteAccount(): Promise<UserProfile> {
    const currentUser = auth.currentUser;
    if (currentUser) {
      try {
        await deleteUser(currentUser);
      } catch {
        await firebaseSignOut(auth);
      }
    }
    persistence.clearAllData();
    const fresh = createDefaultProfile();
    persistence.saveProfile(fresh);
    persistence.saveSessionActive(false);
    return fresh;
  }
}

export const authService: AuthService = new FirebaseBackedAuthService();

export async function processAvatarImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'B';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
