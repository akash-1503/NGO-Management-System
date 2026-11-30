"use client";

import { motion } from "framer-motion";
import { Play, Heart, Users, BookOpen, Activity, Leaf } from "lucide-react";
import Link from "next/link";
import Image from "next/image";

export default function Hero() {
  return (
    <section className="relative flex items-center w-full min-h-[100vh] -mt-24 pt-32 sm:pt-36 pb-64 sm:pb-60 md:pb-32 overflow-visible">
  
{/* Responsive Background Images */}
<div className="absolute inset-0 z-0 overflow-hidden">

  {/* Desktop / Laptop Background - Landscape */}
  <motion.div
    animate={{ scale: [1, 1.05, 1] }}
    transition={{
      duration: 12,
      repeat: Infinity,
      ease: "linear"
    }}
    className="hidden md:block absolute inset-0"
  >
    <Image
      src="/ngo_image.png"
      alt="Nishkam Samarpan Foundation"
      fill
      priority
      sizes="100vw"
      className="object-cover object-center"
    />
  </motion.div>

  {/* Mobile Background - Portrait */}
  <motion.div
    animate={{ scale: [1, 1.04, 1] }}
    transition={{
      duration: 12,
      repeat: Infinity,
      ease: "linear"
    }}
    className="block md:hidden absolute inset-0"
  >
    <Image
      src="/mobile image.png"
      alt="Nishkam Samarpan Foundation mobile"
      fill
      priority
      sizes="100vw"
      className="object-cover object-center"
    />
  </motion.div>

  {/* Desktop Gradient Overlay */}
  <div className="hidden md:block absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent"></div>

  {/* Mobile Gradient Overlay */}
  <div className="block md:hidden absolute inset-0 bg-gradient-to-b from-black/55 via-black/40 to-black/70"></div>

</div>


      <div className="container mx-auto px-4 sm:px-6 md:px-6 lg:px-8 relative z-10 w-full max-w-7xl">
        <div className="w-full max-w-3xl">

          {/* --- LEFT CONTENT --- */}
          <div className="flex flex-col items-start gap-4 sm:gap-5 md:gap-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="flex items-center gap-2 text-green-400 font-bold text-base sm:text-lg tracking-wide"
            >
              Together, We Can <Leaf className="w-5 h-5 text-green-400" />
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold leading-tight text-white drop-shadow-lg break-words"
            >
              Serve Selflessly,<br />
              <span className="text-[#f97316]">
                Empower Lives
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-base sm:text-lg md:text-xl text-gray-200 max-w-xl leading-relaxed drop-shadow-md"
            >
              Nishkam Samarpan Foundation is dedicated to uplifting communities through education, healthcare, and sustainable development. We serve selflessly for a better tomorrow.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4 mt-2 sm:mt-4 w-full sm:w-auto"
            >
      
<Link
  href="/donate"
  className="bg-[#f97316] text-white inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 sm:px-8 py-3.5 sm:py-4 rounded-full font-bold text-base sm:text-lg shadow-lg shadow-orange-500/40 hover:-translate-y-1 transition-transform"
>
  Donate Now
  <Heart className="w-5 h-5 fill-current" />
</Link>


             <motion.div
  whileHover={{ scale: 1.03 }}
  whileTap={{ scale: 0.97 }}
  className="w-full sm:w-auto"
>
  <Link
    href="/gallary"
   className="inline-flex items-center justify-center gap-3 w-full sm:w-auto px-6 sm:px-8 py-3.5 sm:py-4 rounded-full font-bold text-base sm:text-lg text-white bg-white/10 backdrop-blur-md border border-white/20 shadow-sm hover:bg-white/20 transition-all"
  >
    <div className="bg-white text-green-700 p-2 rounded-full flex items-center justify-center">
      <Play className="w-3 h-3 fill-current ml-0.5" />
    </div>
    Watch Our Story
  </Link>
</motion.div>
            </motion.div>
          </div>
        </div>
      </div>


      {/* --- BOTTOM STATS BANNER --- */}
      <div className="absolute bottom-6 sm:bottom-8 md:-bottom-16 left-1/2 -translate-x-1/2 w-[92%] sm:w-[95%] max-w-6xl bg-white/95 backdrop-blur-xl rounded-2xl sm:rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-gray-100 py-5 sm:py-6 md:py-8 px-3 sm:px-6 lg:px-12 z-40">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 md:gap-8 md:divide-x divide-gray-200/80">

          <div className="flex items-center gap-2 sm:gap-4 px-1 sm:px-4 min-w-0">
            <div className="bg-green-100 text-green-600 p-2 sm:p-3 md:p-4 rounded-full shrink-0"><Users className="w-5 h-5 sm:w-6 sm:h-6 md:w-8 md:h-8 fill-current" /></div>
            <div className="min-w-0">
              <h3 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-gray-900">25,000+</h3>
              <p className="text-xs sm:text-sm text-gray-600 font-medium">Lives Impacted</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4 px-1 sm:px-4 min-w-0">
            <div className="bg-orange-100 text-[#f97316] p-2 sm:p-3 md:p-4 rounded-full shrink-0"><BookOpen className="w-5 h-5 sm:w-6 sm:h-6 md:w-8 md:h-8 fill-current" /></div>
            <div className="min-w-0">
              <h3 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-gray-900">120+</h3>
              <p className="text-xs sm:text-sm text-gray-600 font-medium">Education Centers</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4 px-1 sm:px-4 min-w-0">
            <div className="bg-green-100 text-green-600 p-2 sm:p-3 md:p-4 rounded-full shrink-0"><Activity className="w-5 h-5 sm:w-6 sm:h-6 md:w-8 md:h-8" /></div>
            <div className="min-w-0">
              <h3 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-gray-900">50+</h3>
              <p className="text-xs sm:text-sm text-gray-600 font-medium">Health Camps</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4 px-1 sm:px-4 min-w-0">
            <div className="bg-orange-100 text-[#f97316] p-2 sm:p-3 md:p-4 rounded-full shrink-0"><Users className="w-5 h-5 sm:w-6 sm:h-6 md:w-8 md:h-8 fill-current" /></div>
            <div className="min-w-0">
              <h3 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-gray-900">500+</h3>
              <p className="text-xs sm:text-sm text-gray-600 font-medium">Volunteers</p>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}