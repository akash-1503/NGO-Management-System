"use client";

import { FormEvent, useEffect, useState } from "react";
import Script from "next/script";
import { motion } from "framer-motion";

import {
  Heart,
  IndianRupee,
  Mail,
  Phone,
  User,
  MessageSquare,
  ShieldCheck,
  ArrowLeft,
} from "lucide-react";
import { useRouter } from "next/navigation";
import DeveloperCredit from "@/src/components/DeveloperCredit";

type Campaign = {
  id: string;
  title: string;
  status?: string;
  description?: string;
  raisedAmount?: number;
  targetAmount?: number;
  coverImage?: string | null;
  startDate?: string | null;
  endDate?: string | null;
};

type CreateOrderResponse = {
  success: boolean;
  message?: string;
  data?: {
    donationId: string;
    orderId: string;
    amount: number;
    amountInPaise: number;
    currency: string;
    keyId: string;
    campaign: {
      id: string;
      title: string;
    } | null;
    guestVerificationToken?: string;
  };
};

export default function DonatePage() {
  const router = useRouter();

  const [form, setForm] = useState({
    donorName: "",
    donorEmail: "",
    donorPhone: "",
    amount: "",
    campaignId: "",
    remarks: "",
  });

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [campaignsLoading, setCampaignsLoading] = useState(true);
  const [campaignsError, setCampaignsError] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [paymentLoading, setPaymentLoading] = useState(false);

  const [successfulDonationId, setSuccessfulDonationId] =
    useState<string | null>(null);

  const [receiptLoading, setReceiptLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadCampaigns() {
      setCampaignsLoading(true);
      setCampaignsError("");

      try {
        const response = await fetch("/api/user/events-campaigns", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });

        const result = await response.json();

        console.log(
          "Campaign API response:",
          result.data?.campaigns
        );

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Unable to load campaigns."
          );
        }


        const availableCampaigns: Campaign[] = Array.isArray(
          result.data?.campaigns
        )
          ? result.data.campaigns
          : [];

        if (!cancelled) {
          setCampaigns(availableCampaigns);
        }
      } catch (err) {
        if (!cancelled) {
          setCampaignsError(
            err instanceof Error
              ? err.message
              : "Unable to load campaigns."
          );
        }
      } finally {
        if (!cancelled) {
          setCampaignsLoading(false);
        }
      }
    }

    void loadCampaigns();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleChange = (
    field: keyof typeof form,
    value: string
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    const amount = Number(form.amount);

    // ------------------------------------------------------------
    // 1. CLIENT-SIDE VALIDATION
    // ------------------------------------------------------------

    if (!form.donorName.trim()) {
      setError("Please enter your name.");
      return;
    }

    if (!form.donorEmail.trim()) {
      setError("Please enter your email address.");
      return;
    }

    if (!form.donorPhone.trim()) {
      setError("Please enter your phone number.");
      return;
    }

    if (!amount || amount <= 0) {
      setError("Please enter a valid donation amount.");
      return;
    }

    if (amount < 1) {
      setError("Donation amount must be at least ₹1.");
      return;
    }

    try {
      setLoading(true);
      setPaymentLoading(true);

      // ----------------------------------------------------------
      // 2. CREATE RAZORPAY ORDER ON SERVER
      // ----------------------------------------------------------

      const response = await fetch(
        "/api/donations/create-order",
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            donorName: form.donorName.trim(),
            donorEmail: form.donorEmail.trim(),
            donorPhone: form.donorPhone.trim(),
            amount,
            campaignId: form.campaignId || null,
            remarks: form.remarks.trim() || null,
          }),
        }
      );

      const json: CreateOrderResponse =
        await response.json();

      if (!response.ok || !json.success || !json.data) {
        throw new Error(
          json.message ||
          "Unable to create payment order."
        );
      }

      const order = json.data;

      // ----------------------------------------------------------
      // 3. CHECK RAZORPAY CHECKOUT SCRIPT
      // ----------------------------------------------------------

      if (!window.Razorpay) {
        throw new Error(
          "Razorpay Checkout failed to load. Please refresh the page and try again."
        );
      }

      // ----------------------------------------------------------
      // 4. CREATE CHECKOUT OPTIONS
      // ----------------------------------------------------------

      const options: RazorpayOptions = {
        key: order.keyId,
        amount: order.amountInPaise,
        currency: order.currency,

        name: "NGO Foundation",

        description: order.campaign
          ? `Donation for ${order.campaign.title}`
          : "NGO Donation",

        order_id: order.orderId,

        prefill: {
          name: form.donorName.trim(),
          email: form.donorEmail.trim(),
          contact: form.donorPhone.trim(),
        },

        notes: {
          donationId: order.donationId,
        },

        theme: {
          color: "#16a34a",
        },

        // --------------------------------------------------------
        // 5. PAYMENT CALLBACK
        // --------------------------------------------------------

        handler: async (paymentResponse) => {
          try {
            setPaymentLoading(true);
            setLoading(true);
            setError("");
            setSuccess("");

            const verifyResponse = await fetch(
              "/api/donations/verify",
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  donationId: order.donationId,
                  razorpayOrderId:
                    paymentResponse.razorpay_order_id,
                  razorpayPaymentId:
                    paymentResponse.razorpay_payment_id,
                  razorpaySignature:
                    paymentResponse.razorpay_signature,
                  guestVerificationToken:
                    order.guestVerificationToken,
                }),
              }
            );

            const verifyJson = await verifyResponse.json();

            if (!verifyResponse.ok || !verifyJson.success) {
              throw new Error(
                verifyJson.message ||
                "Payment verification failed."
              );
            }

            setSuccessfulDonationId(order.donationId);

            setSuccess(
              "Donation successful! Thank you for your contribution."
            );
          } catch (error) {
            console.error(
              "Payment verification error:",
              error
            );

            setError(
              error instanceof Error
                ? error.message
                : "Payment verification failed."
            );
          } finally {
            setPaymentLoading(false);
            setLoading(false);
          }
        },
        // ----------------------------------------------------------
        // 6. OPEN RAZORPAY CHECKOUT
        // ----------------------------------------------------------

      };

      const razorpayCheckout =
        new window.Razorpay(options);

      razorpayCheckout.open();
    } catch (error) {
      console.error(
        "Donation payment error:",
        error
      );

      setError(
        error instanceof Error
          ? error.message
          : "Unable to start payment."
      );

      setPaymentLoading(false);
      setLoading(false);
    }
  };

  const handleDownloadReceipt = async () => {
    if (!successfulDonationId) {
      setError("Donation receipt is not available yet.");
      return;
    }

    try {
      setReceiptLoading(true);
      setError("");

      const response = await fetch(
        `/api/donations/${encodeURIComponent(successfulDonationId)}/receipt`,
        {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        }
      );

      if (!response.ok) {
        const contentType = response.headers.get("content-type") || "";

        if (contentType.includes("application/json")) {
          const result = await response.json();
          throw new Error(
            result.message || "Unable to download receipt."
          );
        }

        throw new Error("Unable to download receipt.");
      }

      const blob = await response.blob();

      if (blob.type !== "application/pdf") {
        throw new Error("The server did not return a valid PDF.");
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = `donation-receipt-${successfulDonationId}.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Receipt download error:", error);

      setError(
        error instanceof Error
          ? error.message
          : "Unable to download receipt."
      );
    } finally {
      setReceiptLoading(false);
    }
  };


  return (
    <>
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
      />

      <main className="min-h-screen w-full min-w-0 bg-[#F9F8F3] px-4 py-6 sm:px-6 sm:py-8 md:px-8 md:py-12">
        <div className="mx-auto w-full min-w-0 max-w-4xl">

          {/* Back */}
          <button
            type="button"
            onClick={() => router.push("/user")}
            className="mb-5 sm:mb-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-gray-600 border border-gray-200 shadow-sm transition hover:text-[#16a34a]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </button>

          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 sm:mb-8 text-center"
          >

            <h1 className="text-2xl font-extrabold tracking-tight text-gray-900 sm:text-3xl md:text-4xl">
              Make a Donation
            </h1>

            <p className="mx-auto mt-3 max-w-2xl text-sm font-medium leading-relaxed text-gray-500 md:text-base">
              Your contribution helps us support communities and create
              meaningful impact.
            </p>
          </motion.div>

          {/* Form Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="rounded-[1.5rem] sm:rounded-[2rem] border border-white/70 bg-white p-4 min-[400px]:p-6 shadow-[0_10px_40px_rgba(0,0,0,0.05)] md:p-10"
          >
            <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-6">

              {/* Name */}
              <div>
                <label
                  htmlFor="donorName"
                  className="mb-2 block text-sm font-extrabold text-gray-800"
                >
                  Full Name
                </label>

                <div className="relative">
                  <User className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />

                  <input
                    id="donorName"
                    type="text"
                    value={form.donorName}
                    onChange={(e) =>
                      handleChange("donorName", e.target.value)
                    }
                    placeholder="Enter your full name"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-12 pr-4 text-base sm:text-sm font-medium text-gray-900 outline-none transition focus:border-[#16a34a] focus:bg-white focus:ring-2 focus:ring-green-100"
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label
                  htmlFor="donorEmail"
                  className="mb-2 block text-sm font-extrabold text-gray-800"
                >
                  Email Address
                </label>

                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />

                  <input
                    id="donorEmail"
                    type="email"
                    value={form.donorEmail}
                    onChange={(e) =>
                      handleChange("donorEmail", e.target.value)
                    }
                    placeholder="Enter your email"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-12 pr-4 text-base sm:text-sm font-medium text-gray-900 outline-none transition focus:border-[#16a34a] focus:bg-white focus:ring-2 focus:ring-green-100"
                  />
                </div>
              </div>

              {/* Phone */}
              <div>
                <label
                  htmlFor="donorPhone"
                  className="mb-2 block text-sm font-extrabold text-gray-800"
                >
                  Phone Number
                </label>

                <div className="relative">
                  <Phone className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />

                  <input
                    id="donorPhone"
                    type="tel"
                    value={form.donorPhone}
                    onChange={(e) =>
                      handleChange("donorPhone", e.target.value)
                    }
                    placeholder="Enter your phone number"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-12 pr-4 text-base sm:text-sm font-medium text-gray-900 outline-none transition focus:border-[#16a34a] focus:bg-white focus:ring-2 focus:ring-green-100"
                  />
                </div>
              </div>

              {/* Campaign */}
              <div>
                <label
                  htmlFor="campaignId"
                  className="mb-2 block text-sm font-extrabold text-gray-800"
                >
                  Campaign
                </label>

                <select
                  id="campaignId"
                  value={form.campaignId}
                  onChange={(e) =>
                    handleChange("campaignId", e.target.value)
                  }
                  disabled={campaignsLoading}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3.5 text-base sm:text-sm font-medium text-gray-900 outline-none transition focus:border-[#16a34a] focus:bg-white focus:ring-2 focus:ring-green-100 disabled:cursor-wait disabled:opacity-70"
                >
                  <option value="">
                    {campaignsLoading
                      ? "Loading campaigns..."
                      : "General Donation"}
                  </option>

                  {campaigns.map((campaign) => (
                    <option key={campaign.id} value={campaign.id}>
                      {campaign.title}
                    </option>
                  ))}
                </select>
              </div>

              {campaignsLoading && (
                <p className="mt-2 text-sm text-gray-500">
                  Loading available campaigns...
                </p>
              )}

              {campaignsError && (
                <p role="alert" className="mt-2 text-sm text-red-600 break-words">
                  {campaignsError}
                </p>
              )}

              {!campaignsLoading &&
                !campaignsError &&
                campaigns.length === 0 && (
                  <p className="mt-2 text-sm text-gray-500">
                    No active campaigns are currently available. You can still make a general donation.
                  </p>
                )}

              {/* Amount */}
              <div>
                <label
                  htmlFor="amount"
                  className="mb-2 block text-sm font-extrabold text-gray-800"
                >
                  Donation Amount
                </label>

                <div className="relative">
                  <IndianRupee className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />

                  <input
                    id="amount"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    step="1"
                    value={form.amount}
                    onChange={(e) =>
                      handleChange("amount", e.target.value)
                    }
                    placeholder="Enter amount"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-12 pr-4 text-base sm:text-sm font-bold text-gray-900 outline-none transition focus:border-[#f97316] focus:bg-white focus:ring-2 focus:ring-orange-100"
                  />
                </div>
              </div>

              {/* Remarks */}
              <div>
                <label
                  htmlFor="remarks"
                  className="mb-2 block text-sm font-extrabold text-gray-800"
                >
                  Remarks
                  <span className="ml-1 font-medium text-gray-400">
                    (Optional)
                  </span>
                </label>

                <div className="relative">
                  <MessageSquare className="absolute left-4 top-4 h-5 w-5 text-gray-400" />

                  <textarea
                    id="remarks"
                    rows={4}
                    value={form.remarks}
                    onChange={(e) =>
                      handleChange("remarks", e.target.value)
                    }
                    placeholder="Add a message or note..."
                    className="w-full resize-none rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-12 pr-4 text-base sm:text-sm font-medium text-gray-900 outline-none transition focus:border-[#16a34a] focus:bg-white focus:ring-2 focus:ring-green-100"
                  />
                </div>
              </div>

              {/* Error */}
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-600 break-words">
                  {error}
                </div>
              )}


              {/* Success */}
              {success && (
                <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-4 text-sm font-bold text-green-700 break-words">
                  <p>{success}</p>

                  {successfulDonationId && (
                    <button
                      type="button"
                      onClick={handleDownloadReceipt}
                      disabled={receiptLoading}
                      className="mt-3 inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#16a34a] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {receiptLoading
                        ? "Preparing Receipt..."
                        : "Download PDF Receipt"}
                    </button>
                  )}
                </div>
              )}


              {/* Security */}
              <div className="flex items-start gap-3 rounded-xl border border-green-100 bg-green-50/60 p-3 sm:p-4">
                <ShieldCheck className="mt-0.5 h-5 w-5 flex-shrink-0 text-[#16a34a]" />

                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-gray-800">
                    Secure Payment
                  </p>

                  <p className="mt-1 text-xs font-medium leading-relaxed text-gray-500">
                    Your payment will be securely processed through
                    Razorpay. Your card or UPI credentials are not stored
                    by this website.
                  </p>
                </div>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading || paymentLoading}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#f97316] px-6 py-4 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(249,115,22,0.25)] transition hover:-translate-y-0.5 hover:bg-[#ea580c] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Heart className="h-5 w-5 fill-current" />

                {paymentLoading
                  ? "Processing Payment..."
                  : loading
                    ? "Creating Order..."
                    : "Donate Now"}
              </button>
            </form>
          </motion.div>
            <DeveloperCredit />
        </div>
      </main>
    </>
  );
}