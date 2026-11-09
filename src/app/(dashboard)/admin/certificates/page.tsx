"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type CertificateStatus = "VERIFIED" | "REVOKED" | "PENDING";

type Certificate = {
  id: string;
  title: string;
  description?: string | null;
  certificateNumber: string;
  type: string;
  status: CertificateStatus;
  issuedAt: string;
  user?: {
    id: string;
    name: string | null;
    email: string;
  } | null;
  event?: {
    id: string;
    title: string;
    status: string;
    startDate: string;
  } | null;
};

type EligibleParticipant = {
  registrationId: string;
  userId: string;
  eventId: string;
  participantName: string;
  participantEmail: string;
  eventName: string;
  eventDate: string;
};

type AvailableEvent = {
  id: string;
  title: string;
  status: string;
  startDate: string;
};

type CertificateStats = {
  totalCertificates: number;
  verified: number;
  revoked: number;
  eventCertificates: number;
};

type PageData = {
  certificates: Certificate[];
  eligibleParticipants: EligibleParticipant[];
  availableEvents: AvailableEvent[];
  stats: CertificateStats;
};

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data?: T;
};

const EMPTY_STATS: CertificateStats = {
  totalCertificates: 0,
  verified: 0,
  revoked: 0,
  eventCertificates: 0,
};

const EMPTY_DATA: PageData = {
  certificates: [],
  eligibleParticipants: [],
  availableEvents: [],
  stats: EMPTY_STATS,
};

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}


function getParticipantDisplayName(certificate: Certificate): string {
  const name = certificate.user?.name?.trim();

  if (name) {
    return name;
  }

  // Older certificates may retain the participant name in their description.
  const description = certificate.description?.trim();

  if (description) {
    const match = description.match(
      /^Awarded to (.+?) for participating in .+\.?$/i
    );

    if (match?.[1]?.trim()) {
      return match[1].trim();
    }
  }

  return "Unknown User";
}


