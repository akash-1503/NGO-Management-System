"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Send, Mail, Phone, MapPin, Globe, ChevronRight, ArrowUpRight } from "lucide-react";

// ============================================================================
// SOCIAL / CONTACT LINKS (change them here only, they update everywhere)
// ============================================================================

const INSTAGRAM_URL = "https://www.instagram.com/nishkam.samarpan";
const NGO_EMAIL = "nishkamsamarpan@gmail.com";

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

export default function Footer() {
  return (
    <footer className="bg-[#fafafa] border-t border-gray-100 pt-16 sm:pt-20 md:pt-24 pb-8 relative overflow-hidden w-full text-gray-800">

      {/* --- BACKGROUND THEME ELEMENTS (Craft & Dotted Line) --- */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0 flex items-center justify-center">
        {/* Sweeping Green Dotted Trail */}
        <svg className="absolute w-full h-full opacity-30 top-0 left-0" viewBox="0 0 1200 400" preserveAspectRatio="none">
          <path
            d="M -100 350 C 200 400, 400 50, 800 150 C 1000 200, 1100 50, 1300 100"
            fill="none"
            stroke="#16a34a"
            strokeWidth="2"
            strokeDasharray="6 8"
            strokeLinecap="round"
          />
        </svg>

        {/* Animated Green Paper Airplane */}
        <motion.div
          animate={{ y: [0, -15, 0], x: [0, 10, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
          className="absolute bottom-[20%] left-[5%] opacity-40 sm:opacity-60"
        >
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="transform -rotate-12">
            <path d="M22 2L11 13" stroke="#16a34a" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M22 2L15 22L11 13L2 9L22 2Z" fill="#22c55e" stroke="#16a34a" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </motion.div>

        {/* Animated Orange Paper Airplane */}
        <motion.div
          animate={{
            y: [-10, 10, -10],
            x: [-5, 5, -5],
            rotate: [-2, 2, -2],
          }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut", delay: 1 }}
          className="absolute top-[15%] right-[8%] opacity-50 sm:opacity-80"
        >
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="drop-shadow-lg transform rotate-12">
            <path d="M21.5 2.5L2 10.5L9.5 13.5L21.5 2.5Z" fill="#fb923c" stroke="#ea580c" strokeWidth="0.5" />
            <path d="M21.5 2.5L14.5 22L9.5 13.5L21.5 2.5Z" fill="#f97316" stroke="#ea580c" strokeWidth="0.5" />
            <path d="M21.5 2.5L9.5 13.5L9.5 19L12 16Z" fill="#c2410c" />
          </svg>
        </motion.div>
      </div>

      {/* --- FOOTER CONTENT --- */}
      <div className="container mx-auto px-4 sm:px-6 md:px-6 lg:px-8 relative z-10 w-full max-w-7xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-10 sm:gap-12 lg:gap-8 mb-12 md:mb-16">

          {/* Brand & Desc */}
          <div className="flex flex-col gap-5 sm:gap-6 lg:pr-6 min-w-0">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="w-10 h-10 shrink-0 rounded-full bg-gradient-to-tr from-[#16a34a] to-green-400 flex items-center justify-center text-white font-extrabold text-xl shadow-lg shadow-green-500/30 group-hover:rotate-12 transition-transform">
                N
              </div>
              <span className="font-extrabold text-xl sm:text-2xl tracking-tight text-gray-900 drop-shadow-sm">
                Nishkam<span className="text-[#f97316]">NGO</span>
              </span>
            </Link>
            <p className="text-gray-500 font-medium text-sm leading-relaxed">
              We are a non-profit organization dedicated to empowering communities and creating sustainable futures for those in need. Serve selflessly, empower lives.
            </p>

            {/* Instagram + Email buttons (wrap on small screens) */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Instagram */}
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Follow Nishkam Samarpan Foundation on Instagram (opens in a new tab)"
                className="group/ig inline-flex min-h-[44px] items-center gap-2.5 rounded-full border border-gray-200 bg-white pl-1.5 pr-4 py-1.5 text-sm font-bold text-gray-600 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#ee2a7b]/40 hover:text-[#ee2a7b] hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ee2a7b] focus-visible:ring-offset-2"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] text-white transition-transform duration-300 group-hover/ig:rotate-12">
                  <InstagramIcon className="h-4 w-4" />
                </span>
                Instagram
              </a>

            </div>
          </div>

          {/* Quick Links */}
          <div className="min-w-0 lg:pl-8">
            <h4 className="text-lg font-extrabold text-gray-900 mb-4 sm:mb-6">Quick Links</h4>
            <ul className="flex flex-col gap-3 sm:gap-4">
              {[
                { name: "Home", href: "/" },
                { name: "About", href: "/about" },
                { name: "Gallery", href: "/gallary" },
                { name: "Contact", href: "/contact" },
              ].map((link, i) => (
                <li key={i}>
                  <Link
                    href={link.href}
                    className="text-sm font-bold text-gray-500 hover:text-[#f97316] transition-colors flex items-center gap-2 group py-1"
                  >
                    <ChevronRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-[#f97316] group-hover:translate-x-1 transition-all" />
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Info */}
          <div className="min-w-0">
            <h4 className="text-lg font-extrabold text-gray-900 mb-4 sm:mb-6">Contact Us</h4>
            <ul className="flex flex-col gap-4 sm:gap-5">
              <li className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-green-50 flex items-center justify-center shrink-0 mt-0.5 text-[#16a34a]">
                  <MapPin className="w-4 h-4" />
                </div>
                <span className="text-sm font-bold text-gray-500 leading-relaxed mt-1.5 min-w-0 break-words">
                  Shivnagar shegaon road, Telhara,<br /> 444108 Akola Maharashtra
                </span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-green-50 flex items-center justify-center shrink-0 text-[#16a34a]">
                  <Phone className="w-4 h-4" />
                </div>
                <span className="text-sm font-bold text-gray-500 min-w-0">+91 9511 26535 <br />+91 80106 05039</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-green-50 flex items-center justify-center shrink-0 text-[#16a34a]">
                  <Mail className="w-4 h-4" />
                </div>
                <span className="text-sm font-bold text-gray-500 min-w-0 break-all">{NGO_EMAIL}</span>
              </li>
            </ul>
          </div>

          {/* Newsletter */}
          <div className="min-w-0">
            <h4 className="text-lg font-extrabold text-gray-900 mb-4 sm:mb-6">Newsletter</h4>
            <p className="text-sm font-bold text-gray-500 mb-4 leading-relaxed">
              Subscribe to our newsletter to get the latest impact updates.
            </p>
            <form className="flex flex-col gap-3" onSubmit={(e) => e.preventDefault()}>
              <div className="relative">
                <input
                  type="email"
                  required
                  placeholder="Email Address"
                  className="w-full bg-white border border-gray-200 rounded-[1.2rem] py-3.5 px-5 text-base sm:text-sm font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 focus:border-[#16A34A] transition-all shadow-sm hover:bg-gray-50/50"
                />
              </div>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="bg-[#f97316] hover:bg-[#ea580c] text-white flex items-center justify-center gap-2 w-full py-3.5 rounded-[1.2rem] font-bold shadow-[0_8px_20px_rgba(249,115,22,0.25)] transition-all text-sm"
              >
                Contact us <Send className="w-4 h-4" />
              </motion.button>
            </form>
          </div>

        </div>

        {/* --- DEVELOPER CREDIT (simple, professional, with hover effects) --- */}
        <div className="flex justify-center mb-8 px-1">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            whileHover={{ y: -4 }}
            whileTap={{ scale: 0.99 }}
            className="group w-full max-w-md sm:max-w-xl flex flex-col sm:flex-row items-center gap-4 sm:gap-5 bg-white border border-gray-200 hover:border-[#16a34a]/40 rounded-2xl px-4 sm:px-5 py-4 text-center sm:text-left shadow-sm hover:shadow-md transition-[border-color,box-shadow] duration-300"
          >

            {/* Circular avatar: zooms and tilts slightly on hover / tap */}
            <motion.div
              whileHover={{ scale: 1.1, rotate: 6 }}
              whileTap={{ scale: 0.95 }}
              transition={{ type: "spring", stiffness: 300, damping: 18 }}
              className="w-16 h-16 shrink-0 rounded-full bg-[#16a34a] ring-4 ring-green-50 group-hover:ring-green-100 flex items-center justify-center text-white font-bold text-lg tracking-wide cursor-pointer transition-[box-shadow] duration-300"
            >
              {/* Change to developer's initials */}
              AD
            </motion.div>

            {/* Developer details */}
            <div className="flex flex-col gap-1 min-w-0 w-full">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                Developed by
              </span>
              {/* Change developer name */}
              <h5 className="text-base font-bold text-gray-900 leading-tight group-hover:text-[#16a34a] transition-colors duration-300">
                Akash Dandale
              </h5>
               <span className="text-sm font-medium text-gray-500 group-hover:text-[#16a34a] transition-colors duration-300">
                Full Stack Developer
              </span>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-center sm:items-start gap-x-5 gap-y-1.5 mt-1">
                {/* Email link: icon moves + underline slides in on hover */}
                <a
                  href="mailto:akashdandalework@gmail.com"
                  className="group/link relative text-[13px] font-medium text-gray-500 hover:text-[#16a34a] transition-colors flex items-center gap-1.5 break-all"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0 group-hover/link:-translate-y-0.5 transition-transform duration-300" />
                  <span className="relative">
                   akashdandalework@gmail.com
                    <span className="absolute left-0 -bottom-0.5 h-px w-0 bg-[#16a34a] group-hover/link:w-full transition-all duration-300" />
                  </span>
                </a>

                {/* Portfolio link: globe spins + arrow appears on hover */}
                <a
                  href="https://akashdandale.vercel.app/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group/link relative text-[13px] font-medium text-gray-500 hover:text-[#f97316] transition-colors flex items-center gap-1.5 break-all"
                >
                  <Globe className="w-3.5 h-3.5 shrink-0 group-hover/link:rotate-[360deg] transition-transform duration-700" />
                  <span className="relative">
                    akashdandale.vercel.app
                    <span className="absolute left-0 -bottom-0.5 h-px w-0 bg-[#f97316] group-hover/link:w-full transition-all duration-300" />
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0 opacity-0 -translate-x-1 translate-y-1 group-hover/link:opacity-100 group-hover/link:translate-x-0 group-hover/link:translate-y-0 transition-all duration-300" />
                </a>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-gray-200/60 pt-6 sm:pt-8 flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left">
          <p className="text-gray-400 text-[13px] font-bold">
            &copy; {new Date().getFullYear()} Nishkam Samarpan Foundation. All Rights Reserved.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13px] font-bold text-gray-400">
            <Link href="#" className="hover:text-[#16a34a] transition-colors">Privacy Policy</Link>
            <Link href="#" className="hover:text-[#16a34a] transition-colors">Terms of Service</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}