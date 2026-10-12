import { useState } from 'react';
import { useRouter } from '@/context/RouterContext';
import { useAuth } from '@/context/AuthContext';
import { BrandLogo } from '@/components/BrandLogo';
import { LoadingSpinner } from '@/components/LoadingIndicator';
import { ArrowRight, Eye, EyeOff, Lock, Mail, Phone } from 'lucide-react';

type AuthMode = 'login' | 'signup';
type LoginMethod = 'password' | 'otp';

export function LoginPage() {
  const { login, signup, sendOtpToEmail, loginWithOtp } = useAuth();
  const { navigate } = useRouter();
  const [mode, setMode] = useState<AuthMode>('login');
  const [loginMethod, setLoginMethod] = useState<LoginMethod>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const navigateByRole = (role: string) => {
    navigate(role === 'admin' || role === 'super_admin'
      ? '/admin'
      : role === 'stock_manager'
        ? '/stock_manager'
        : role === 'delivery_partner'
          ? '/delivery_partner'
          : '/');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const profile = await login(email.trim(), password);
        navigateByRole(profile.role);
      } else {
        await signup(name.trim(), email.trim(), password, phone.trim());
        navigate('/');
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to complete sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);
    if (!email.trim()) {
      setMessage('Please enter your email to receive the OTP.');
      return;
    }
    setLoading(true);
    try {
      const result = await sendOtpToEmail(email.trim());
      setOtpSent(true);
      setMessage(result.message);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);
    if (!email.trim() || !otp.trim()) {
      setMessage('Please enter your email and OTP.');
      return;
    }
    setLoading(true);
    try {
      const profile = await loginWithOtp(email.trim(), otp.trim());
      setOtp('');
      setOtpSent(false);
      navigateByRole(profile.role);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to complete OTP sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#c3d5da] to-[#edf4f4] px-3 py-6 sm:px-4 sm:py-8">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <BrandLogo className="mx-auto h-28 w-28" />
          <p className="text-sm text-gray-700 mt-1">Your trusted shopping partner</p>
        </div>

        <div className="rounded-lg bg-white p-4 shadow-lg sm:p-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-1">
            {mode === 'login' ? 'Sign In' : 'Create Account'}
          </h1>
          <p className="text-sm text-gray-500 mb-4">
            {mode === 'login' ? 'Welcome back! Please sign in to continue.' : 'Join ShinePro and start shopping today.'}
          </p>

          {mode === 'login' && (
            <div className="mb-4 flex gap-2">
              <button
                type="button"
                onClick={() => { setLoginMethod('password'); setMessage(null); }}
                className={`min-w-0 flex-1 px-1 py-2 rounded-md border text-xs font-medium sm:text-sm ${loginMethod === 'password' ? 'bg-[#d7f5f2] border-[#f08804] text-[#286b68]' : 'border-gray-300 text-gray-600'}`}
              >
                Email + Password
              </button>
              <button
                type="button"
                onClick={() => { setLoginMethod('otp'); setMessage(null); setOtpSent(false); }}
                className={`min-w-0 flex-1 px-1 py-2 rounded-md border text-xs font-medium sm:text-sm ${loginMethod === 'otp' ? 'bg-[#d7f5f2] border-[#f08804] text-[#286b68]' : 'border-gray-300 text-gray-600'}`}
              >
                Email + OTP
              </button>
            </div>
          )}

          {mode === 'login' && loginMethod === 'password' && (
            <form onSubmit={handleSubmit} className="space-y-3">
              <label className="block">
                <span className="text-sm font-medium text-gray-700">Email</span>
                <span className="relative block mt-1">
                  <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="email"
                    required
                    className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]"
                  />
                </span>
              </label>

              <label className="block">
                <span className="text-sm font-medium text-gray-700">Password</span>
                <span className="relative block mt-1">
                  <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    required
                    className="w-full pl-9 pr-10 py-2.5 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#9de8e1] hover:bg-[#75d8d0] disabled:opacity-60 text-gray-900 font-medium py-2.5 rounded-full border border-[#75d8d0] transition-colors flex items-center justify-center gap-2"
              >
                {loading && <LoadingSpinner />}
                {loading ? 'Please wait...' : 'Sign In'}
                {!loading && <ArrowRight size={16} />}
              </button>
            </form>
          )}

          {mode === 'login' && loginMethod === 'otp' && (
            <form onSubmit={otpSent ? handleOtpLogin : handleSendOtp} className="space-y-3">
              <label className="block">
                <span className="text-sm font-medium text-gray-700">Email</span>
                <span className="relative block mt-1">
                  <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="email"
                    required
                    className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]"
                  />
                </span>
              </label>

              {otpSent && (
                <label className="block">
                  <span className="text-sm font-medium text-gray-700">OTP</span>
                  <input
                    type="text"
                    value={otp}
                    onChange={(event) => setOtp(event.target.value)}
                    placeholder="Enter the OTP sent to your email"
                    className="mt-1 w-full px-3 py-2.5 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]"
                  />
                </label>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#9de8e1] hover:bg-[#75d8d0] disabled:opacity-60 text-gray-900 font-medium py-2.5 rounded-full border border-[#75d8d0] transition-colors flex items-center justify-center gap-2"
              >
                {loading && <LoadingSpinner />}
                {loading ? 'Please wait...' : otpSent ? 'Verify & Sign In' : 'Send OTP'}
                {!loading && !otpSent && <ArrowRight size={16} />}
              </button>

              {otpSent && (
                <button
                  type="button"
                  onClick={() => { setOtpSent(false); setOtp(''); setMessage(null); }}
                  className="w-full text-sm text-gray-500 hover:text-gray-700 underline"
                >
                  Change email / resend OTP
                </button>
              )}
            </form>
          )}

          {mode === 'signup' && (
            <form onSubmit={handleSubmit} className="space-y-3">
              <label className="block">
                <span className="text-sm font-medium text-gray-700">Full Name</span>
                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  required
                  className="mt-1 w-full px-3 py-2.5 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-gray-700">Phone</span>
                <span className="relative block mt-1">
                  <Phone size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    autoComplete="tel"
                    required
                    className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]"
                  />
                </span>
              </label>

              <label className="block">
                <span className="text-sm font-medium text-gray-700">Email</span>
                <span className="relative block mt-1">
                  <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="email"
                    required
                    className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]"
                  />
                </span>
              </label>

              <label className="block">
                <span className="text-sm font-medium text-gray-700">Password</span>
                <span className="relative block mt-1">
                  <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="new-password"
                    required
                    className="w-full pl-9 pr-10 py-2.5 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#9de8e1] hover:bg-[#75d8d0] disabled:opacity-60 text-gray-900 font-medium py-2.5 rounded-full border border-[#75d8d0] transition-colors flex items-center justify-center gap-2"
              >
                {loading && <LoadingSpinner />}
                {loading ? 'Please wait...' : 'Create Account'}
                {!loading && <ArrowRight size={16} />}
              </button>
            </form>
          )}

          {message && <p role="alert" className="mt-3 text-sm p-3 rounded-md bg-red-50 text-red-700">{message}</p>}

          <p className="text-center text-sm text-gray-600 mt-4">
            {mode === 'login' ? 'New to ShinePro?' : 'Already have an account?'}{' '}
            <button
              onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setOtpSent(false); setMessage(null); }}
              className="text-blue-600 hover:text-[#c45500] hover:underline font-medium"
            >
              {mode === 'login' ? 'Create an account' : 'Sign in'}
            </button>
          </p>
          <p className="mt-4 text-xs text-center text-gray-500">
            Use either the registered email and password or a one-time email OTP for account access.
          </p>
        </div>
      </div>
    </div>
  );
}