function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    VERIFIED: "bg-green-100 text-green-700",
    REVOKED: "bg-red-100 text-red-700",
    PENDING: "bg-amber-100 text-amber-700",
    UPCOMING: "bg-blue-100 text-blue-700",
    ACTIVE: "bg-emerald-100 text-emerald-700",
    COMPLETED: "bg-slate-100 text-slate-700",
    CANCELLED: "bg-red-100 text-red-700",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${styles[status] ?? "bg-gray-100 text-gray-700"
        }`}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}

function StatCard({
  title,
  value,
  description,
}: {
  title: string;
  value: number;
  description: string;
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
      <p className="text-sm font-medium text-gray-500">{title}</p>
      <p className="mt-2 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
        {value}
      </p>
      <p className="mt-1 text-xs text-gray-500">{description}</p>
    </div>
  );
}

export default function AdminCertificatesPage() {
  const [data, setData] = useState<PageData>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [activeTab, setActiveTab] = useState<"eligible" | "issued">(
    "eligible"
  );

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Offline registration dialog state
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [participantName, setParticipantName] = useState("");
  const [participantEmail, setParticipantEmail] = useState("");
  const [selectedEventId, setSelectedEventId] = useState("");
  const [registrationBusy, setRegistrationBusy] = useState(false);
  const [registrationError, setRegistrationError] = useState("");
  const [registrationMessage, setRegistrationMessage] = useState("");

  const loadData = useCallback(async (showLoader = true) => {
    if (showLoader) {
      setLoading(true);
    }

    setError("");

    try {
      const response = await fetch("/api/admin/certificates", {
        method: "GET",
        cache: "no-store",
      });

      const result =
        (await response.json()) as ApiResponse<Partial<PageData>>;

      if (!response.ok || !result.success || !result.data) {
        throw new Error(
          result.message || "Unable to load certificate management data."
        );
      }

      setData({
        certificates: result.data.certificates ?? [],
        eligibleParticipants: result.data.eligibleParticipants ?? [],
        availableEvents: result.data.availableEvents ?? [],
        stats: result.data.stats ?? EMPTY_STATS,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load certificate management data."
      );
    } finally {
      if (showLoader) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function issueCertificate(registrationId: string) {
    setBusyId(registrationId);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/certificates", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ registrationId }),
      });

      const result =
        (await response.json()) as ApiResponse<Certificate>;

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to issue certificate.");
      }

      setMessage(
        result.message || "Certificate issued successfully."
      );

      await loadData(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to issue certificate."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function issueAllCertificates() {
    if (data.eligibleParticipants.length === 0) {
      setMessage("There are no eligible participants to process.");
      return;
    }

    const confirmed = window.confirm(
      `Issue certificates to all ${data.eligibleParticipants.length} eligible participants?`
    );

    if (!confirmed) return;

    setBulkBusy(true);
    setError("");
    setMessage("");

    let issued = 0;
    let failed = 0;

    try {
      // Process sequentially to avoid overwhelming the API.
      for (const participant of data.eligibleParticipants) {
        try {
          const response = await fetch("/api/admin/certificates", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              registrationId: participant.registrationId,
            }),
          });

          const result =
            (await response.json()) as ApiResponse<Certificate>;

          if (response.ok && result.success) {
            issued++;
          } else {
            failed++;
          }
        } catch {
          failed++;
        }
      }

      setMessage(
        `Bulk issuance finished: ${issued} issued, ${failed} failed.`
      );

      await loadData(false);
    } catch {
      setError("Unable to complete bulk certificate issuance.");
    } finally {
      setBulkBusy(false);
    }
  }

  async function revokeCertificate(certificate: Certificate) {
    if (certificate.status !== "VERIFIED") {
      setError("Only verified certificates can be revoked.");
      return;
    }

    const confirmed = window.confirm(
      `Revoke certificate ${certificate.certificateNumber}?\n\nThis will invalidate its public verification status.`
    );

    if (!confirmed) return;

    setBusyId(certificate.id);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/certificates", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          certificateId: certificate.id,
        }),
      });

      const result = (await response.json()) as ApiResponse<unknown>;

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to revoke certificate.");
      }

      setMessage(result.message || "Certificate revoked successfully.");

      await loadData(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to revoke certificate."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function deleteCertificate(certificate: Certificate) {
    const confirmed = window.confirm(
      `Permanently delete certificate ${certificate.certificateNumber}?\n\n` +
      "This action cannot be undone. The certificate record will be removed from the database."
    );

    if (!confirmed) return;

    setBusyId(certificate.id);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/certificates", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          certificateId: certificate.id,
        }),
      });

      const result = (await response.json()) as ApiResponse<unknown>;

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to delete certificate.");
      }

      setMessage(
        result.message || "Certificate permanently deleted."
      );

      await loadData(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to delete certificate."
      );
    } finally {
      setBusyId(null);
    }
  }


  function openRegistrationDialog() {
    setParticipantName("");
    setParticipantEmail("");
    setSelectedEventId("");
    setRegistrationError("");
    setRegistrationMessage("");
    setError("");
    setMessage("");
    setRegistrationOpen(true);
  }

  async function submitOfflineRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setRegistrationError("");
    setRegistrationMessage("");

    const name = participantName.trim();
    const email = participantEmail.trim().toLowerCase();

    if (name.length < 2 || name.length > 120) {
      setRegistrationError(
        "Enter a participant name between 2 and 120 characters."
      );
      return;
    }

    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      setRegistrationError("Enter a valid email address.");
      return;
    }

    if (!selectedEventId) {
      setRegistrationError("Please select an event.");
      return;
    }

    setRegistrationBusy(true);

    try {
      const response = await fetch("/api/admin/registrations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          email,
          eventId: selectedEventId,
        }),
      });

      const result = (await response.json()) as ApiResponse<unknown>;

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Offline registration failed.");
      }

      setRegistrationMessage(
        result.message || "Participant registered successfully."
      );

      setParticipantName("");
      setParticipantEmail("");
      setSelectedEventId("");

      // Reload certificate data and the event dropdown.
      await loadData(false);
    } catch (err) {
      setRegistrationError(
        err instanceof Error ? err.message : "Offline registration failed."
      );
    } finally {
      setRegistrationBusy(false);
    }
  }

  const normalizedSearch = search.trim().toLowerCase();

  const filteredEligibleParticipants = data.eligibleParticipants.filter(
    (participant) =>
      `${participant.participantName} ${participant.participantEmail} ${participant.eventName}`
        .toLowerCase()
        .includes(normalizedSearch)
  );

  const filteredCertificates = data.certificates.filter((certificate) => {
    const matchesSearch = [
      certificate.title,
      certificate.certificateNumber,
      certificate.user?.name ?? "",
      certificate.user?.email ?? "",
      certificate.event?.title ?? "",
    ]
      .join(" ")
      .toLowerCase()
      .includes(normalizedSearch);

    const matchesStatus =
      statusFilter === "ALL" || certificate.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const eligibleEvents = data.availableEvents.filter(
    (event) => event.status === "UPCOMING" || event.status === "ACTIVE"
  );

  return (
    <main className="min-h-screen w-full min-w-0 bg-gray-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto w-full min-w-0 max-w-7xl space-y-4 sm:space-y-6">
        {/* Page header */}
        <section className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-medium text-green-700">
              Administration
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
              Certificate Management
            </h1>
            <p className="mt-2 text-sm text-gray-600">
              Issue, track, and manage participant event certificates.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 md:flex md:flex-wrap">
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading || bulkBusy || registrationBusy}
              className="min-h-[44px] rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Refreshing..." : "↻ Refresh"}
            </button>

            <button
              type="button"
              onClick={openRegistrationDialog}
              disabled={loading || registrationBusy}
              title={
                eligibleEvents.length === 0
                  ? "No upcoming or active events are available."
                  : "Register a participant who arrived in person."
              }
              className="min-h-[44px] rounded-xl bg-green-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              + Offline Registration
            </button>
          </div>
        </section>

        {/* Global feedback */}
        {error && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 break-words rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <span className="min-w-0 break-words">{error}</span>
            <button
              type="button"
              onClick={() => setError("")}
              className="shrink-0 px-1 font-bold"
              aria-label="Dismiss error"
            >
              ×
            </button>
          </div>
        )}

        {message && (
          <div
            role="status"
            className="flex items-start justify-between gap-3 break-words rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
          >
            <span className="min-w-0 break-words">{message}</span>
            <button
              type="button"
              onClick={() => setMessage("")}
              className="shrink-0 px-1 font-bold"
              aria-label="Dismiss message"
            >
              ×
            </button>
          </div>
        )}

        {/* Statistics */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 xl:grid-cols-4">
          <StatCard
            title="Total Certificates"
            value={data.stats.totalCertificates}
            description="Certificates recorded for your NGO"
          />
          <StatCard
            title="Verified"
            value={data.stats.verified}
            description="Currently valid certificates"
          />
          <StatCard
            title="Revoked"
            value={data.stats.revoked}
            description="Certificates no longer valid"
          />
          <StatCard
            title="Eligible Participants"
            value={data.eligibleParticipants.length}
            description="Present at completed events, without a certificate"
          />
        </section>

        {/* Search and tabs */}
        <section className="min-w-0 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-2 lg:flex lg:flex-wrap">
              <button
                type="button"
                onClick={() => setActiveTab("eligible")}
                className={`min-h-[44px] rounded-xl px-4 py-2 text-sm font-semibold ${activeTab === "eligible"
                  ? "bg-green-700 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
              >
                Eligible Participants ({data.eligibleParticipants.length})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("issued")}
                className={`min-h-[44px] rounded-xl px-4 py-2 text-sm font-semibold ${activeTab === "issued"
                  ? "bg-green-700 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
              >
                Issued Certificates ({data.certificates.length})
              </button>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, email, event..."
                aria-label="Search certificates and participants"
                className="min-h-[44px] w-full rounded-xl border border-gray-300 px-4 py-2.5 text-base outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 sm:flex-1 sm:text-sm lg:w-72 lg:flex-none"
              />

              {activeTab === "issued" && (
                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  aria-label="Filter by certificate status"
                  className="min-h-[44px] w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-base outline-none focus:border-green-600 sm:w-auto sm:text-sm"
                >
                  <option value="ALL">All statuses</option>
                  <option value="VERIFIED">Verified</option>
                  <option value="REVOKED">Revoked</option>
                  <option value="PENDING">Pending</option>
                </select>
              )}
            </div>
          </div>

          {/* Eligible participants */}
          {activeTab === "eligible" && (
            <div className="mt-5">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h2 className="font-semibold text-gray-900">
                    Eligible participants
                  </h2>
                  <p className="mt-1 text-sm text-gray-500">
                    Only participants marked PRESENT for completed events are
                    eligible.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void issueAllCertificates()}
                  disabled={
                    loading ||
                    bulkBusy ||
                    data.eligibleParticipants.length === 0
                  }
                  className="min-h-[44px] w-full rounded-xl bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  {bulkBusy ? "Processing..." : "Issue All Eligible"}
                </button>
              </div>

              {loading ? (
                <div className="py-12 text-center text-sm text-gray-500">
                  Loading eligible participants...
                </div>
              ) : filteredEligibleParticipants.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-300 px-4 py-12 text-center">
                  <p className="font-medium text-gray-800">
                    No eligible participants found
                  </p>
                  <p className="mt-2 text-sm text-gray-500">
                    Participants can be seen here once the event is completed.
                  </p>
                </div>
              ) : (
                <>
                  {/* Mobile card layout */}
                  <div className="space-y-3 md:hidden">
                    {filteredEligibleParticipants.map((participant) => (
                      <div
                        key={participant.registrationId}
                        className="rounded-xl border border-gray-200 bg-white p-4"
                      >
                        <p className="break-words font-semibold text-gray-900">
                          {participant.participantName}
                        </p>
                        <p className="mt-1 break-all text-xs text-gray-500">
                          {participant.participantEmail}
                        </p>

                        <dl className="mt-3 space-y-2 text-sm">
                          <div className="flex justify-between gap-3">
                            <dt className="text-gray-500">Event</dt>
                            <dd className="min-w-0 break-words text-right text-gray-700">
                              {participant.eventName}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt className="text-gray-500">Event Date</dt>
                            <dd className="text-right text-gray-700">
                              {formatDate(participant.eventDate)}
                            </dd>
                          </div>
                        </dl>

                        <button
                          type="button"
                          onClick={() =>
                            void issueCertificate(participant.registrationId)
                          }
                          disabled={busyId !== null || bulkBusy}
                          className="mt-4 min-h-[44px] w-full rounded-lg bg-green-700 px-3 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {busyId === participant.registrationId
                            ? "Issuing..."
                            : "Issue Certificate"}
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Tablet / desktop table layout */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full min-w-[760px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500">
                          <th className="px-3 py-3 font-semibold">Participant</th>
                          <th className="px-3 py-3 font-semibold">Event</th>
                          <th className="px-3 py-3 font-semibold">Event Date</th>
                          <th className="px-3 py-3 text-right font-semibold">
                            Action
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {filteredEligibleParticipants.map((participant) => (
                          <tr
                            key={participant.registrationId}
                            className="hover:bg-gray-50"
                          >
                            <td className="px-3 py-4">
                              <p className="font-semibold text-gray-900">
                                {participant.participantName}
                              </p>
                              <p className="mt-1 text-xs text-gray-500">
                                {participant.participantEmail}
                              </p>
                            </td>
                            <td className="px-3 py-4 text-gray-700">
                              {participant.eventName}
                            </td>
                            <td className="px-3 py-4 whitespace-nowrap text-gray-600">
                              {formatDate(participant.eventDate)}
                            </td>
                            <td className="px-3 py-4 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  void issueCertificate(
                                    participant.registrationId
                                  )
                                }
                                disabled={busyId !== null || bulkBusy}
                                className="rounded-lg bg-green-700 px-3 py-2 text-xs font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {busyId === participant.registrationId
                                  ? "Issuing..."
                                  : "Issue Certificate"}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Issued certificates */}
          {activeTab === "issued" && (
            <div className="mt-5">
              <div className="mb-4">
                <h2 className="font-semibold text-gray-900">
                  Issued certificates
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Review certificate status, open PDFs, verify certificates,
                  or revoke a verified certificate.
                </p>
              </div>

              {loading ? (
                <div className="py-12 text-center text-sm text-gray-500">
                  Loading certificates...
                </div>
              ) : filteredCertificates.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-300 px-4 py-12 text-center">
                  <p className="font-medium text-gray-800">
                    No certificates found
                  </p>
                  <p className="mt-2 text-sm text-gray-500">
                    Try changing your search or status filter.
                  </p>
                </div>
              ) : (
                <>
                  {/* Mobile / small tablet card layout */}
                  <div className="space-y-3 lg:hidden">
                    {filteredCertificates.map((certificate) => {
                      const pdfUrl = `/api/certificates/verify/${encodeURIComponent(
                        certificate.certificateNumber
                      )}/pdf`;

                      const verifyUrl = `/verify/${encodeURIComponent(
                        certificate.certificateNumber
                      )}`;

                      return (
                        <div
                          key={certificate.id}
                          className="rounded-xl border border-gray-200 bg-white p-4"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="break-words font-semibold text-gray-900">
                                {getParticipantDisplayName(certificate)}
                              </p>
                              <p className="mt-1 break-all text-xs text-gray-500">
                                {certificate.user?.email ?? "—"}
                              </p>
                            </div>
                            <div className="shrink-0">
                              <StatusBadge status={certificate.status} />
                            </div>
                          </div>

                          <div className="mt-3 border-t border-gray-100 pt-3">
                            <p className="break-words text-sm font-medium text-gray-800">
                              {certificate.title}
                            </p>
                            <p className="mt-1 break-all font-mono text-xs text-gray-500">
                              {certificate.certificateNumber}
                            </p>
                          </div>

                          <dl className="mt-3 space-y-2 text-sm">
                            <div className="flex justify-between gap-3">
                              <dt className="text-gray-500">Event</dt>
                              <dd className="min-w-0 break-words text-right text-gray-700">
                                {certificate.event?.title ?? "—"}
                              </dd>
                            </div>
                            <div className="flex justify-between gap-3">
                              <dt className="text-gray-500">Issued</dt>
                              <dd className="text-right text-gray-700">
                                {formatDate(certificate.issuedAt)}
                              </dd>
                            </div>
                          </dl>

                          <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                            <a
                              href={pdfUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex min-h-[44px] items-center justify-center rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-100"
                            >
                              PDF
                            </a>

                            <a
                              href={verifyUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex min-h-[44px] items-center justify-center rounded-lg border border-blue-200 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50"
                            >
                              Verify
                            </a>

                            {certificate.status === "VERIFIED" && (
                              <button
                                type="button"
                                onClick={() =>
                                  void revokeCertificate(certificate)
                                }
                                disabled={busyId !== null || bulkBusy}
                                className="min-h-[44px] rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {busyId === certificate.id
                                  ? "Revoking..."
                                  : "Revoke"}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => void deleteCertificate(certificate)}
                              disabled={busyId !== null || bulkBusy}
                              className="min-h-[44px] rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {busyId === certificate.id ? "Processing..." : "Delete"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Laptop / desktop table layout */}
                  <div className="hidden overflow-x-auto lg:block">
                    <table className="w-full min-w-[900px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500">
                          <th className="px-3 py-3 font-semibold">
                            Participant
                          </th>
                          <th className="px-3 py-3 font-semibold">Certificate</th>
                          <th className="px-3 py-3 font-semibold">Event</th>
                          <th className="px-3 py-3 font-semibold">Issued</th>
                          <th className="px-3 py-3 font-semibold">Status</th>
                          <th className="px-3 py-3 font-semibold">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {filteredCertificates.map((certificate) => {
                          const pdfUrl = `/api/certificates/verify/${encodeURIComponent(
                            certificate.certificateNumber
                          )}/pdf`;

                          const verifyUrl = `/verify/${encodeURIComponent(
                            certificate.certificateNumber
                          )}`;

                          return (
                            <tr key={certificate.id} className="hover:bg-gray-50">
                              <td className="px-3 py-4">
                                <p className="font-semibold text-gray-900">
                                  {getParticipantDisplayName(certificate)}
                                </p>
                                <p className="mt-1 text-xs text-gray-500">
                                  {certificate.user?.email ?? "—"}
                                </p>
                              </td>

                              <td className="px-3 py-4">
                                <p className="font-medium text-gray-800">
                                  {certificate.title}
                                </p>
                                <p className="mt-1 break-all font-mono text-xs text-gray-500">
                                  {certificate.certificateNumber}
                                </p>
                              </td>

                              <td className="px-3 py-4 text-gray-700">
                                {certificate.event?.title ?? "—"}
                              </td>

                              <td className="px-3 py-4 whitespace-nowrap text-gray-600">
                                {formatDate(certificate.issuedAt)}
                              </td>

                              <td className="px-3 py-4">
                                <StatusBadge status={certificate.status} />
                              </td>

                              <td className="px-3 py-4">
                                <div className="flex flex-wrap gap-2">
                                  <a
                                    href={pdfUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100"
                                  >
                                    PDF
                                  </a>

                                  <a
                                    href={verifyUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                                  >
                                    Verify
                                  </a>

                                  {certificate.status === "VERIFIED" && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void revokeCertificate(certificate)
                                      }
                                      disabled={busyId !== null || bulkBusy}
                                      className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                      {busyId === certificate.id
                                        ? "Revoking..."
                                        : "Revoke"}
                                    </button>
                                  )}


                                  <button
                                    type="button"
                                    onClick={() => void deleteCertificate(certificate)}
                                    disabled={busyId !== null || bulkBusy}
                                    className="rounded-lg border border-red-300 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {busyId === certificate.id ? "Processing..." : "Delete"}
                                  </button>

                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        <p className="text-xs leading-5 text-gray-500">
          Certificate eligibility is validated by the server. Revoked
          certificates remain in the records for audit purposes.
        </p>
      </div>

      {/* Offline registration dialog */}
      {registrationOpen && (
        <div
          className="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto bg-black/60 px-3 py-4 sm:px-4 sm:py-8"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !registrationBusy) {
              setRegistrationOpen(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="offline-registration-title"
            className="relative my-auto max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl bg-white shadow-2xl sm:max-h-[calc(100dvh-3rem)]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-gray-200 p-4 sm:p-6">
              <div className="min-w-0">
                <h2
                  id="offline-registration-title"
                  className="text-lg font-bold text-gray-900 sm:text-xl"
                >
                  Offline Registration
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Register a participant who arrived in person.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setRegistrationOpen(false)}
                disabled={registrationBusy}
                aria-label="Close registration dialog"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xl text-gray-500 hover:bg-gray-100 disabled:opacity-50"
              >
                ×
              </button>
            </div>

            <form
              onSubmit={(event) => void submitOfflineRegistration(event)}
              className="space-y-4 p-4 sm:space-y-5 sm:p-6"
            >
              {registrationError && (
                <div
                  role="alert"
                  className="break-words rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
                >
                  {registrationError}
                </div>
              )}

              {registrationMessage && (
                <div
                  role="status"
                  className="break-words rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800"
                >
                  {registrationMessage}
                </div>
              )}

              <div>
                <label
                  htmlFor="participant-name"
                  className="mb-2 block text-sm font-semibold text-gray-700"
                >
                  Participant Name
                </label>
                <input
                  id="participant-name"
                  type="text"
                  value={participantName}
                  onChange={(event) =>
                    setParticipantName(event.target.value)
                  }
                  placeholder="Enter full name"
                  minLength={2}
                  maxLength={120}
                  autoComplete="name"
                  required
                  disabled={registrationBusy}
                  className="min-h-[44px] w-full rounded-xl border border-gray-300 px-4 py-3 text-base outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100 sm:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="participant-email"
                  className="mb-2 block text-sm font-semibold text-gray-700"
                >
                  Email Address
                </label>
                <input
                  id="participant-email"
                  type="email"
                  value={participantEmail}
                  onChange={(event) =>
                    setParticipantEmail(event.target.value)
                  }
                  placeholder="participant@example.com"
                  maxLength={254}
                  autoComplete="email"
                  required
                  disabled={registrationBusy}
                  className="min-h-[44px] w-full rounded-xl border border-gray-300 px-4 py-3 text-base outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100 sm:text-sm"
                />
                <p className="mt-2 text-xs leading-5 text-gray-500">
                  If this email already belongs to an active participant in
                  your NGO, the existing account will be reused.
                </p>
              </div>

              <div>
                <label
                  htmlFor="registration-event"
                  className="mb-2 block text-sm font-semibold text-gray-700"
                >
                  Select Event
                </label>
                <select
                  id="registration-event"
                  value={selectedEventId}
                  onChange={(event) =>
                    setSelectedEventId(event.target.value)
                  }
                  required
                  disabled={registrationBusy || eligibleEvents.length === 0}
                  className="min-h-[44px] w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-base outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100 sm:text-sm"
                >
                  <option value="">Choose an event</option>
                  {eligibleEvents.map((event) => (
                    <option key={event.id} value={event.id}>
                      {event.title} — {formatDate(event.startDate)} (
                      {event.status})
                    </option>
                  ))}
                </select>

                {eligibleEvents.length === 0 && (
                  <p className="mt-2 text-sm text-amber-700">
                    No upcoming or active events are available. Create or
                    activate an event before registering a walk-in participant.
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
                This endpoint records the participant as PRESENT immediately.
                Use it only for a participant who has actually arrived.
                Certificates can be issued later after the event is completed.
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setRegistrationOpen(false)}
                  disabled={registrationBusy}
                  className="min-h-[44px] rounded-xl border border-gray-300 px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  {registrationMessage ? "Close" : "Cancel"}
                </button>

                <button
                  type="submit"
                  disabled={registrationBusy || eligibleEvents.length === 0}
                  className="min-h-[44px] rounded-xl bg-green-700 px-5 py-3 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {registrationBusy
                    ? "Registering..."
                    : "Register Participant"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}