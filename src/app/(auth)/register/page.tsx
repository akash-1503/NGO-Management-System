"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { motion } from "framer-motion";
import {
  Loader2,
  User,
  Mail,
  Phone,
  Lock,
  Building2,
  Eye,
  EyeOff,
} from "lucide-react";

function RegisterContent() {
  const [isLoading, setIsLoading] = useState(false);

  // Email OTP verification states
  const [isOtpStep, setIsOtpStep] = useState(false);
  const [otp, setOtp] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState("");
  const [resendCountdown, setResendCountdown] = useState(60);

  // Form States
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Feedback States
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!isOtpStep || resendCountdown <= 0) return;

    const timer = setTimeout(() => {
      setResendCountdown((previous) => previous - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [isOtpStep, resendCountdown]);


useEffect(() => {
  const verifyEmail = searchParams.get("verify");

  if (!verifyEmail) return;

  const normalizedEmail = verifyEmail.trim().toLowerCase();
  const otpSent = searchParams.get("otpSent") === "1";

  setRegisteredEmail(normalizedEmail);
  setEmail(normalizedEmail);
  setIsOtpStep(true);
  setResendCountdown(otpSent ? 60 : 0);
  setOtp("");
  setError("");

  setSuccess(
    otpSent
      ? `Verification code sent to ${normalizedEmail}.`
      : "Your email is not verified. Request a verification code below."
  );
}, [searchParams]);


  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    setIsLoading(true);
    setError("");
    setSuccess("");

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      setIsLoading(false);
      return;
    }

    try {
      // 1. Create the user account.
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          email,
          password,
          phone,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setError(data.message || "Registration failed.");
        setIsLoading(false);
        return;
      }

      // 2. Remember the normalized email for OTP verification.
      const normalizedEmail = email.trim().toLowerCase();
      setRegisteredEmail(normalizedEmail);

      // 3. Request the verification OTP.
      const otpResponse = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: normalizedEmail,
        }),
      });

      const otpData = await otpResponse.json();

      // 4. Show the OTP screen even if sending fails,
      // so the user can retry using the resend action.
   setIsOtpStep(true);

