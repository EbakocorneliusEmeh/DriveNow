"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const API_URL = `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api"}/bookings`;

type BookingRequest = {
  id: string;
  conversationId: string | null;
  make: string;
  model: string;
  year: number;
  startDate: string;
  endDate: string;
  totalDays: number;
  estimatedTotal: number;
  message: string;
  status: "pending" | "confirmed" | "declined" | "cancelled";
  paymentStatus?: "unpaid" | "paid" | "refunded";
  createdAt: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerLicenseNumber?: string | null;
  customerLicenseExpiry?: string | null;
  customerLicenseFrontUrl?: string | null;
  customerLicenseBackUrl?: string | null;
  customerLicenseVerified?: boolean;
  isSelfDriving?: boolean;
  driverName?: string | null;
  driverEmail?: string | null;
  driverPhone?: string | null;
  driverLicenseNumber?: string | null;
  driverLicenseExpiry?: string | null;
  driverLicenseFrontUrl?: string | null;
  driverLicenseBackUrl?: string | null;
};

export default function BookingRequests() {
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState("");
  const [cancellingId, setCancellingId] = useState("");
  const [previewLicense, setPreviewLicense] = useState<{
    driverName: string;
    licenseNumber?: string | null;
    expiry?: string | null;
    frontUrl?: string | null;
    backUrl?: string | null;
    isSelf: boolean;
  } | null>(null);

  const loadBookings = useCallback(async () => {
    const token = sessionStorage.getItem("drivenow_access_token");
    if (!token) {
      setError("Sign in again to view booking requests.");
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`${API_URL}/dealer`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json() as {
        success: boolean;
        message?: string;
        data?: { bookings: BookingRequest[] };
      };
      if (!response.ok || !result.success || !result.data) {
        throw new Error(result.message ?? "Unable to load booking requests.");
      }
      setBookings(result.data.bookings);
      setError("");
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load booking requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadBookings);
  }, [loadBookings]);

  async function updateStatus(bookingId: string, status: "confirmed" | "declined") {
    const token = sessionStorage.getItem("drivenow_access_token");
    if (!token) {
      setError("Sign in again to update this booking request.");
      return;
    }

    setUpdatingId(bookingId);
    setError("");
    try {
      const response = await fetch(`${API_URL}/${bookingId}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });
      const result = await response.json() as { success: boolean; message?: string };
      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Unable to update this booking request.");
      }
      await loadBookings();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to update this booking request.");
    } finally {
      setUpdatingId("");
    }
  }

  async function cancelBooking(booking: BookingRequest) {
    if (!window.confirm(`Cancel the booking request for ${booking.year} ${booking.make} ${booking.model}? The customer will be notified.`)) {
      return;
    }

    const token = sessionStorage.getItem("drivenow_access_token");
    if (!token) {
      setError("Sign in again to cancel this booking.");
      return;
    }

    setCancellingId(booking.id);
    setError("");
    try {
      const response = await fetch(`${API_URL}/${booking.id}/cancel`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });
      const result = await response.json() as { success: boolean; message?: string };
      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Unable to cancel this booking.");
      }
      await loadBookings();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to cancel this booking.");
    } finally {
      setCancellingId("");
    }
  }

  return (
    <section id="booking-requests" className="mt-10">
      <p className="mb-2 text-xs font-bold uppercase tracking-[0.22em] text-[#c28d27]">Rental requests</p>
      <h2 className="text-3xl font-semibold tracking-[-0.05em] text-[#123b35]">Booking requests</h2>
      {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      {loading ? (
        <p role="status" className="mt-5 rounded-2xl bg-[#fffdf9] p-6 text-sm text-[#68756f]">Loading booking requests…</p>
      ) : bookings.length === 0 ? (
        <p className="mt-5 rounded-2xl bg-[#fffdf9] p-6 text-sm text-[#68756f]">No rental requests yet.</p>
      ) : (
        <div className="mt-5 grid gap-4">
          {bookings.map((booking) => (
            <article key={booking.id} className="rounded-2xl border border-[#e2ded5] bg-[#fffdf9] p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-[#123b35]">
                    {booking.year} {booking.make} {booking.model}
                  </h3>
                  <p className="mt-1 text-sm text-[#68756f]">
                    {booking.startDate} – {booking.endDate} · {booking.totalDays} {booking.totalDays === 1 ? "day" : "days"}
                  </p>
                </div>
                <div className="flex flex-col sm:items-end gap-1.5">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${booking.status === "pending" ? "bg-[#fff3d6] text-[#76571b]" : booking.status === "confirmed" ? "bg-[#e6f2e8] text-[#245c4c]" : "bg-[#f9e5df] text-[#943d22]"}`}>
                    {booking.status}
                  </span>
                  {booking.status === "confirmed" && (
                    booking.paymentStatus === "paid" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                        ✓ Paid via MoMo (100% Payout)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                        ⏳ Awaiting Customer Payment
                      </span>
                    )
                  )}
                </div>
              </div>
              <div className="mt-4 grid gap-2 text-sm text-[#68756f] sm:grid-cols-2">
                <p><span className="font-semibold text-[#123b35]">Customer:</span> {booking.customerName}</p>
                <p><span className="font-semibold text-[#123b35]">Phone:</span> <a className="underline" href={`tel:${booking.customerPhone}`}>{booking.customerPhone}</a></p>
                <p><span className="font-semibold text-[#123b35]">Email:</span> <a className="underline" href={`mailto:${booking.customerEmail}`}>{booking.customerEmail}</a></p>
                <p>
                  <span className="font-semibold text-[#123b35]">Payout:</span>{" "}
                  <span className="font-bold text-[#123b35]">{booking.estimatedTotal.toLocaleString()} FCFA</span>{" "}
                  <span className="text-[11px] font-semibold text-[#245c4c]">(0% fee promo)</span>
                </p>
              </div>

              {/* Driver & License Verification Card */}
              <div className="mt-4 rounded-xl border border-[#e2ded5] bg-[#fdfbf7] p-4 text-xs">
                {booking.isSelfDriving === false ? (
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fff3d6] px-2.5 py-0.5 font-bold text-[#b4801e]">
                        ⚠️ Designated Driver Specified
                      </span>
                      {(booking.driverLicenseFrontUrl || booking.driverLicenseBackUrl) && (
                        <button
                          type="button"
                          onClick={() => setPreviewLicense({
                            driverName: booking.driverName || "Designated Driver",
                            licenseNumber: booking.driverLicenseNumber,
                            expiry: booking.driverLicenseExpiry,
                            frontUrl: booking.driverLicenseFrontUrl,
                            backUrl: booking.driverLicenseBackUrl,
                            isSelf: false,
                          })}
                          className="font-bold text-[#245c4c] underline hover:text-[#123b35]"
                        >
                          Inspect Driver&apos;s License Photos 🪪
                        </button>
                      )}
                    </div>
                    <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                      <p><span className="font-semibold text-[#123b35]">Designated Driver:</span> {booking.driverName || "—"}</p>
                      <p><span className="font-semibold text-[#123b35]">Driver Phone:</span> <a className="underline" href={`tel:${booking.driverPhone}`}>{booking.driverPhone || "—"}</a></p>
                      <p><span className="font-semibold text-[#123b35]">Driver Email:</span> {booking.driverEmail || "—"}</p>
                      <p><span className="font-semibold text-[#123b35]">License #:</span> {booking.driverLicenseNumber || "—"}{booking.driverLicenseExpiry ? ` (Exp: ${booking.driverLicenseExpiry})` : ""}</p>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ecfdf3] px-2.5 py-0.5 font-bold text-[#027a48]">
                        👤 Self-Drive by Renter
                      </span>
                      {(booking.customerLicenseFrontUrl || booking.customerLicenseBackUrl) && (
                        <button
                          type="button"
                          onClick={() => setPreviewLicense({
                            driverName: booking.customerName,
                            licenseNumber: booking.customerLicenseNumber,
                            expiry: booking.customerLicenseExpiry,
                            frontUrl: booking.customerLicenseFrontUrl,
                            backUrl: booking.customerLicenseBackUrl,
                            isSelf: true,
                          })}
                          className="font-bold text-[#245c4c] underline hover:text-[#123b35]"
                        >
                          Inspect Renter&apos;s License Photos 🪪
                        </button>
                      )}
                    </div>
                    <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                      <p><span className="font-semibold text-[#123b35]">Driver:</span> {booking.customerName}</p>
                      <p>
                        <span className="font-semibold text-[#123b35]">License #:</span>{" "}
                        {booking.customerLicenseNumber ? (
                          <span>{booking.customerLicenseNumber} {booking.customerLicenseExpiry ? `(Exp: ${booking.customerLicenseExpiry})` : ""}</span>
                        ) : (
                          <span className="text-[#87928c] italic">No license on profile yet</span>
                        )}
                      </p>
                    </div>
                  </div>
                )}
              </div>
              {booking.message && <p className="mt-4 rounded-xl bg-[#f4f1eb] p-3 text-sm leading-6 text-[#68756f]">{booking.message}</p>}
              {booking.conversationId && (
                <Link
                  href={`/dashboard/bookings/${booking.id}/chat`}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#123b35] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#245c4c] sm:w-auto"
                >
                  {booking.status === "cancelled" ? "View chat history" : "Message customer"}
                  <span className="text-white/70" aria-hidden="true">→</span>
                </Link>
              )}
              {(booking.status === "pending" || booking.status === "confirmed") && (
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:mt-5 sm:flex sm:flex-wrap sm:gap-3">
                  {booking.status === "pending" && (
                    <div className="grid grid-cols-2 gap-2.5 sm:flex sm:gap-3">
                      <button type="button" disabled={updatingId === booking.id} onClick={() => void updateStatus(booking.id, "confirmed")} className="rounded-xl bg-[#123b35] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#245c4c] disabled:opacity-60">
                        {updatingId === booking.id ? "Updating…" : "Confirm request"}
                      </button>
                      <button type="button" disabled={updatingId === booking.id} onClick={() => void updateStatus(booking.id, "declined")} className="rounded-xl border border-[#d6dcd5] px-4 py-2.5 text-sm font-semibold text-[#68756f] transition hover:bg-[#f4f1eb] disabled:opacity-60">
                        Decline
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={cancellingId === booking.id || updatingId === booking.id}
                    onClick={() => void cancelBooking(booking)}
                    className="w-full rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60 sm:w-auto"
                  >
                    {cancellingId === booking.id ? "Cancelling…" : "Cancel booking"}
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
      {/* Driver's License Lightbox Modal */}
      {previewLicense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-3xl border border-[#e2ded5] bg-[#fffdf9] p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#e9e5dc] pb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#c28d27]">
                  Identity Verification
                </span>
                <h3 className="mt-1 text-lg font-bold text-[#123b35]">
                  {previewLicense.driverName}&apos;s Driver License
                </h3>
                <p className="mt-0.5 text-xs text-[#68756f]">
                  License #: <span className="font-semibold">{previewLicense.licenseNumber || "N/A"}</span>
                  {previewLicense.expiry && ` · Expires: ${previewLicense.expiry}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewLicense(null)}
                className="rounded-xl p-2 text-[#68756f] hover:bg-[#e9eee7] hover:text-[#123b35]"
              >
                ✕
              </button>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#d6dcd5] bg-white p-3 text-center">
                <p className="text-xs font-bold text-[#123b35]">License (Front)</p>
                {previewLicense.frontUrl ? (
                  <div className="mt-2 overflow-hidden rounded-xl bg-gray-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewLicense.frontUrl}
                      alt="Driver License Front"
                      className="h-44 w-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="mt-2 flex h-44 items-center justify-center rounded-xl bg-[#f4f1eb] text-xs text-[#87928c]">
                    Front photo not uploaded
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-[#d6dcd5] bg-white p-3 text-center">
                <p className="text-xs font-bold text-[#123b35]">License (Back)</p>
                {previewLicense.backUrl ? (
                  <div className="mt-2 overflow-hidden rounded-xl bg-gray-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewLicense.backUrl}
                      alt="Driver License Back"
                      className="h-44 w-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="mt-2 flex h-44 items-center justify-center rounded-xl bg-[#f4f1eb] text-xs text-[#87928c]">
                    Back photo not uploaded
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewLicense(null)}
                className="rounded-xl bg-[#123b35] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#245c4c]"
              >
                Done Inspecting
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
