import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { CreditCard, Eye, EyeOff, AlertCircle, Loader2, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const SECRET_ADMIN_EVENT = 'allcardstatus:open-secret-admin';

export function openSecretAdminModal() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SECRET_ADMIN_EVENT));
  }
}

/**
 * Returns an onClick handler that silently opens the admin sign-in modal
 * after `requiredTaps` rapid clicks/taps within `windowMs`.
 */
export function useSecretAdminTap(requiredTaps = 5, windowMs = 2500) {
  const tapCountRef = useRef(0);
  const firstTapAtRef = useRef(0);

  return () => {
    const now = Date.now();
    if (now - firstTapAtRef.current > windowMs) {
      tapCountRef.current = 1;
      firstTapAtRef.current = now;
      return;
    }

    tapCountRef.current += 1;
    if (tapCountRef.current >= requiredTaps) {
      tapCountRef.current = 0;
      firstTapAtRef.current = 0;
      openSecretAdminModal();
    }
  };
}

export const SecretAdminLoginModal: React.FC = () => {
  const { user, isAuthenticated, login } = useAuth();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isAdmin = isAuthenticated && (user?.role === 'ADMIN' || user?.email?.toLowerCase() === 'daisy4tucker@gmail.com');

  useEffect(() => {
    const handleOpen = () => {
      if (isAdmin) {
        navigate('/admin');
        return;
      }
      setError(null);
      setPassword('');
      setIsOpen(true);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Secret PC shortcut: Alt + Shift + A (or Ctrl + Alt + A)
      const isAltShiftA = e.altKey && e.shiftKey && e.key.toLowerCase() === 'a';
      const isCtrlAltA = e.ctrlKey && e.altKey && e.key.toLowerCase() === 'a';

      if (isAltShiftA || isCtrlAltA) {
        e.preventDefault();
        handleOpen();
        return;
      }

      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };

    window.addEventListener(SECRET_ADMIN_EVENT, handleOpen);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener(SECRET_ADMIN_EVENT, handleOpen);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isAdmin, isOpen, navigate]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = password.trim();
    if (!trimmed) {
      setError('Please enter your admin password.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const adminEmails = [
      'admin@allcardstatus.com',
      'daisy4tucker@gmail.com',
      'admin@allcardvault.com',
      'admin@allcardstation.com',
    ];

    let authenticated = false;
    for (const email of adminEmails) {
      try {
        await login({ email, password: trimmed });
        authenticated = true;
        break;
      } catch {
        // Try next admin email
      }
    }

    if (!authenticated) {
      setError('Invalid admin password. Access denied.');
      setIsSubmitting(false);
      return;
    }

    setIsSubmitting(false);
    setPassword('');
    setIsOpen(false);
    navigate('/admin');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="Admin sign in"
      onClick={(e) => {
        if (e.target === e.currentTarget) setIsOpen(false);
      }}
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-2xl p-6 sm:p-8 relative">
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          aria-label="Close"
          className="absolute right-4 top-4 p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-2xl bg-[#2563EB] text-white flex items-center justify-center shadow-md shadow-blue-600/25">
            <CreditCard className="w-5 h-5" />
          </div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            Admin sign in
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="secret-admin-password-field"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="secret-admin-password-field"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Enter your admin password"
                className="w-full px-4 py-3 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/60 focus:border-[#2563EB] transition-all text-sm font-medium pr-11 shadow-xs"
                autoFocus
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 focus:outline-none p-1 cursor-pointer"
                tabIndex={-1}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          <button
            id="btn-secret-admin-signin"
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm shadow-md shadow-blue-500/20 transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Verifying...</span>
              </>
            ) : (
              <span>Sign in</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
