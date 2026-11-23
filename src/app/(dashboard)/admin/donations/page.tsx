"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Download, Eye, Receipt, Edit3, Trash2,
  X, Mail, Printer, CreditCard, Banknote, Smartphone, CheckCircle2,
  ChevronDown, AlertCircle
} from "lucide-react";

// ============================================================================
// TYPES
// ============================================================================
// Mirrors the Prisma Donation model — this replaces the old dummy records.

type Donation = {
  id: string;

  donorName: string;
  donorEmail: string | null;
  donorPhone: string | null;

  amount: number;

  donationMode: "ONLINE" | "OFFLINE";

  paymentMethod: string | null;

  status:
  | "PENDING"
  | "SUCCESS"
  | "FAILED"
  | "REFUNDED";

  remarks: string | null;

  campaign: {
    id: string;
    title: string;
  } | null;

  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;

  transactionId: string | null;

  receiptNumber: string | null;

  donatedByAdmin: boolean;

  donatedAt: string;
  createdAt: string;
};

// Helper components for Badges
const StatusBadge = ({ status }: { status: string }) => {
  if (status === "SUCCESS") {
    return (
      <span className="bg-green-50 text-[#16a34a] px-3 py-1 rounded-full text-[10px] font-extrabold tracking-widest uppercase shadow-sm">
        Successful
      </span>
    );
  }

  if (status === "PENDING") {
    return (
      <span className="bg-orange-50 text-[#f97316] px-3 py-1 rounded-full text-[10px] font-extrabold tracking-widest uppercase shadow-sm">
        Pending
      </span>
    );
  }

  if (status === "REFUNDED") {
    return (
      <span className="bg-blue-50 text-blue-600 px-3 py-1 rounded-full text-[10px] font-extrabold tracking-widest uppercase shadow-sm">
        Refunded
      </span>
    );
  }

  return (
    <span className="bg-red-50 text-red-500 px-3 py-1 rounded-full text-[10px] font-extrabold tracking-widest uppercase shadow-sm">
      Failed
    </span>
  );
};

const MethodIcon = ({ method }: { method: string }) => {
  const normalizedMethod = method.toUpperCase();

  if (
    normalizedMethod === "UPI" ||
    normalizedMethod.includes("QR")
  ) {
    return (
      <Smartphone className="w-4 h-4 text-purple-500 shrink-0" />
    );
  }

  if (
    normalizedMethod.includes("CARD") ||
    normalizedMethod.includes("RAZORPAY")
  ) {
    return (
      <CreditCard className="w-4 h-4 text-blue-500 shrink-0" />
    );
  }

  return (
    <Banknote className="w-4 h-4 text-[#16a34a] shrink-0" />
  );
};

// Formatter for Indian Rupees
const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
};

