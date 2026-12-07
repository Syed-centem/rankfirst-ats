import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  X,
  Lock,
  Mail,
  User,
  Loader2,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  KeyRound,
  ArrowRight,
  Briefcase,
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

  // Real Email OTP Verification state for registration
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const pwdEval = useMemo(() => evaluatePasswordStrength(password, email), [password, email]);
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const emailFormatValid = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email.trim());

  if (!isOpen) return null;

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setInfoMsg('');
  };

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
      setInfoMsg(res.message || 'A 6-digit verification code has been sent to your email.');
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
      setInfoMsg(res.message || 'Email verified successfully!');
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
        setError('Please satisfy all password requirements before creating your account.');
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

  const persistAndNotify = (data) => {
    localStorage.setItem('rf_access_token', data.accessToken);
    localStorage.setItem('rf_refresh_token', data.refreshToken);
    localStorage.setItem('rf_user', JSON.stringify(data.user));
    onAuthSuccess(data.user, {
      newRegistration: Boolean(data.newRegistration),
      welcomeMessage: data.welcomeMessage || '',
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-md rounded-3xl bg-[#0B1120]/95 backdrop-blur-2xl border border-white/15 shadow-2xl shadow-indigo-950/60 overflow-hidden relative my-6"
      >
        <div className="h-1.5 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-400" />

        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute top-5 right-5 w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center transition"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="p-6 sm:p-7">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500/25 via-violet-500/20 to-emerald-500/25 border border-indigo-400/35 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="pr-6">
              <h2 className="text-xl font-extrabold tracking-tight text-white">
                {mode === 'login' ? 'Welcome Back' : 'Create Your Account'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {mode === 'login'
                  ? 'Sign in to access your encrypted Career Vault and saved resumes.'
                  : 'Verify your email with a real 6-digit OTP to unlock your vault.'}
              </p>
            </div>
          </div>

          {/* Segmented Mode Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-950/90 border border-white/10 mb-5">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-2 rounded-xl text-xs font-bold transition ${
                mode === 'login'
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`py-2 rounded-xl text-xs font-bold transition ${
                mode === 'register'
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign Up
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-500/15 border border-red-500/35 text-red-300 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {infoMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {/* Email Address + OTP Trigger in Sign Up mode */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-300">Email Address</label>
                {mode === 'register' && emailVerified && (
                  <span className="text-[10px] font-mono font-bold text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> VERIFIED
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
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
                      }
                    }}
                    placeholder="you@example.com"
                    className="w-full bg-slate-900/90 border border-white/10 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 disabled:opacity-70 transition"
                  />
                </div>
                {mode === 'register' && !emailVerified && (
                  <button
                    type="button"
                    disabled={otpLoading || !emailFormatValid}
                    onClick={handleSendOtp}
                    className="px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shrink-0 disabled:opacity-45 transition shadow-sm shadow-indigo-600/30"
                  >
                    {otpLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : otpSent ? 'Resend' : 'Send OTP'}
                  </button>
                )}
              </div>
              {mode === 'register' && email && !emailFormatValid && (
                <p className="text-[11px] text-amber-400 mt-1">Enter a valid email address (e.g., name@gmail.com).</p>
              )}
            </div>

            {/* 6-Digit Real Email OTP Box */}
            {mode === 'register' && otpSent && !emailVerified && (
              <div className="rounded-2xl bg-slate-950/85 border border-indigo-500/40 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-indigo-300 font-semibold inline-flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5" /> Enter 6-Digit Code
                  </span>
                  <span className="text-slate-400">Check Inbox &amp; Spam</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="• • • • • •"
                    className="flex-1 bg-slate-900 border border-white/15 focus:outline-none focus:border-emerald-400 rounded-xl px-3 py-2 text-center text-base font-mono tracking-[0.35em] text-white"
                  />
                  <button
                    type="button"
                    disabled={otpLoading || otpCode.length !== 6}
                    onClick={handleVerifyOtp}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-45 transition"
                  >
                    Confirm
                  </button>
                </div>
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Full Name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full bg-slate-900/90 border border-white/10 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 transition"
                  />
                </div>
              </div>
            )}

            {/* Password */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'login' ? 'Enter your password' : 'Create a strong password'}
                  className="w-full bg-slate-900/90 border border-white/10 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20 rounded-xl pl-10 pr-10 py-2.5 text-sm text-white placeholder:text-slate-500 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-white transition"
                  tabIndex={-1}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <>
                <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400 font-medium">Password Strength</span>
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
                    <p className="text-[10px] text-red-400">Password must not contain your email username.</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Confirm Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                    <input
                      type={showConfirm ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full bg-slate-900/90 border border-white/10 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20 rounded-xl pl-10 pr-10 py-2.5 text-sm text-white placeholder:text-slate-500 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((s) => !s)}
                      className="absolute right-3 top-3 text-slate-400 hover:text-white transition"
                      tabIndex={-1}
                      aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    >
                      {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {confirmPassword && (
                    <p className={`text-[11px] mt-1 font-medium ${passwordsMatch ? 'text-emerald-400' : 'text-red-400'}`}>
                      {passwordsMatch ? '✓ Passwords match' : '✕ Passwords do not match'}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1">
                      <Briefcase className="w-3 h-3 text-slate-400" /> Target Role
                    </label>
                    <input
                      type="text"
                      value={targetRole}
                      onChange={(e) => setTargetRole(e.target.value)}
                      className="w-full bg-slate-900/90 border border-white/10 focus:outline-none focus:border-indigo-400 rounded-xl px-3 py-2 text-xs text-white transition"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Experience Level</label>
                    <select
                      value={experienceLevel}
                      onChange={(e) => setExperienceLevel(e.target.value)}
                      className="w-full bg-slate-900/90 border border-white/10 focus:outline-none focus:border-indigo-400 rounded-xl px-2.5 py-2 text-xs text-white transition"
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
              className="w-full mt-1 py-3 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 hover:from-indigo-500 hover:to-violet-500 text-white text-sm font-bold flex items-center justify-center gap-2 transition shadow-lg shadow-indigo-600/30 disabled:opacity-45"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              <span>{mode === 'login' ? 'Sign In to Vault' : 'Create Verified Account'}</span>
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-white/10 text-center">
            {mode === 'login' ? (
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="text-xs text-slate-400 hover:text-indigo-300 transition"
              >
                New to RankFirst ATS? <span className="font-bold text-indigo-400">Create a verified account →</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="text-xs text-slate-400 hover:text-indigo-300 transition"
              >
                Already have an account? <span className="font-bold text-indigo-400">Sign in →</span>
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
