import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail, KeyRound, ArrowRight, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import SEO from '../components/SEO';
import { AeroSkyLogo } from '../components/AeroSkyLogo';

type AuthMode = 'login' | 'force-change' | 'forgot-email' | 'forgot-reset';

const MemberLogin: React.FC = () => {
  const navigate = useNavigate();
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [currentPasswordForChange, setCurrentPasswordForChange] = useState('');
  const [needsCurrentPassword, setNeedsCurrentPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/db?action=member-session', {
          credentials: 'include',
        });
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (res.ok && data.authenticated) {
          if (data.mustChangePassword) {
            setNeedsCurrentPassword(true);
            setMode('force-change');
            setNotice('First sign-in detected. Please set a new personal password to continue.');
          } else {
            window.dispatchEvent(new Event('aerosky-auth-changed'));
            navigate('/portal', { replace: true });
            return;
          }
        }
      } catch {
        // Ignore and show login form
      } finally {
        if (active) setCheckingSession(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const res = await fetch('/api/db', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'member-signin', email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.authenticated) {
        throw new Error(data.error || 'Invalid email or password.');
      }

      if (data.mustChangePassword) {
        setCurrentPasswordForChange(password);
        setNeedsCurrentPassword(false);
        setPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setMode('force-change');
        setNotice('First sign-in detected. Please set a new personal password to continue.');
      } else {
        window.dispatchEvent(new Event('aerosky-auth-changed'));
        navigate('/portal');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForceChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!currentPasswordForChange) {
      setError('Please enter your current / one-time password.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/db', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'member-change-password',
          currentPassword: currentPasswordForChange,
          newPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update password.');
      }
      window.dispatchEvent(new Event('aerosky-auth-changed'));
      navigate('/portal');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendResetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const res = await fetch('/api/db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'member-forgot-password', email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Unable to send verification code.');
      }
      setNotice('If an account exists for that email, a 6-digit reset code has been sent.');
      setMode('forgot-reset');
    } catch (err: any) {
      setError(err.message || 'Unable to send reset code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'member-reset-password',
          email: email.trim(),
          otp: otp.trim(),
          newPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Invalid or expired verification code.');
      }
      setOtp('');
      setNewPassword('');
      setConfirmPassword('');
      setPassword('');
      setNotice('Password updated! You can now sign in with your new password.');
      setMode('login');
    } catch (err: any) {
      setError(err.message || 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.10] text-sm text-white placeholder-sky-300/30 focus:outline-none focus:border-saffron/60';
  const labelCls = 'block text-[11px] font-mono font-bold text-sky-200/75 uppercase tracking-wider mb-1.5';

  if (checkingSession) {
    return (
      <div className="min-h-screen pt-24 pb-20 px-4 flex items-center justify-center bg-[#020617]">
        <div className="flex flex-col items-center gap-3 text-sky-200/70">
          <Loader2 className="w-7 h-7 animate-spin text-saffron" />
          <p className="text-xs font-mono uppercase tracking-wider">Restoring session...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-20 px-4 flex items-center justify-center bg-[#020617]">
      <SEO
        title="Member Login | AeroSky"
        description="Sign in to manage your Founding AeroCaptain or AeroCadet membership."
        noindex={true}
      />

      <div className="w-full max-w-md glass rounded-2xl p-6 sm:p-8 border border-white/[0.08] shadow-2xl">
        <div className="mb-6 space-y-2.5">
          <AeroSkyLogo size={34} showWordmark />
          <div>
            <h1 className="text-lg font-bold text-white">
              {mode === 'login' && 'AeroSky Member Portal'}
              {mode === 'force-change' && 'Set Your Password'}
              {(mode === 'forgot-email' || mode === 'forgot-reset') && 'Reset Password'}
            </h1>
            <p className="text-xs font-mono text-sky-200/70">
              {mode === 'login' && 'AeroCaptain & AeroCadet Access'}
              {mode === 'force-change' && 'Required on first sign-in'}
              {(mode === 'forgot-email' || mode === 'forgot-reset') && 'Email verification code'}
            </p>
          </div>
        </div>

        {notice && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-start gap-2 text-xs text-emerald-300">
            <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div role="alert" className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-start gap-2 text-xs text-rose-300">
            <AlertTriangle size={15} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="m-email" className={labelCls}>Email Address</label>
              <input
                id="m-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                autoComplete="email"
                className={inputCls}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="m-pass" className="text-[11px] font-mono font-bold text-sky-200/75 uppercase tracking-wider">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => { setError(''); setNotice(''); setMode('forgot-email'); }}
                  className="text-[11px] font-mono text-cyan-400 hover:text-cyan-300 cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <input
                id="m-pass"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password or one-time code"
                autoComplete="current-password"
                className={inputCls}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl text-black font-bold text-xs uppercase tracking-wider bg-gradient-to-r from-saffron to-gold hover:shadow-[0_0_20px_rgba(255,153,51,0.3)] transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
            >
              <Lock size={14} /> {loading ? 'Signing In...' : 'Sign In'}
            </button>

            <div className="pt-4 border-t border-white/[0.06] text-center space-y-2 text-xs text-sky-200/70">
              <p>Don't have an account yet?</p>
              <div className="flex items-center justify-center gap-3 font-mono text-[11px]">
                <Link to="/aerocaptains#apply" className="text-saffron hover:underline">Become an AeroCaptain</Link>
                <span className="text-white/20">·</span>
                <Link to="/#pathways" className="text-cyan-400 hover:underline">Join as AeroCadet</Link>
              </div>
            </div>
          </form>
        )}

        {mode === 'force-change' && (
          <form onSubmit={handleForceChangePassword} className="space-y-4">
            {needsCurrentPassword && (
              <div>
                <label htmlFor="fc-current" className={labelCls}>Current / One-Time Password</label>
                <input
                  id="fc-current"
                  type="password"
                  required
                  value={currentPasswordForChange}
                  onChange={(e) => setCurrentPasswordForChange(e.target.value)}
                  placeholder="Enter your one-time password"
                  autoComplete="current-password"
                  className={inputCls}
                />
              </div>
            )}
            <div>
              <label htmlFor="fc-new" className={labelCls}>New Password (min 8 characters)</label>
              <input
                id="fc-new"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Create a strong password"
                autoComplete="new-password"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="fc-confirm" className={labelCls}>Confirm New Password</label>
              <input
                id="fc-confirm"
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat your new password"
                autoComplete="new-password"
                className={inputCls}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl text-black font-bold text-xs uppercase tracking-wider bg-gradient-to-r from-saffron to-gold transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
            >
              <KeyRound size={14} /> {loading ? 'Updating...' : 'Save Password & Continue'} <ArrowRight size={14} />
            </button>
          </form>
        )}

        {mode === 'forgot-email' && (
          <form onSubmit={handleSendResetCode} className="space-y-4">
            <div>
              <label htmlFor="fe-email" className={labelCls}>Registered Email Address</label>
              <input
                id="fe-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                autoComplete="email"
                className={inputCls}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl text-black font-bold text-xs uppercase tracking-wider bg-gradient-to-r from-saffron to-gold transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
            >
              <Mail size={14} /> {loading ? 'Sending Code...' : 'Send 6-Digit Reset Code'}
            </button>
            <button
              type="button"
              onClick={() => { setError(''); setNotice(''); setMode('login'); }}
              className="w-full py-2 text-xs text-sky-200/70 hover:text-white cursor-pointer"
            >
              ← Back to Sign In
            </button>
          </form>
        )}

        {mode === 'forgot-reset' && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <label htmlFor="fr-otp" className={labelCls}>6-Digit Verification Code</label>
              <input
                id="fr-otp"
                type="text"
                required
                inputMode="numeric"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className={inputCls + ' font-mono tracking-widest'}
              />
            </div>
            <div>
              <label htmlFor="fr-new" className={labelCls}>New Password (min 8 characters)</label>
              <input
                id="fr-new"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Create a new password"
                autoComplete="new-password"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="fr-confirm" className={labelCls}>Confirm New Password</label>
              <input
                id="fr-confirm"
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                autoComplete="new-password"
                className={inputCls}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl text-black font-bold text-xs uppercase tracking-wider bg-gradient-to-r from-saffron to-gold transition-all disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Resetting...' : 'Reset Password'}
            </button>
            <button
              type="button"
              onClick={() => { setError(''); setNotice(''); setMode('login'); }}
              className="w-full py-2 text-xs text-sky-200/70 hover:text-white cursor-pointer"
            >
              ← Back to Sign In
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default MemberLogin;
