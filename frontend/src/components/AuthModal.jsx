import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  X,
  Lock,
  Mail,
  User,
  Sparkles,
  Loader2,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  KeyRound,
} from 'lucide-react';
import { authApi, extractErrorMessage } from '../api/client';
import { evaluatePasswordStrength } from '../utils/validation';

export default function AuthModal({ isOpen, onClose, onAuthSuccess }) {
  const [mode, setMode] = useState('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [targetRole, setTargetRole] = useState('Java Full Stack Developer');
  const [experienceLevel, setExperienceLevel] = useState('STUDENT_FRESHER');

  // Email OTP Verification state for registration
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const pwdEval = useMemo(() => evaluatePasswordStrength(password, email), [password, email]);
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const emailFormatValid = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email.trim());

  if (!isOpen) return null;

  const handleSendOtp = async () => {
    setError('');
    setInfoMsg('');
    if (!emailFormatValid) {
      setError('Please enter a valid email address before requesting a verification code.');
      return;
    }
    setOtpLoading(true);
    try {
      const res = await authApi.sendVerification(email.trim());
      setOtpSent(true);
      setEmailVerified(false);
      setDevOtpHint(res.devOtpPreview || '');
      setInfoMsg(res.message || '6-digit verification code sent.');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    setInfoMsg('');
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError('Please enter the 6-digit numeric verification code.');
      return;
    }
    setOtpLoading(true);
    try {
      const res = await authApi.verifyEmail(email.trim(), otpCode.trim());
      setEmailVerified(Boolean(res.verified));
      setInfoMsg(res.message || 'Email verified!');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setOtpLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');

    if (mode === 'register') {
      if (!emailVerified) {
        setError('Please verify your email address with the 6-digit code first.');
        return;
      }
      if (!pwdEval.isStrong) {
        setError('Please meet all password strength requirements before registering.');
        return;
      }
      if (!passwordsMatch) {
        setError('Password and Confirm Password do not match.');
        return;
      }
    }

    setLoading(true);
    try {
      const data =
        mode === 'login'
          ? await authApi.login({ email: email.trim(), password })
          : await authApi.register({
              fullName: fullName.trim(),
              email: email.trim(),
              password,
              confirmPassword,
              targetRole,
              experienceLevel,
            });
      persistAndNotify(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await authApi.login({ email: 'demo@rankfirst.ai', password: 'Demo@123' });
      persistAndNotify(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const persistAndNotify = (data) => {
    localStorage.setItem('rf_access_token', data.accessToken);
    localStorage.setItem('rf_refresh_token', data.refreshToken);
    localStorage.setItem('rf_user', JSON.stringify(data.user));
    onAuthSuccess(data.user);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="studio-panel studio-glow-border rounded-2xl w-full max-w-md p-6 relative shadow-2xl my-6"
      >
        <button onClick={onClose} className="absolute top-4 right-4 text-slate-400 hover:text-white">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 mb-1">
          <ShieldCheck className="w-5 h-5 text-emerald-400" />
          <h2 className="text-lg font-bold text-white">
            {mode === 'login' ? 'Sign In to RankFirst Vault' : 'Verified Account Registration'}
          </h2>
        </div>
        <p className="text-xs text-slate-400 mb-4">
          Protected with email verification, strong password policy, brute-force lockout, and revocable JWT sessions.
        </p>

        <button
          type="button"
          onClick={handleDemoLogin}
          disabled={loading}
          className="w-full mb-4 py-2.5 px-4 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-2 transition"
        >
          <Sparkles className="w-4 h-4" />
          Instant 1-Click Demo Account (demo@rankfirst.ai)
        </button>

        <div className="flex gap-2 mb-4 bg-slate-900/80 p-1 rounded-xl border border-white/5">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
              setInfoMsg('');
            }}
            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition ${
              mode === 'login' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
              setInfoMsg('');
            }}
            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition ${
              mode === 'register' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Register (Verify Email)
          </button>
        </div>

        {error && (
          <div className="mb-3 p-2.5 rounded-xl bg-red-500/15 border border-red-500/35 text-red-300 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {infoMsg && (
          <div className="mb-3 p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Email + OTP Verification in Register mode */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs text-slate-300">Email Address</label>
              {mode === 'register' && emailVerified && (
                <span className="text-[10px] font-mono font-bold text-emerald-400 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> VERIFIED
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  value={email}
                  disabled={mode === 'register' && emailVerified}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (mode === 'register') {
                      setOtpSent(false);
                      setEmailVerified(false);
                      setDevOtpHint('');
                    }
                  }}
                  placeholder="you@example.com"
                  className="w-full bg-slate-900 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-sm text-white disabled:opacity-70"
                />
              </div>
              {mode === 'register' && !emailVerified && (
                <button
                  type="button"
                  disabled={otpLoading || !emailFormatValid}
                  onClick={handleSendOtp}
                  className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shrink-0 disabled:opacity-50"
                >
                  {otpLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : otpSent ? 'Resend' : 'Verify Email'}
                </button>
              )}
            </div>
            {mode === 'register' && email && !emailFormatValid && (
              <p className="text-[11px] text-amber-400 mt-1">Enter a valid email address with domain (e.g., name@gmail.com).</p>
            )}
          </div>

          {/* 6-Digit OTP Input Step */}
          {mode === 'register' && otpSent && !emailVerified && (
            <div className="rounded-xl bg-slate-900/90 border border-indigo-500/35 p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-indigo-300 font-semibold inline-flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5" /> Enter 6-Digit Email Code
                </span>
                {devOtpHint && (
                  <span className="font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded">
                    Code: {devOtpHint}
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="6-digit OTP"
                  className="flex-1 bg-slate-950 border border-white/15 rounded-xl px-3 py-2 text-sm font-mono tracking-widest text-white"
                />
                <button
                  type="button"
                  disabled={otpLoading || otpCode.length !== 6}
                  onClick={handleVerifyOtp}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-50"
                >
                  Confirm OTP
                </button>
              </div>
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="block text-xs text-slate-300 mb-1">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Syed Junaid Hussain"
                  className="w-full bg-slate-900 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-sm text-white"
                />
              </div>
            </div>
          )}

          {/* Password Field with Eye Toggle */}
          <div>
            <label className="block text-xs text-slate-300 mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={mode === 'register' ? 8 : 6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? '8+ chars with upper, lower, number & symbol' : 'Enter your password'}
                className="w-full bg-slate-900 border border-white/10 rounded-xl pl-9 pr-9 py-2 text-sm text-white"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Live Password Strength Checklist + Confirm Password on Register */}
          {mode === 'register' && (
            <>
              <div className="rounded-xl bg-slate-900/80 border border-white/10 p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Password Strength</span>
                  <span className={`font-mono font-bold ${pwdEval.isStrong ? 'text-emerald-400' : 'text-amber-300'}`}>
                    {pwdEval.passedCount} / 5 rules
                  </span>
                </div>
                <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-200 ${
                      pwdEval.isStrong ? 'bg-emerald-500' : pwdEval.passedCount >= 3 ? 'bg-amber-400' : 'bg-red-500'
                    }`}
                    style={{ width: `${(pwdEval.passedCount / 5) * 100}%` }}
                  />
                </div>
                <div className="grid grid-cols-2 gap-1 text-[10px]">
                  {pwdEval.checks.map((c) => (
                    <div key={c.id} className={`flex items-center gap-1 ${c.ok ? 'text-emerald-400' : 'text-slate-400'}`}>
                      <span>{c.ok ? '✓' : '○'}</span>
                      <span>{c.label}</span>
                    </div>
                  ))}
                </div>
                {pwdEval.containsEmail && (
                  <p className="text-[10px] text-red-400">✕ Password must not contain your email username.</p>
                )}
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Confirm Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full bg-slate-900 border border-white/10 rounded-xl pl-9 pr-9 py-2 text-sm text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((s) => !s)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                    tabIndex={-1}
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {confirmPassword && (
                  <p className={`text-[11px] mt-1 font-medium ${passwordsMatch ? 'text-emerald-400' : 'text-red-400'}`}>
                    {passwordsMatch ? '✓ Passwords match correctly' : '✕ Passwords do not match'}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Target Role</label>
                  <input
                    type="text"
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Experience</label>
                  <select
                    value={experienceLevel}
                    onChange={(e) => setExperienceLevel(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-2 py-2 text-xs text-white"
                  >
                    <option value="STUDENT_FRESHER">Student / Fresher</option>
                    <option value="EARLY_CAREER_1_3_YRS">1–3 Years</option>
                    <option value="SENIOR_3_PLUS_YRS">Senior 3+ Years</option>
                  </select>
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading || (mode === 'register' && (!emailVerified || !pwdEval.isStrong || !passwordsMatch))}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-sm font-bold flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'login' ? 'Sign In Securely' : 'Complete Verified Registration'}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
