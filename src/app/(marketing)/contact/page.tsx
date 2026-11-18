"use client";

import { useState } from "react";
import { motion, type Variants } from "framer-motion";
import { Turnstile } from "@marsidev/react-turnstile";
import {
  Mail,
  MapPin,
  PhoneCall,
  Clock,
  User,
  MessageSquare,
  Loader2,
  CheckCircle2,
  ArrowRight,
  ArrowUpRight,
} from "lucide-react";

// ============================================================================
// INSTAGRAM (change the link / handle here only, it updates everywhere)
// ============================================================================

const INSTAGRAM_URL = "https://www.instagram.com/nishkam.samarpan";
const INSTAGRAM_HANDLE = "@nishkam.samarpan";

// Instagram logo as a small inline icon (newer versions of lucide-react
// removed brand icons, so this keeps your build safe)
function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}


export default function ContactPage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });

  const [submitError, setSubmitError] = useState("");

  // Form submission handler

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (isSubmitting) return;

    setIsSubmitting(true);
    setSubmitError("");

    try {
 const response = await fetch("/api/contact", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    ...formData,
    turnstileToken,
  }),
});

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to send your message.",
        );
      }

      setIsSubmitted(true);
      setFormData({
        name: "",
        email: "",
        subject: "",
        message: "",
      });
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Unable to send your message. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };


  // Animation variants
  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.1 },
    },
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 15 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { type: "spring", stiffness: 100, damping: 15 },
    },
  };

  return (
    <div className="w-full min-h-[100dvh] bg-[#f8fafc] flex flex-col relative overflow-x-hidden font-sans text-gray-800">

      {/* --- BACKGROUND GRAPHICS --- */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0 flex items-center justify-center">
        {/* Subtle Ambient Orbs */}
        <motion.div
          animate={{ scale: [1, 1.1, 1], opacity: [0.15, 0.25, 0.15] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-[-10%] right-[-5%] w-[260px] h-[260px] sm:w-[450px] sm:h-[450px] bg-green-200 rounded-full blur-[70px] sm:blur-[90px]"
        />
        <motion.div
          animate={{ scale: [1, 1.15, 1], opacity: [0.1, 0.2, 0.1] }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut", delay: 2 }}
          className="absolute bottom-[-10%] left-[-10%] w-[280px] h-[280px] sm:w-[500px] sm:h-[500px] bg-slate-200 rounded-full blur-[80px] sm:blur-[100px]"
        />

        {/* SUBTLE PROFESSIONAL DOTTED TRAIL */}
        <svg className="absolute w-full h-full z-0 pointer-events-none" viewBox="0 0 1000 1000" preserveAspectRatio="none">
          <path
            d="M -50 1050 Q 450 550 1050 -50"
            fill="none"
            stroke="#cbd5e1"
            strokeWidth="1.5"
            strokeDasharray="6 6"
            strokeLinecap="round"
            opacity="0.6"
          />
        </svg>

        {/* Flying Orange Paper Craft */}
        <motion.div
          animate={{ y: [0, -12, 0], x: [0, 12, 0], rotate: [15, 20, 15] }}
          transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
          className="absolute bottom-[12%] left-[4%] lg:left-[8%]"
        >
          <svg width="35" height="35" viewBox="0 0 24 24" fill="none" className="drop-shadow-xl transform rotate-[-20deg] opacity-80">
            <path d="M21.5 2.5L2 10.5L9.5 13.5L21.5 2.5Z" fill="#fb923c" stroke="#ea580c" strokeWidth="0.5" />
            <path d="M21.5 2.5L14.5 22L9.5 13.5L21.5 2.5Z" fill="#f97316" stroke="#ea580c" strokeWidth="0.5" />
            <path d="M21.5 2.5L9.5 13.5L9.5 19L12 16Z" fill="#c2410c" />
          </svg>
        </motion.div>

        {/* Small Green Accent Craft */}
        <motion.div
          animate={{ y: [0, 10, 0], rotate: [45, 40, 45] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 1 }}
          className="absolute top-[8%] right-[5%] lg:right-[8%]"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="drop-shadow-md opacity-70">
            <path d="M22 2L11 13" stroke="#16a34a" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M22 2L15 22L11 13L2 9L22 2Z" fill="#22c55e" stroke="#16a34a" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </motion.div>
      </div>

      {/* CONTAINER CONTENT */}
      <motion.div
        className="relative z-10 mx-auto w-full min-w-0 max-w-6xl px-4 pt-6 pb-10 sm:px-6 lg:px-8"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* HEADER SECTION - COMPACT */}
        <motion.div variants={itemVariants} className="text-center max-w-3xl mx-auto mb-6 lg:mb-8">

          <h1 className="text-3xl font-black tracking-tight text-gray-900 sm:text-4xl lg:text-5xl mb-3">
            We'd love to <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#16A34A] to-green-600">hear from you</span>
          </h1>
          <p className="text-sm sm:text-base font-medium text-gray-600 leading-relaxed max-w-2xl mx-auto">
            Have a question, want to volunteer, or support our mission? Send us a message.
          </p>
        </motion.div>

        {/* TWO COLUMN GRID LAYOUT - CENTERED AND COMPACT */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 lg:gap-8 items-start lg:items-center">

          {/* LEFT COLUMN: GET IN TOUCH */}
          <motion.div variants={itemVariants} className="lg:col-span-2 space-y-3 min-w-0">
            <div className="mb-2 hidden lg:block">
              <h2 className="text-xl font-black text-gray-900 tracking-tight">Get in Touch</h2>
              <p className="text-xs text-gray-500 font-medium">Reach out directly via our channels.</p>
            </div>

            {/* Address Card */}
            <div className="bg-white/90 backdrop-blur-xl rounded-2xl border border-gray-200/80 p-4 sm:p-5 shadow-[0_5px_15px_rgb(0,0,0,0.02)] hover:border-green-300 hover:shadow-md transition-all duration-300">
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-100/70 border border-orange-200/60 text-[#F97316]">
                  <MapPin className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-gray-900 mb-0.5">📍 Address</h3>
                  <p className="text-xs font-medium text-gray-600 leading-snug">
                    Shivnagar shegaon road, Telhara<br />
                    444108 Akola Maharashtra
                  </p>
                </div>
              </div>
            </div>

            {/* Email Card */}
            <div className="bg-white/90 backdrop-blur-xl rounded-2xl border border-gray-200/80 p-4 sm:p-5 shadow-[0_5px_15px_rgb(0,0,0,0.02)] hover:border-green-300 hover:shadow-md transition-all duration-300">
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-100/70 border border-green-200/60 text-[#16A34A]">
                  <Mail className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-gray-900 mb-0.5">✉ Email</h3>
                  <a href="mailto:nishkamsamarpan@gmail.com" className="text-xs font-bold text-gray-600 hover:text-[#16A34A] transition-colors break-all">
                    nishkamsamarpan@gmail.com
                  </a>
                </div>
              </div>
            </div>

            {/* Phone Card */}
            <div className="bg-white/90 backdrop-blur-xl rounded-2xl border border-gray-200/80 p-4 sm:p-5 shadow-[0_5px_15px_rgb(0,0,0,0.02)] hover:border-green-300 hover:shadow-md transition-all duration-300">
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100/70 border border-blue-200/60 text-blue-600">
                  <PhoneCall className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-gray-900 mb-0.5">📞 Phone</h3>
                  <a href="tel:+91951126535" className="text-xs font-bold text-gray-600 hover:text-blue-600 transition-colors">
                    +91 9511 26535 <br />
                    +91 80106 05039
                  </a>
                </div>
              </div>
            </div>

            {/* Office Hours Card */}
            <div className="bg-white/90 backdrop-blur-xl rounded-2xl border border-gray-200/80 p-4 sm:p-5 shadow-[0_5px_15px_rgb(0,0,0,0.02)] hover:border-green-300 hover:shadow-md transition-all duration-300">
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-100/70 border border-purple-200/60 text-purple-600">
                  <Clock className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-gray-900 mb-0.5">🕐 Office Hours</h3>
                  <p className="text-xs font-medium text-gray-600">Mon - Sat: 9:00 AM - 6:00 PM IST</p>
                </div>
              </div>
            </div>

            {/* Instagram Card (whole card is a link) */}
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Follow Nishkam Samarpan Foundation on Instagram (opens in a new tab)"
              className="group/ig block bg-white/90 backdrop-blur-xl rounded-2xl border border-gray-200/80 p-4 sm:p-5 shadow-[0_5px_15px_rgb(0,0,0,0.02)] hover:border-[#ee2a7b]/40 hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ee2a7b] focus-visible:ring-offset-2"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] text-white shadow-sm transition-transform duration-300 group-hover/ig:rotate-6">
                  <InstagramIcon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-gray-900 mb-0.5">📸 Instagram</h3>
                  <p className="text-xs font-bold text-gray-600 group-hover/ig:text-[#ee2a7b] transition-colors truncate">
                    {INSTAGRAM_HANDLE}
                  </p>
                  <p className="text-[11px] font-medium text-gray-400 mt-0.5">
                    Follow our daily work &amp; stories
                  </p>
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-gray-300 transition-all duration-300 group-hover/ig:text-[#ee2a7b] group-hover/ig:translate-x-0.5 group-hover/ig:-translate-y-0.5" />
              </div>
            </a>

          </motion.div>

          {/* RIGHT COLUMN: SEND US A MESSAGE FORM */}
          <motion.div variants={itemVariants} className="lg:col-span-3 min-w-0">
            <div className="bg-white/90 backdrop-blur-2xl rounded-3xl border border-gray-200/80 p-5 sm:p-8 shadow-[0_15px_40px_rgb(0,0,0,0.04)]">

              {isSubmitted ? (
                /* SUCCESS SUBMISSION STATE */
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col items-center text-center py-8 sm:py-10"
                >
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-50 border-4 border-green-100 mb-5">
                    <CheckCircle2 className="h-8 w-8 text-[#16A34A]" />
                  </div>
                  <h3 className="text-xl font-extrabold text-gray-900 mb-2">Message Received!</h3>
                  <p className="text-sm text-gray-500 font-medium max-w-sm mx-auto mb-6">
                    Thank you for contacting us. Our team will read your message and respond shortly.
                  </p>
                  <button
                    onClick={() => setIsSubmitted(false)}
                    className="inline-flex items-center justify-center rounded-xl bg-gray-100 px-5 py-3 text-xs font-bold text-gray-700 hover:bg-gray-200 transition-colors"
                  >
                    Send Another Message
                  </button>
                </motion.div>
              ) : (
                /* FORM INPUT STATE */
                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                  <div className="mb-1">
                    <h2 className="text-xl font-black text-gray-900">Send a Message</h2>
                  </div>

                  {/* Top Row: Name & Email for Desktop */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Full Name */}
                    <div className="space-y-1.5 min-w-0">
                      <label className="text-xs font-bold text-gray-700">Full Name</label>
                      <div className="relative group">
                        <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-[#16A34A] transition-colors" />
                        <input
                          type="text"
                          name="name"
                          value={formData.name}
                          onChange={(e) =>
                            setFormData({ ...formData, name: e.target.value })
                          }
                          required
                          maxLength={120}
                          autoComplete="name"
                          placeholder="Your Name"
                          className="w-full bg-gray-50/80 border border-gray-200 rounded-xl py-3 sm:py-2.5 pl-10 pr-4 text-base sm:text-sm text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 focus:border-[#16A34A] focus:bg-white transition-all"
                        />
                      </div>
                    </div>

                    {/* Email Address */}
                    <div className="space-y-1.5 min-w-0">
                      <label className="text-xs font-bold text-gray-700">Email Address</label>
                      <div className="relative group">
                        <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-[#16A34A] transition-colors" />
                        <input
                          type="email"
                          name="email"
                          value={formData.email}
                          onChange={(e) =>
                            setFormData({ ...formData, email: e.target.value })
                          }
                          required
                          maxLength={254}
                          autoComplete="email"
                          placeholder="name@example.com"
                          className="w-full bg-gray-50/80 border border-gray-200 rounded-xl py-3 sm:py-2.5 pl-10 pr-4 text-base sm:text-sm text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 focus:border-[#16A34A] focus:bg-white transition-all"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Subject */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-700">Subject</label>
                    <div className="relative group">
                      <MessageSquare className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-[#16A34A] transition-colors" />
                      <input
                        type="text"
                        name="subject"
                        value={formData.subject}
                        onChange={(e) =>
                          setFormData({ ...formData, subject: e.target.value })
                        }
                        required
                        maxLength={200}
                        placeholder="Briefly describe your inquiry"
                        className="w-full bg-gray-50/80 border border-gray-200 rounded-xl py-3 sm:py-2.5 pl-10 pr-4 text-base sm:text-sm text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 focus:border-[#16A34A] focus:bg-white transition-all"
                      />
                    </div>
                  </div>

                  {/* Message */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-700">Message</label>
                    <textarea
                      name="message"
                      value={formData.message}
                      onChange={(e) =>
                        setFormData({ ...formData, message: e.target.value })
                      }
                      required
                      minLength={1}
                      maxLength={5000}
                      rows={3}
                      placeholder="Write your message here..."
                      className="w-full bg-gray-50/80 border border-gray-200 rounded-xl p-3.5 text-base sm:text-sm text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 focus:border-[#16A34A] focus:bg-white transition-all resize-none"
                    />
                  </div>

                <div className="space-y-2 max-w-full overflow-x-auto">
  <Turnstile
    key={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
    siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
    onSuccess={(token) => {
      setTurnstileToken(token);
      setSubmitError("");
    }}
    onExpire={() => {
      setTurnstileToken("");
      setSubmitError("Security check expired. Please verify again.");
    }}
    onError={() => {
      setTurnstileToken("");
      setSubmitError(
        "Security check failed to load. Please refresh and try again."
      );
    }}
  />

  {!turnstileToken && (
    <p className="text-xs text-gray-500">
      Please complete the security check before sending your message.
    </p>
  )}
</div>

                  {/* Submit Button */}
                  {submitError && (
                    <p
                      role="alert"
                      className="text-sm font-medium text-red-600 break-words"
                    >
                      {submitError}
                    </p>
                  )}
                  <motion.button
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                    disabled={isSubmitting || !turnstileToken}
                    className="w-full mt-1 bg-[#16A34A] hover:bg-[#15803d] text-white font-bold py-3.5 sm:py-3 rounded-xl shadow-[0_4px_12px_rgba(22,163,74,0.2)] transition-all flex items-center justify-center gap-2 text-sm disabled:opacity-70 disabled:cursor-not-allowed group"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      <>
                        Send Message
                        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                      </>
                    )}
                  </motion.button>
                </form>
              )}
            </div>
          </motion.div>

        </div>
      </motion.div>

    </div>
  );
}