
"use client";

import { useEffect } from "react";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({
  error,
  reset,
}: GlobalErrorProps) {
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
            message: error.message || "Root layout error",
            errorType: "REACT_ERROR",
            stack: error.stack,
            endpoint: window.location.pathname,
            method: "CLIENT",
          }),
        });
      } catch {
        console.error("Unable to report global application error.");
      }
    };

    void report();
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily: "Arial, sans-serif",
          background: "#f8fafc",
          color: "#0f172a",
        }}
      >
        <main
          style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px",
          }}
        >
          <div
            style={{
              maxWidth: "480px",
              width: "100%",
              padding: "36px",
              background: "#ffffff",
              border: "1px solid #fecaca",
              borderRadius: "16px",
              textAlign: "center",
            }}
          >
            <h1 style={{ fontSize: "26px", fontWeight: 700 }}>
              Application Error
            </h1>

            <p style={{ color: "#64748b", lineHeight: 1.6 }}>
              Something went wrong while loading the application.
              Our system has been notified.
            </p>

            {error.digest && (
              <p style={{ fontSize: "12px", color: "#94a3b8" }}>
                Error reference: {error.digest}
              </p>
            )}

            <button
              type="button"
              onClick={() => reset()}
              style={{
                marginTop: "20px",
                padding: "12px 24px",
                border: 0,
                borderRadius: "10px",
                background: "#16a34a",
                color: "#ffffff",
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              Try Again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
