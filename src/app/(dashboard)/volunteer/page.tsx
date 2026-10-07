"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, Variants } from "framer-motion";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Megaphone,
  MessageSquare,
  MapPin,
  UserCheck,
  ShieldCheck,
  AlertCircle
} from "lucide-react";

// --- TYPESCRIPT INTERFACES ---
interface DashboardData {
  volunteer: {
    id: string;
    volunteerCode: string;
    fullName: string;
    joinedDate: string;
    designation: string;
    currentProgram: string;
  };
stats: {
  programsAssigned: number;
  eventsAssigned: number;
  campaignsAssigned: number;
  unreadMessages: number;
};
  completedEvents: {
    id: string;
    title: string;
    description: string;
    location: string;
    eventDate: string;
    completedAt: string;
  }[];
}

export default function VolunteerDashboard() {
  // --- STATE ---
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // --- FETCH DATA ---
  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        setLoading(true);
        const res = await fetch("/api/volunteer/dashboard", {
          cache: "no-store",
        });

        if (!res.ok) {
          const text = await res.text();
          console.log(text);
          throw new Error(`HTTP ${res.status}`);
        }

        const json = await res.json();

        if (json.success) {
          setData(json.data);
        } else {
          setError(json.message || "Failed to load dashboard data.");
        }
      } catch (err) {
        console.error(err);
        setError("An unexpected error occurred while fetching dashboard data.");
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, []);

  // --- HELPERS ---
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good Morning";
    if (hour < 18) return "Good Afternoon";
    return "Good Evening";
  };

  const getFirstName = (fullName: string) => {
    return fullName ? fullName.split(" ")[0] : "Volunteer";
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
  };



  // --- ANIMATION VARIANTS ---
  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.1 } }
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-8 min-h-screen pb-10 p-4 animate-pulse">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div className="space-y-3">
            <div className="h-10 bg-white/50 rounded-2xl w-72" />
            <div className="h-6 bg-white/50 rounded-xl w-96" />
          </div>

          <div className="h-12 bg-white/50 rounded-full w-32" />
        </div>

        {/* Primary Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-white/50 rounded-[2rem]" />
          ))}
        </div>

        {/* Completed Event Tasks */}
        <div className="h-96 bg-white/50 rounded-[2.5rem]" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <AlertCircle className="w-16 h-16 text-red-400 mb-4 opacity-50" />
        <h2 className="text-xl font-extrabold text-gray-800">Oops! Something went wrong.</h2>
        <p className="text-gray-500 font-bold mt-2">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-6 px-6 py-2.5 bg-gray-900 text-white rounded-full font-bold hover:bg-gray-800 transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col gap-8 min-h-screen pb-10">

      {/* --- BACKGROUND ANIMATIONS --- */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute top-0 right-10 w-[300px] h-[300px] opacity-60 mix-blend-multiply">
          <svg className="absolute w-full h-full" viewBox="0 0 200 200" fill="none">
            <path d="M 0 200 C 50 100, 150 100, 200 0" stroke="#16a34a" strokeWidth="2" strokeDasharray="6 6" strokeLinecap="round" opacity="0.3" />
          </svg>
          <motion.div
            animate={{ y: [-5, 5, -5], x: [-5, 5, -5], rotate: [-2, 2, -2] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
            className="absolute top-12 right-12"
          >
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="transform rotate-45 drop-shadow-md">
              <path d="M21.5 2.5L2 10.5L9.5 13.5L21.5 2.5Z" fill="#4ade80" opacity="0.8" />
              <path d="M21.5 2.5L14.5 22L9.5 13.5L21.5 2.5Z" fill="#16a34a" />
            </svg>
          </motion.div>
        </div>

        <div className="absolute bottom-20 left-[-50px] w-[400px] h-[200px] opacity-40 mix-blend-multiply">
          <svg className="absolute w-full h-full" viewBox="0 0 400 200" fill="none">
            <path d="M 0 100 Q 100 0, 200 100 T 400 100" stroke="#f97316" strokeWidth="2" strokeDasharray="5 7" strokeLinecap="round" opacity="0.4" />
          </svg>
          <motion.div
            animate={{ x: [0, 400], y: [0, -100, 0] }}
            transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
            className="absolute top-[100px] left-0"
          >
            <div className="w-3 h-3 bg-[#f97316] rounded-full shadow-[0_0_10px_rgba(249,115,22,0.8)]" />
          </motion.div>
        </div>
      </div>


     {/* --- PAGE HEADER --- */}

<motion.div
  variants={containerVariants}
  initial="hidden"
  animate="show"
  className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6 mt-4"
>
  {/* LEFT: VOLUNTEER INFORMATION */}

  <div>
    <motion.h1
      variants={itemVariants}
      className="text-3xl font-extrabold text-gray-900 tracking-tight flex items-center gap-3"
    >
      {getGreeting()}, {getFirstName(data.volunteer.fullName)} 👋
    </motion.h1>

    <motion.div
      variants={itemVariants}
      className="flex flex-wrap items-center gap-3 mt-4"
    >
      <span className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg text-[11px] font-extrabold uppercase tracking-widest">
        <UserCheck className="w-3.5 h-3.5 text-gray-400" />
        {data.volunteer.volunteerCode}
      </span>

      <span className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 text-[#16a34a] rounded-lg text-[11px] font-extrabold uppercase tracking-widest border border-green-100">
        <ShieldCheck className="w-3.5 h-3.5" />
        {data.volunteer.designation}
      </span>

      <span className="text-[12px] font-bold text-gray-400">
        Joined: {formatDate(data.volunteer.joinedDate)} • Current:{" "}
        <strong className="text-gray-700">
          {data.volunteer.currentProgram}
        </strong>
      </span>
    </motion.div>
  </div>

  {/* RIGHT: MESSAGES BUTTON */}

  <motion.button
    variants={itemVariants}
    onClick={() => router.push("/features/messages")}
    className="relative self-start md:self-auto flex items-center gap-2 px-5 py-3 bg-white border border-gray-200 rounded-full text-sm font-extrabold text-gray-700 hover:border-[#16a34a] hover:text-[#16a34a] transition-all shadow-sm"
  >
    <MessageSquare className="w-4 h-4" />

  <span>Messages</span>

{data.stats.unreadMessages > 0 && (
  <span
    className="w-2.5 h-2.5 rounded-full bg-red-500 shadow-sm"
    aria-label="Unread messages"
  />
)}
  </motion.button>
</motion.div>
      

     {/* --- PRIMARY STATS --- */}

<motion.div
  variants={containerVariants}
  initial="hidden"
  animate="show"
  className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-6"
>
  {[
    {
      label: "Programs Assigned",
      value: data.stats.programsAssigned,
      icon: BookOpen,
      color: "text-blue-500",
      bg: "bg-blue-50",
    },
    {
      label: "Events Assigned",
      value: data.stats.eventsAssigned,
      icon: Calendar,
      color: "text-[#f97316]",
      bg: "bg-orange-50",
    },
    {
      label: "Campaigns Assigned",
      value: data.stats.campaignsAssigned,
      icon: Megaphone,
      color: "text-purple-500",
      bg: "bg-purple-50",
    },
  ].map((stat, i) => (
    <motion.div
      key={i}
      variants={itemVariants}
      className="bg-white/80 backdrop-blur-xl rounded-[2rem] p-6 border border-white/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:-translate-y-1 transition-transform group"
    >
      <div
        className={`w-12 h-12 rounded-[1.2rem] ${stat.bg} ${stat.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}
      >
        <stat.icon className="w-6 h-6" />
      </div>

      <h3 className="text-3xl font-extrabold text-gray-900">
        {stat.value}
      </h3>

      <p className="text-[11px] font-extrabold text-gray-400 mt-1 uppercase tracking-widest">
        {stat.label}
      </p>
    </motion.div>
  ))}
</motion.div>

      {/* --- MAIN DASHBOARD GRID --- */}
  <div className="relative z-10">

          {/* Completed Event Tasks */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="bg-white/80 backdrop-blur-xl rounded-[2.5rem] p-8 border border-white/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)]"
          >
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-xl font-extrabold text-gray-900">
                  Completed Event Tasks
                </h2>

                <p className="text-[12px] font-bold text-gray-400 mt-1">
                  Events you have successfully completed
                </p>
              </div>

              <span className="px-3 py-1 bg-green-50 text-[#16a34a] rounded-full text-[11px] font-extrabold uppercase tracking-widest border border-green-100">
                {data.completedEvents.length} Completed
              </span>
            </div>

            {data.completedEvents.length === 0 ? (
              <div className="py-16 flex flex-col items-center justify-center text-center">
                <CheckCircle2 className="w-14 h-14 text-gray-200 mb-4" />

                <p className="text-gray-500 font-bold text-[14px]">
                  No completed event tasks yet.
                </p>

                <p className="text-gray-400 font-medium text-[12px] mt-1">
                  Complete an assigned event to see it here.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {data.completedEvents.map((event) => (
                  <div
                    key={event.id}
                    className="p-5 rounded-[1.5rem] bg-green-50/50 border border-green-100 transition-all hover:border-green-200 hover:shadow-sm"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">

                      {/* Event Information */}
                      <div className="flex items-start gap-4">
                        <div className="w-11 h-11 rounded-[1rem] bg-green-100 flex items-center justify-center shrink-0">
                          <CheckCircle2 className="w-5 h-5 text-[#16a34a]" />
                        </div>

                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="px-2.5 py-1 bg-green-100 text-[#16a34a] rounded-full text-[9px] font-extrabold uppercase tracking-widest">
                              Completed
                            </span>
                          </div>

                          <h3 className="text-[16px] font-extrabold text-gray-900">
                            {event.title}
                          </h3>

                          <p className="text-[12px] font-bold text-gray-500 flex items-center gap-1.5 mt-2">
                            <MapPin className="w-3.5 h-3.5" />
                            {event.location}
                          </p>

                          <p className="text-[11px] font-bold text-gray-400 mt-1">
                            Event Date: {formatDate(event.eventDate)}
                          </p>
                        </div>
                      </div>

                      {/* Completion Information */}
                      <div className="sm:text-right">
                        <p className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest">
                          Completed On
                        </p>

                        <p className="text-[12px] font-extrabold text-[#16a34a] mt-1">
                          {formatDate(event.completedAt)}
                        </p>
                      </div>

                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </div>

      </div>        
  );
}