
"use client";

import { useEffect } from "react";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({
  error,
  reset,
}: ErrorPageProps) {
  useEffect(() => {
    const report = async () => {
      try {
        await fetch("/api/system-errors/report", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            message: error.message || "React rendering error",
            errorType: "REACT_ERROR",
            stack: error.stack,
            endpoint: window.location.pathname,
            method: "CLIENT",
          }),
        });
      } catch {
        console.error("Unable to report React error.");
      }
    };

    void report();
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-lg rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-2xl text-red-600">
          !
        </div>

        <h1 className="mt-5 text-2xl font-bold text-slate-900">
          Something went wrong
        </h1>

        <p className="mt-3 text-sm text-slate-600">
          An unexpected application error occurred.
          Our system has been notified.
        </p>

        {error.digest && (
          <p className="mt-3 text-xs text-slate-400">
            Error reference: {error.digest}
          </p>
        )}

        <button
          type="button"
          onClick={() => reset()}
          className="mt-6 rounded-xl bg-green-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-green-700"
        >
          Try Again
        </button>
      </div>
    </div>
  );
}
