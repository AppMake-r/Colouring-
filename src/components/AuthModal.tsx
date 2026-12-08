import { useState } from 'react';
import type { FormEvent } from 'react';
import { X, Loader2 } from 'lucide-react';
import { loginAccount, registerAccount } from '../lib/api';
import type { UserProfile } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: UserProfile, token: string) => void;
  currentUser: UserProfile | null;
  onSignOut: () => void;
  localPageCount: number;
}

export function AuthModal({
  isOpen,
  onClose,
  onSuccess,
  currentUser,
  onSignOut,
  localPageCount,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result =
        mode === 'register'
          ? await registerAccount({ name, email, password })
          : await loginAccount({ email, password });
      onSuccess(result.user, result.token);
      setPassword('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-[#E2E4E9] rounded-xl shadow-xl p-6 sm:p-8 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close account modal"
          className="absolute top-4 right-4 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {currentUser ? (
          <div>
            <h2 id="auth-modal-title" className="font-serif text-2xl font-semibold text-[#111827]">
              Studio Account
            </h2>
            <p className="text-sm text-stone-600 mt-1">
              Your generated colouring pages and books are synced securely to your account.
            </p>

            <div className="mt-6 border-t border-b border-[#E2E4E9] py-4 space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-stone-500">Name</span>
                <span className="font-medium text-[#111827]">{currentUser.name}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-stone-500">Email</span>
                <span className="font-medium text-[#111827] truncate">{currentUser.email}</span>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-stone-700 border border-[#E2E4E9] rounded-lg hover:bg-stone-50 transition-colors"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  onSignOut();
                  onClose();
                }}
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#111827] rounded-lg hover:bg-stone-800 transition-colors"
              >
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <div>
            <h2 id="auth-modal-title" className="font-serif text-2xl font-semibold text-[#111827]">
              {mode === 'login' ? 'Sign In to Inkpress' : 'Create Free Account'}
            </h2>
            <p className="text-sm text-stone-600 mt-1">
              Save your generated colouring pages and printable PDF book layouts across sessions.
            </p>

            {localPageCount > 0 && (
              <p className="mt-3 text-xs text-[#1E3A8A] bg-[#1E3A8A]/5 border border-[#1E3A8A]/15 rounded-lg px-3 py-2">
                {localPageCount} {localPageCount === 1 ? 'page' : 'pages'} created in this session will
                be ready to save to your account.
              </p>
            )}

            <div className="mt-5 grid grid-cols-2 gap-1 p-1 bg-stone-100 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`min-h-[40px] text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-stone-600 hover:text-[#111827]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`min-h-[40px] text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-stone-600 hover:text-[#111827]'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-name" className="block text-sm font-medium text-[#111827] mb-1">
                    Your Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Maya Lin"
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#E2E4E9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-sm font-medium text-[#111827] mb-1">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#E2E4E9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-sm font-medium text-[#111827] mb-1"
                >
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#E2E4E9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]"
                />
              </div>

              {error && (
                <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] px-4 py-2.5 text-sm font-medium text-white bg-[#1E3A8A] rounded-lg hover:bg-[#1e326e] disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{mode === 'login' ? 'Sign In' : 'Create Free Account'}</span>
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