export default function DonationsPage() {
  const [donations, setDonations] = useState<Donation[]>([]);
  const [campaigns, setCampaigns] = useState<
    { id: string; title: string }[]
  >([]);

  const [searchQuery, setSearchQuery] = useState("");

  const [activeTab, setActiveTab] =
    useState<"ONLINE" | "OFFLINE">("ONLINE");

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  /* Drawer */
  const [selectedDonation, setSelectedDonation] =
    useState<Donation | null>(null);

  const [isDrawerOpen, setIsDrawerOpen] =
    useState(false);

  /* Add modal */
  const [isAddModalOpen, setIsAddModalOpen] =
    useState(false);

  /* Edit modal */
  const [isEditModalOpen, setIsEditModalOpen] =
    useState(false);

  const [donationToEdit, setDonationToEdit] =
    useState<Donation | null>(null);

  /* Delete modal */
  const [isDeleteModalOpen, setIsDeleteModalOpen] =
    useState(false);

  const [donationToDelete, setDonationToDelete] =
    useState<Donation | null>(null);

  /* Offline form */
  const [offlineForm, setOfflineForm] = useState({
    donorName: "",
    donorEmail: "",
    donorPhone: "",
    campaignId: "",
    amount: "",
    paymentMethod: "Cash",
    donatedAt: new Date().toISOString().split("T")[0],
    remarks: "",
  });

  const [savingOffline, setSavingOffline] =
    useState(false);

  // --- Load donations from the database ---
  const loadDonations = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        "/api/admin/donations",
        {
          method: "GET",
          cache: "no-store",
        }
      );

      if (response.status === 401) {
        window.location.href = "/login";
        return;
      }

      const json = await response.json();

      if (!response.ok || !json.success) {
        throw new Error(
          json.message || "Unable to load donations."
        );
      }

      setDonations(json.data.donations);
    } catch (error) {
      console.error(
        "Load donations error:",
        error
      );

      setError(
        error instanceof Error
          ? error.message
          : "Unable to load donations."
      );
    } finally {
      setLoading(false);
    }
  };


  const loadCampaigns = async () => {
    try {
      const response = await fetch("/api/admin/events", {
        method: "GET",
        cache: "no-store",
      });

      if (response.status === 401) {
        window.location.href = "/login";
        return;
      }

      const json = await response.json();

      if (!response.ok || !json.success) {
        throw new Error(
          json.message || "Unable to load campaigns."
        );
      }

      const campaignRecords: { id: string; title: string }[] = (
        json.records || []
      )
        .filter(
          (record: { type: string }) =>
            record.type === "Campaign"
        )
        .map((campaign: { id: string; title: string }) => ({
          id: campaign.id,
          title: campaign.title,
        }));

      setCampaigns(campaignRecords);
    } catch (error) {
      console.error("Load campaigns error:", error);
      setError(
        error instanceof Error
          ? error.message
          : "Unable to load campaigns."
      );
    }
  };

  useEffect(() => {
    loadDonations();
    loadCampaigns();
  }, []);

  // --- Handlers ---
  const openDrawer = (donation: Donation) => {
    setSelectedDonation(donation);
    setIsDrawerOpen(true);
  };

  const closeDrawer = () => {
    setIsDrawerOpen(false);

    setTimeout(() => {
      setSelectedDonation(null);
    }, 300);
  };

  const openEditModal = (donation: Donation) => {
    setDonationToEdit(donation);
    setIsEditModalOpen(true);
  };

  const openDeleteModal = (donation: Donation) => {
    setDonationToDelete(donation);
    setIsDeleteModalOpen(true);
  };


  const handleDownloadReceipt = async (donation: Donation) => {
    if (donation.status !== "SUCCESS") {
      setError("A receipt is available only for successful donations.");
      return;
    }

    try {
      setError("");

      const response = await fetch(
        `/api/donations/${encodeURIComponent(donation.id)}/receipt`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      if (!response.ok) {
        const contentType = response.headers.get("content-type") || "";

        if (contentType.includes("application/json")) {
          const result = await response.json();
          throw new Error(result.message || "Unable to download receipt.");
        }

        throw new Error("Unable to download receipt. Please try again.");
      }

      const blob = await response.blob();

      if (blob.type !== "application/pdf") {
        throw new Error("The server did not return a valid PDF receipt.");
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = `donation-receipt-${donation.receiptNumber || donation.id}.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Download receipt error:", error);

      setError(
        error instanceof Error
          ? error.message
          : "Unable to download receipt."
      );
    }
  };


  // NOTE: this only removes the row from local state — there is no
  // DELETE /api/admin/donations/[id] route yet. Wire this up to a real
  // endpoint before relying on it to remove records from PostgreSQL.
  const handleDeleteConfirm = () => {
    if (donationToDelete) {
      setDonations(donations.filter(d => d.id !== donationToDelete.id));
    }
    setIsDeleteModalOpen(false);
    setDonationToDelete(null);
  };

  const handleAddOfflineDonation = async () => {
    try {
      if (!offlineForm.donorName.trim()) {
        setError("Donor name is required.");
        return;
      }

      if (
        !offlineForm.amount ||
        Number(offlineForm.amount) <= 0
      ) {
        setError("Enter a valid donation amount.");
        return;
      }

      if (!offlineForm.paymentMethod) {
        setError("Payment method is required.");
        return;
      }

      setSavingOffline(true);
      setError("");

      const response = await fetch(
        "/api/admin/donations",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            donorName:
              offlineForm.donorName.trim(),

            donorEmail:
              offlineForm.donorEmail.trim() || null,

            donorPhone:
              offlineForm.donorPhone.trim() || null,

            campaignId:
              offlineForm.campaignId || null,

            amount:
              Number(offlineForm.amount),

            paymentMethod:
              offlineForm.paymentMethod,

            donatedAt:
              offlineForm.donatedAt,

            remarks:
              offlineForm.remarks.trim() || null,
          }),
        }
      );

      const json = await response.json();

      if (!response.ok || !json.success) {
        throw new Error(
          json.message ||
          "Unable to add offline donation."
        );
      }

      setIsAddModalOpen(false);

      setOfflineForm({
        donorName: "",
        donorEmail: "",
        donorPhone: "",
        campaignId: "",
        amount: "",
        paymentMethod: "Cash",
        donatedAt:
          new Date()
            .toISOString()
            .split("T")[0],
        remarks: "",
      });

      await loadDonations();

      setActiveTab("OFFLINE");
    } catch (error) {
      console.error(
        "Add offline donation error:",
        error
      );

      setError(
        error instanceof Error
          ? error.message
          : "Unable to add offline donation."
      );
    } finally {
      setSavingOffline(false);
    }
  };

  // --- Online / Offline compartments ---
  const onlineDonations = donations.filter(
    (donation) =>
      donation.donationMode === "ONLINE"
  );

  const offlineDonations = donations.filter(
    (donation) =>
      donation.donationMode === "OFFLINE"
  );

  const onlineSuccessful = onlineDonations.filter(
    (donation) => donation.status === "SUCCESS"
  );

  const offlineSuccessful = offlineDonations.filter(
    (donation) => donation.status === "SUCCESS"
  );

  const onlineAmount = onlineSuccessful.reduce(
    (total, donation) =>
      total + donation.amount,
    0
  );

  const offlineAmount = offlineSuccessful.reduce(
    (total, donation) =>
      total + donation.amount,
    0
  );

  const filteredDonations = donations
    .filter(
      (donation) =>
        donation.donationMode === activeTab
    )
    .filter((donation) => {
      const query =
        searchQuery.toLowerCase().trim();

      if (!query) return true;

      return (
        donation.donorName
          .toLowerCase()
          .includes(query) ||

        donation.id
          .toLowerCase()
          .includes(query) ||

        (
          donation.campaign?.title || ""
        )
          .toLowerCase()
          .includes(query) ||

        (
          donation.razorpayPaymentId || ""
        )
          .toLowerCase()
          .includes(query)
      );
    });

  return (
    <div className="relative w-full min-w-0 min-h-[80vh] flex flex-col gap-6 sm:gap-8 pb-10">

      {/* --- CORNER BACKGROUND MOTIFS --- */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
        {/* Top-Right Motif: Dotted Arc & Orange Airplane */}
        <div className="absolute top-0 right-0 sm:right-10 w-40 h-40 sm:w-64 sm:h-64 opacity-50 mix-blend-multiply">
          <svg className="absolute w-full h-full" viewBox="0 0 200 200" fill="none">
            <path d="M 0 200 C 50 100, 150 100, 200 0" stroke="#f97316" strokeWidth="2" strokeDasharray="6 6" strokeLinecap="round" opacity="0.4" />
          </svg>
          <motion.div animate={{ y: [-5, 5, -5], rotate: [-2, 2, -2] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }} className="absolute top-10 right-10">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="transform rotate-45">
              <path d="M21.5 2.5L2 10.5L9.5 13.5L21.5 2.5Z" fill="#fb923c" opacity="0.8" />
              <path d="M21.5 2.5L14.5 22L9.5 13.5L21.5 2.5Z" fill="#f97316" />
            </svg>
          </motion.div>
        </div>
        {/* Top-Left Motif: Dotted Arc & Green Airplane */}
        <div className="absolute top-10 left-0 sm:left-10 w-32 h-32 sm:w-48 sm:h-48 opacity-40 mix-blend-multiply">
          <svg className="absolute w-full h-full" viewBox="0 0 200 200" fill="none">
            <path d="M 200 200 C 150 100, 50 100, 0 0" stroke="#16a34a" strokeWidth="2" strokeDasharray="4 6" strokeLinecap="round" opacity="0.4" />
          </svg>
          <motion.div animate={{ y: [-8, 8, -8], x: [-2, 2, -2] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 1 }} className="absolute top-5 left-5">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="transform -rotate-[120deg]">
              <path d="M22 2L15 22L11 13L2 9L22 2Z" fill="#22c55e" stroke="#16a34a" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </motion.div>
        </div>
      </div>

      {/* --- PAGE HEADER --- */}
      <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="min-w-0">
          <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
            Donation Management
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="text-[12px] sm:text-[13px] font-bold text-gray-400 mt-1">
            Track, verify, and manage all organizational financial contributions.
          </motion.p>
        </div>
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2 }} className="flex gap-3 w-full md:w-auto">
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="w-full md:w-auto justify-center flex items-center gap-2 px-5 sm:px-6 py-3.5 min-h-[44px] bg-[#16A34A] rounded-full font-bold text-[13px] text-white shadow-[0_8px_20px_rgba(22,163,74,0.25)] hover:bg-[#15803d] hover:shadow-[0_8px_20px_rgba(22,163,74,0.4)] transition-all transform hover:-translate-y-0.5"
          >
            <Plus className="w-4 h-4" /> Add Offline Donation
          </button>
        </motion.div>
      </div>

      {/* --- ERROR BANNER --- */}
      {error && (
        <div className="relative z-10 flex items-start sm:items-center gap-3 p-4 rounded-2xl bg-red-50 border border-red-100 text-red-600">
          <AlertCircle className="w-5 h-5 shrink-0" />

          <p className="text-sm font-bold break-words min-w-0">
            {error}
          </p>
        </div>
      )}

      {/* ====================================================
          ONLINE / OFFLINE DONATION COMPARTMENTS
      ==================================================== */}

      <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">

        {/* ONLINE */}
        <motion.button
          type="button"
          onClick={() => setActiveTab("ONLINE")}
          whileHover={{ y: -2 }}
          className={`text-left p-4 sm:p-6 rounded-[1.5rem] sm:rounded-[2rem] border transition-all ${activeTab === "ONLINE"
            ? "bg-green-50 border-[#16a34a] shadow-[0_8px_30px_rgba(22,163,74,0.12)]"
            : "bg-white/80 border-white/60 shadow-sm hover:border-green-200"
            }`}
        >
          <div className="flex items-center justify-between gap-3">

            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-gray-400">
                Online Donations
              </p>

              <h2 className="text-2xl font-extrabold text-gray-900 mt-2">
                {onlineSuccessful.length}
              </h2>

              <p className="text-[12px] font-bold text-gray-400 mt-1">
                Successful online payments
              </p>
            </div>

            <div className="w-12 h-12 shrink-0 rounded-2xl bg-green-100 flex items-center justify-center">
              <CreditCard className="w-5 h-5 text-[#16a34a]" />
            </div>

          </div>

          <div className="mt-4 sm:mt-5 pt-4 border-t border-green-100">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-gray-400">
              Total Received
            </p>

            <p className="text-lg sm:text-xl font-extrabold text-[#16a34a] mt-1 break-words">
              {formatCurrency(onlineAmount)}
            </p>
          </div>
        </motion.button>


        {/* OFFLINE */}
        <motion.button
          type="button"
          onClick={() => setActiveTab("OFFLINE")}
          whileHover={{ y: -2 }}
          className={`text-left p-4 sm:p-6 rounded-[1.5rem] sm:rounded-[2rem] border transition-all ${activeTab === "OFFLINE"
            ? "bg-orange-50 border-[#f97316] shadow-[0_8px_30px_rgba(249,115,22,0.12)]"
            : "bg-white/80 border-white/60 shadow-sm hover:border-orange-200"
            }`}
        >
          <div className="flex items-center justify-between gap-3">

            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-gray-400">
                Offline Donations
              </p>

              <h2 className="text-2xl font-extrabold text-gray-900 mt-2">
                {offlineSuccessful.length}
              </h2>

              <p className="text-[12px] font-bold text-gray-400 mt-1">
                Manual donations recorded
              </p>
            </div>

            <div className="w-12 h-12 shrink-0 rounded-2xl bg-orange-100 flex items-center justify-center">
              <Banknote className="w-5 h-5 text-[#f97316]" />
            </div>

          </div>

          <div className="mt-4 sm:mt-5 pt-4 border-t border-orange-100">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-gray-400">
              Total Received
            </p>

            <p className="text-lg sm:text-xl font-extrabold text-[#f97316] mt-1 break-words">
              {formatCurrency(offlineAmount)}
            </p>
          </div>
        </motion.button>

      </div>

      {/* --- DONATIONS TABLE --- */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="relative z-10 w-full min-w-0 bg-white/80 backdrop-blur-2xl rounded-[1.5rem] sm:rounded-[2.5rem] border border-white/60 shadow-[0_8px_30px_rgb(0,0,0,0.06)] overflow-hidden">
        {/* No horizontal scroll here: the table fits the container and text wraps */}
        <div className="w-full min-h-[300px] sm:min-h-[400px]">
          {loading ? (
            <div className="py-20 text-center">
              <p className="text-[13px] font-bold text-gray-400">
                Loading donations...
              </p>
            </div>
          ) : (
            <>
              {/* Large laptop / desktop table (xl and up, 1280px+) — fixed layout, no side scroll */}
              <div className="hidden xl:block w-full">
                <table className="w-full table-fixed text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50/50">
                      <th className="w-[11%] py-5 px-4 text-[11px] font-extrabold text-gray-400 uppercase tracking-widest">Receipt</th>
                      <th className="w-[18%] py-5 px-4 text-[11px] font-extrabold text-gray-400 uppercase tracking-widest">Donor</th>
                      <th className="w-[14%] py-5 px-4 text-[11px] font-extrabold text-gray-400 uppercase tracking-widest">Campaign</th>
                      <th className="w-[9%] py-5 px-4 text-[11px] font-extrabold text-gray-400 uppercase tracking-widest">Amount</th>
                      <th className="w-[12%] py-5 px-4 text-[11px] font-extrabold text-gray-400 uppercase tracking-widest">Method</th>
                      <th className="w-[10%] py-5 px-4 text-[11px] font-extrabold text-gray-400 uppercase tracking-widest">Status</th>
                      <th className="w-[10%] py-5 px-4 text-[11px] font-extrabold text-gray-400 uppercase tracking-widest">Date</th>
                      <th className="w-[16%] py-5 px-4 text-[11px] font-extrabold text-gray-400 uppercase tracking-widest text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    <AnimatePresence>
                      {filteredDonations.map((d) => (
                        <motion.tr key={d.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, backgroundColor: "#fee2e2" }} className="hover:bg-white/60 transition-colors group">
                          <td className="py-4 px-4 align-middle text-[13px] font-bold text-gray-500 break-all">{d.receiptNumber || d.id}</td>
                          <td className="py-4 px-4 align-middle">
                            <div className="flex flex-col min-w-0">
                              <span className="font-extrabold text-gray-900 text-[14px] group-hover:text-[#16a34a] transition-colors cursor-pointer break-words" onClick={() => openDrawer(d)}>{d.donorName}</span>
                              <span className="font-bold text-gray-400 text-[11px] break-all">{d.donorEmail || "No email"}</span>
                            </div>
                          </td>
                          <td className="py-4 px-4 align-middle text-[13px] font-bold text-gray-600 break-words">{d.campaign?.title || "General Donation"}</td>
                          <td className="py-4 px-4 align-middle text-[14px] font-extrabold text-gray-900 break-words">{formatCurrency(d.amount)}</td>
                          <td className="py-4 px-4 align-middle">
                            <span className="flex items-center gap-1.5 text-[12px] font-bold text-gray-600 min-w-0">
                              <MethodIcon method={d.paymentMethod || "Offline"} />
                              <span className="break-words min-w-0">
                                {d.paymentMethod ||
                                  (d.donationMode === "ONLINE"
                                    ? "RAZORPAY"
                                    : "Offline")}
                              </span>
                            </span>
                          </td>
                          <td className="py-4 px-4 align-middle"><StatusBadge status={d.status} /></td>
                          <td className="py-4 px-4 align-middle text-[12px] font-bold text-gray-500">
                            {new Date(d.donatedAt).toLocaleDateString(
                              "en-IN",
                              {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              }
                            )}
                          </td>
                          <td className="py-4 px-4 align-middle">
                            <div className="flex flex-wrap items-center justify-center gap-1.5">
                              <button onClick={() => openDrawer(d)} className="p-2 text-gray-400 hover:text-[#16a34a] hover:bg-green-50 rounded-full transition-all" title="View Details">
                                <Eye className="w-4 h-4" />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDownloadReceipt(d)}
                                disabled={d.status !== "SUCCESS"}
                                className="p-2 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded-full transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                                title={
                                  d.status === "SUCCESS"
                                    ? "Download PDF Receipt"
                                    : "Receipt available after successful payment"
                                }
                                aria-label={`Download receipt for ${d.donorName}`}
                              >
                                <Receipt className="w-4 h-4" />
                              </button>

                              {d.donationMode === "OFFLINE" && (
                                <button onClick={() => openEditModal(d)} className="p-2 text-gray-400 hover:text-[#f97316] hover:bg-orange-50 rounded-full transition-all" title="Edit">
                                  <Edit3 className="w-4 h-4" />
                                </button>
                              )}
                              {d.donationMode === "OFFLINE" && (
                                <button onClick={() => openDeleteModal(d)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-all" title="Delete">
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </motion.tr>
                      ))}
                    </AnimatePresence>
                  </tbody>
                </table>
              </div>

              {/* Mobile / tablet / small laptop card list (below xl) — same data and actions as the table */}
              <div className="xl:hidden divide-y divide-gray-100">
                {filteredDonations.map((d) => (
                  <div key={d.id} className="p-4 flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => openDrawer(d)}
                          className="text-left font-extrabold text-gray-900 text-[15px] hover:text-[#16a34a] transition-colors break-words"
                        >
                          {d.donorName}
                        </button>
                        <p className="font-bold text-gray-400 text-[11px] break-all">{d.donorEmail || "No email"}</p>
                      </div>
                      <StatusBadge status={d.status} />
                    </div>

                    <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                      <div className="flex flex-col min-w-0">
                        <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-0.5">Amount</span>
                        <span className="text-[15px] font-extrabold text-gray-900">{formatCurrency(d.amount)}</span>
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-0.5">Date</span>
                        <span className="text-[12px] font-bold text-gray-500">
                          {new Date(d.donatedAt).toLocaleDateString(
                            "en-IN",
                            {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            }
                          )}
                        </span>
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-0.5">Campaign</span>
                        <span className="text-[13px] font-bold text-gray-600 break-words">{d.campaign?.title || "General Donation"}</span>
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-0.5">Method</span>
                        <span className="flex items-center gap-1.5 text-[12px] font-bold text-gray-600">
                          <MethodIcon method={d.paymentMethod || "Offline"} />
                          {d.paymentMethod ||
                            (d.donationMode === "ONLINE"
                              ? "RAZORPAY"
                              : "Offline")}
                        </span>
                      </div>
                      <div className="flex flex-col col-span-2 min-w-0">
                        <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-0.5">Receipt</span>
                        <span className="text-[12px] font-bold text-gray-500 break-all">{d.receiptNumber || d.id}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button onClick={() => openDrawer(d)} className="p-2.5 text-gray-400 hover:text-[#16a34a] bg-gray-50 hover:bg-green-50 rounded-full transition-all" title="View Details" aria-label={`View details for ${d.donorName}`}>
                        <Eye className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDownloadReceipt(d)}
                        disabled={d.status !== "SUCCESS"}
                        className="p-2.5 text-gray-400 hover:text-blue-500 bg-gray-50 hover:bg-blue-50 rounded-full transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                        title={
                          d.status === "SUCCESS"
                            ? "Download PDF Receipt"
                            : "Receipt available after successful payment"
                        }
                        aria-label={`Download receipt for ${d.donorName}`}
                      >
                        <Receipt className="w-4 h-4" />
                      </button>

                      {d.donationMode === "OFFLINE" && (
                        <button onClick={() => openEditModal(d)} className="p-2.5 text-gray-400 hover:text-[#f97316] bg-gray-50 hover:bg-orange-50 rounded-full transition-all" title="Edit" aria-label={`Edit donation by ${d.donorName}`}>
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}
                      {d.donationMode === "OFFLINE" && (
                        <button onClick={() => openDeleteModal(d)} className="p-2.5 text-gray-400 hover:text-red-500 bg-gray-50 hover:bg-red-50 rounded-full transition-all" title="Delete" aria-label={`Delete donation by ${d.donorName}`}>
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {filteredDonations.length === 0 && (
                <div className="py-20 text-center flex flex-col items-center justify-center text-gray-400">
                  <Receipt className="w-12 h-12 mb-4 opacity-20" />
                  <p className="text-[13px] font-bold">No donations found.</p>
                </div>
              )}
            </>
          )}
        </div>
      </motion.div>

      {/* ==================================================== */}
      {/* --- ADD OFFLINE DONATION MODAL --- */}
      {/* ==================================================== */}
      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 z-[999] flex items-center justify-center p-3 sm:p-6">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsAddModalOpen(false)} className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm" />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-[1.5rem] sm:rounded-[2.5rem] shadow-2xl border border-gray-100 flex flex-col z-[1000] max-h-[90vh] overflow-hidden"
            >
              <div className="flex items-center justify-between gap-3 p-4 sm:p-6 border-b border-gray-100 bg-gray-50/50 shrink-0">
                <div className="min-w-0">
                  <h2 className="text-lg sm:text-xl font-extrabold text-gray-900 tracking-tight">Add Offline Donation</h2>
                  <p className="text-[12px] sm:text-[13px] font-bold text-gray-400 mt-1">Record a manual donation received outside the platform.</p>
                </div>
                <button onClick={() => setIsAddModalOpen(false)} className="p-2 shrink-0 text-gray-400 hover:text-gray-900 bg-white border border-gray-200 hover:bg-gray-50 rounded-full transition-colors shadow-sm"><X className="w-5 h-5" /></button>
              </div>

              <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest">Donor Name *</label>
                    <input
                      type="text"
                      placeholder="e.g., John Doe"
                      value={offlineForm.donorName}
                      onChange={(e) =>
                        setOfflineForm({
                          ...offlineForm,
                          donorName: e.target.value,
                        })
                      }
                      className="w-full bg-gray-50 border border-gray-200 rounded-[1.2rem] py-3.5 px-4 text-base sm:text-sm font-bold focus:ring-2 focus:ring-[#16a34a]/20 outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest">Email Address</label>
                    <input
                      type="email"
                      placeholder="john@example.com"
                      value={offlineForm.donorEmail}
                      onChange={(e) =>
                        setOfflineForm({
                          ...offlineForm,
                          donorEmail: e.target.value,
                        })
                      }
                      className="w-full bg-gray-50 border border-gray-200 rounded-[1.2rem] py-3.5 px-4 text-base sm:text-sm font-bold focus:ring-2 focus:ring-[#16a34a]/20 outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest">
                      Phone Number
                    </label>

                    <input
                      type="tel"
                      placeholder="+91 98765 43210"
                      value={offlineForm.donorPhone}
                      onChange={(e) =>
                        setOfflineForm({
                          ...offlineForm,
                          donorPhone: e.target.value,
                        })
                      }
                      className="w-full bg-gray-50 border border-gray-200 rounded-[1.2rem] py-3.5 px-4 text-base sm:text-sm font-bold focus:ring-2 focus:ring-[#16a34a]/20 outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest">Campaign</label>
                    {/* TODO: populate this from your real admin campaigns API
                        (e.g. GET /api/admin/campaigns) so each option's value
                        is an actual campaign id instead of this placeholder. */}

                    <select
                      value={offlineForm.campaignId}
                      onChange={(e) =>
                        setOfflineForm({
                          ...offlineForm,
                          campaignId: e.target.value,
                        })
                      }
                      className="w-full bg-gray-50 border border-gray-200 rounded-[1.2rem] py-3.5 px-4 text-base sm:text-sm font-bold focus:ring-2 focus:ring-[#16a34a]/20 outline-none appearance-none cursor-pointer"
                    >
                      <option value="">General Donation (no campaign)</option>

                      {campaigns.map((campaign) => (
                        <option key={campaign.id} value={campaign.id}>
                          {campaign.title}
                        </option>
                      ))}
                    </select>

                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest">Donation Amount *</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-bold">₹</span>
                      <input
                        type="number"
                        min="1"
                        placeholder="0"
                        value={offlineForm.amount}
                        onChange={(e) =>
                          setOfflineForm({
                            ...offlineForm,
                            amount: e.target.value,
                          })
                        }
                        className="w-full bg-gray-50 border border-gray-200 rounded-[1.2rem] py-3.5 pl-9 pr-4 text-base sm:text-sm font-bold focus:ring-2 focus:ring-[#16a34a]/20 outline-none"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest">Payment Method *</label>
                    <select
                      value={offlineForm.paymentMethod}
                      onChange={(e) =>
                        setOfflineForm({
                          ...offlineForm,
                          paymentMethod: e.target.value,
                        })
                      }
                      className="w-full bg-gray-50 border border-gray-200 rounded-[1.2rem] py-3.5 px-4 text-base sm:text-sm font-bold focus:ring-2 focus:ring-[#16a34a]/20 outline-none appearance-none cursor-pointer"
                    >
                      <option value="Cash">
                        Cash
                      </option>

                      <option value="Cheque">
                        Cheque
                      </option>

                      <option value="Bank Transfer">
                        Bank Transfer / NEFT
                      </option>

                      <option value="UPI">
                        UPI (Offline QR)
                      </option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest">Date Received *</label>
                    <input
                      type="date"
                      value={offlineForm.donatedAt}
                      onChange={(e) =>
                        setOfflineForm({
                          ...offlineForm,
                          donatedAt: e.target.value,
                        })
                      }
                      className="w-full bg-gray-50 border border-gray-200 rounded-[1.2rem] py-3.5 px-4 text-base sm:text-sm font-bold focus:ring-2 focus:ring-[#16a34a]/20 outline-none text-gray-700"
                    />
                  </div>
                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest">
                      Remarks (optional)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Any notes about this donation..."
                      value={offlineForm.remarks}
                      onChange={(e) =>
                        setOfflineForm({
                          ...offlineForm,
                          remarks: e.target.value,
                        })
                      }
                      className="w-full bg-gray-50 border border-gray-200 rounded-[1.2rem] py-3.5 px-4 text-base sm:text-sm font-bold focus:ring-2 focus:ring-[#16a34a]/20 outline-none resize-none"
                    />
                  </div>
                </div>
              </div>

              <div className="p-4 sm:p-6 border-t border-gray-100 bg-gray-50/50 shrink-0 flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
                <button onClick={() => setIsAddModalOpen(false)} className="w-full sm:w-auto px-8 py-3.5 rounded-full font-bold text-[13px] text-gray-600 bg-white border border-gray-200 hover:bg-gray-50 transition-colors shadow-sm">Cancel</button>
                <button
                  onClick={handleAddOfflineDonation}
                  disabled={savingOffline}
                  className="w-full sm:w-auto justify-center px-8 py-3.5 rounded-full font-bold text-[13px] text-white bg-[#16A34A] hover:bg-[#15803d] shadow-[0_8px_20px_rgba(22,163,74,0.25)] transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="w-4 h-4" />

                  {savingOffline
                    ? "Saving..."
                    : "Save Donation"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==================================================== */}
      {/* --- EDIT DONATION MODAL --- */}
      {/* ==================================================== */}
      {/* Offline-only for now (see the Edit button in the table) — the Save
          button below still just closes the modal. Wire it up to
          PATCH /api/admin/donations/[id] before relying on it to persist
          changes; Razorpay-verified (ONLINE) records should never be
          editable from here. */}
      <AnimatePresence>
        {isEditModalOpen && donationToEdit && (
          <div className="fixed inset-0 z-[999] flex items-center justify-center p-3 sm:p-6">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsEditModalOpen(false)} className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm" />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-[1.5rem] sm:rounded-[2.5rem] shadow-2xl border border-gray-100 flex flex-col z-[1000] max-h-[90vh] overflow-hidden"
            >
              <div className="flex items-center justify-between gap-3 p-4 sm:p-6 border-b border-gray-100 bg-gray-50/50 shrink-0">
                <div className="min-w-0">
                  <h2 className="text-lg sm:text-xl font-extrabold text-gray-900 tracking-tight">Edit Donation Record</h2>
                  <p className="text-[12px] sm:text-[13px] font-bold text-gray-400 mt-1 break-all">Receipt ID: {donationToEdit.receiptNumber || donationToEdit.id}</p>
                </div>
                <button onClick={() => setIsEditModalOpen(false)} className="p-2 shrink-0 text-gray-400 hover:text-gray-900 bg-white border border-gray-200 hover:bg-gray-50 rounded-full transition-colors shadow-sm"><X className="w-5 h-5" /></button>
              </div>

              <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest">Donor Name *</label>
                    <input type="text" defaultValue={donationToEdit.donorName} className="w-full bg-gray-50 border border-gray-200 rounded-[1.2rem] py-3.5 px-4 text-base sm:text-sm font-bold focus:ring-2 focus:ring-[#f97316]/20 outline-none" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest">Email Address</label>
                    <input type="email" defaultValue={donationToEdit.donorEmail ?? ""} className="w-full bg-gray-50 border border-gray-200 rounded-[1.2rem] py-3.5 px-4 text-base sm:text-sm font-bold focus:ring-2 focus:ring-[#f97316]/20 outline-none" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest">Campaign</label>
                    {/* TODO: same as the Add modal — load real campaigns from
                        your admin campaigns API instead of this placeholder. */}
                    <input type="text" defaultValue={donationToEdit.campaign?.title ?? "General Donation"} className="w-full bg-gray-50 border border-gray-200 rounded-[1.2rem] py-3.5 px-4 text-base sm:text-sm font-bold focus:ring-2 focus:ring-[#f97316]/20 outline-none" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest">Donation Amount *</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-bold">₹</span>
                      <input type="number" defaultValue={donationToEdit.amount} className="w-full bg-gray-50 border border-gray-200 rounded-[1.2rem] py-3.5 pl-9 pr-4 text-base sm:text-sm font-bold focus:ring-2 focus:ring-[#f97316]/20 outline-none" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest">Status</label>
                    <select defaultValue={donationToEdit.status} className="w-full bg-gray-50 border border-gray-200 rounded-[1.2rem] py-3.5 px-4 text-base sm:text-sm font-bold focus:ring-2 focus:ring-[#f97316]/20 outline-none appearance-none cursor-pointer">
                      <option value="SUCCESS">Successful</option>
                      <option value="PENDING">Pending</option>
                      <option value="FAILED">Failed</option>
                      <option value="REFUNDED">Refunded</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="p-4 sm:p-6 border-t border-gray-100 bg-gray-50/50 shrink-0 flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
                <button onClick={() => setIsEditModalOpen(false)} className="w-full sm:w-auto px-8 py-3.5 rounded-full font-bold text-[13px] text-gray-600 bg-white border border-gray-200 hover:bg-gray-50 transition-colors shadow-sm">Cancel</button>
                <button onClick={() => setIsEditModalOpen(false)} className="w-full sm:w-auto justify-center px-8 py-3.5 rounded-full font-bold text-[13px] text-white bg-[#f97316] hover:bg-[#ea580c] shadow-[0_8px_20px_rgba(249,115,22,0.25)] transition-all flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" /> Save Changes
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==================================================== */}
      {/* --- DELETE CONFIRMATION MODAL --- */}
      {/* ==================================================== */}
      <AnimatePresence>
        {isDeleteModalOpen && donationToDelete && (
          <div className="fixed inset-0 z-[999] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsDeleteModalOpen(false)} className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm" />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-sm max-h-[90vh] overflow-y-auto bg-white rounded-[1.5rem] sm:rounded-[2rem] p-6 sm:p-8 shadow-[0_20px_60px_rgba(0,0,0,0.1)] border border-gray-100 flex flex-col items-center text-center z-[1000]"
            >
              <button onClick={() => setIsDeleteModalOpen(false)} className="absolute top-4 right-4 sm:top-6 sm:right-6 p-1 text-gray-400 hover:text-gray-900 transition-colors">
                <X className="w-5 h-5" />
              </button>

              <div className="w-16 h-16 rounded-full flex items-center justify-center mb-5 bg-red-50 text-red-500">
                <AlertCircle className="w-8 h-8" />
              </div>

              <h3 className="text-xl font-extrabold text-gray-900 mb-2">Delete Record?</h3>
              <p className="text-[13px] font-bold text-gray-500 mb-8 leading-relaxed break-words">
                Are you sure you want to permanently delete receipt <strong className="text-gray-800">{donationToDelete.receiptNumber || donationToDelete.id}</strong>? This action cannot be undone and will remove it from financial reports.
              </p>

              <div className="w-full flex gap-3">
                <button onClick={() => setIsDeleteModalOpen(false)} className="flex-1 py-3.5 rounded-full font-bold text-[13px] text-gray-600 bg-gray-50 hover:bg-gray-100 transition-colors">
                  Cancel
                </button>
                <button onClick={handleDeleteConfirm} className="flex-1 py-3.5 rounded-full font-bold text-[13px] text-white bg-red-500 hover:bg-red-600 shadow-[0_8px_20px_rgba(239,68,68,0.3)] transition-all">
                  Yes, Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==================================================== */}
      {/* --- SLIDE-OVER DRAWER (VIEW DONATION DETAILS) --- */}
      {/* ==================================================== */}
      <AnimatePresence>
        {isDrawerOpen && selectedDonation && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeDrawer} className="fixed inset-0 bg-gray-900/30 backdrop-blur-sm z-[999]" />
            <motion.div
              initial={{ x: "100%", opacity: 0.5 }} animate={{ x: 0, opacity: 1 }} exit={{ x: "100%", opacity: 0.5 }} transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="fixed top-0 right-0 h-full w-full max-w-md bg-white shadow-2xl z-[1000] flex flex-col border-l border-gray-100 overflow-hidden"
            >
              <div className="flex items-center justify-between gap-3 px-4 sm:px-8 py-5 sm:py-6 border-b border-gray-100 bg-gray-50/50">
                <div className="min-w-0">
                  <h2 className="text-lg font-extrabold text-gray-900 tracking-tight">Donation Details</h2>
                  <p className="text-[12px] font-bold text-gray-400 mt-0.5 break-all">Receipt: {selectedDonation.receiptNumber || selectedDonation.id}</p>
                </div>
                <button onClick={closeDrawer} className="p-2 shrink-0 text-gray-400 hover:text-gray-900 bg-white border border-gray-200 rounded-full shadow-sm transition-all hover:bg-gray-50"><X className="w-4 h-4" /></button>
              </div>

              <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-8">

                {/* 1. Donor Information */}
                <h3 className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-4">Donor Information</h3>
                <div className="flex items-center gap-4 bg-gray-50 p-4 rounded-[1.5rem] border border-gray-100 mb-8">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-full bg-white shadow-sm border border-gray-200 flex items-center justify-center text-[#16a34a] font-extrabold text-lg">
                    {selectedDonation.donorName.charAt(0)}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-extrabold text-gray-900 text-[15px] break-words">{selectedDonation.donorName}</span>
                    <span className="font-bold text-gray-500 text-[12px] mt-0.5 break-all">{selectedDonation.donorEmail || "No email"}</span>
                    <span className="font-bold text-gray-400 text-[11px]">{selectedDonation.donorPhone || "No phone"}</span>
                  </div>
                </div>

                {/* 2. Donation Information */}
                <h3 className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-4">Donation Overview</h3>
                <div className="bg-white border border-gray-100 shadow-sm rounded-[1.5rem] p-4 sm:p-5 mb-8 grid grid-cols-2 gap-y-6 gap-x-4">
                  <div className="flex flex-col min-w-0">
                    <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-1">Amount</span>
                    <span className="text-[18px] font-extrabold text-[#16a34a]">{formatCurrency(selectedDonation.amount)}</span>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-1">Status</span>
                    <div><StatusBadge status={selectedDonation.status} /></div>
                  </div>
                  <div className="flex flex-col col-span-2">
                    <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-1">Campaign</span>
                    <span className="text-[13px] font-bold text-gray-900 break-words">
                      {selectedDonation.campaign?.title || "General Donation"}
                    </span>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-1">Payment Method</span>
                    <span className="text-[13px] font-bold text-gray-900 flex items-center gap-1.5">
                      <MethodIcon
                        method={
                          selectedDonation.paymentMethod ||
                          "Offline"
                        }
                      />
                      {selectedDonation.paymentMethod ||
                        (selectedDonation.donationMode === "ONLINE"
                          ? "RAZORPAY"
                          : "Offline")}
                    </span>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-1">Donation Date</span>
                    <span className="text-[13px] font-bold text-gray-900 break-words">
                      {new Date(
                        selectedDonation.donatedAt
                      ).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <div className="flex flex-col col-span-2">
                    <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-1">Transaction ID</span>
                    <span className="text-[12px] font-bold text-gray-500 font-mono bg-gray-50 px-2 py-1 rounded-md w-fit max-w-full break-all">
                      {selectedDonation.transactionId ||
                        selectedDonation.razorpayPaymentId ||
                        "—"}
                    </span>
                  </div>

                  {selectedDonation.donationMode ===
                    "ONLINE" && (
                      <>
                        <div className="flex flex-col col-span-2">
                          <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-1">
                            Razorpay Order ID
                          </span>

                          <span className="text-[12px] font-bold text-gray-500 font-mono bg-gray-50 px-2 py-1 rounded-md w-fit max-w-full break-all">
                            {selectedDonation.razorpayOrderId ||
                              "—"}
                          </span>
                        </div>

                        <div className="flex flex-col col-span-2">
                          <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-1">
                            Razorpay Payment ID
                          </span>

                          <span className="text-[12px] font-bold text-gray-500 font-mono bg-gray-50 px-2 py-1 rounded-md w-fit max-w-full break-all">
                            {selectedDonation.razorpayPaymentId ||
                              "—"}
                          </span>
                        </div>
                      </>
                    )}
                </div>

                {/* 3. Receipt Actions */}
                <h3 className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-4">Receipt Actions</h3>
                <div className="flex flex-col gap-3 mb-8">

                  <button
                    type="button"
                    onClick={() => handleDownloadReceipt(selectedDonation)}
                    disabled={selectedDonation.status !== "SUCCESS"}
                    className="w-full flex items-center justify-center gap-2 py-3.5 bg-white border border-gray-200 rounded-full font-bold text-[13px] text-gray-700 shadow-sm hover:border-[#16a34a] hover:text-[#16a34a] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Download className="w-4 h-4" />
                    {selectedDonation.status === "SUCCESS"
                      ? "Download PDF Receipt"
                      : "Receipt Unavailable"}
                  </button>

                </div>

                {/* 4. Timeline */}
                <h3 className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-4">Transaction Timeline</h3>
                <div className="pl-4 pb-4">
                  <div className="relative border-l-2 border-gray-100 flex flex-col gap-6">
                    {selectedDonation.donationMode === "ONLINE" ? (
                      <>
                        <div className="relative pl-6">
                          <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-[#16a34a] border-4 border-white shadow-sm"></div>
                          <p className="text-[13px] font-extrabold text-gray-900">Donation Initiated</p>
                          <span className="text-[11px] font-bold text-gray-400 block mt-0.5">
                            {new Date(
                              selectedDonation.createdAt
                            ).toLocaleString("en-IN")}
                          </span>
                        </div>

                        {selectedDonation.status === "SUCCESS" && (
                          <div className="relative pl-6">
                            <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-[#16a34a] border-4 border-white shadow-sm"></div>
                            <p className="text-[13px] font-extrabold text-gray-900">Payment Verified</p>
                            <span className="text-[11px] font-bold text-gray-400 block mt-0.5">
                              {new Date(
                                selectedDonation.donatedAt
                              ).toLocaleString("en-IN")}
                            </span>
                          </div>
                        )}

                        {selectedDonation.receiptNumber && (
                          <div className="relative pl-6">
                            <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-[#16a34a] border-4 border-white shadow-sm"></div>
                            <p className="text-[13px] font-extrabold text-gray-900">Receipt Generated</p>
                            <span className="text-[11px] font-bold text-gray-400 block mt-0.5 break-all">
                              Receipt {selectedDonation.receiptNumber} created.
                            </span>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="relative pl-6">
                        <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-[#f97316] border-4 border-white shadow-sm"></div>
                        <p className="text-[13px] font-extrabold text-gray-900">Offline Donation Recorded</p>
                        <span className="text-[11px] font-bold text-gray-400 block mt-0.5">
                          {new Date(
                            selectedDonation.createdAt
                          ).toLocaleString("en-IN")}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

    </div>
  );
}