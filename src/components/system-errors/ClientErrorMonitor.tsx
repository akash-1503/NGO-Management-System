
"use client";

import { useEffect } from "react";

const MAX_MESSAGE_LENGTH = 1000;
const MAX_STACK_LENGTH = 5000;

export default function ClientErrorMonitor() {
  useEffect(() => {
    let lastReportTime = 0;

    const reportError = (payload: {
      message: string;
      errorType: string;
      stack?: string;
    }) => {
      const now = Date.now();

      // Prevent repeated error reports within 2 seconds.
      if (now - lastReportTime < 2000) return;

      lastReportTime = now;

      void fetch("/api/system-errors/report", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          ...payload, 
          message: payload.message.slice(0, MAX_MESSAGE_LENGTH),
          stack: payload.stack?.slice(0, MAX_STACK_LENGTH),
          endpoint: window.location.pathname,
          method: "CLIENT",
          
        }),
      }).catch(() => {
        console.error("Unable to submit a browser error report.");
      });
    };

    const handleError = (event: ErrorEvent) => {
      reportError({
        message: event.message || "Uncaught browser error",
        errorType: "BROWSER_ERROR",
        stack:
          event.error instanceof Error
            ? event.error.stack
            : undefined,
      });
    };

    const handleUnhandledRejection = (
      event: PromiseRejectionEvent
    ) => {
      const reason = event.reason;

      reportError({
        message:
          reason instanceof Error
            ? reason.message
            : typeof reason === "string"
              ? reason
              : "Unhandled promise rejection",
        errorType: "UNHANDLED_REJECTION",
        stack:
          reason instanceof Error
            ? reason.stack
            : undefined,
      });
    };

    window.addEventListener("error", handleError);

    window.addEventListener(
      "unhandledrejection",
      handleUnhandledRejection
    );

    return () => {
      window.removeEventListener("error", handleError);

      window.removeEventListener(
        "unhandledrejection",
        handleUnhandledRejection
      );
    };
  }, []);

  return null;
}
