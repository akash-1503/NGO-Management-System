"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { Variants } from "framer-motion";
import {
  Search,
  Calendar,
  Users,
  MapPin,
  Clock,
  Download,
  LayoutGrid,
  Ticket,
  Mail,
  CheckCircle2,
  XCircle,
  LoaderCircle,
} from "lucide-react";

// ============================================================================
// INTERFACES
// ============================================================================

interface Registration {
  id: string;
  eventId: string;
  userName: string;
  userEmail: string;
  eventName: string;
  eventDate: string;
  eventLocation: string;
  registeredAt: string;
  eventStatus: "UPCOMING" | "ACTIVE" | "COMPLETED" | "CANCELLED";
  attendanceStatus: "NOT_MARKED" | "PRESENT" | "ABSENT" | "LATE";
}

// ============================================================================
// UTILITY FORMATTERS
// ============================================================================

const formatDate = (date: string) => {
  if (!date) return "-";
  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatDateTime = (date: string) => {
  if (!date) return "-";
  return new Date(date).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

// ============================================================================
// MAIN PAGE COMPONENT
// ============================================================================

export default function AdminRegistrationsPage() {
  const [mounted, setMounted] = useState(false);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [stats, setStats] = useState({
    totalRegistrations: 0,
    upcomingEvents: 0,
    latestRegistration: null as string | null,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatingRegistrationId, setUpdatingRegistrationId] =
    useState<string | null>(null);

  const [issuingRegistrationId, setIssuingRegistrationId] =
    useState<string | null>(null);

  const [certificateMessage, setCertificateMessage] = useState("");

  const [attendanceMessage, setAttendanceMessage] = useState("");

  useEffect(() => {
    setMounted(true);

    const fetchRegistrations = async () => {
      try {
        setLoading(true);

        const response = await fetch("/api/admin/registrations", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message || "Failed to load registrations.");
        }

        if (!result.success) {
          throw new Error(result.message || "Failed to load registrations.");
        }

        setRegistrations(result.data.registrations);
        setStats(result.data.stats);

      } catch (error) {
        console.error("Failed to load registrations:", error);
        setRegistrations([]);
      } finally {
        setLoading(false);
      }
    };

    fetchRegistrations();
  }, []);

  const markAttendance = async (
    registrationId: string,
    status: "PRESENT" | "ABSENT"
  ) => {
    try {
      setUpdatingRegistrationId(registrationId);
      setAttendanceMessage("");

      const response = await fetch(
        "/api/admin/registrations/attendance",
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            registrationId,
            status,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error ||
          result.message ||
          "Failed to update attendance."
        );
      }

      // Update the displayed status after the server confirms success.
      setRegistrations((currentRegistrations) =>
        currentRegistrations.map((registration) =>
          registration.id === registrationId
            ? { ...registration, attendanceStatus: status }
            : registration
        )
      );

      setAttendanceMessage(
        `Attendance marked ${status === "PRESENT" ? "Present" : "Absent"}.`
      );
    } catch (error) {
      console.error("Failed to mark attendance:", error);

      setAttendanceMessage(
        error instanceof Error
          ? error.message
          : "Failed to update attendance."
      );
    } finally {
      setUpdatingRegistrationId(null);
    }
  };

  const issueCertificate = async (registrationId: string) => {
    try {
      setIssuingRegistrationId(registrationId);
      setCertificateMessage("");

      const response = await fetch("/api/admin/certificates", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ registrationId }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Failed to issue the certificate."
        );
      }

      setCertificateMessage(
        `Certificate issued successfully. Number: ${result.data.certificateNumber}`
      );
    } catch (error) {
      console.error("Failed to issue certificate:", error);

      setCertificateMessage(
        error instanceof Error
          ? error.message
          : "Failed to issue the certificate."
      );
    } finally {
      setIssuingRegistrationId(null);
    }
  };

  // --- FILTERING ---
  const filteredRegistrations = registrations.filter(reg =>
    reg.userName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    reg.eventName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    reg.userEmail.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // --- HELPERS ---
  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  };

  // --- ANIMATIONS ---
  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.1 } }
  };
  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } }
  };

  return (
    <div className="relative flex flex-col gap-6 md:gap-8 min-h-screen pb-24 overflow-x-hidden w-full min-w-0 bg-[#fafafa]">

      {/* ==================================================== */}
      {/* --- BACKGROUND ELEMENTS (CLEAN/WHITE THEME) --- */}
      {/* ==================================================== */}
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute top-[10%] right-[5%] w-[180px] h-[180px] sm:w-[300px] sm:h-[300px] opacity-10 mix-blend-multiply">
          <svg className="absolute w-full h-full" viewBox="0 0 200 200" fill="none">
            <path d="M 50 150 C 50 50, 150 50, 200 150" stroke="#3b82f6" strokeWidth="2" strokeDasharray="6 8" strokeLinecap="round" opacity="0.4" />
          </svg>
          <motion.div animate={{ y: [-15, 15, -15], rotate: [0, -10, 0] }} transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }} className="absolute top-10 left-10">
            <LayoutGrid className="w-10 h-10 text-blue-400 opacity-60 drop-shadow-md" />
          </motion.div>
        </div>
      </div>

      {/* ==================================================== */}
      {/* --- 1. HEADER SECTION --- */}
      {/* ==================================================== */}
      <motion.div variants={containerVariants} initial="hidden" animate="show" className="relative z-10 px-4 sm:px-6 md:px-8 mt-4 sm:mt-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 md:gap-6">
          <div className="min-w-0">
            <motion.h1 variants={itemVariants} className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-gray-900 tracking-tight mb-2">
              Event Registrations
            </motion.h1>
            <motion.p variants={itemVariants} className="text-[13px] sm:text-[14px] font-bold text-gray-500 max-w-2xl">
              Track who is attending your upcoming events and activities.
            </motion.p>
          </div>
        </div>
      </motion.div>

      {/* ==================================================== */}
      {/* --- 2. QUICK STATISTICS --- */}
      {/* ==================================================== */}
      <motion.div variants={containerVariants} initial="hidden" animate="show" className="relative z-10 grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 px-4 sm:px-6 md:px-8">
        <motion.div variants={itemVariants} className="bg-white rounded-[1.25rem] sm:rounded-[1.5rem] p-4 sm:p-6 border border-gray-200 shadow-sm flex items-center gap-4 sm:gap-5 min-w-0">
          <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center">
            <Users className="w-6 h-6 sm:w-7 sm:h-7 text-blue-600" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest mb-1">Total Registrations</p>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-gray-900">{stats.totalRegistrations}</h3>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="bg-white rounded-[1.25rem] sm:rounded-[1.5rem] p-4 sm:p-6 border border-gray-200 shadow-sm flex items-center gap-4 sm:gap-5 min-w-0">
          <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-2xl bg-green-50 border border-green-100 flex items-center justify-center">
            <Calendar className="w-6 h-6 sm:w-7 sm:h-7 text-green-600" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest mb-1">Upcoming Events</p>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
              {stats.upcomingEvents}
            </h3>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="bg-white rounded-[1.25rem] sm:rounded-[1.5rem] p-4 sm:p-6 border border-gray-200 shadow-sm flex items-center gap-4 sm:gap-5 min-w-0">
          <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-2xl bg-orange-50 border border-orange-100 flex items-center justify-center">
            <Ticket className="w-6 h-6 sm:w-7 sm:h-7 text-orange-600" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest mb-1">Latest Registration</p>
            <h3 className="text-[15px] font-extrabold text-gray-900 leading-tight mt-1 break-words">
              {stats.latestRegistration ? formatDateTime(stats.latestRegistration) : "-"}
            </h3>
          </div>
        </motion.div>
      </motion.div>

      {/* ==================================================== */}
      {/* --- 3. SEARCH CONTROLS --- */}
      {/* ==================================================== */}
      <div className="relative z-10 px-4 sm:px-6 md:px-8 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 md:gap-6">
        <div className="relative w-full md:w-96">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by user or event name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-4 py-3.5 bg-white border border-gray-300 rounded-full text-base sm:text-[13px] font-bold text-gray-900 placeholder-gray-400 focus:ring-2 focus:ring-blue-500/20 outline-none shadow-sm transition-all"
          />
        </div>
      </div>

      {attendanceMessage && (
        <div
          role="status"
          aria-live="polite"
          className="relative z-10 mx-4 sm:mx-6 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-bold text-gray-700 md:mx-8 break-words"
        >
          {attendanceMessage}
        </div>
      )}

      {certificateMessage && (
        <div
          role="status"
          aria-live="polite"
          className="relative z-10 mx-4 sm:mx-6 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-bold text-gray-700 md:mx-8 break-words"
        >
          {certificateMessage}
        </div>
      )}

      {/* ==================================================== */}
      {/* --- 4. REGISTRATIONS DATA TABLE --- */}
      {/* ==================================================== */}
      <div className="relative z-10 px-4 sm:px-6 md:px-8 min-w-0">

        {loading ? (
          // LOADING STATE SKELETON
          <div className="bg-white rounded-[1.5rem] sm:rounded-[2rem] border border-gray-200 shadow-sm p-4 sm:p-6 overflow-hidden">
            <div className="flex gap-4 mb-6">
              <div className="w-full h-12 bg-gray-100 animate-pulse rounded-xl"></div>
            </div>
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} className="flex items-center gap-4 sm:gap-6 py-4 border-t border-gray-50">
                <div className="w-12 h-12 shrink-0 rounded-full bg-gray-100 animate-pulse"></div>
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-100 rounded-full w-1/2 sm:w-1/4 animate-pulse"></div>
                  <div className="h-3 bg-gray-100 rounded-full w-2/3 sm:w-1/3 animate-pulse"></div>
                </div>
                <div className="hidden sm:block w-32 h-4 bg-gray-100 rounded-full animate-pulse"></div>
                <div className="hidden sm:block w-24 h-4 bg-gray-100 rounded-full animate-pulse"></div>
              </div>
            ))}
          </div>
        ) : (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-[1.5rem] sm:rounded-[2rem] border border-gray-200 shadow-sm overflow-hidden">

            {/* ---------- Mobile / tablet / small laptop: card layout (below 1280px) ---------- */}
            <div className="xl:hidden">
              <AnimatePresence>
                {filteredRegistrations.map((reg) => (
                  <motion.div
                    key={reg.id}
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="p-4 sm:p-5 border-b border-gray-100 last:border-b-0"
                  >
                    {/* User */}
                    <div className="flex items-center gap-3 sm:gap-4">
                      <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-extrabold text-[13px] border border-blue-200 shrink-0">
                        {getInitials(reg.userName)}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="font-extrabold text-gray-900 text-[14px] break-words">{reg.userName}</span>
                        <span className="font-bold text-gray-500 text-[11px] flex items-center gap-1.5 mt-0.5 min-w-0">
                          <Mail className="w-3 h-3 shrink-0" /> <span className="break-all">{reg.userEmail}</span>
                        </span>
                      </div>
                    </div>

                    {/* Event + dates */}
                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="flex flex-col min-w-0">
                        <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-1">Event</span>
                        <span className="font-extrabold text-gray-900 text-[14px] break-words">{reg.eventName}</span>
                        <span className="font-bold text-gray-500 text-[11px] flex items-center gap-1.5 mt-0.5 min-w-0">
                          <MapPin className="w-3 h-3 shrink-0" /> <span className="break-words">{reg.eventLocation}</span>
                        </span>
                      </div>

                      <div className="flex flex-col gap-2 min-w-0">
                        <div>
                          <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-1 block">Event Date</span>
                          <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-blue-500 shrink-0" />
                            <span className="font-bold text-gray-700 text-[13px]">{formatDate(reg.eventDate)}</span>
                          </div>
                        </div>
                        <div>
                          <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-1 block">Registered At</span>
                          <div className="inline-flex items-center gap-2 bg-gray-100 border border-gray-200 px-3 py-1.5 rounded-lg shadow-sm max-w-full">
                            <Clock className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                            <span className="font-extrabold text-gray-700 text-[12px]">{formatDateTime(reg.registeredAt)}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Attendance */}
                    <div className="mt-4 pt-4 border-t border-gray-100">
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest">Attendance</span>
                        <span
                          className={`text-xs font-extrabold ${reg.attendanceStatus === "PRESENT"
                              ? "text-green-700"
                              : reg.attendanceStatus === "ABSENT"
                                ? "text-red-700"
                                : reg.attendanceStatus === "LATE"
                                  ? "text-orange-700"
                                  : "text-gray-500"
                            }`}
                        >
                          {reg.attendanceStatus === "NOT_MARKED"
                            ? "Not marked"
                            : reg.attendanceStatus === "PRESENT"
                              ? "Present"
                              : reg.attendanceStatus === "ABSENT"
                                ? "Absent"
                                : "Late"}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => markAttendance(reg.id, "PRESENT")}
                          disabled={updatingRegistrationId !== null}
                          title="Mark participant present"
                          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-green-200 bg-green-50 px-2.5 py-2 text-xs font-bold text-green-700 transition hover:bg-green-100 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {updatingRegistrationId === reg.id ? (
                            <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          Present
                        </button>

                        <button
                          type="button"
                          onClick={() => markAttendance(reg.id, "ABSENT")}
                          disabled={updatingRegistrationId !== null}
                          title="Mark participant absent"
                          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-xs font-bold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {updatingRegistrationId === reg.id ? (
                            <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5" />
                          )}
                          Absent
                        </button>
                      </div>
                    </div>

                    {/* Certificate */}
                    <div className="mt-4 pt-4 border-t border-gray-100">
                      <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-2 block">Certificate</span>
                      {reg.eventStatus === "COMPLETED" &&
                      reg.attendanceStatus === "PRESENT" ? (
                        <button
                          type="button"
                          onClick={() => issueCertificate(reg.id)}
                          disabled={issuingRegistrationId !== null}
                          className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {issuingRegistrationId === reg.id ? (
                            <LoaderCircle className="h-4 w-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4" />
                          )}
                          Issue Certificate
                        </button>
                      ) : (
                        <span className="text-xs font-medium text-gray-400">
                          {reg.eventStatus !== "COMPLETED"
                            ? "Event not completed"
                            : "Attendance required"}
                        </span>
                      )}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            {/* ---------- Large laptop / desktop: table layout (1280px and above) ---------- */}
            {/* No horizontal scroll: table fits the container, text wraps */}
            <div className="hidden xl:block w-full">
              <table className="w-full table-fixed text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="w-[22%] py-4 px-4 text-[10px] font-extrabold text-gray-500 uppercase tracking-widest">User Details</th>
                    <th className="w-[20%] py-4 px-4 text-[10px] font-extrabold text-gray-500 uppercase tracking-widest">Event Name</th>
                    <th className="w-[11%] py-4 px-4 text-[10px] font-extrabold text-gray-500 uppercase tracking-widest">Event Date</th>
                    <th className="w-[17%] py-4 px-4 text-[10px] font-extrabold text-gray-500 uppercase tracking-widest text-center">Registered At</th>
                    <th className="w-[18%] py-4 px-4 text-[10px] font-extrabold text-gray-500 uppercase tracking-widest text-center">
                      Attendance
                    </th>
                    <th className="w-[12%] py-4 px-4 text-center text-[10px] font-extrabold text-gray-500 uppercase tracking-widest">
                      Certificate
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  <AnimatePresence>
                    {filteredRegistrations.map((reg) => (
                      <motion.tr
                        key={reg.id}
                        layout
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="hover:bg-gray-50 transition-colors group"
                      >
                        {/* COLUMN 1: User */}
                        <td className="py-4 px-4 align-middle">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-extrabold text-[13px] border border-blue-200 shrink-0">
                              {getInitials(reg.userName)}
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="font-extrabold text-gray-900 text-[14px] break-words">{reg.userName}</span>
                              <span className="font-bold text-gray-500 text-[11px] flex items-start gap-1.5 mt-0.5 min-w-0">
                                <Mail className="w-3 h-3 shrink-0 mt-0.5" />
                                <span className="break-all">{reg.userEmail}</span>
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* COLUMN 2: Event Name */}
                        <td className="py-4 px-4 align-middle">
                          <div className="flex flex-col min-w-0">
                            <span className="font-extrabold text-gray-900 text-[14px] break-words">{reg.eventName}</span>
                            <span className="font-bold text-gray-500 text-[11px] flex items-start gap-1.5 mt-0.5 min-w-0">
                              <MapPin className="w-3 h-3 shrink-0 mt-0.5" />
                              <span className="break-words">{reg.eventLocation}</span>
                            </span>
                          </div>
                        </td>

                        {/* COLUMN 3: Event Date */}
                        <td className="py-4 px-4 align-middle">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-blue-500 shrink-0" />
                            <span className="font-bold text-gray-700 text-[13px]">{formatDate(reg.eventDate)}</span>
                          </div>
                        </td>

                        {/* COLUMN 4: Registered At */}
                        <td className="py-4 px-4 text-center align-middle">
                          <div className="inline-flex items-center gap-2 bg-gray-100 border border-gray-200 px-3 py-1.5 rounded-lg shadow-sm max-w-full">
                            <Clock className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                            <span className="font-extrabold text-gray-700 text-[12px]">{formatDateTime(reg.registeredAt)}</span>
                          </div>
                        </td>

                        {/* COLUMN 5: Attendance */}
                        <td className="py-4 px-4 align-middle">
                          <div className="flex flex-col items-center gap-2">
                            <span
                              className={`text-xs font-extrabold ${reg.attendanceStatus === "PRESENT"
                                  ? "text-green-700"
                                  : reg.attendanceStatus === "ABSENT"
                                    ? "text-red-700"
                                    : reg.attendanceStatus === "LATE"
                                      ? "text-orange-700"
                                      : "text-gray-500"
                                }`}
                            >
                              {reg.attendanceStatus === "NOT_MARKED"
                                ? "Not marked"
                                : reg.attendanceStatus === "PRESENT"
                                  ? "Present"
                                  : reg.attendanceStatus === "ABSENT"
                                    ? "Absent"
                                    : "Late"}
                            </span>

                            <div className="flex flex-wrap items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => markAttendance(reg.id, "PRESENT")}
                                disabled={updatingRegistrationId !== null}
                                title="Mark participant present"
                                className="inline-flex items-center gap-1 rounded-lg border border-green-200 bg-green-50 px-2.5 py-2 text-xs font-bold text-green-700 transition hover:bg-green-100 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {updatingRegistrationId === reg.id ? (
                                  <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                )}
                                Present
                              </button>

                              <button
                                type="button"
                                onClick={() => markAttendance(reg.id, "ABSENT")}
                                disabled={updatingRegistrationId !== null}
                                title="Mark participant absent"
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-xs font-bold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {updatingRegistrationId === reg.id ? (
                                  <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <XCircle className="h-3.5 w-3.5" />
                                )}
                                Absent
                              </button>
                            </div>
                          </div>
                        </td>

                        {/* COLUMN 6: Certificate */}
                        <td className="py-4 px-4 text-center align-middle">
                          {reg.eventStatus === "COMPLETED" &&
                          reg.attendanceStatus === "PRESENT" ? (
                            <button
                              type="button"
                              onClick={() => issueCertificate(reg.id)}
                              disabled={issuingRegistrationId !== null}
                              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {issuingRegistrationId === reg.id ? (
                                <LoaderCircle className="h-4 w-4 animate-spin shrink-0" />
                              ) : (
                                <CheckCircle2 className="h-4 w-4 shrink-0" />
                              )}
                              Issue Certificate
                            </button>
                          ) : (
                            <span className="text-xs font-medium text-gray-400">
                              {reg.eventStatus !== "COMPLETED"
                                ? "Event not completed"
                                : "Attendance required"}
                            </span>
                          )}
                        </td>

                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>

            {filteredRegistrations.length === 0 && (
              <div className="py-16 sm:py-24 px-4 flex flex-col items-center justify-center text-center">
                <div className="w-16 h-16 bg-gray-50 border border-gray-200 rounded-full flex items-center justify-center mb-4 shadow-sm">
                  <Search className="w-8 h-8 text-gray-400" />
                </div>
                <h3 className="text-[16px] font-extrabold text-gray-900 mb-2">No Registrations Found</h3>
                <p className="text-[13px] font-bold text-gray-500 max-w-sm">
                  {searchQuery ? "No users or events match your current search query." : "No one has registered for any events yet."}
                </p>
              </div>
            )}
          </motion.div>
        )}
      </div>

    </div>
  );
}