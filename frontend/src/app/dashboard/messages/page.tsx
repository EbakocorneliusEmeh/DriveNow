"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import MobileNav, { MobileDrawer, MobileMenuButton } from "@/components/MobileNav";
import { useAuth } from "@/hooks/useAuth";
import MessagesInbox from "../MessagesInbox";

export default function MessagesPage() {
  const router = useRouter();
  const { user, role, isLoading, error } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && role !== "customer" && role !== "dealer") {
      router.replace(role ? "/dashboard" : "/login");
    }
  }, [isLoading, role, router]);

  if (isLoading || (role !== "customer" && role !== "dealer") || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f4f1eb] px-5 text-center text-sm text-[#68756f]">
        <p role={error ? "alert" : "status"}>
          {error ?? (isLoading ? "Loading your messages…" : "Taking you to the right page…")}
        </p>
      </main>
    );
  }

  const backHref = role === "dealer" ? "/dashboard/dealer" : "/dashboard/bookings";

  return (
    <main className="min-h-screen bg-[#f4f1eb] px-4 py-5 pb-24 text-[#18211f] sm:px-8 sm:py-10 lg:pb-10">
      <MobileDrawer isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
      <div className="mx-auto max-w-5xl">
        <header className="mb-5 flex items-center justify-between gap-3 sm:mb-6">
          <div className="flex items-center gap-2.5">
            <MobileMenuButton onClick={() => setMobileMenuOpen(true)} />
            <div>
              <Link href={backHref} className="text-xs font-semibold text-[#245c4c] hover:underline sm:text-sm">
                ← Back to {role === "dealer" ? "dealer dashboard" : "my bookings"}
              </Link>
              <p className="mt-1 text-xs text-[#87928c]">{user.fullName}</p>
            </div>
          </div>
          <Link href="/dashboard" className="shrink-0 rounded-xl border border-[#d6dcd5] bg-[#fffdf9] px-3.5 py-2 text-xs font-semibold text-[#245c4c] transition hover:bg-[#e9eee7] sm:px-4 sm:py-2.5 sm:text-sm">
            Browse cars
          </Link>
        </header>
        <div className="rounded-3xl bg-[#123b35] px-5 py-6 text-[#f4f1eb] sm:px-9 sm:py-9">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#d9a441]">DriveNow messages</p>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#b8ccc5] sm:mt-3">
            Chat directly with the customer or dealer about an approved rental. Each conversation stays attached to its booking.
          </p>
        </div>
        <div className="mt-6 sm:mt-7">
          <MessagesInbox />
        </div>
      </div>
      <MobileNav />
    </main>
  );
}
