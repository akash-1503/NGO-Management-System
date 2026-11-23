"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/src/components/Navbar/Navbar"; 
import { useTheme } from "@/src/components/providers/ThemeProvider";
import { motion, AnimatePresence, type Variants } from "framer-motion";
import {
  User,
  Palette,
  Globe,
  Shield,
  CreditCard,
  Headphones,
  Sun,
  Moon,
  Monitor,
  ExternalLink,
  Loader2,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  type LucideIcon,
} from "lucide-react";

// ============================================================================
// TYPES
// ============================================================================
// This page is shared by USER and VOLUNTEER accounts only. Admin-only
// settings (Razorpay keys, webhook secrets, payment configuration, etc.)
// must live in a separate Admin Settings page — they're never shown here.

type SettingsCategory =
  | "account"
  | "appearance"
  | "language"
  | "security"
  | "payments"
  | "contact";

type Theme = "light" | "dark" | "system";
type Language = "en" | "hi" | "mr";

interface AccountSummary {
  email: string;
  role: string;
  ngoName: string | null;
  status: string;
}

interface LocalSettings {
  theme: Theme;
  language: Language;
}

interface ToastState {
  type: "success" | "error";
  message: string;
}

// ============================================================================
// CONSTANTS
// ============================================================================

const NAV_ITEMS: { id: SettingsCategory; label: string; icon: LucideIcon }[] = [
  { id: "account", label: "Account", icon: User },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "language", label: "Language", icon: Globe },
  { id: "security", label: "Security", icon: Shield },
  { id: "payments", label: "Payments", icon: CreditCard },
  { id: "contact", label: "Contact & Support", icon: Headphones },
];

const LANGUAGE_OPTIONS: { value: Language; label: string; flag: string }[] = [
  { value: "en", label: "English", flag: "🇬🇧" },
  { value: "hi", label: "हिन्दी", flag: "🇮🇳" },
  { value: "mr", label: "मराठी", flag: "🇮🇳" },
];

// Defaults match the backend's own defaults: Theme = Light, Language = English.
const DEFAULT_SETTINGS: LocalSettings = {
  theme: "light",
  language: "en",
};

// ============================================================================
// ANIMATION VARIANTS
// ============================================================================

const panelVariants: Variants = {
  hidden: { opacity: 0, x: 12 },
  show: { opacity: 1, x: 0, transition: { duration: 0.25, ease: "easeOut" } },
  exit: { opacity: 0, x: -12, transition: { duration: 0.15 } },
};

// ============================================================================
// SMALL PRIMITIVES (same dashed / dotted "record" language as Profile)
// ============================================================================

const TONE_STYLES: Record<"green" | "blue" | "gray", string> = {
  green: "bg-green-50 text-green-700 border-green-300",
  blue: "bg-blue-50 text-blue-700 border-blue-300",
  gray: "bg-gray-50 text-gray-600 border-gray-300",
};

