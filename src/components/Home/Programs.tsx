
"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Swiper, SwiperSlide } from "swiper/react";
import {
  Autoplay,
  Navigation,
  Pagination,
} from "swiper/modules";

import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";

interface Program {
  id: string;
  name: string;
  coverImage: string | null;
  createdAt: string;
}

export default function Programs() {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

 
async function fetchPrograms() {
  try {
    const response = await fetch("/api/public/programs", {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    });

    const responseText = await response.text();

    let result;

    try {
      result = JSON.parse(responseText);
    } catch {
      result = { message: responseText };
    }

    console.log("Programs API status:", response.status);
    console.log("Programs API response:", result);

    if (!response.ok) {
      throw new Error(
        result.message || `API failed with status ${response.status}`
      );
    }

    if (result.success && Array.isArray(result.data)) {
      setPrograms(result.data);
    } else {
      setPrograms([]);
    }
  } catch (error) {
    if (
      error instanceof Error &&
      error.name !== "AbortError"
    ) {
      console.error("Homepage programs error:", error);
      setPrograms([]);
    }
  } finally {
    if (!controller.signal.aborted) {
      setLoaded(true);
    }
  }
}

    fetchPrograms();

    return () => {
      controller.abort();
    };
  }, []);

  // Do not render the section until the API response arrives.
  // Also hide the complete section when no programs exist.
  if (!loaded || programs.length === 0) {
    return null;
  }

  const formatCreatedAt = (date: string) => {
    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Date unavailable";
    }

    return parsedDate.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    
    });
  };

  return (
    <section
      id="programs"
      className="relative py-24 bg-[#fafafa] overflow-hidden"
    >
      {/* Custom Swiper Navigation Styling */}
      <style jsx global>{`
        .swiper-button-next,
        .swiper-button-prev {
          background-color: #ffffff;
          width: 46px !important;
          height: 46px !important;
          border-radius: 50%;
          box-shadow: 0 4px 15px rgba(0, 0, 0, 0.08);
          border: 1px solid #f3f4f6;
        }

        .swiper-button-next::after,
        .swiper-button-prev::after {
          font-size: 16px !important;
          color: #4b5563 !important;
          font-weight: 800 !important;
        }

        .swiper-button-disabled {
          opacity: 0.3 !important;
        }
      `}</style>

      {/* Background Organic Curve */}
      <div className="absolute top-0 left-0 w-full h-64 bg-white rounded-br-[100%] z-0 pointer-events-none opacity-60" />

      <div className="container mx-auto px-4 md:px-8 relative z-10 max-w-[1400px]">

        {/* Section Header */}
        <div className="text-center max-w-xl mx-auto mb-16">
          <motion.span
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-green-600 font-extrabold tracking-widest uppercase text-[10px] mb-2 block"
          >
            WHAT WE DO
          </motion.span>

          <motion.h2
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-3xl md:text-4xl font-extrabold text-gray-900 flex flex-col items-center gap-1"
          >
            Our Programs

            <svg
              width="40"
              height="8"
              viewBox="0 0 40 8"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="mt-1"
            >
              <path
                d="M2 6C6.5 6 9.5 2 14 2C18.5 2 21.5 6 26 6C30.5 6 33.5 2 38 2"
                stroke="#16a34a"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </motion.h2>
        </div>

        {/* Programs Carousel */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="relative px-2 md:px-12"
        >
         

<Swiper
  modules={[Autoplay, Navigation, Pagination]}
  spaceBetween={24}
  slidesPerView={1}
  centeredSlides={false}
  centerInsufficientSlides={true}
  watchOverflow={true}
  breakpoints={{
    640: {
      slidesPerView: 2,
    },
    900: {
      slidesPerView: 3,
    },
    1200: {
      slidesPerView: 4,
    },
  }}
  navigation={programs.length > 1}
  autoplay={
    programs.length > 1
      ? {
          delay: 3500,
          disableOnInteraction: false,
          pauseOnMouseEnter: true,
        }
      : false
  }
  className="pb-12"
>
            {programs.map((program) => (
              <SwiperSlide key={program.id} className="py-4">
                <div className="bg-white rounded-[1.5rem] p-3 shadow-sm hover:shadow-md border border-gray-100 group hover:-translate-y-2 transition-all duration-300 h-full flex flex-col">

                  {/* Program Cover Image */}
                  <div className="relative h-44 w-full rounded-[1.2rem] overflow-hidden bg-gray-100">
                    {program.coverImage ? (
                      <img
                        src={program.coverImage}
                        alt={program.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400 text-sm">
                        Image unavailable
                      </div>
                    )}
                  </div>

                  {/* Program Details */}
                  <div className="pt-5 pb-3 px-3 flex flex-col flex-grow">
                    <h3 className="text-[1.1rem] font-bold text-gray-900 leading-tight mb-3">
                      {program.name}
                    </h3>

                    <p className="text-gray-500 text-[12px] font-medium leading-relaxed mt-auto">
                      Created on: {formatCreatedAt(program.createdAt)}
                    </p>
                  </div>

                </div>
              </SwiperSlide>
            ))}
          </Swiper>
        </motion.div>
      </div>

      {/* Animated Paper Airplane */}
      <div className="absolute bottom-12 right-2 md:right-12 w-48 h-32 z-20 pointer-events-none hidden lg:block">

        {/* Wavy Dotted Green Trail */}
        <svg
          className="absolute bottom-4 right-14 w-32 h-16 opacity-60"
          viewBox="0 0 100 50"
        >
          <path
            d="M 0 45 Q 40 50 80 15"
            fill="none"
            stroke="#22c55e"
            strokeWidth="2"
            strokeDasharray="6 4"
            strokeLinecap="round"
          />
        </svg>

        {/* Flying Yellow Craft */}
        <motion.div
          animate={{
            y: [0, -8, 4, 0],
            x: [0, 4, -2, 0],
            rotate: [0, -2, 2, 0],
          }}
          transition={{
            duration: 4,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="absolute top-2 right-0"
        >
          <svg
            width="44"
            height="44"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="drop-shadow-md transform rotate-12"
          >
            <path
              d="M21.5 2.5L2 10.5L9.5 13.5L21.5 2.5Z"
              fill="#FDE047"
              stroke="#EAB308"
              strokeWidth="0.5"
            />

            <path
              d="M21.5 2.5L14.5 22L9.5 13.5L21.5 2.5Z"
              fill="#FACC15"
              stroke="#EAB308"
              strokeWidth="0.5"
            />

            <path
              d="M21.5 2.5L9.5 13.5L9.5 19L12 16Z"
              fill="#EAB308"
            />
          </svg>
        </motion.div>
      </div>
    </section>
  );
}
