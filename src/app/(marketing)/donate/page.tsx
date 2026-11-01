
"use client";

import { FormEvent, useState } from "react";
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

export default function PublicDonatePage() {
  const router = useRouter();

  const [form, setForm] = useState({
    donorName: "",
    donorEmail: "",
    donorPhone: "",
    amount: "",
    remarks: "",
  });

  const [loading, setLoading] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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

    if (!Number.isFinite(amount) || amount < 1) {
      setError("Donation amount must be at least ₹1.");
      return;
    }

    if (Math.round(amount * 100) !== amount * 100) {
      setError("Please enter no more than two decimal places.");
      return;
    }

    try {
      setLoading(true);
      setPaymentLoading(true);

      // Create the donation order on the server.
      const response = await fetch(
        "/api/donations/create-order",
        {
          method: "POST",
          credentials: "omit",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            donorName: form.donorName.trim(),
            donorEmail: form.donorEmail.trim(),
            donorPhone: form.donorPhone.trim(),
            amount,
            campaignId: null,
            remarks: form.remarks.trim() || null,
          }),
        }
      );

      const json: CreateOrderResponse = await response.json();

      if (!response.ok || !json.success || !json.data) {
        throw new Error(
          json.message || "Unable to create payment order."
        );
      }

      const order = json.data;

      if (!window.Razorpay) {
        throw new Error(
          "Razorpay Checkout failed to load. Please refresh and try again."
        );
      }

      const options: RazorpayOptions = {
        key: order.keyId,
        amount: order.amountInPaise,
        currency: order.currency,
        name: "NGO Foundation",
        description: "General NGO Donation",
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
             credentials: "omit",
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

            setSuccess(
              "Donation successful! Thank you for your contribution."
            );

            setForm({
              donorName: "",
              donorEmail: "",
              donorPhone: "",
              amount: "",
              remarks: "",
            });
          } catch (verificationError) {
            console.error(
              "Payment verification error:",
              verificationError
            );

            setError(
              verificationError instanceof Error
                ? verificationError.message
                : "Payment verification failed. Please check your donation status before retrying."
            );
          } finally {
            setPaymentLoading(false);
            setLoading(false);
          }
        },
      };

      const checkout = new window.Razorpay(options);

      const checkoutWithEvents = checkout as typeof checkout & {
        on: (
          event: "payment.failed",
          handler: (paymentFailure: {
            error?: {
              description?: string;
            };
          }) => void
        ) => void;
      };

      checkoutWithEvents.on(
        "payment.failed",
        (paymentFailure: {
          error?: {
            description?: string;
          };
        }) => {
        setError(
          paymentFailure.error?.description ||
            "Payment failed. Please try again."
        );
        setPaymentLoading(false);
        setLoading(false);
        }
      );

      checkout.open();
    } catch (submitError) {
      console.error("Donation payment error:", submitError);

      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to start payment."
      );

      setPaymentLoading(false);
      setLoading(false);
    }
  };

  return (
    <>
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
      />

      <main className="min-h-screen bg-[#F9F8F3] px-4 py-8 md:px-8 md:py-12">
        <div className="mx-auto w-full max-w-4xl">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="mb-6 inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-bold text-gray-600 shadow-sm transition hover:text-[#16a34a]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </button>

          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 text-center"
          >
            <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 md:text-4xl">
              Make a Donation
            </h1>

            <p className="mx-auto mt-3 max-w-2xl text-sm font-medium leading-relaxed text-gray-500 md:text-base">
              Your contribution helps us support communities
              and create meaningful impact.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="rounded-[2rem] border border-white/70 bg-white p-6 shadow-[0_10px_40px_rgba(0,0,0,0.05)] md:p-10"
          >
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label
                  htmlFor="publicDonorName"
                  className="mb-2 block text-sm font-extrabold text-gray-800"
                >
                  Full Name
                </label>

                <div className="relative">
                  <User className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />

                  <input
                    id="publicDonorName"
                    type="text"
                    autoComplete="name"
                    maxLength={120}
                    required
                    value={form.donorName}
                    onChange={(e) =>
                      handleChange("donorName", e.target.value)
                    }
                    placeholder="Enter your full name"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-12 pr-4 text-sm font-medium text-gray-900 outline-none transition focus:border-[#16a34a] focus:bg-white focus:ring-2 focus:ring-green-100"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="publicDonorEmail"
                  className="mb-2 block text-sm font-extrabold text-gray-800"
                >
                  Email Address
                </label>

                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />

                  <input
                    id="publicDonorEmail"
                    type="email"
                    autoComplete="email"
                    maxLength={254}
                    required
                    value={form.donorEmail}
                    onChange={(e) =>
                      handleChange("donorEmail", e.target.value)
                    }
                    placeholder="Enter your email"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-12 pr-4 text-sm font-medium text-gray-900 outline-none transition focus:border-[#16a34a] focus:bg-white focus:ring-2 focus:ring-green-100"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="publicDonorPhone"
                  className="mb-2 block text-sm font-extrabold text-gray-800"
                >
                  Phone Number
                </label>

                <div className="relative">
                  <Phone className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />

                  <input
                    id="publicDonorPhone"
                    type="tel"
                    autoComplete="tel"
                    maxLength={25}
                    required
                    value={form.donorPhone}
                    onChange={(e) =>
                      handleChange("donorPhone", e.target.value)
                    }
                    placeholder="Enter your phone number"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-12 pr-4 text-sm font-medium text-gray-900 outline-none transition focus:border-[#16a34a] focus:bg-white focus:ring-2 focus:ring-green-100"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="publicDonationAmount"
                  className="mb-2 block text-sm font-extrabold text-gray-800"
                >
                  Donation Amount
                </label>

                <div className="relative">
                  <IndianRupee className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />

                  <input
                    id="publicDonationAmount"
                    type="number"
                    min="1"
                    max="10000000"
                    step="0.01"
                    required
                    value={form.amount}
                    onChange={(e) =>
                      handleChange("amount", e.target.value)
                    }
                    placeholder="Enter amount"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-12 pr-4 text-sm font-bold text-gray-900 outline-none transition focus:border-[#f97316] focus:bg-white focus:ring-2 focus:ring-orange-100"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="publicDonationRemarks"
                  className="mb-2 block text-sm font-extrabold text-gray-800"
                >
                  Remarks{" "}
                  <span className="font-medium text-gray-400">
                    (Optional)
                  </span>
                </label>

                <div className="relative">
                  <MessageSquare className="absolute left-4 top-4 h-5 w-5 text-gray-400" />

                  <textarea
                    id="publicDonationRemarks"
                    rows={4}
                    maxLength={1000}
                    value={form.remarks}
                    onChange={(e) =>
                      handleChange("remarks", e.target.value)
                    }
                    placeholder="Add a message or note..."
                    className="w-full resize-none rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-12 pr-4 text-sm font-medium text-gray-900 outline-none transition focus:border-[#16a34a] focus:bg-white focus:ring-2 focus:ring-green-100"
                  />
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-600"
                >
                  {error}
                </div>
              )}

              {success && (
                <div
                  role="status"
                  className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-bold text-green-700"
                >
                  {success}
                </div>
              )}

              <div className="flex items-start gap-3 rounded-xl border border-green-100 bg-green-50/60 p-4">
                <ShieldCheck className="mt-0.5 h-5 w-5 flex-shrink-0 text-[#16a34a]" />

                <div>
                  <p className="text-sm font-extrabold text-gray-800">
                    Secure Payment
                  </p>

                  <p className="mt-1 text-xs font-medium leading-relaxed text-gray-500">
                    Your payment is processed through Razorpay.
                    This website does not store your card or UPI
                    credentials.
                  </p>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || paymentLoading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#f97316] px-6 py-4 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(249,115,22,0.25)] transition hover:-translate-y-0.5 hover:bg-[#ea580c] disabled:cursor-not-allowed disabled:opacity-60"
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
