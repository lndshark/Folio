import React, { useState } from 'react';
import { BookOpen, Loader2, Moon, Sun } from 'lucide-react';
import type { AuthUser } from '../types/studio';

interface AuthScreenProps {
  setupRequired: boolean;
  darkMode: boolean;
  onToggleTheme: () => void;
  onAuthenticated: (user: AuthUser, token: string) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  setupRequired,
  darkMode,
  onToggleTheme,
  onAuthenticated,
}) => {
  const [username, setUsername] = useState(setupRequired ? 'admin' : '');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (setupRequired) {
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = setupRequired ? '/api/auth/bootstrap' : '/api/auth/login';
      const payload = setupRequired
        ? { username: username.trim(), displayName: displayName.trim(), password }
        : { username: username.trim(), password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        user?: AuthUser;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.user || !data.token) {
        throw new Error(data.error || 'Authentication failed.');
      }
      setPassword('');
      setConfirmPassword('');
      onAuthenticated(data.user, data.token);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to sign in right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#FAFAFA] dark:bg-[#0E0E10] text-zinc-900 dark:text-zinc-100">
      <header className="h-14 px-6 flex items-center justify-between border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#121215]">
        <span className="inline-flex items-center gap-2 text-base font-semibold tracking-tight font-display">
          <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <span>Folio</span>
        </span>

        <button
          type="button"
          onClick={onToggleTheme}
          title={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
          className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-[420px] rounded-2xl bg-white dark:bg-[#141417] border border-zinc-200/90 dark:border-zinc-800 p-8 space-y-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-medium tracking-tight text-zinc-900 dark:text-zinc-100 [text-wrap:balance]">
              {setupRequired ? 'Claim Admin Account' : 'Sign in to Folio'}
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              {setupRequired
                ? 'Create the first administrator account to unlock your private writing studio, encrypted API vault, and user management.'
                : 'Sign in with your studio credentials to access your manuscripts and connected models.'}
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Username
              </label>
              <input
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="w-full px-3.5 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
              />
            </div>

            {setupRequired && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Display Name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Clara Vance"
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Password
              </label>
              <input
                type="password"
                autoComplete={setupRequired ? 'new-password' : 'current-password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={setupRequired ? 'At least 8 characters' : 'Enter password'}
                className="w-full px-3.5 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
              />
            </div>

            {setupRequired && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Confirm Password
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {setupRequired ? 'Create Admin & Enter Studio' : 'Sign In'}
              </span>
            </button>
          </form>

          <p className="text-[11px] text-zinc-400 dark:text-zinc-500 pt-2 border-t border-zinc-200/70 dark:border-zinc-800/70 leading-relaxed">
            {setupRequired
              ? 'This one-time setup locks automatically once claimed. You can also configure ADMIN_USERNAME and ADMIN_PASSWORD in your Docker environment.'
              : 'Session tokens remain strictly in browser memory and expire automatically when you sign out or reload.'}
          </p>
        </div>
      </main>
    </div>
  );
};
