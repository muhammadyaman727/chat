import type { AuthProvider, UserProfile } from '../types/chat';
import { persistence } from './persistence';

export interface AuthService {
  getDefaultProfile(): UserProfile;
  getCurrentProfile(): UserProfile;
  updateProfile(updates: Partial<Pick<UserProfile, 'name' | 'email' | 'avatarUrl' | 'roleTitle' | 'syncEnabled'>>): UserProfile;
  signIn(payload: { name: string; email: string; provider: AuthProvider }): UserProfile;
  signOut(): void;
  deleteAccount(): UserProfile;
}

export function createDefaultProfile(): UserProfile {
  return {
    id: `user_${crypto.randomUUID().slice(0, 8)}`,
    name: 'Alex Morgan',
    email: 'alex@botworkspace.local',
    avatarUrl: null,
    roleTitle: 'Personal Workspace',
    provider: 'local',
    syncEnabled: false,
    createdAt: Date.now(),
  };
}

class LocalAuthService implements AuthService {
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

  signIn(payload: { name: string; email: string; provider: AuthProvider }): UserProfile {
    const existing = persistence.loadProfile();
    const next: UserProfile = {
      id: existing?.id ?? `user_${crypto.randomUUID().slice(0, 8)}`,
      name: payload.name.trim() || 'CHAT User',
      email: payload.email.trim() || 'user@botworkspace.local',
      avatarUrl: existing?.avatarUrl ?? null,
      roleTitle: payload.provider === 'local' ? 'Personal Workspace' : 'Connected Account',
      provider: payload.provider,
      syncEnabled: payload.provider !== 'local',
      createdAt: existing?.createdAt ?? Date.now(),
    };
    persistence.saveProfile(next);
    persistence.saveSessionActive(true);
    return next;
  }

  signOut(): void {
    persistence.saveSessionActive(false);
  }

  deleteAccount(): UserProfile {
    persistence.clearAllData();
    const fresh = createDefaultProfile();
    persistence.saveProfile(fresh);
    persistence.saveSessionActive(true);
    return fresh;
  }
}

export const authService: AuthService = new LocalAuthService();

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
