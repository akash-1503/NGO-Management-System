
import { Code2, Mail, ArrowUpRight } from "lucide-react";

const DEVELOPER = {
  name: "Akash Dandale",
  email: "akashdandalework@gmail.com",
  portfolio: "https://akashdandale.vercel.app/",
} as const;

interface DeveloperCreditProps {
  isFooter?: boolean;
}

export default function DeveloperCredit({
  isFooter = false,
}: DeveloperCreditProps) {
  return (
    <div
      className={
        isFooter
          ? "flex flex-col items-center gap-2 text-center"
          : "mt-10 flex flex-col items-center gap-2 border-t border-gray-200/70 pt-5 text-center"
      }
    >
      {/* Developer Credit */}
      <p className="flex flex-wrap items-center justify-center gap-1.5 text-xs text-gray-500">
        <Code2 className="h-3.5 w-3.5 text-green-600" />

        <span>Crafted & developed by</span>

        <span className="font-bold text-gray-800">
          {DEVELOPER.name}
        </span>

        <span className="rounded-full bg-green-50 px-2 py-0.5 text-[10px] font-bold text-green-700">
          Developer
        </span>
      </p>

      {/* Email and Portfolio Links */}
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] text-gray-400">
        {DEVELOPER.email && (
          <a
            href={`mailto:${DEVELOPER.email}`}
            className="inline-flex items-center gap-1 transition-colors hover:text-green-700"
          >
            <Mail className="h-3 w-3" />
            akashdandalework@gmail.com
          </a>
        )}

        <a
          href={DEVELOPER.portfolio}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Visit Akash Dandale's portfolio"
          className="group inline-flex items-center gap-1 font-medium transition-colors hover:text-orange-600"
        >
          Portfolio
          <ArrowUpRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </a>
      </div>
    </div>
  );
}
