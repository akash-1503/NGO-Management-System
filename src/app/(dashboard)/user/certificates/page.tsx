"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  CalendarDays,
  Download,
  LoaderCircle,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react";
import DeveloperCredit from "@/src/components/DeveloperCredit";

interface Certificate {
  id: string;
  title: string;
  description: string | null;
  certificateNumber: string;
  type: string;
  certificateUrl: string | null;
  issuedAt: string;
  status: "PENDING" | "VERIFIED" | "REVOKED";
  event: {
    id: string;
    title: string;
    startDate: string;
  } | null;
}

export default function UserCertificatesPage() {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadCertificates = async () => {
      try {
        const response = await fetch("/api/user/certificates", {
          credentials: "include",
          cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Unable to load certificates."
          );
        }

        setCertificates(result.data);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load certificates."
        );
      } finally {
        setLoading(false);
      }
    };

    loadCertificates();
  }, []);

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

  return (
    <main className="min-h-screen w-full min-w-0 bg-[#fafafa] px-4 py-6 sm:px-6 sm:py-8 md:px-8">
      <div className="mx-auto w-full min-w-0 max-w-6xl">
        <div className="mb-6 sm:mb-8">
          <div className="mb-3 flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-blue-100">
            <Award className="h-6 w-6 sm:h-7 sm:w-7 text-blue-700" />
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            My Certificates
          </h1>

          <p className="mt-2 text-sm sm:text-base text-gray-600">
            View your event participation certificates and their verification status.
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-3 rounded-2xl border border-gray-200 bg-white p-8 sm:p-12 text-center text-gray-600">
            <LoaderCircle className="h-5 w-5 shrink-0 animate-spin" />
            Loading your certificates...
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 p-4 sm:p-5 text-red-700 break-words"
          >
            {error}
          </div>
        ) : certificates.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-12 text-center">
            <Award className="mx-auto mb-4 h-12 w-12 text-gray-300" />
            <h2 className="text-lg font-bold text-gray-900">
              No certificates yet
            </h2>
            <p className="mt-2 text-sm text-gray-500">
              Certificates will appear here after an administrator issues one for an event you attended.
            </p>
            <Link
              href="/user/eventcamp"
              className="mt-6 inline-flex w-full sm:w-auto justify-center rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700"
            >
              Explore Events
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:gap-5 md:grid-cols-2">
            {certificates.map((certificate) => (
              <article
                key={certificate.id}
                className="min-w-0 rounded-2xl border border-gray-200 bg-white p-4 sm:p-6 shadow-sm"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-50">
                    <Award className="h-6 w-6 text-amber-600" />
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${certificate.status === "VERIFIED"
                        ? "bg-green-50 text-green-700"
                        : certificate.status === "REVOKED"
                          ? "bg-red-50 text-red-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                  >
                    {certificate.status === "REVOKED" ? (
                      <ShieldAlert className="h-3.5 w-3.5" />
                    ) : (
                      <ShieldCheck className="h-3.5 w-3.5" />
                    )}
                    {certificate.status}
                  </span>
                </div>

                <h2 className="mt-5 text-lg font-extrabold text-gray-900 break-words">
                  {certificate.title}
                </h2>

                <p className="mt-2 text-sm text-gray-600 break-words">
                  {certificate.event?.title || certificate.description || "Participation certificate"}
                </p>

                <div className="mt-5 space-y-3 border-t border-gray-100 pt-4 text-sm">
                  <div className="flex items-center gap-2 text-gray-600">
                    <CalendarDays className="h-4 w-4 shrink-0" />
                    Issued {formatDate(certificate.issuedAt)}
                  </div>

                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                      Certificate Number
                    </p>
                    <p className="mt-1 break-all font-mono text-sm font-bold text-gray-800">
                      {certificate.certificateNumber}
                    </p>
                  </div>
                </div>


                <div className="mt-5">
                  {certificate.status === "REVOKED" ? (
                    <button
                      type="button"
                      disabled
                      title="This certificate has been revoked and cannot be downloaded."
                      className="inline-flex w-full sm:w-auto justify-center cursor-not-allowed items-center gap-2 rounded-xl bg-gray-100 px-4 py-3 text-sm font-bold text-gray-400"
                    >
                      <ShieldAlert className="h-4 w-4" />
                      Certificate Revoked
                    </button>
                  ) : certificate.status !== "VERIFIED" ? (
                    <button
                      type="button"
                      disabled
                      title="Only verified certificates can be downloaded."
                      className="inline-flex w-full sm:w-auto justify-center cursor-not-allowed items-center gap-2 rounded-xl bg-gray-100 px-4 py-3 text-sm font-bold text-gray-400"
                    >
                      <Download className="h-4 w-4" />
                      Download Unavailable
                    </button>
                  ) : (
                    <a
                      href={`/api/user/certificates/${certificate.id}/pdf`}
                      className="inline-flex w-full sm:w-auto justify-center items-center gap-2 rounded-xl bg-green-600 px-4 py-3 text-sm font-bold text-white hover:bg-green-700"
                    >
                      <Download className="h-4 w-4" />
                      Download Certificate
                    </a>
                  )}
                </div>

              </article>
            ))}
          </div>
        )}
         <DeveloperCredit />
      </div>
    </main>
  );
}