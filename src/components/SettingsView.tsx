import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type {
  AuthUser,
  LocalLlmPresetId,
  ProviderStatus,
  SettingsSnapshot,
  UserRole,
} from '../types/studio';

interface SettingsViewProps {
  currentUser: AuthUser;
  authToken: string;
  providers: ProviderStatus[];
  onProvidersChanged: () => Promise<void>;
  onSignOut: () => void;
}

type SettingsTab = 'environment' | 'users' | 'account';

const SECRET_NAME_PATTERN = /(KEY|SECRET|TOKEN|PASS|PWD|CREDENTIAL|AUTH|PRIVATE)/i;

const DOCKER_SNIPPET = `# 1. Copy the template and set a persistent encryption key
cp .env.example .env

# 2. Launch Folio with persistent ./data storage on port 3000
docker compose up --build -d

# Encrypted secrets vault: ./data/secrets.enc.json (AES-256-GCM)
# Local Ollama default:    http://host.docker.internal:11434/v1`;

export const SettingsView: React.FC<SettingsViewProps> = ({
  currentUser,
  authToken,
  providers,
  onProvidersChanged,
  onSignOut,
}) => {
  const isAdmin = currentUser.role === 'admin';
  const [activeTab, setActiveTab] = useState<SettingsTab>(
    isAdmin ? 'environment' : 'account'
  );

  // Environment & encrypted vault state (admin)
  const [snapshot, setSnapshot] = useState<SettingsSnapshot | null>(null);
  const [loadingEnv, setLoadingEnv] = useState(isAdmin);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [editingSecretKey, setEditingSecretKey] = useState<string | null>(null);
  const [secretDraftValue, setSecretDraftValue] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [localPreset, setLocalPreset] = useState<LocalLlmPresetId>('env');
  const [localEndpointUrl, setLocalEndpointUrl] = useState('');
  const [localModel, setLocalModel] = useState('llama3.2');
  const [savingRuntime, setSavingRuntime] = useState(false);

  const [customKey, setCustomKey] = useState('');
  const [customValue, setCustomValue] = useState('');
  const [customIsSecret, setCustomIsSecret] = useState(true);
  const [savingCustom, setSavingCustom] = useState(false);

  const [replacingCustomKey, setReplacingCustomKey] = useState<string | null>(
    null
  );
  const [replacingCustomValue, setReplacingCustomValue] = useState('');
  const [copiedDocker, setCopiedDocker] = useState(false);

  // User Management state (admin)
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('writer');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [creatingUser, setCreatingUser] = useState(false);
  const [resettingUserId, setResettingUserId] = useState<string | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');

  // Own Account password change state (all users)
  const [currentPassword, setCurrentPassword] = useState('');
  const [nextPassword, setNextPassword] = useState('');
  const [confirmNextPassword, setConfirmNextPassword] = useState('');
  const [savingOwnPassword, setSavingOwnPassword] = useState(false);

  const authHeaders = useCallback(
    (json = false): Record<string, string> => {
      const h: Record<string, string> = {
        Authorization: `Bearer ${authToken}`,
      };
      if (json) h['Content-Type'] = 'application/json';
      return h;
    },
    [authToken]
  );

  const showTempNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 3800);
  };

  const loadSettings = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingEnv(true);
    setError(null);
    try {
      const res = await fetch('/api/settings', {
        cache: 'no-store',
        headers: authHeaders(),
      });
      const data = (await res.json()) as SettingsSnapshot & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load environment settings.');
      }
      setSnapshot(data);
      setLocalPreset(data.runtime.localLlmPreset);
      setLocalModel(data.runtime.localLlmModel);
      setLocalEndpointUrl(
        data.runtime.localLlmPreset === 'custom'
          ? data.runtime.localLlmCustomUrl
          : data.runtime.effectiveLocalLlmUrl === 'Not configured'
            ? ''
            : data.runtime.effectiveLocalLlmUrl
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load settings.');
    } finally {
      setLoadingEnv(false);
    }
  }, [isAdmin, authHeaders]);

  const loadUsers = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingUsers(true);
    setError(null);
    try {
      const res = await fetch('/api/users', {
        cache: 'no-store',
        headers: authHeaders(),
      });
      const data = (await res.json()) as { users?: AuthUser[]; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load user accounts.');
      }
      setUsers(data.users || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users.');
    } finally {
      setLoadingUsers(false);
    }
  }, [isAdmin, authHeaders]);

  useEffect(() => {
    if (isAdmin) {
      loadSettings();
      loadUsers();
    }
  }, [isAdmin, loadSettings, loadUsers]);

  // Encrypted Write-Only Secret Handlers
  const handleSaveSecret = async (key: string) => {
    const trimmed = secretDraftValue.trim();
    if (!trimmed) return;
    setBusyKey(key);
    setError(null);
    try {
      const res = await fetch('/api/settings/secret', {
        method: 'POST',
        headers: authHeaders(true),
        body: JSON.stringify({ key, value: trimmed }),
      });
      const data = (await res.json()) as SettingsSnapshot & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not save encrypted API key.');
      }
      setSecretDraftValue('');
      setEditingSecretKey(null);
      setSnapshot(data);
      await onProvidersChanged();
      showTempNotice(
        `${key} encrypted and saved. Its value cannot be read back.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save API key.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleClearSecret = async (key: string) => {
    setBusyKey(key);
    setError(null);
    try {
      const res = await fetch(
        `/api/settings/secret/${encodeURIComponent(key)}`,
        { method: 'DELETE', headers: authHeaders() }
      );
      const data = (await res.json()) as SettingsSnapshot & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not clear key.');
      }
      setSnapshot(data);
      if (editingSecretKey === key) {
        setEditingSecretKey(null);
        setSecretDraftValue('');
      }
      await onProvidersChanged();
      showTempNotice(`${key} removed from encrypted vault.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not clear key.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveRuntime = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRuntime(true);
    setError(null);
    try {
      const res = await fetch('/api/settings/runtime', {
        method: 'PUT',
        headers: authHeaders(true),
        body: JSON.stringify({
          localLlmPreset: localPreset,
          localLlmCustomUrl:
            localPreset === 'custom' ? localEndpointUrl.trim() : undefined,
          localLlmModel: localModel.trim(),
        }),
      });
      const data = (await res.json()) as SettingsSnapshot & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update runtime settings.');
      }
      setSnapshot(data);
      setLocalPreset(data.runtime.localLlmPreset);
      setLocalEndpointUrl(
        data.runtime.localLlmPreset === 'custom'
          ? data.runtime.localLlmCustomUrl
          : data.runtime.effectiveLocalLlmUrl === 'Not configured'
            ? ''
            : data.runtime.effectiveLocalLlmUrl
      );
      await onProvidersChanged();
      showTempNotice('Local LLM settings saved and connection tested.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to update runtime settings.'
      );
    } finally {
      setSavingRuntime(false);
    }
  };

  const normalizedCustomKey = customKey.trim().toUpperCase();
  const autoForcedSecret = SECRET_NAME_PATTERN.test(normalizedCustomKey);
  const effectiveCustomIsSecret = customIsSecret || autoForcedSecret;

  const handleAddCustomVar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!normalizedCustomKey || !customValue.trim()) return;
    setSavingCustom(true);
    setError(null);
    try {
      const res = await fetch('/api/settings/custom', {
        method: 'POST',
        headers: authHeaders(true),
        body: JSON.stringify({
          key: normalizedCustomKey,
          value: customValue.trim(),
          isSecret: effectiveCustomIsSecret,
        }),
      });
      const data = (await res.json()) as SettingsSnapshot & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not save variable.');
      }
      setCustomKey('');
      setCustomValue('');
      setSnapshot(data);
      showTempNotice(
        effectiveCustomIsSecret
          ? `${normalizedCustomKey} encrypted in vault (write-only, unreadable).`
          : `${normalizedCustomKey} saved.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save variable.');
    } finally {
      setSavingCustom(false);
    }
  };

  const handleReplaceCustomVar = async (key: string, isSecret: boolean) => {
    if (!replacingCustomValue.trim()) return;
    setBusyKey(`custom:${key}`);
    setError(null);
    try {
      const res = await fetch('/api/settings/custom', {
        method: 'POST',
        headers: authHeaders(true),
        body: JSON.stringify({
          key,
          value: replacingCustomValue.trim(),
          isSecret,
        }),
      });
      const data = (await res.json()) as SettingsSnapshot & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not update variable.');
      }
      setReplacingCustomKey(null);
      setReplacingCustomValue('');
      setSnapshot(data);
      showTempNotice(
        isSecret
          ? `${key} rotated in encrypted vault (unreadable).`
          : `${key} updated.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not update variable.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteCustomVar = async (key: string) => {
    setBusyKey(`custom:${key}`);
    setError(null);
    try {
      const res = await fetch(
        `/api/settings/custom/${encodeURIComponent(key)}`,
        { method: 'DELETE', headers: authHeaders() }
      );
      const data = (await res.json()) as SettingsSnapshot & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not remove variable.');
      }
      setSnapshot(data);
      showTempNotice(`${key} removed.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not remove variable.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  // User Management Handlers
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingUser(true);
    setError(null);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: authHeaders(true),
        body: JSON.stringify({
          username: newUsername.trim(),
          displayName: newDisplayName.trim(),
          role: newUserRole,
          password: newUserPassword,
        }),
      });
      const data = (await res.json()) as {
        users?: AuthUser[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create user.');
      }
      setUsers(data.users || []);
      setNewUsername('');
      setNewDisplayName('');
      setNewUserPassword('');
      setNewUserRole('writer');
      showTempNotice('User account created.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user.');
    } finally {
      setCreatingUser(false);
    }
  };

  const handleChangeUserRole = async (userId: string, role: UserRole) => {
    setError(null);
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        headers: authHeaders(true),
        body: JSON.stringify({ role }),
      });
      const data = (await res.json()) as { users?: AuthUser[]; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update role.');
      }
      setUsers(data.users || []);
      showTempNotice('User role updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update role.');
    }
  };

  const handleResetUserPassword = async (userId: string) => {
    if (resetPasswordValue.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    setError(null);
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        headers: authHeaders(true),
        body: JSON.stringify({ newPassword: resetPasswordValue }),
      });
      const data = (await res.json()) as { users?: AuthUser[]; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to reset password.');
      }
      setUsers(data.users || []);
      setResettingUserId(null);
      setResetPasswordValue('');
      showTempNotice('Password reset successfully.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to reset password.'
      );
    }
  };

  const handleDeleteUser = async (userId: string) => {
    setError(null);
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(userId)}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const data = (await res.json()) as { users?: AuthUser[]; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete user.');
      }
      setUsers(data.users || []);
      showTempNotice('User account removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete user.');
    }
  };

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (nextPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (nextPassword !== confirmNextPassword) {
      setError('New passwords do not match.');
      return;
    }
    setSavingOwnPassword(true);
    try {
      const res = await fetch('/api/auth/password', {
        method: 'POST',
        headers: authHeaders(true),
        body: JSON.stringify({
          currentPassword,
          newPassword: nextPassword,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not change password.');
      }
      setCurrentPassword('');
      setNextPassword('');
      setConfirmNextPassword('');
      showTempNotice('Your password has been updated.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not change password.'
      );
    } finally {
      setSavingOwnPassword(false);
    }
  };

  const localProvider = providers.find((p) => p.id === 'local');

  const tabs: Array<{ id: SettingsTab; label: string }> = isAdmin
    ? [
        { id: 'environment', label: 'Encrypted Vault & Env' },
        { id: 'users', label: `Users (${users.length})` },
        { id: 'account', label: 'My Account' },
      ]
    : [{ id: 'account', label: 'My Account' }];

  return (
    <div className="flex-1 min-w-0 h-full overflow-y-auto bg-[#FAFAFA] dark:bg-[#0E0E10]">
      <div className="max-w-4xl mx-auto px-8 sm:px-12 py-10 space-y-8">
        {/* Page Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-zinc-200/80 dark:border-zinc-800/80">
          <div>
            <h2 className="font-display text-3xl font-medium tracking-tight text-zinc-900 dark:text-zinc-100">
              Settings
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              Signed in as{' '}
              <span className="text-zinc-800 dark:text-zinc-200 font-medium">
                {currentUser.displayName}
              </span>{' '}
              (@{currentUser.username}) ·{' '}
              {currentUser.role === 'admin' ? 'Administrator' : 'Writer'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={async () => {
                  await loadSettings();
                  await loadUsers();
                  await onProvidersChanged();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#141417] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loadingEnv || loadingUsers ? 'animate-spin' : ''}`}
                />
                <span>Refresh</span>
              </button>
            )}

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#141417] text-zinc-700 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-400 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Segmented Sub-navigation */}
        {tabs.length > 1 && (
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-800/80">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setError(null);
                }}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-white dark:bg-[#1E1E24] text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {notice && (
          <div className="p-3.5 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 text-xs text-blue-700 dark:text-blue-300">
            {notice}
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 1: ENCRYPTED VAULT & ENVIRONMENT VARIABLES (ADMIN ONLY)     */}
        {/* =============================================================== */}
        {activeTab === 'environment' && isAdmin && (
          <div className="space-y-10">
            {loadingEnv && !snapshot ? (
              <div className="space-y-4">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-20 rounded-xl bg-zinc-200/50 dark:bg-zinc-800/40 animate-pulse"
                  />
                ))}
              </div>
            ) : (
              snapshot && (
                <>
                  {/* SECTION 1: WRITE-ONLY ENCRYPTED API KEYS */}
                  <section className="space-y-4">
                    <div>
                      <h3 className="font-display text-xl font-medium text-zinc-900 dark:text-zinc-100">
                        Provider API Keys (Encrypted Vault)
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                        Keys saved here are encrypted at rest with AES-256-GCM
                        and persist across sessions and container restarts, but
                        can never be read back by any user or API response.
                        Prompts and creative drafts pass directly to your chosen
                        model without extra app-side content restrictions.
                      </p>
                      <p className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500 mt-1.5">
                        Vault key source:{' '}
                        {snapshot.vaultEncryptionMode === 'env'
                          ? 'FOLIO_ENCRYPTION_KEY (server env)'
                          : 'DATA_DIR/.vault.key (auto-generated 0600 key — set FOLIO_ENCRYPTION_KEY for portable Docker backups)'}
                      </p>
                    </div>

                    <div className="rounded-xl bg-white dark:bg-[#141417] border border-zinc-200/80 dark:border-zinc-800/80 divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
                      {snapshot.secrets.map((secret) => {
                        const isEditing = editingSecretKey === secret.key;
                        const isBusy = busyKey === secret.key;

                        return (
                          <div key={secret.key} className="p-5 space-y-3">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="space-y-0.5 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                                    {secret.label}
                                  </span>
                                  <span className="text-zinc-300 dark:text-zinc-700">
                                    ·
                                  </span>
                                  <code className="text-xs font-mono text-zinc-600 dark:text-zinc-400">
                                    {secret.key}
                                  </code>
                                  <span className="text-zinc-300 dark:text-zinc-700">
                                    ·
                                  </span>
                                  <span
                                    className={`text-xs font-medium inline-flex items-center gap-1 ${
                                      secret.configured
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : 'text-zinc-500 dark:text-zinc-400'
                                    }`}
                                  >
                                    {secret.configured && (
                                      <Lock className="w-3 h-3" />
                                    )}
                                    <span>
                                      {secret.configured
                                        ? secret.source === 'vault'
                                          ? 'Encrypted in vault (unreadable)'
                                          : 'Set via host env (unreadable)'
                                        : 'Not set'}
                                    </span>
                                  </span>
                                </div>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                  {secret.description}
                                </p>
                              </div>

                              {secret.editable ? (
                                <div className="flex items-center gap-2 shrink-0">
                                  {!isEditing && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => {
                                        setEditingSecretKey(secret.key);
                                        setSecretDraftValue('');
                                      }}
                                      className="px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
                                    >
                                      {secret.configured
                                        ? 'Replace Key'
                                        : 'Set Key'}
                                    </button>
                                  )}

                                  {secret.configured && !isEditing && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        handleClearSecret(secret.key)
                                      }
                                      className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
                                    >
                                      Clear
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <span className="text-xs text-zinc-400 dark:text-zinc-500 whitespace-nowrap shrink-0">
                                  Host-managed
                                </span>
                              )}
                            </div>

                            {isEditing && secret.editable && (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  handleSaveSecret(secret.key);
                                }}
                                className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
                              >
                                <input
                                  type="password"
                                  autoComplete="new-password"
                                  spellCheck={false}
                                  value={secretDraftValue}
                                  onChange={(e) =>
                                    setSecretDraftValue(e.target.value)
                                  }
                                  placeholder={`Paste new ${secret.key} (encrypted write-only)...`}
                                  autoFocus
                                  className="flex-1 px-3.5 py-2 text-xs font-mono rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                                />
                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingSecretKey(null);
                                      setSecretDraftValue('');
                                    }}
                                    className="px-3 py-2 rounded-lg text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="submit"
                                    disabled={!secretDraftValue.trim() || isBusy}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 transition-colors whitespace-nowrap"
                                  >
                                    <KeyRound className="w-3.5 h-3.5" />
                                    <span>Encrypt & Save</span>
                                  </button>
                                </div>
                              </form>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  {/* SECTION 2: LOCAL LLM & RUNTIME */}
                  <section className="space-y-4">
                    <div>
                      <h3 className="font-display text-xl font-medium text-zinc-900 dark:text-zinc-100">
                        Local LLM & Runtime Configuration
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        Connect local Ollama, LM Studio, or llama.cpp models for
                        private, unrestricted local inference.
                      </p>
                    </div>

                    <form
                      onSubmit={handleSaveRuntime}
                      className="p-5 rounded-xl bg-white dark:bg-[#141417] border border-zinc-200/80 dark:border-zinc-800/80 space-y-5"
                    >
                      <div className="space-y-5">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                          <div className="space-y-1.5">
                            <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                              Endpoint Preset
                            </label>
                            <select
                              value={localPreset}
                              onChange={(e) => {
                                const next = e.target.value as LocalLlmPresetId;
                                setLocalPreset(next);
                                const matched = snapshot.runtime.presets.find(
                                  (p) => p.id === next
                                );
                                if (next !== 'custom') {
                                  setLocalEndpointUrl(matched?.url || '');
                                } else if (
                                  !localEndpointUrl &&
                                  snapshot.runtime.localLlmCustomUrl
                                ) {
                                  setLocalEndpointUrl(
                                    snapshot.runtime.localLlmCustomUrl
                                  );
                                }
                              }}
                              className="w-full px-3.5 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                            >
                              {snapshot.runtime.presets.map((preset) => (
                                <option key={preset.id} value={preset.id}>
                                  {preset.label}
                                </option>
                              ))}
                            </select>
                            <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
                              Pick a quick preset or type any custom URL below.
                            </p>
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                              Default Model (
                              <code className="font-mono">LOCAL_LLM_MODEL</code>)
                            </label>
                            <input
                              type="text"
                              value={localModel}
                              onChange={(e) => setLocalModel(e.target.value)}
                              placeholder="llama3.2, dolphin-mistral, qwen2.5..."
                              className="w-full px-3.5 py-2 text-sm font-mono rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                            />
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                              Status:{' '}
                              <span
                                className={
                                  localProvider?.configured
                                    ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                    : 'text-zinc-500'
                                }
                              >
                                {localProvider?.configured
                                  ? `Reachable (${localProvider.models.length} model${localProvider.models.length === 1 ? '' : 's'} detected)`
                                  : 'Offline or not running on selected endpoint'}
                              </span>
                            </p>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                            API Endpoint URL (
                            <code className="font-mono">LOCAL_LLM_BASE_URL</code>
                            )
                          </label>
                          <input
                            type="text"
                            spellCheck={false}
                            value={localEndpointUrl}
                            onChange={(e) => {
                              setLocalEndpointUrl(e.target.value);
                              if (localPreset !== 'custom') {
                                setLocalPreset('custom');
                              }
                            }}
                            placeholder="http://192.168.1.50:11434/v1 or http://host.docker.internal:11434/v1"
                            className="w-full px-3.5 py-2 text-sm font-mono rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                          />
                          <p className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500 truncate">
                            Active URL: {snapshot.runtime.effectiveLocalLlmUrl}
                          </p>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-zinc-200/70 dark:border-zinc-800/70 flex flex-wrap items-center justify-between gap-4">
                        <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400 font-mono">
                          <span>DATA_DIR={snapshot.runtime.dataDir}</span>
                          <span aria-hidden="true">·</span>
                          <span>PORT={snapshot.runtime.port}</span>
                          <span aria-hidden="true">·</span>
                          <span>NODE_ENV={snapshot.runtime.nodeEnv}</span>
                        </div>

                        <button
                          type="submit"
                          disabled={savingRuntime}
                          className="px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap"
                        >
                          {savingRuntime ? 'Saving...' : 'Save & Test Local LLM'}
                        </button>
                      </div>
                    </form>
                  </section>

                  {/* SECTION 3: CUSTOM ENVIRONMENT VARIABLES */}
                  <section className="space-y-4">
                    <div>
                      <h3 className="font-display text-xl font-medium text-zinc-900 dark:text-zinc-100">
                        Custom Environment Variables
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        Secret variables are encrypted with AES-256-GCM and
                        persist across restarts while remaining permanently
                        unreadable in the UI and API.
                      </p>
                    </div>

                    <form
                      onSubmit={handleAddCustomVar}
                      className="p-5 rounded-xl bg-white dark:bg-[#141417] border border-zinc-200/80 dark:border-zinc-800/80 space-y-4"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                        <input
                          type="text"
                          value={customKey}
                          onChange={(e) =>
                            setCustomKey(e.target.value.toUpperCase())
                          }
                          placeholder="VARIABLE_NAME"
                          className="sm:col-span-5 px-3.5 py-2 text-xs font-mono rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                        />
                        <input
                          type={effectiveCustomIsSecret ? 'password' : 'text'}
                          autoComplete="new-password"
                          value={customValue}
                          onChange={(e) => setCustomValue(e.target.value)}
                          placeholder={
                            effectiveCustomIsSecret
                              ? 'Encrypted write-only secret...'
                              : 'Variable value...'
                          }
                          className="sm:col-span-5 px-3.5 py-2 text-xs font-mono rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                        />
                        <button
                          type="submit"
                          disabled={
                            !normalizedCustomKey ||
                            !customValue.trim() ||
                            savingCustom
                          }
                          className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 disabled:opacity-40 transition-opacity whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </button>
                      </div>

                      <label className="inline-flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={effectiveCustomIsSecret}
                          disabled={autoForcedSecret}
                          onChange={(e) => setCustomIsSecret(e.target.checked)}
                          className="rounded border-zinc-300 text-blue-600 focus:ring-blue-600"
                        />
                        <span>
                          Encrypt as write-only secret (unreadable once saved)
                          {autoForcedSecret
                            ? ' — enforced automatically by name'
                            : ''}
                        </span>
                      </label>

                      {snapshot.customVars.length > 0 && (
                        <div className="pt-3 border-t border-zinc-200/80 dark:border-zinc-800/80 divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                          {snapshot.customVars.map((item) => {
                            const isReplacing = replacingCustomKey === item.key;
                            return (
                              <div key={item.key} className="py-3 space-y-2.5">
                                <div className="flex items-center justify-between gap-4">
                                  <div className="min-w-0 flex flex-wrap items-center gap-2 text-xs">
                                    <code className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                                      {item.key}
                                    </code>
                                    <span className="text-zinc-300 dark:text-zinc-700">
                                      =
                                    </span>
                                    {item.isSecret ? (
                                      <span className="inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-400 italic">
                                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                        <span>
                                          Encrypted in vault (unreadable)
                                        </span>
                                      </span>
                                    ) : (
                                      <code className="font-mono text-zinc-600 dark:text-zinc-400 truncate max-w-[300px]">
                                        {item.value}
                                      </code>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setReplacingCustomKey(
                                          isReplacing ? null : item.key
                                        );
                                        setReplacingCustomValue(
                                          item.isSecret ? '' : item.value || ''
                                        );
                                      }}
                                      className="text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                                    >
                                      {isReplacing
                                        ? 'Cancel'
                                        : item.isSecret
                                          ? 'Replace'
                                          : 'Edit'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyKey === `custom:${item.key}`}
                                      onClick={() =>
                                        handleDeleteCustomVar(item.key)
                                      }
                                      title="Delete variable"
                                      className="p-1 text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {isReplacing && (
                                  <form
                                    onSubmit={(e) => {
                                      e.preventDefault();
                                      handleReplaceCustomVar(
                                        item.key,
                                        item.isSecret
                                      );
                                    }}
                                    className="flex items-center gap-2"
                                  >
                                    <input
                                      type={item.isSecret ? 'password' : 'text'}
                                      autoComplete="new-password"
                                      value={replacingCustomValue}
                                      onChange={(e) =>
                                        setReplacingCustomValue(e.target.value)
                                      }
                                      placeholder={
                                        item.isSecret
                                          ? 'Enter replacement secret...'
                                          : 'Enter new value...'
                                      }
                                      autoFocus
                                      className="flex-1 px-3 py-1.5 text-xs font-mono rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                                    />
                                    <button
                                      type="submit"
                                      disabled={!replacingCustomValue.trim()}
                                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40"
                                    >
                                      Save
                                    </button>
                                  </form>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </form>
                  </section>

                  {/* SECTION 4: DOCKER SELF-HOSTING */}
                  <section className="space-y-3 pt-4 border-t border-zinc-200/80 dark:border-zinc-800/80">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-display text-lg font-medium text-zinc-900 dark:text-zinc-100">
                          Docker Self-Hosting
                        </h3>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                          Mount <code className="font-mono">./data:/app/data</code>{' '}
                          to persist manuscripts, user accounts, and the
                          encrypted vault across container rebuilds.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(DOCKER_SNIPPET);
                          setCopiedDocker(true);
                          setTimeout(() => setCopiedDocker(false), 1600);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                      >
                        {copiedDocker ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy commands</span>
                          </>
                        )}
                      </button>
                    </div>

                    <pre className="p-4 rounded-xl bg-zinc-950 text-zinc-200 text-xs font-mono leading-relaxed overflow-x-auto">
                      <code>{DOCKER_SNIPPET}</code>
                    </pre>
                  </section>
                </>
              )
            )}
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 2: USER MANAGEMENT (ADMIN ONLY)                             */}
        {/* =============================================================== */}
        {activeTab === 'users' && isAdmin && (
          <div className="space-y-8">
            <section className="space-y-4">
              <div>
                <h3 className="font-display text-xl font-medium text-zinc-900 dark:text-zinc-100">
                  Add User Account
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Each user receives their own isolated manuscript workspace.
                  Only Administrators can manage users or configure API keys.
                </p>
              </div>

              <form
                onSubmit={handleCreateUser}
                className="p-5 rounded-xl bg-white dark:bg-[#141417] border border-zinc-200/80 dark:border-zinc-800/80 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      Username
                    </label>
                    <input
                      type="text"
                      required
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      placeholder="elena"
                      className="w-full px-3.5 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      Display Name
                    </label>
                    <input
                      type="text"
                      value={newDisplayName}
                      onChange={(e) => setNewDisplayName(e.target.value)}
                      placeholder="Elena Rostova"
                      className="w-full px-3.5 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      Role
                    </label>
                    <select
                      value={newUserRole}
                      onChange={(e) =>
                        setNewUserRole(e.target.value as UserRole)
                      }
                      className="w-full px-3.5 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none"
                    >
                      <option value="writer">Writer (Own manuscripts & AI)</option>
                      <option value="admin">
                        Administrator (Full studio & API vault)
                      </option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      Initial Password
                    </label>
                    <input
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={newUserPassword}
                      onChange={(e) => setNewUserPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full px-3.5 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={creatingUser}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{creatingUser ? 'Creating...' : 'Create User'}</span>
                  </button>
                </div>
              </form>
            </section>

            <section className="space-y-3">
              <h3 className="font-display text-xl font-medium text-zinc-900 dark:text-zinc-100">
                Registered Accounts
              </h3>

              <div className="rounded-xl bg-white dark:bg-[#141417] border border-zinc-200/80 dark:border-zinc-800/80 divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
                {users.map((u) => {
                  const isSelf = u.id === currentUser.id;
                  const isResetting = resettingUserId === u.id;
                  return (
                    <div key={u.id} className="p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                            <span>{u.displayName}</span>
                            <span className="text-zinc-300 dark:text-zinc-700">
                              ·
                            </span>
                            <code className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                              @{u.username}
                            </code>
                            {isSelf && (
                              <>
                                <span className="text-zinc-300 dark:text-zinc-700">
                                  ·
                                </span>
                                <span className="text-xs text-blue-600 dark:text-blue-400">
                                  You
                                </span>
                              </>
                            )}
                          </div>
                          <div className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5 tabular-nums">
                            Created {new Date(u.createdAt).toLocaleDateString()}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <select
                            value={u.role}
                            disabled={isSelf}
                            onChange={(e) =>
                              handleChangeUserRole(
                                u.id,
                                e.target.value as UserRole
                              )
                            }
                            className="px-2.5 py-1.5 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 disabled:opacity-50"
                          >
                            <option value="writer">Writer</option>
                            <option value="admin">Admin</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => {
                              setResettingUserId(isResetting ? null : u.id);
                              setResetPasswordValue('');
                            }}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
                          >
                            {isResetting ? 'Cancel' : 'Reset Password'}
                          </button>

                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(u.id)}
                              title="Delete user"
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isResetting && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleResetUserPassword(u.id);
                          }}
                          className="pt-2 flex items-center gap-2"
                        >
                          <input
                            type="password"
                            autoComplete="new-password"
                            minLength={8}
                            value={resetPasswordValue}
                            onChange={(e) =>
                              setResetPasswordValue(e.target.value)
                            }
                            placeholder="New password (min 8 characters)..."
                            autoFocus
                            className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                          />
                          <button
                            type="submit"
                            disabled={resetPasswordValue.length < 8}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40"
                          >
                            Save Password
                          </button>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 3: MY ACCOUNT & PASSWORD (ALL AUTHENTICATED USERS)          */}
        {/* =============================================================== */}
        {activeTab === 'account' && (
          <div className="space-y-6 max-w-xl">
            <div>
              <h3 className="font-display text-xl font-medium text-zinc-900 dark:text-zinc-100">
                Change Password
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Passwords are salted and hashed with scrypt on the server.
                {!isAdmin &&
                  ' Provider API keys and user accounts are managed by your studio administrator.'}
              </p>
            </div>

            <form
              onSubmit={handleChangeOwnPassword}
              className="p-5 rounded-xl bg-white dark:bg-[#141417] border border-zinc-200/80 dark:border-zinc-800/80 space-y-4"
            >
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Current Password
                </label>
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  New Password
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={nextPassword}
                  onChange={(e) => setNextPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={confirmNextPassword}
                  onChange={(e) => setConfirmNextPassword(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={savingOwnPassword}
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
                >
                  {savingOwnPassword ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
