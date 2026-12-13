import React, { useEffect, useRef, useState } from 'react';
import { Archive, Camera, Database, HelpCircle, LogOut, Search, Settings, SlidersHorizontal, Trash2, Upload } from 'lucide-react';
import { useBot } from '../../context/BotContext';
import { getUserInitials, processAvatarImage } from '../../services/auth';
import { formatShortDate } from '../../utils/dateGroups';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { Modal } from '../common/Modal';

export function ProfileModal() {
  const {
    activeModal,
    closeModal,
    profile,
    updateProfile,
    openModal,
    signOut,
    deleteAccount,
    showToast,
  } = useBot();

  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [roleTitle, setRoleTitle] = useState(profile.roleTitle);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isOpen = activeModal === 'profile';

  useEffect(() => {
    if (isOpen) {
      setName(profile.name);
      setEmail(profile.email);
      setRoleTitle(profile.roleTitle);
      setUploadError(null);
    }
  }, [isOpen, profile]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file.');
      return;
    }
    try {
      const avatarUrl = await processAvatarImage(file);
      updateProfile({ avatarUrl });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to process image.');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Display name cannot be empty');
      return;
    }
    updateProfile({
      name: name.trim(),
      email: email.trim() || profile.email,
      roleTitle: roleTitle.trim() || 'Personal Workspace',
    });
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={closeModal}
        title="Profile & Account"
        subtitle="Manage your profile details, sync preferences, and account access"
        maxWidthClass="max-w-xl"
      >
        <div className="p-5 space-y-6">
          {/* Avatar Section */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-neutral-200 dark:border-neutral-800">
            <div className="relative w-16 h-16 shrink-0">
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.name}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-full object-cover border border-neutral-200 dark:border-neutral-700"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-sky-500 text-white text-lg font-semibold flex items-center justify-center">
                  {getUserInitials(profile.name)}
                </div>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Upload profile picture"
                className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 flex items-center justify-center text-neutral-900 dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-neutral-950 dark:text-white">
                Profile Picture
              </p>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                Upload a square avatar or use your workspace initials.
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload photo</span>
                </button>
                {profile.avatarUrl && (
                  <button
                    type="button"
                    onClick={() => updateProfile({ avatarUrl: null })}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium text-neutral-500 hover:text-red-600 dark:text-neutral-400 dark:hover:text-red-400 transition-colors"
                  >
                    Remove
                  </button>
                )}
              </div>
              {uploadError && (
                <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{uploadError}</p>
              )}
            </div>
          </div>

          {/* Profile Form */}
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="profile-name"
                  className="block text-xs font-semibold text-neutral-800 dark:text-neutral-200 mb-1.5"
                >
                  Username
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-[#181818] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label
                  htmlFor="profile-role"
                  className="block text-xs font-semibold text-neutral-800 dark:text-neutral-200 mb-1.5"
                >
                  Workspace Label
                </label>
                <input
                  id="profile-role"
                  type="text"
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-[#181818] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-email"
                className="block text-xs font-semibold text-neutral-800 dark:text-neutral-200 mb-1.5"
              >
                Email Address
              </label>
              <input
                id="profile-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-[#181818] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <p className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                Member since {formatShortDate(profile.createdAt)} · Provider: {profile.provider}
              </p>
              <button
                type="submit"
                className="min-h-[40px] px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-medium transition-colors"
              >
                Save Changes
              </button>
            </div>
          </form>

          {/* Quick Shortcuts & Account Architecture */}
          <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-2.5">
            <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
              Workspace Options
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => openModal('search')}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-900 text-left transition-colors"
              >
                <Search className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-neutral-950 dark:text-white">
                    Search Chats
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Find past messages
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => openModal('archived')}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-900 text-left transition-colors"
              >
                <Archive className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-neutral-950 dark:text-white">
                    Archived Chats
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Restore or manage
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => openModal('settings', 'personalization')}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-900 text-left transition-colors"
              >
                <SlidersHorizontal className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-neutral-950 dark:text-white">
                    Personalization
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Instructions & style
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => openModal('settings', 'general')}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-900 text-left transition-colors"
              >
                <Settings className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-neutral-950 dark:text-white">
                    Settings
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Theme & preferences
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => openModal('settings', 'data')}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-900 text-left transition-colors"
              >
                <Database className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-neutral-950 dark:text-white">
                    Data Management
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Export & history controls
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => openModal('help')}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-900 text-left transition-colors"
              >
                <HelpCircle className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-neutral-950 dark:text-white">
                    Help & Support
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Features & FAQ
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Account Actions */}
          <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={signOut}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign out</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete Account</span>
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={deleteAccount}
        title="Delete account and local data?"
        description="This will remove your profile, preferences, and all saved conversations from this browser and reset CHAT to a fresh workspace."
        confirmLabel="Delete Account"
      />
    </>
  );
}
