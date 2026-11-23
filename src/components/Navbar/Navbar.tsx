"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Heart, Menu, X, ChevronDown, User, LayoutDashboard, LogOut } from "lucide-react";
import { useRouter, usePathname } from "next/navigation";

type NavLink = {
  name: string;
  href: string;
  dropdown?: { name: string; href: string }[];
};

const navLinks: NavLink[] = [
  { name: "Home", href: "/" },
  { name: "About", href: "/about" },
  { name: "Gallery", href: "/gallary" },
  { name: "Contact", href: "/contact" },
];

export default function Navbar({ user: initialUser = null }: { user?: any }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const [user, setUser] = useState<any>(initialUser);

  const router = useRouter();
  // The active navigation item is now decided automatically from the current URL
  const pathname = usePathname();

  useEffect(() => {
    const fetchCurrentUser = async () => {
      try {
        const res = await fetch("/api/auth/me", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });

        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
        } else {
          setUser(null);

        }
      } catch (error) {
        console.error("Failed to fetch current user:", error);
        setUser(null);
      }
    };

    // If DashboardLayout already supplied the user,
    // keep it, but still verify authentication on public pages.
    fetchCurrentUser();
  }, [pathname]);

  // [RESPONSIVE - ADDED] Close the mobile menu whenever the route changes
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // [RESPONSIVE - ADDED] Lock page scroll behind the mobile drawer while it is open
  useEffect(() => {
    if (mobileMenuOpen) {
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = previousOverflow;
      };
    }
  }, [mobileMenuOpen]);

  const handleLogout = async () => {
    try {
      const res = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });

      if (!res.ok) {
        throw new Error("Logout failed");
      }

      // Immediately remove the user from Navbar state
      setUser(null);
      setIsProfileOpen(false);
      setMobileMenuOpen(false);

      // Go to home page
      router.replace("/");
      router.refresh();
    } catch (error) {
      console.error("Logout Error:", error);
      alert("Unable to logout. Please try again.");
    }
  };

  // Determine if on a page that uses the transparent reference style
  const isReferencePage = [
    "/",
    "/about",
    "/gallary",
    "/contact",
  ].includes(pathname);

  // --- Common Components (for placement) ---
  const desktopLinks = (
    <div className="flex items-center gap-1 relative z-20">
      {navLinks.map((link) => {
        const isActive = pathname === link.href;

        return (
          <div
            key={link.name}
            className="relative group"
            onMouseEnter={() =>
              link.dropdown && setActiveDropdown(link.name)
            }
            onMouseLeave={() =>
              link.dropdown && setActiveDropdown(null)
            }
          >
            <Link
              href={link.href}
              className={`relative z-10 flex items-center gap-1 px-3 xl:px-5 py-2.5 rounded-full text-[14px] font-bold transition-colors duration-300 ${
                isActive
                  ? "text-green-700"
                  : "text-gray-500 hover:text-gray-900"
              }`}
            >
              {link.name}

              {link.dropdown && (
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-300 group-hover:rotate-180 ${
                    isActive ? "text-green-700" : "text-gray-400"
                  }`}
                />
              )}
            </Link>

            {/* Sliding White Pill Background */}
            {isActive && (
              <motion.div
                layoutId="activeTab"
                transition={{
                  type: "spring",
                  stiffness: 400,
                  damping: 35,
                }}
                className="absolute inset-0 bg-white rounded-full z-0 shadow-sm border border-gray-100"
              />
            )}

            {/* Dropdown Menu */}
            {link.dropdown && (
              <AnimatePresence>
                {activeDropdown === link.name && (
                  <motion.div
                    initial={{ opacity: 0, y: 15, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    transition={{ duration: 0.2 }}
                    className="absolute top-full left-1/2 -translate-x-1/2 mt-4 w-56 bg-white/95 backdrop-blur-xl rounded-[1.5rem] shadow-[0_10px_40px_rgb(0,0,0,0.1)] border border-gray-100 overflow-hidden z-50 p-2"
                  >
                    {link.dropdown.map((item) => (
                      <Link
                        key={item.name}
                        href={item.href}
                        className="block px-4 py-3 text-[13px] font-bold text-gray-600 hover:bg-green-50 hover:text-[#16a34a] rounded-[1rem] transition-colors"
                      >
                        {item.name}
                      </Link>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            )}
          </div>
        );
      })}
    </div>
  );

  const desktopActions = (
    <div className="flex items-center gap-3 xl:gap-5">
      {user ? (
        <div className="relative">
          <button
            onClick={() => setIsProfileOpen(!isProfileOpen)}
            className="flex items-center gap-2 xl:gap-3 focus:outline-none"
          >
            <div className="flex-col items-end hidden xl:flex max-w-[160px]">
              <span className="text-sm font-bold text-gray-900 truncate max-w-full">{user?.name || "User"}</span>
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider truncate max-w-full">{user?.role || "GUEST"}</span>
            </div>
            <div className="w-10 h-10 shrink-0 rounded-full overflow-hidden bg-gradient-to-tr from-[#16a34a] to-[#3BAF4A] flex items-center justify-center text-white shadow-md">
              {user?.image ? (
                <img
                  src={user.image}
                  alt={user?.name || "Profile"}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-5 h-5" />
              )}
            </div>
            <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${isProfileOpen ? "rotate-180" : ""}`} />
          </button>

          <AnimatePresence>
            {isProfileOpen && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                transition={{ duration: 0.2 }}
                className="absolute right-0 mt-3 w-64 max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden z-50"
              >
                <div className="p-4 border-b border-gray-100 bg-gray-50">
                  <p className="text-sm font-extrabold text-gray-900 truncate">{user?.name || "User Name"}</p>
                  <p className="text-xs font-bold text-gray-500 truncate">{user?.email || "user@example.com"}</p>
                  <span className="inline-block mt-2 px-2 py-1 bg-green-100 text-green-700 text-[10px] font-bold rounded-full uppercase">
                    {user?.role || "ROLE"}
                  </span>
                </div>
                <div className="p-2 flex flex-col gap-1">
                  <Link
                    href="/profile"
                    onClick={() => setIsProfileOpen(false)}
                    className="flex items-center gap-3 px-3 py-2.5 text-sm font-bold text-gray-600 hover:text-green-600 hover:bg-green-50 rounded-xl transition-colors"
                  >
                    <User className="w-4 h-4" />
                    Profile
                  </Link>
                  <Link
                    href={
                      user?.role === "SUPER_ADMIN"
                        ? "/superadmin"
                        : user?.role
                          ? `/${user.role.toLowerCase()}`
                          : "/dashboard"
                    }
                    onClick={() => setIsProfileOpen(false)}
                    className="flex items-center gap-3 px-3 py-2.5 text-sm font-bold text-gray-600 hover:text-green-600 hover:bg-green-50 rounded-xl transition-colors"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    Dashboard
                  </Link>
                  <button
                    onClick={() => {
                      setIsProfileOpen(false);
                      handleLogout();
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-bold text-red-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    Logout
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ) : (
        <Link href="/login" className="flex items-center gap-2 font-bold text-gray-500 hover:text-green-600 transition-colors px-3 text-sm bg-white/80 py-2 rounded-full backdrop-blur-sm">
          <User className="w-4 h-4" />
          Login
        </Link>
      )}


      <Link
        href="/donate"
        className="bg-[#f97316] hover:bg-[#ea580c] flex items-center gap-2 px-5 xl:px-7 py-3 rounded-full font-bold text-sm text-white shadow-[0_8px_20px_rgba(249,115,22,0.3)] transition-all hover:scale-105 active:scale-95 whitespace-nowrap"
      >
        <Heart className="w-4 h-4 fill-current" />
        Donate
      </Link>

    </div>
  );

  return (
    <>
      <motion.nav
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className={`transition-all duration-300 z-[60] ${mobileMenuOpen ? 'fixed top-0' : 'sticky top-0'} w-full left-0 px-4 sm:px-6 py-3 sm:py-4 lg:px-8 xl:px-10 ${isReferencePage
          ? 'bg-transparent' // Transparent wrapper for reference pages
          : 'bg-white/95 backdrop-blur-md border-b border-gray-200 shadow-sm' // Standard background for other pages
          }`}
      >
        <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-3 relative">


          {/* --- LOGO --- */}
          <Link
            href="/"
            className="flex items-center gap-2 sm:gap-3 group z-20 pl-0 sm:pl-2 min-w-0"
          >
            <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-full overflow-hidden bg-white border border-green-100 shadow-lg shadow-green-500/20 group-hover:scale-105 transition-transform shrink-0">
              <Image
                src="/ngo-logo.png"
                alt="Nishkam Samarpan Foundation logo"
                fill
                sizes="40px"
                className="object-contain p-0.5"
                priority
              />
            </div>

            <span
              className={`font-extrabold text-lg sm:text-xl tracking-tight drop-shadow-sm truncate ${isReferencePage ? "text-white" : "text-gray-900"
                }`}
            >
             Nishkam Samarpan{" "}
<span className="text-[#f97316]">Foundation</span>
            </span>
          </Link>


          {/* --- CENTERED PILL FOR NAV LINKS --- */}
          {/* Laptop (lg): sits in the normal flex flow between logo and actions so nothing overlaps.
              Desktop (xl+): absolutely centered like the original design. */}
          <div className="hidden lg:flex xl:absolute xl:left-1/2 xl:-translate-x-1/2 items-center z-20">
            <div className={`rounded-full px-2 py-1.5 flex items-center gap-1 relative ${isReferencePage
              ? 'bg-white shadow-md' // Solid white pill on transparent background
              : 'bg-gray-50/80 border border-gray-100 shadow-inner' // Standard nested pill style
              }`}>
              {desktopLinks}
            </div>
          </div>

          {/* --- RIGHT ACTIONS --- */}
          <div className="hidden lg:flex items-center z-20 pr-1">
            {desktopActions}
          </div>

          {/* --- MOBILE MENU TOGGLE --- */}
          <button
            className="lg:hidden p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0 text-gray-800 z-20 hover:bg-gray-100 rounded-full transition-colors bg-white/80 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={mobileMenuOpen}
          >
            <Menu className="w-6 h-6" />
          </button>
        </div>
      </motion.nav>

      {/* --- MOBILE MENU OVERLAY --- */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            {/* Dark Blurred Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/40 z-[60] backdrop-blur-sm"
            />

            {/* Sliding White Panel */}
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 bottom-0 w-[85%] max-w-sm
bg-white/75 backdrop-blur-2xl
border-l border-white/40
z-[70] shadow-2xl
flex flex-col overflow-y-auto overscroll-contain
rounded-l-[2rem]"
            >
              <div className="flex items-center justify-between p-4 sm:p-6 border-b border-white/40 bg-white/20">
                <span className="font-extrabold text-xl text-gray-900 tracking-tight">
       Nishkam Samarpan{" "}
<span className="text-[#f97316]">Foundation</span>
                </span>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5 text-gray-600" />
                </button>
              </div>

              <div className="flex-1 py-5 sm:py-6 px-4 sm:px-6 flex flex-col gap-5 sm:gap-6">


                {/* Mobile Links */}
                <div className="flex flex-col gap-2 mt-2">
                  {navLinks.map((link) => {
                    const isActive = pathname === link.href;

                    return (
                      <div key={link.name} className="flex flex-col">
                        <Link
                          href={link.href}
                          onClick={() => setMobileMenuOpen(false)}
                          className={`text-[15px] font-bold transition-colors block py-3 px-4 min-h-[44px] rounded-[1.2rem] ${
                            isActive
                              ? "bg-green-50 text-[#16a34a]"
                              : "text-gray-700 hover:bg-gray-50 hover:text-[#16a34a]"
                          }`}
                        >
                          {link.name}
                        </Link>

                        {/* Mobile Dropdown items */}
                        {link.dropdown && (
                          <div className="ml-4 mt-1 flex flex-col gap-1 border-l-2 border-green-100 pl-4 py-2">
                            {link.dropdown.map((item) => (
                              <Link
                                key={item.name}
                                href={item.href}
                                onClick={() => setMobileMenuOpen(false)}
                                className="text-gray-500 hover:text-[#16a34a] font-semibold text-sm block py-2.5 px-4 rounded-xl hover:bg-green-50/50 transition-colors"
                              >
                                {item.name}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>


              {/* Mobile Bottom Actions */}
              <div className="p-6 border-t border-white/40 bg-white/20 flex flex-col gap-4 rounded-bl-[2rem]">

                {user ? (
                  <div className="relative">

                    {/* Mobile Profile Toggle */}
                    <button
                      type="button"
                      onClick={() => setIsProfileOpen((prev) => !prev)}
                      aria-expanded={isProfileOpen}
                      className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-white border border-gray-200 shadow-sm"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {user?.image ? (
                          <img
                            src={user.image}
                            alt={user?.name || "Profile"}
                            className="w-10 h-10 rounded-full object-cover"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                            <User className="w-5 h-5 text-green-700" />
                          </div>
                        )}

                        <div className="flex flex-col items-start min-w-0">
                          <span className="font-bold text-sm text-gray-900 truncate">
                            {user?.name || "User"}
                          </span>
                          <span className="text-xs font-semibold text-gray-500 uppercase">
                            {user?.role || "GUEST"}
                          </span>
                        </div>
                      </div>

                      <ChevronDown
                        className={`w-5 h-5 text-gray-500 transition-transform ${isProfileOpen ? "rotate-180" : ""
                          }`}
                      />
                    </button>

                    {/* Mobile Profile Dropdown */}
                    <AnimatePresence>
                      {isProfileOpen && (
                        <motion.div
                          initial={{ opacity: 0, height: 0, y: -5 }}
                          animate={{ opacity: 1, height: "auto", y: 0 }}
                          exit={{ opacity: 0, height: 0, y: -5 }}
                          transition={{ duration: 0.2 }}
                          className="mt-2 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden"
                        >
                          <Link
                            href="/profile"
                            onClick={() => {
                              setIsProfileOpen(false);
                              setMobileMenuOpen(false);
                            }}
                            className="flex items-center gap-3 px-4 py-3 text-sm font-bold text-gray-600 hover:bg-green-50 hover:text-green-600"
                          >
                            <User className="w-4 h-4" />
                            Profile
                          </Link>

                          <Link
                            href={
                              user?.role === "SUPER_ADMIN"
                                ? "/superadmin"
                                : user?.role
                                  ? `/${user.role.toLowerCase()}`
                                  : "/dashboard"
                            }
                            onClick={() => {
                              setIsProfileOpen(false);
                              setMobileMenuOpen(false);
                            }}
                            className="flex items-center gap-3 px-4 py-3 text-sm font-bold text-gray-600 hover:bg-green-50 hover:text-green-600"
                          >
                            <LayoutDashboard className="w-4 h-4" />
                            Dashboard
                          </Link>

                          <button
                            type="button"
                            onClick={async () => {
                              setIsProfileOpen(false);
                              await handleLogout();
                            }}
                            className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-red-500 hover:bg-red-50"
                          >
                            <LogOut className="w-4 h-4" />
                            Logout
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full flex items-center justify-center gap-2 py-3.5 rounded-full bg-green-50 text-green-700 font-bold text-sm hover:bg-green-100"
                  >
                    <User className="w-4 h-4" />
                    Login
                  </Link>
                )}

                {/* Keep your existing Donate button here */}

              </div>

            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}