
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

type VerificationResult = {
    valid: boolean;
    status: string;
    message: string;
    certificateNumber?: string;
    certificateId?: string;
    title?: string;
    participantName?: string | null;
    eventName?: string;
    organizationName?: string;
    eventDate?: string;
    issuedAt?: string;
};

function formatDate(value?: string) {
    if (!value) return "Not available";

    return new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
    });
}

export default function VerifyCertificatePage() {
    const params = useParams<{ certificateNumber: string }>();
    const certificateNumber = params.certificateNumber;

    const [result, setResult] = useState<VerificationResult | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;

        async function verifyCertificate() {
            setLoading(true);
            setError("");
            setResult(null);

            try {
                const response = await fetch(
                    `/api/certificates/verify/${encodeURIComponent(certificateNumber)}`,
                    { cache: "no-store" }
                );

                const body = await response.json();

                if (cancelled) return;

                if (body.data) {
                    setResult(body.data);
                } else {
                    setError(
                        body.message || "Unable to verify this certificate."
                    );
                }
            } catch {
                if (!cancelled) {
                    setError("Unable to contact the verification service.");
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        if (certificateNumber) {
            void verifyCertificate();
        }

        return () => {
            cancelled = true;
        };
    }, [certificateNumber]);

    return (
        <main className="min-h-screen bg-slate-50 px-4 py-12">
            <div className="mx-auto max-w-2xl">
                <div className="mb-8 text-center">
                    <p className="text-sm font-semibold uppercase tracking-widest text-green-700">
                        NishkamNGO
                    </p>
                    <h1 className="mt-3 text-3xl font-bold text-slate-900">
                        Certificate Verification
                    </h1>
                    <p className="mt-2 text-slate-600">
                        Verify the authenticity and current status of a participant
                        certificate.
                    </p>
                </div>

                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                    {loading ? (
                        <div
                            className="py-10 text-center text-slate-600"
                            role="status"
                        >
                            Verifying certificate...
                        </div>
                    ) : error ? (
                        <div className="py-6 text-center">
                            <h2 className="text-xl font-bold text-red-700">
                                Verification unavailable
                            </h2>
                            <p className="mt-3 text-slate-600">{error}</p>
                            <p className="mt-4 break-all text-sm text-slate-500">
                                Certificate number: {certificateNumber}
                            </p>
                        </div>
                    ) : result ? (
                        <>
                            <div
                                className={`rounded-xl p-4 text-center ${result.valid
                                    ? "bg-green-50 text-green-800"
                                    : "bg-red-50 text-red-800"
                                    }`}
                            >
                                <div className="text-3xl" aria-hidden="true">
                                    {result.valid ? "✓" : "!"}
                                </div>
                                <h2 className="mt-2 text-xl font-bold">
                                    {result.valid
                                        ? "Certificate Verified"
                                        : result.status === "REVOKED"
                                            ? "Certificate Revoked"
                                            : result.status === "NOT_FOUND"
                                                ? "Certificate Not Found"
                                                : "Certificate Not Verified"}
                                </h2>
                                <p className="mt-1 text-sm">{result.message}</p>
                            </div>


                            {result.certificateNumber && (
                                <>
                                    {result.valid && (
                                        <div className="mt-6 flex justify-center">
                                            <a
                                                href={`/api/certificates/verify/${encodeURIComponent(
                                                    result.certificateNumber
                                                )}/pdf`}
                                                className="inline-flex items-center justify-center gap-2 rounded-lg bg-green-600 px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-green-700"
                                            >
                                                Download Certificate PDF
                                            </a>
                                        </div>
                                    )}

                            
<dl className="mt-6 divide-y divide-slate-100">
  <div className="py-4">
    <dt className="text-sm text-slate-500">Certificate Number</dt>
    <dd className="mt-1 break-all font-semibold text-slate-900">
      {result.certificateNumber}
    </dd>
  </div>

  <div className="py-4">
    <dt className="text-sm text-slate-500">Participant</dt>
    <dd className="mt-1 font-semibold text-slate-900">
      {result.participantName || "Not available"}
    </dd>
  </div>

  <div className="py-4">
    <dt className="text-sm text-slate-500">Certificate Title</dt>
    <dd className="mt-1 font-medium text-slate-900">
      {result.title || "Not available"}
    </dd>
  </div>

  <div className="py-4">
    <dt className="text-sm text-slate-500">Event</dt>
    <dd className="mt-1 font-medium text-slate-900">
      {result.eventName || "Not available"}
    </dd>
  </div>

  <div className="py-4">
    <dt className="text-sm text-slate-500">Organization</dt>
    <dd className="mt-1 font-medium text-slate-900">
      {result.organizationName || "Not available"}
    </dd>
  </div>

  <div className="py-4">
    <dt className="text-sm text-slate-500">Event Date</dt>
    <dd className="mt-1 text-slate-900">
      {formatDate(result.eventDate)}
    </dd>
  </div>

  <div className="py-4">
    <dt className="text-sm text-slate-500">Issue Date</dt>
    <dd className="mt-1 text-slate-900">
      {formatDate(result.issuedAt)}
    </dd>
  </div>
</dl>

                                </>
                            )}

                        </>
                    ) : null}
                </section>

                <p className="mt-6 text-center text-xs text-slate-500">
                    Verification is based on the certificate record currently stored
                    in the NishkamNGO system.
                </p>
            </div>
        </main>
    );
}
