"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { clearStoredTokens } from "@/lib/auth";
import { useAuth } from "@/hooks/useAuth";
import { useUnreadChatCount } from "@/hooks/useUnreadChatCount";

interface MobileNavProps {
  showBottomBar?: boolean;
}

export function MobileMenuButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Open navigation menu"
      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#d6dcd5] bg-[#fffdf9] text-[#123b35] transition hover:bg-[#e9eee7] lg:hidden"
    >
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
      </svg>
    </button>
  );
}

export function MobileDrawer({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, role } = useAuth();
  const { count: unreadCount } = useUnreadChatCount(role === "customer" || role === "dealer");

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  function handleLogout() {
    clearStoredTokens();
    onClose();
    router.replace("/login");
  }

  const navLinkClass = (active: boolean) =>
    `flex items-center justify-between rounded-xl px-4 py-3 text-sm font-semibold transition ${
      active ? "bg-[#123b35] text-white" : "text-[#18211f] hover:bg-[#f4f1eb]"
    }`;

  return (
    <div
      className="fixed inset-0 z-50 flex bg-black/50 backdrop-blur-xs lg:hidden"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Mobile navigation"
    >
      <aside
        className="flex h-full w-72 max-w-[82vw] flex-col border-r border-[#e2ded5] bg-[#fffdf9] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#e9e5dc] pb-4">
          <Link href="/" onClick={onClose} className="text-xl font-black tracking-[-0.06em] text-[#123b35]">
            Drive<span className="text-[#d9a441]">Now</span>
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="rounded-lg p-2 text-sm font-bold text-[#68756f] hover:bg-[#f4f1eb]"
          >
            ✕
          </button>
        </div>

        {user && (
          <div className="mt-4 rounded-2xl bg-[#f4f1eb] px-4 py-3">
            <p className="truncate text-sm font-bold text-[#123b35]">{user.fullName}</p>
            <p className="text-xs capitalize text-[#68756f]">{user.role} account</p>
          </div>
        )}

        <nav className="mt-5 flex-1 space-y-1.5 overflow-y-auto">
          <Link href="/dashboard" onClick={onClose} className={navLinkClass(pathname === "/dashboard")}>
            <span>🚗 Browse vehicles</span>
          </Link>

          {role === "customer" && (
            <Link
              href="/dashboard/bookings"
              onClick={onClose}
              className={navLinkClass(pathname.startsWith("/dashboard/bookings"))}
            >
              <span>📅 My bookings</span>
            </Link>
          )}

          {(role === "customer" || role === "dealer") && (
            <Link
              href="/dashboard/messages"
              onClick={onClose}
              className={navLinkClass(pathname.startsWith("/dashboard/messages"))}
            >
              <span>💬 Messages</span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-[#d9a441] px-2 py-0.5 text-[11px] font-bold text-[#123b35]">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </Link>
          )}

          {role === "dealer" && (
            <>
              <Link
                href="/dashboard/dealer"
                onClick={onClose}
                className={navLinkClass(pathname === "/dashboard/dealer")}
              >
                <span>🏢 Dealer console</span>
              </Link>
              <Link
                href="/dashboard/dealer/vehicles/new"
                onClick={onClose}
                className={navLinkClass(pathname === "/dashboard/dealer/vehicles/new")}
              >
                <span>➕ Add vehicle</span>
              </Link>
              <Link
                href="/dashboard/dealer/profile"
                onClick={onClose}
                className={navLinkClass(pathname === "/dashboard/dealer/profile")}
              >
                <span>🏪 Business profile</span>
              </Link>
            </>
          )}

          {role === "admin" && (
            <Link href="/admin" onClick={onClose} className={navLinkClass(pathname === "/admin")}>
              <span>🛡️ Admin console</span>
            </Link>
          )}

          {user && (
            <Link href="/profile" onClick={onClose} className={navLinkClass(pathname === "/profile")}>
              <span>⚙️ Profile & License</span>
            </Link>
          )}

          {role === "customer" && (
            <Link
              href="/become-a-dealer"
              onClick={onClose}
              className={navLinkClass(pathname === "/become-a-dealer")}
            >
              <span>✨ Become a dealer</span>
            </Link>
          )}
        </nav>

        <div className="border-t border-[#e9e5dc] pt-4">
          {user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700 transition hover:bg-red-100"
            >
              ↩ Log out
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/login"
                onClick={onClose}
                className="rounded-xl border border-[#d6dcd5] py-2.5 text-center text-sm font-semibold text-[#123b35]"
              >
                Log in
              </Link>
              <Link
                href="/register"
                onClick={onClose}
                className="rounded-xl bg-[#123b35] py-2.5 text-center text-sm font-bold text-white"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

export default function MobileNav({ showBottomBar = true }: MobileNavProps) {
  const pathname = usePathname();
  const { user, role } = useAuth();
  const { count: unreadCount } = useUnreadChatCount(role === "customer" || role === "dealer");

  if (!showBottomBar || !user) return null;

  const isExplore = pathname === "/dashboard" || pathname.startsWith("/vehicles");
  const isBookingsOrDealer =
    role === "dealer"
      ? pathname.startsWith("/dashboard/dealer")
      : role === "admin"
        ? pathname.startsWith("/admin")
        : pathname.startsWith("/dashboard/bookings");
  const isMessages = pathname.startsWith("/dashboard/messages") || pathname.includes("/chat");
  const isProfile = pathname === "/profile" || pathname === "/become-a-dealer";

  const tabClass = (active: boolean) =>
    `relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${
      active ? "bg-[#f4f1eb] text-[#123b35] font-bold" : "text-[#68756f]"
    }`;

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[#e2ded5] bg-[#fffdf9]/95 px-2 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden"
    >
      <div className={`mx-auto grid max-w-md gap-1 ${role === "admin" ? "grid-cols-3" : "grid-cols-4"}`}>
        <Link href="/dashboard" className={tabClass(isExplore)}>
          <span className="text-base leading-none" aria-hidden="true">🚗</span>
          <span>Explore</span>
        </Link>

        {role === "dealer" ? (
          <Link href="/dashboard/dealer" className={tabClass(isBookingsOrDealer)}>
            <span className="text-base leading-none" aria-hidden="true">🏢</span>
            <span>Dealer</span>
          </Link>
        ) : role === "admin" ? (
          <Link href="/admin" className={tabClass(isBookingsOrDealer)}>
            <span className="text-base leading-none" aria-hidden="true">🛡️</span>
            <span>Admin</span>
          </Link>
        ) : (
          <Link href="/dashboard/bookings" className={tabClass(isBookingsOrDealer)}>
            <span className="text-base leading-none" aria-hidden="true">📅</span>
            <span>Bookings</span>
          </Link>
        )}

        {(role === "customer" || role === "dealer") && (
          <Link href="/dashboard/messages" className={tabClass(isMessages)}>
            <span className="relative text-base leading-none" aria-hidden="true">
              💬
              {unreadCount > 0 && (
                <span className="absolute -right-2.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d9a441] px-1 text-[9px] font-bold text-[#123b35]">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </span>
            <span>Chat</span>
          </Link>
        )}

        <Link href="/profile" className={tabClass(isProfile)}>
          <span className="text-base leading-none" aria-hidden="true">👤</span>
          <span>Profile</span>
        </Link>
      </div>
    </nav>
  );
}