if (!otpResponse.ok || !otpData.success) {
  setResendCountdown(0);
  setError(
    otpData.message ||
    "Account created, but we could not send the verification code. Please try again."
  );
} else {
  setResendCountdown(60);
  setSuccess(
    `Verification code sent to ${normalizedEmail}.`
  );
}
    } catch (error) {
      console.error("REGISTRATION FAILED:", error);
      setError("An unexpected error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };


  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();

    setIsVerifying(true);
    setError("");
    setSuccess("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter a valid six-digit OTP.");
      setIsVerifying(false);
      return;
    }

    try {
      const response = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: registeredEmail,
          otp,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setError(data.message || "OTP verification failed.");
        return;
      }

      setSuccess("Email verified successfully! Redirecting to login...");

      setTimeout(() => {
        router.push("/login");
      }, 1500);
    } catch (error) {
      console.error("OTP VERIFICATION FAILED:", error);
      setError("Unable to verify OTP. Please try again.");
    } finally {
      setIsVerifying(false);
    }
  };


  const handleResendOtp = async () => {
  if (isResending) return;

    setIsResending(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: registeredEmail,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setError(data.message || "Unable to resend OTP.");
        return;
      }

      setOtp("");
      setResendCountdown(60);
      setSuccess("A new verification code has been sent.");
    } catch (error) {
      console.error("RESEND OTP FAILED:", error);
      setError("Unable to resend OTP. Please try again.");
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="flex-1 bg-[#fafafa] flex flex-col relative overflow-x-hidden overflow-y-auto px-4 py-8 md:py-12">

      {/* --- LEFT SIDE DECORATION (Green Craft & Trail) --- */}
      <div className="absolute top-0 left-0 w-64 lg:w-80 h-full pointer-events-none z-0 hidden lg:block">
        {/* Green Dotted Trail */}
        <svg className="absolute top-1/4 -left-10 w-64 h-96 opacity-40" viewBox="0 0 100 150">
          <path
            d="M 100 10 C 50 10, 10 50, 20 100 C 30 140, 80 140, 70 90 C 60 50, 10 50, 0 80"
            fill="none"
            stroke="#16a34a"
            strokeWidth="1.5"
            strokeDasharray="4 5"
          />
        </svg>

        {/* Flying Green Airplane */}
        <motion.div
          animate={{ y: [0, -10, 0], x: [0, 5, 0], rotate: [0, -5, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-[20%] left-20"
        >
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="drop-shadow-lg transform -rotate-12">
            <path d="M21.5 2.5L2 10.5L9.5 13.5L21.5 2.5Z" fill="#4ade80" stroke="#16a34a" strokeWidth="0.5" />
            <path d="M21.5 2.5L14.5 22L9.5 13.5L21.5 2.5Z" fill="#22c55e" stroke="#16a34a" strokeWidth="0.5" />
            <path d="M21.5 2.5L9.5 13.5L9.5 19L12 16Z" fill="#16a34a" />
          </svg>
        </motion.div>
      </div>

      {/* --- RIGHT SIDE DECORATION (Orange Craft & Trail) --- */}
      <div className="absolute top-0 right-0 w-64 lg:w-80 h-full pointer-events-none z-0 hidden lg:block">
        {/* Orange Dotted Trail */}
        <svg className="absolute top-1/3 right-0 w-64 h-96 opacity-40" viewBox="0 0 100 200">
          <path
            d="M 10 10 C 60 30, 90 80, 80 130 C 70 170, 20 170, 30 120 C 40 80, 90 80, 100 110"
            fill="none"
            stroke="#ea580c"
            strokeWidth="1.5"
            strokeDasharray="4 5"
          />
        </svg>

        {/* Flying Orange Airplane */}
        <motion.div
          animate={{ y: [0, 10, 0], x: [0, -5, 0], rotate: [0, 5, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-[25%] right-24"
        >
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="drop-shadow-lg transform rotate-45">
            <path d="M21.5 2.5L2 10.5L9.5 13.5L21.5 2.5Z" fill="#fb923c" stroke="#ea580c" strokeWidth="0.5" />
            <path d="M21.5 2.5L14.5 22L9.5 13.5L21.5 2.5Z" fill="#f97316" stroke="#ea580c" strokeWidth="0.5" />
            <path d="M21.5 2.5L9.5 13.5L9.5 19L12 16Z" fill="#c2410c" />
          </svg>
        </motion.div>
      </div>

      {/* --- CENTERED REGISTER DIALOG BOX --- */}
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, type: "spring", damping: 25, stiffness: 200 }}
        className="w-full max-w-2xl my-auto mx-auto bg-white/95 backdrop-blur-xl rounded-[2.5rem] shadow-[0_8px_30px_rgb(0,0,0,0.08)] border border-gray-100 p-8 sm:p-10 relative z-10"
      >
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.4 }}
          className="text-center mb-8"
        >
          <h1 className="text-3xl font-extrabold text-gray-900 mb-2">Create Account</h1>
          <p className="text-sm font-medium text-gray-500">
            Join our community and start making an impact.
          </p>
        </motion.div>

        {!isOtpStep ? (
          <form onSubmit={handleRegister} className="flex flex-col gap-6">

            {/* Scrollable Form Container */}
            <div className="flex flex-col gap-6 max-h-[55vh] overflow-y-auto pr-2 custom-scrollbar pb-4">

              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3, duration: 0.4 }}
                className="grid grid-cols-1 md:grid-cols-2 gap-5"
              >
                {/* Full Name */}
                <div className="space-y-2">
                  <label className="text-sm font-bold text-gray-700">Full Name</label>
                  <div className="relative group">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-[#16A34A] transition-colors" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="John Doe"
                      className="w-full bg-gray-50 border border-gray-200 rounded-[1.2rem] py-3 pl-11 pr-4 text-gray-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 focus:border-[#16A34A] transition-all hover:bg-gray-100/50"
                    />
                  </div>
                </div>

                {/* Email */}
                <div className="space-y-2">
                  <label className="text-sm font-bold text-gray-700">Email Address</label>
                  <div className="relative group">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-[#16A34A] transition-colors" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full bg-gray-50 border border-gray-200 rounded-[1.2rem] py-3 pl-11 pr-4 text-gray-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 focus:border-[#16A34A] transition-all hover:bg-gray-100/50"
                    />
                  </div>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4, duration: 0.4 }}
                className="grid grid-cols-1 md:grid-cols-2 gap-5"
              >
                {/* Phone */}
                <div className="space-y-2">
                  <label className="text-sm font-bold text-gray-700">Phone</label>
                  <div className="relative group">
                    <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-[#16A34A] transition-colors" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 XXXXX XXXXX"
                      className="w-full bg-gray-50 border border-gray-200 rounded-[1.2rem] py-3 pl-11 pr-4 text-gray-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 focus:border-[#16A34A] transition-all hover:bg-gray-100/50"
                    />
                  </div>
                </div>

              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.5, duration: 0.4 }}
                className="grid grid-cols-1 gap-5"
              >
                {/* Password */}
                <div className="space-y-2">
                  <label className="text-sm font-bold text-gray-700">Password</label>
                  <div className="relative group">
                    {/* Lock Icon */}
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-[#16A34A] transition-colors" />

                    {/* Password Input */}
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-gray-50 border border-gray-200 rounded-[1.2rem] py-3 pl-11 pr-12 text-gray-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 focus:border-[#16A34A] transition-all hover:bg-gray-100/50"
                    />

                    {/* Show / Hide Password */}
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#16A34A] transition-colors focus:outline-none"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                    >
                      {showPassword ? (
                        <EyeOff className="w-5 h-5" />
                      ) : (
                        <Eye className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Confirm Password */}
                <div className="space-y-2">
                  <label className="text-sm font-bold text-gray-700">Confirm Password</label>
                  <div className="relative group">
                    {/* Lock Icon */}
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-[#16A34A] transition-colors" />

                    {/* Confirm Password Input */}
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-gray-50 border border-gray-200 rounded-[1.2rem] py-3 pl-11 pr-12 text-gray-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 focus:border-[#16A34A] transition-all hover:bg-gray-100/50"
                    />

                    {/* Show / Hide Confirm Password */}
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#16A34A] transition-colors focus:outline-none"
                      aria-label={
                        showConfirmPassword
                          ? "Hide confirm password"
                          : "Show confirm password"
                      }
                      aria-pressed={showConfirmPassword}
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-5 h-5" />
                      ) : (
                        <Eye className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                </div>
              </motion.div>

              {/* Location (Simplified - UI Only) */}
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.6, duration: 0.4 }}
                className="grid grid-cols-3 gap-3"
              >
                <input type="text" placeholder="Country" className="w-full bg-gray-50 border border-gray-200 rounded-[1.2rem] py-3 px-4 text-gray-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 focus:border-[#16A34A] transition-all hover:bg-gray-100/50" />
                <input type="text" placeholder="State" className="w-full bg-gray-50 border border-gray-200 rounded-[1.2rem] py-3 px-4 text-gray-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 focus:border-[#16A34A] transition-all hover:bg-gray-100/50" />
                <input type="text" placeholder="City" className="w-full bg-gray-50 border border-gray-200 rounded-[1.2rem] py-3 px-4 text-gray-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 focus:border-[#16A34A] transition-all hover:bg-gray-100/50" />
              </motion.div>
            </div>

            {/* Error and Success Messages */}
            {(error || success) && (
              <div className="text-center">
                {error && <p className="text-red-500 text-sm font-medium">{error}</p>}
                {success && <p className="text-green-600 text-sm font-medium">{success}</p>}
              </div>
            )}

            {/* Submit Button */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7, duration: 0.4 }}
              className="pt-2"
            >
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                disabled={isLoading}
                className="w-full bg-[#16A34A] hover:bg-[#15803d] text-white font-bold py-4 rounded-2xl shadow-lg shadow-green-500/30 transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed relative overflow-hidden group"
              >
                {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Create Account"}
                <span className="absolute inset-0 bg-white/20 opacity-0 group-hover:opacity-100 transition-opacity"></span>
              </motion.button>
            </motion.div>
            <motion.button
              type="button"
              onClick={() => {
                window.location.href =
                  "/api/auth/google";
              }}
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
              className="flex items-center justify-center gap-2 py-3.5 border border-gray-200 rounded-2xl bg-white/80 hover:bg-white transition-colors shadow-sm font-semibold text-gray-700"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              Continue with Google
            </motion.button>
            {/* Login Link */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.8, duration: 0.4 }}
              className="text-center mt-2"
            >
              <p className="text-sm font-medium text-gray-600">
                Already have an account?{" "}
                <Link href="/login" className="font-bold text-[#F97316] hover:text-[#ea580c] transition-colors">
                  Sign In
                </Link>
              </p>
            </motion.div>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="flex flex-col gap-6">

            <div className="flex flex-col gap-6">

              {/* OTP Header */}
              <div className="text-center space-y-4">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-50">
                  <Mail className="h-8 w-8 text-[#16A34A]" />
                </div>

                <h2 className="text-2xl font-extrabold text-gray-900">
                  Verify Your Email
                </h2>

                <p className="text-sm text-gray-500">
                  We sent a six-digit verification code to:
                </p>

                <p className="font-bold text-gray-800 break-all">
                  {registeredEmail}
                </p>
              </div>

              {/* OTP Input */}
              <div className="space-y-2">
                <label className="text-sm font-bold text-gray-700">
                  Enter Verification Code
                </label>

                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) =>
                    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="000000"
                  className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-4 py-4 text-center text-2xl font-bold tracking-[0.5em] text-gray-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20"
                />
              </div>

              {/* Error and Success Messages */}
              {(error || success) && (
                <div className="text-center">
                  {error && (
                    <p className="text-red-500 text-sm font-medium">
                      {error}
                    </p>
                  )}

                  {success && (
                    <p className="text-green-600 text-sm font-medium">
                      {success}
                    </p>
                  )}
                </div>
              )}

              {/* Verify Button */}
              <motion.button
                type="submit"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                disabled={isVerifying || otp.length !== 6}
                className="w-full bg-[#16A34A] hover:bg-[#15803d] text-white font-bold py-4 rounded-2xl shadow-lg shadow-green-500/30 transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isVerifying ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  "Verify Email"
                )}
              </motion.button>

              {/* Resend OTP */}
              <div className="text-center">
                <p className="mb-2 text-sm text-gray-500">
                  Didn't receive the code?
                </p>

                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resendCountdown > 0 || isResending}
                  className="font-bold text-[#F97316] transition-colors hover:text-[#ea580c] disabled:cursor-not-allowed disabled:text-gray-400"
                >
                  {isResending
                    ? "Sending..."
                    : resendCountdown > 0
                      ? `Resend OTP in ${resendCountdown}s`
                      : "Resend OTP"}
                </button>
              </div>

              {/* Back to Login */}
              <div className="text-center">
                <Link
                  href="/login"
                  className="text-sm font-semibold text-gray-500 hover:text-[#16A34A]"
                >
                  Back to Login
                </Link>
              </div>

            </div>

          </form>
        )}
      </motion.div>
    </div>
  );
}
export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#fafafa]">
          <p className="text-sm font-medium text-gray-500">
            Loading registration...
          </p>
        </div>
      }
    >
      <RegisterContent />
    </Suspense>
  );
}