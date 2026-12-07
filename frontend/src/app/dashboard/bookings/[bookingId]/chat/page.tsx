"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import BookingChat from "@/components/BookingChat";
import MobileNav, { MobileDrawer, MobileMenuButton } from "@/components/MobileNav";
import { useAuth } from "@/hooks/useAuth";

export default function BookingChatPage() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const router = useRouter();
  const { user, role, isLoading } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && role !== "customer" && role !== "dealer") {
      router.replace(role ? "/dashboard" : "/login");
    }
  }, [isLoading, role, router]);

  if (isLoading || (role !== "customer" && role !== "dealer")) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f4f1eb] px-5 text-center text-sm text-[#68756f]">
        <p role="status">Opening your booking chat…</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f4f1eb] px-3 py-4 pb-24 text-[#18211f] sm:px-8 sm:py-10 lg:pb-10">
      <MobileDrawer isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
      <div className="mx-auto max-w-4xl">
        <div className="mb-4 flex items-center justify-between gap-3 sm:mb-5">
          <div className="flex items-center gap-2.5">
            <MobileMenuButton onClick={() => setMobileMenuOpen(true)} />
            <div>
              <Link href={role === "dealer" ? "/dashboard/dealer" : "/dashboard/bookings"} className="text-xs font-semibold text-[#245c4c] hover:underline sm:text-sm">
                ← Back to {role === "dealer" ? "dealer dashboard" : "my bookings"}
              </Link>
              <p className="mt-1 text-xs text-[#87928c]">Signed in as {user?.fullName}</p>
            </div>
          </div>
          <Link href="/dashboard" className="shrink-0 text-xs font-semibold text-[#245c4c] hover:underline sm:text-sm">
            Browse cars
          </Link>
        </div>
        <BookingChat bookingId={bookingId} />
      </div>
      <MobileNav />
    </main>
  );
}