function TonePill({
  tone,
  children,
}: {
  tone: "green" | "blue" | "gray";
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide ${TONE_STYLES[tone]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}

function InfoRow({
  label,
  value,
  mono = false,
  readOnly = false,
  tone,
}: {
  label: string;
  value: string;
  mono?: boolean;
  readOnly?: boolean;
  tone?: "green" | "blue" | "gray";
}) {
  return (
    
    <div className="flex flex-col gap-1.5 border-b border-dotted border-gray-200 pb-4 last:border-none last:pb-0">
        
      <span className="text-[11px] font-extrabold uppercase tracking-widest text-gray-500">
        {label}
      </span>
      {tone ? (
        <div>
          <TonePill tone={tone}>{value}</TonePill>
        </div>
      ) : (
        <span
          className={`text-[14px] font-bold text-gray-800 ${mono ? "font-mono" : ""}`}
        >
          {value}
        </span>
      )}
      {readOnly && (
        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-300">
          Read only
        </span>
      )}
    </div>
  );
}

function RadioOption({
  checked,
  onSelect,
  label,
}: {
  checked: boolean;
  onSelect: () => void;
  label: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex w-full items-center gap-3 rounded-xl border-2 border-dashed px-4 py-3 text-left transition-all ${
        checked
          ? "border-gray-900 bg-[#F9F8F3]"
          : "border-gray-200 bg-white hover:border-gray-300"
      }`}
    >
      <span
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${
          checked ? "border-gray-900" : "border-gray-300"
        }`}
      >
        {checked && <span className="h-2 w-2 rounded-full bg-gray-900" />}
      </span>
      <span className="text-[13px] font-bold text-gray-800">{label}</span>
    </button>
  );
}

function ActionButton({
  children,
  onClick,
  disabled = false,
  loading = false,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-2 rounded-full bg-gray-900 px-6 py-2.5 text-[13px] font-extrabold text-white shadow-[3px_3px_0px_0px_rgba(0,0,0,0.2)] transition-all hover:-translate-y-1 hover:shadow-[5px_5px_0px_0px_rgba(0,0,0,0.25)] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
}

function ThemeSegmented({
  value,
  onChange,
}: {
  value: Theme;
  onChange: (theme: Theme) => void;
}) {
  const OPTIONS: { value: Theme; label: string; icon: LucideIcon }[] = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
  ];

  return (
    <div className="grid grid-cols-3 gap-3">
      {OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-5 text-[13px] font-extrabold transition-all ${
              active
                ? "border-gray-900 bg-gray-900 text-white shadow-[3px_3px_0px_0px_rgba(0,0,0,0.15)]"
                : "border-gray-300 bg-white text-gray-600 hover:-translate-y-0.5 hover:border-gray-400"
            }`}
          >
            <Icon className="h-5 w-5" />
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function formatRole(role: string) {
  if (!role) return "—";
  return role.charAt(0) + role.slice(1).toLowerCase().replace(/_/g, " ");
}

// ============================================================================
// PANELS
// ============================================================================

function AccountPanel({
  account,
  loading,
  error,
  onRetry,
}: {
  account: AccountSummary | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  if (loading) {
    return (
      <div className="space-y-6">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="space-y-1.5">
            <div className="h-3 w-24 animate-pulse rounded-full bg-gray-100" />
            <div className="h-5 w-48 animate-pulse rounded bg-gray-50" />
          </div>
        ))}
      </div>
    );
  }

  if (error || !account) {
    return (
      <div className="flex flex-col items-center gap-4 py-10 text-center">
        <AlertCircle className="h-8 w-8 text-red-400" />
        <p className="text-[13px] font-medium text-gray-500">
          {error || "Couldn't load your account details."}
        </p>
        <button
          onClick={onRetry}
          className="inline-flex items-center gap-2 rounded-full border-2 border-gray-300 bg-white px-5 py-2.5 text-[13px] font-extrabold text-gray-900 shadow-[3px_3px_0px_0px_rgba(156,163,175,0.3)] transition-all hover:-translate-y-1"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <InfoRow label="Email" value={account.email} mono />
      <InfoRow label="Role" value={formatRole(account.role)} readOnly mono />
      <InfoRow label="NGO" value={account.ngoName || "Not linked yet"} readOnly />
      <InfoRow
        label="Account Status"
        value={formatRole(account.status)}
        readOnly
        tone={account.status === "ACTIVE" ? "green" : "gray"}
      />
      <p className="pt-2 text-[12px] font-medium text-gray-400">
        These details are managed on your Profile page. Email changes aren&apos;t
        supported yet — contact your NGO admin if anything here needs
        correcting.
      </p>
    </div>
  );
}

function AppearancePanel({
  themeDraft,
  onThemeChange,
  onSave,
  saving,
}: {
  themeDraft: Theme;
  onThemeChange: (theme: Theme) => void;
  onSave: () => void;
  saving: boolean;
}) {
  return (
    <div className="space-y-8">
      <div>
        <p className="mb-3 text-[11px] font-extrabold uppercase tracking-widest text-gray-500">
          Theme
        </p>

        <ThemeSegmented value={themeDraft} onChange={onThemeChange} />
      </div>

      <div className="flex justify-end border-t-2 border-dotted border-gray-200 pt-6">
        <ActionButton onClick={onSave} disabled={saving} loading={saving}>
          {saving ? "Saving..." : "Save Changes"}
        </ActionButton>
      </div>
    </div>
  );
}

function LanguagePanel({
  draft,
  onDraftChange,
  onSave,
  saving,
}: {
  draft: Language;
  onDraftChange: (language: Language) => void;
  onSave: () => void;
  saving: boolean;
}) {
  return (
    <div className="space-y-6">
      <div>
        <p className="mb-2 text-[11px] font-extrabold uppercase tracking-widest text-gray-500">
          Application Language
        </p>
        <select
          value={draft}
          onChange={(e) => onDraftChange(e.target.value as Language)}
          className="w-full appearance-none rounded-xl border-2 border-dashed border-gray-300 bg-white px-4 py-3 text-[14px] font-bold text-gray-800 focus:border-gray-900 focus:outline-none"
        >
          {LANGUAGE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.flag} {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <p className="mb-1 text-[11px] font-extrabold uppercase tracking-widest text-gray-500">
          Available Languages
        </p>
        {LANGUAGE_OPTIONS.map((opt) => (
          <RadioOption
            key={opt.value}
            checked={draft === opt.value}
            onSelect={() => onDraftChange(opt.value)}
            label={`${opt.flag} ${opt.label}`}
          />
        ))}
      </div>

      <div className="flex justify-end pt-2">
        <ActionButton onClick={onSave} disabled={saving} loading={saving}>
          {saving ? "Saving..." : "Save Changes"}
        </ActionButton>
      </div>
    </div>
  );
}

function SecurityPanel() {
  return (
    <div className="space-y-6">
      <div className="space-y-1.5 border-b border-dotted border-gray-200 pb-5">
        <p className="text-[11px] font-extrabold uppercase tracking-widest text-gray-500">
          Two-Factor Authentication
        </p>
        <p className="text-[14px] font-bold text-gray-400">Not configured yet</p>
      </div>

      <div className="space-y-1.5">
        <p className="text-[11px] font-extrabold uppercase tracking-widest text-gray-500">
          Session Management
        </p>
        <div className="flex items-center justify-between rounded-xl border-2 border-dashed border-gray-200 bg-[#F9F8F3] px-4 py-3">
          <span className="text-[13px] font-bold text-gray-800">Current session</span>
          <TonePill tone="green">Active</TonePill>
        </div>
      </div>

      <p className="pt-2 text-[12px] font-medium text-gray-400">
        Two-factor authentication and full session management are on the
        way — this page will update once they&apos;re available.
      </p>
    </div>
  );
}

function PaymentsPanel() {
  return (
    <div className="space-y-8">
      <div>
        <p className="mb-3 text-[11px] font-extrabold uppercase tracking-widest text-gray-500">
          Donations
        </p>

        <p className="text-[13px] font-medium leading-relaxed text-gray-500">
          View your donation history and payment information.
        </p>
      </div>

      <div className="space-y-2 border-t-2 border-dotted border-gray-200 pt-6">
        <p className="text-[11px] font-extrabold uppercase tracking-widest text-gray-500">
          Payment Information
        </p>

        <p className="text-[13px] font-medium leading-relaxed text-gray-500">
          Your payment information is securely handled by the payment
          provider and is not stored in your Settings.
        </p>
      </div>

    </div>
  );
}

function ContactPanel() {
  const SUPPORT_EMAIL = "nishkamsamarpan@gmail.com";

  return (
    <div className="space-y-8">
      <p className="text-[13px] font-medium leading-relaxed text-gray-500">
        Need help? For questions about donations, volunteering, events, or
        your account, reach out to the NGO team.
      </p>

      <div>
        <InfoRow label="Support Email" value={SUPPORT_EMAIL} mono />
      </div>

      <div className="flex justify-end pt-2">
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="inline-flex items-center gap-2 rounded-full bg-gray-900 px-6 py-2.5 text-[13px] font-extrabold text-white shadow-[3px_3px_0px_0px_rgba(0,0,0,0.2)] transition-all hover:-translate-y-1 hover:shadow-[5px_5px_0px_0px_rgba(0,0,0,0.25)]"
        >
          Contact Support
        </a>
      </div>
    </div>
  );
}

// ============================================================================
// TOAST
// ============================================================================

function SettingsToast({ toast }: { toast: ToastState | null }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[9999] flex justify-center px-4">
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.25 }}
            className={`pointer-events-auto flex items-center gap-2.5 rounded-xl border-2 border-l-4 border-dashed bg-white px-5 py-3.5 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.15)] ${
              toast.type === "success" ? "border-green-500" : "border-red-500"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            )}
            <span className="text-[13px] font-bold text-gray-900">
              {toast.message}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ============================================================================
// MAIN PAGE
// ============================================================================

export default function SettingsPage() {
  const router = useRouter();

  const { setTheme } = useTheme();

  const [activeCategory, setActiveCategory] = useState<SettingsCategory>("account");

  const [settings, setSettings] = useState<LocalSettings>(DEFAULT_SETTINGS);

  const [themeDraft, setThemeDraft] = useState<Theme>(DEFAULT_SETTINGS.theme);
  const [languageDraft, setLanguageDraft] = useState<Language>(DEFAULT_SETTINGS.language);

  const [loadingSettings, setLoadingSettings] = useState(true);
  const [savingAppearance, setSavingAppearance] = useState(false);
  const [savingLanguage, setSavingLanguage] = useState(false);

  const [toast, setToast] = useState<ToastState | null>(null);

  const [account, setAccount] = useState<AccountSummary | null>(null);
  const [loadingAccount, setLoadingAccount] = useState(true);
  const [accountError, setAccountError] = useState<string | null>(null);

  const showToast = (type: ToastState["type"], message: string) => {
    setToast({ type, message });
    window.setTimeout(() => setToast(null), 3000);
  };

  // --- Load theme + language from the database ---
  const loadSettings = async () => {
    try {
      setLoadingSettings(true);

      const response = await fetch("/api/settings", {
        method: "GET",
        credentials: "include",
      });

      const result = await response.json();

      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Failed to load settings.");
      }

  const savedTheme = result.data?.appearance?.theme;

const theme: Theme =
  savedTheme === "light" ||
  savedTheme === "dark" ||
  savedTheme === "system"
    ? savedTheme
    : "light";

const language = result.data?.language?.language ?? "en";



      setSettings({
        theme: theme as Theme,
        language: language as Language,
      });

      setThemeDraft(theme as Theme);
      setTheme(theme);
      setLanguageDraft(language as Language);
    } catch (error) {
      console.error("Failed to load settings:", error);

      showToast(
        "error",
        error instanceof Error ? error.message : "Failed to load settings."
      );
    } finally {
      setLoadingSettings(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  // --- Account tab pulls its summary from the existing profile endpoint ---
  // Settings doesn't own this data, Profile does — we just display it here.
  const fetchAccountSummary = async () => {
    try {
      setLoadingAccount(true);
      setAccountError(null);

      const response = await fetch("/api/profile", {
        method: "GET",
        credentials: "include",
      });

      const contentType = response.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        throw new Error("Unexpected response while loading your account.");
      }

      const result = await response.json();

      if (!response.ok || !result?.success) {
        throw new Error(result?.error || "Failed to load account details.");
      }

      const user = result.data;

      setAccount({
        email: user.email,
        role: user.role,
        // Your /api/profile route doesn't select the NGO relation yet.
        // Add something like `ngo: { select: { name: true } }` to its
        // PROFILE_SELECT and map `user.ngo?.name` here once it does.
        ngoName: user.ngo?.name || null,
        status: user.status,
      });
    } catch (error) {
      console.error("Failed to load account summary:", error);
      setAccountError(
        error instanceof Error ? error.message : "Failed to load account details."
      );
    } finally {
      setLoadingAccount(false);
    }
  };

  useEffect(() => {
    fetchAccountSummary();
  }, []);

  // --- Appearance: themeDraft -> Save Changes -> PATCH /api/settings ---
  const handleSaveAppearance = async () => {
    try {
      setSavingAppearance(true);

      const response = await fetch("/api/settings", {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          theme: themeDraft,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Failed to save appearance settings.");
      }

      setSettings((prev) => ({
        ...prev,
        theme: result.data.theme as Theme,
      }));

      setThemeDraft(result.data.theme as Theme);
      setTheme(result.data.theme as Theme);

      showToast("success", "Appearance settings saved successfully.");
    } catch (error) {
      console.error("Save appearance error:", error);

      showToast(
        "error",
        error instanceof Error ? error.message : "Failed to save appearance settings."
      );
    } finally {
      setSavingAppearance(false);
    }
  };

  // --- Language: languageDraft -> Save Changes -> PATCH /api/settings ---
  const handleSaveLanguage = async () => {
    try {
      setSavingLanguage(true);

      const response = await fetch("/api/settings", {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          language: languageDraft,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Failed to save language.");
      }

      setSettings((prev) => ({
        ...prev,
        language: result.data.language as Language,
      }));

      setLanguageDraft(result.data.language as Language);

      showToast("success", "Language preference saved successfully.");
    } catch (error) {
      console.error("Save language error:", error);

      showToast(
        "error",
        error instanceof Error ? error.message : "Failed to save language."
      );
    } finally {
      setSavingLanguage(false);
    }
  };

  // --- Back button: return the user to the dashboard that matches their role ---
  const handleBack = () => {
    if (account?.role === "USER") {
      router.push("/user");
      return;
    }

    if (account?.role === "VOLUNTEER") {
      router.push("/volunteer");
      return;
    }

    router.back();
  };

  const activeLabel = NAV_ITEMS.find((item) => item.id === activeCategory)?.label;

 return (
  <div className="min-h-screen w-full bg-[#F9F8F3]">
    {/* Fixed Navbar */}
    <div className="fixed top-0 left-0 right-0 z-[1000]">
      <Navbar />
    </div>

    {/* Settings Content */}
    <main className="px-4 pt-28 pb-10 md:pt-32 md:pb-16">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto w-full max-w-6xl"
      >
        {/* ==================== PAGE TITLE ==================== */}
        <div className="mb-8 px-1">
          <button
            type="button"
            onClick={handleBack}
            className="mb-5 inline-flex items-center gap-2 rounded-xl border-2 border-dashed border-gray-300 bg-white px-4 py-2.5 text-[13px] font-extrabold text-gray-700 shadow-[3px_3px_0px_0px_rgba(156,163,175,0.25)] transition-all hover:-translate-y-0.5 hover:border-gray-400 hover:text-gray-900"
          >
            ← Back to Dashboard
          </button>

          <h1 className="text-2xl font-extrabold text-gray-900 sm:text-3xl">
            Settings
          </h1>
          <p className="mt-2 text-[13px] font-bold text-gray-500 sm:text-[14px]">
            Manage your account and application preferences.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[260px_1fr]">
          {/* ==================== NAV ==================== */}
          <nav className="flex gap-2 overflow-x-auto rounded-2xl border-2 border-dashed border-gray-300 bg-white p-3 shadow-[6px_6px_0px_0px_rgba(156,163,175,0.3)] lg:flex-col lg:overflow-visible lg:p-4">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeCategory === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveCategory(item.id)}
                  className={`flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-left text-[13px] font-extrabold transition-all lg:w-full ${
                    active
                      ? "bg-gray-900 text-white shadow-[3px_3px_0px_0px_rgba(0,0,0,0.2)]"
                      : "text-gray-600 hover:bg-[#F9F8F3]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* ==================== CONTENT ==================== */}
          <div className="relative overflow-hidden rounded-2xl border-2 border-dashed border-gray-300 bg-white p-6 shadow-[6px_6px_0px_0px_rgba(156,163,175,0.3)] sm:p-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeCategory}
                variants={panelVariants}
                initial="hidden"
                animate="show"
                exit="exit"
              >
                <h2 className="mb-7 text-lg font-extrabold text-gray-900 sm:text-xl">
                  {activeLabel}
                </h2>

                {activeCategory === "account" && (
                  <AccountPanel
                    account={account}
                    loading={loadingAccount}
                    error={accountError}
                    onRetry={fetchAccountSummary}
                  />
                )}

                {activeCategory === "appearance" && (
                  <AppearancePanel
                    themeDraft={themeDraft}
                    onThemeChange={setThemeDraft}
                    onSave={handleSaveAppearance}
                    saving={savingAppearance}
                  />
                )}

                {activeCategory === "language" && (
                  <LanguagePanel
                    draft={languageDraft}
                    onDraftChange={setLanguageDraft}
                    onSave={handleSaveLanguage}
                    saving={savingLanguage}
                  />
                )}

                {activeCategory === "security" && <SecurityPanel />}

                {activeCategory === "payments" && <PaymentsPanel />}

                {activeCategory === "contact" && <ContactPanel />}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
           </motion.div>
    </main>

    <SettingsToast toast={toast} />
  </div>
);
    }
