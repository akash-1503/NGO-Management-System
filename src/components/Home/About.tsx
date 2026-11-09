"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import { Heart, Leaf, ArrowRight, Users } from "lucide-react";

export default function About() {
  return (
    <section
      id="about"
      className="relative w-full py-12 sm:py-16 lg:py-20 xl:py-24 bg-white overflow-hidden"
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl 2xl:max-w-[1440px]">

        {/* Mobile: 1 column | Tablet (md): 2 columns | Laptop+ (lg): 12-column row */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 md:gap-10 lg:gap-8 items-center">

          {/* LEFT: Logo & Floating Badges */}
          <motion.div
            initial={{ opacity: 0, x: -40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
            className="md:col-span-2 lg:col-span-5 relative min-w-0 flex justify-center lg:justify-start py-6 sm:py-8"
          >

            {/* Background Blob */}
            <div
              className="absolute top-4 left-1/2 -translate-x-1/2 lg:left-8 lg:translate-x-0
              w-[80%] max-w-[380px] h-[90%] bg-[#f0f8f1]
              rounded-[40%_60%_70%_30%/40%_50%_60%_50%]
              -z-10 -rotate-6"
            />

            {/* Main Foundation Logo */}
            <div
              className="relative w-[min(76vw,320px)] sm:w-[340px] lg:w-[380px] max-w-full
              aspect-square rounded-full overflow-hidden border border-white
              shadow-xl z-10 bg-white flex items-center justify-center"
            >
              <Image
                src="/ngo-logo.png"
                alt="Nishkam Samarpan Foundation logo"
                fill
                sizes="(max-width: 640px) 76vw, (max-width: 1024px) 340px, 380px"
                className="object-contain p-5 sm:p-7 lg:p-8"
                priority
              />
            </div>

            {/* Floating Heart Badge */}
            <motion.div
              animate={{ y: [-5, 5, -5] }}
              transition={{
                duration: 4,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="absolute top-5 left-0 sm:left-4 md:left-[18%] lg:left-6
              w-12 h-12 sm:w-16 sm:h-16 bg-green-600 rounded-full
              flex items-center justify-center border-4 border-white
              shadow-lg z-20"
            >
              <Heart className="w-5 h-5 sm:w-7 sm:h-7 text-white fill-white" />
            </motion.div>

            {/* Floating Leaf Badge */}
            <motion.div
              animate={{ y: [5, -5, 5] }}
              transition={{
                duration: 5,
                repeat: Infinity,
                ease: "easeInOut",
                delay: 1,
              }}
              className="absolute bottom-12 left-0 sm:left-4 md:left-[20%] lg:left-10
              w-12 h-12 sm:w-16 sm:h-16
              bg-gradient-to-tr from-orange-500 to-orange-400
              rounded-full flex items-center justify-center
              border-4 border-white shadow-lg z-20"
            >
              <Leaf className="w-5 h-5 sm:w-7 sm:h-7 text-white fill-white" />
            </motion.div>

            {/* Decorative Dotted Arc */}
            <svg
              className="absolute bottom-0 right-2 sm:right-8 md:right-[18%] lg:right-16
              w-16 h-16 sm:w-24 sm:h-24 text-green-600 z-0 pointer-events-none"
              viewBox="0 0 100 100"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M 10 90 A 80 80 0 0 0 90 10"
                stroke="currentColor"
                strokeWidth="4"
                strokeDasharray="1 8"
                strokeLinecap="round"
              />
            </svg>

          </motion.div>


          {/* MIDDLE: About Text */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="md:col-span-1 lg:col-span-4 min-w-0 flex flex-col gap-4 sm:gap-5 px-1 sm:px-4 md:px-0"
          >

            <div>
              <h2 className="text-2xl min-[400px]:text-3xl sm:text-4xl lg:text-[2.5rem]
              font-extrabold text-gray-900 leading-[1.2] break-words">
                Driven by Compassion.
                <br />
                Committed to{" "}
                <span className="text-green-600 relative inline-block">
                  Change.

                  {/* Green Underline */}
                  <span className="absolute -bottom-1 left-0
                  w-full h-1.5 bg-green-600 rounded-full" />
                </span>
              </h2>
            </div>

            <p className="text-gray-500 text-sm sm:text-base
            leading-relaxed mt-2">
              Nishkam Samarpan Foundation is a non-profit organization
              working towards the holistic development of society.
              We believe in selfless service (Nishkam Seva) and
              dedication (Samarpan) to create a more equitable and
              compassionate world.
            </p>

            <motion.a
              whileHover={{ x: 5 }}
              href="#learn-more"
              className="flex items-center gap-2 text-green-600
              font-bold hover:text-green-700 w-max max-w-full mt-2 group
              min-h-[44px] py-2"
            >
              Learn More About Us

              <ArrowRight
                className="w-5 h-5 shrink-0 transition-transform
                group-hover:translate-x-1"
              />
            </motion.a>

          </motion.div>


          {/* RIGHT: Mission Card */}
          <motion.div
            initial={{ opacity: 0, x: 40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="md:col-span-1 lg:col-span-3 min-w-0 mt-2 lg:mt-0 w-full"
          >

            <div
              className="bg-white rounded-3xl sm:rounded-[2rem]
              p-5 sm:p-6 lg:p-8 shadow-[0_15px_50px_-10px_rgba(0,0,0,0.08)]
              border border-gray-100 flex flex-col gap-4 sm:gap-5 h-full"
            >

              {/* Card Icon */}
              <div
                className="w-12 h-12 sm:w-14 sm:h-14 bg-green-50 rounded-2xl
                flex items-center justify-center text-green-600"
              >
                <Users className="w-7 h-7 sm:w-8 sm:h-8" />
              </div>

              {/* Mission Content */}
              <div className="flex flex-col gap-3">

                <h3 className="text-lg sm:text-xl font-extrabold text-gray-900">
                  Our Mission
                </h3>

                <p className="text-gray-500 text-sm leading-loose">
                  To uplift underserved communities through sustainable
                  initiatives in education, healthcare, and empowerment.
                </p>

              </div>

              {/* Decorative Progress Line */}
              <div className="w-full h-1 bg-gray-100 rounded-full
              overflow-hidden mt-4">

                <motion.div
                  initial={{ width: 0 }}
                  whileInView={{ width: "35%" }}
                  viewport={{ once: true }}
                  transition={{
                    duration: 1,
                    delay: 0.8,
                    ease: "easeOut",
                  }}
                  className="h-full bg-orange-500 rounded-full"
                />

              </div>

            </div>

          </motion.div>

        </div>
      </div>
    </section>
  );
}