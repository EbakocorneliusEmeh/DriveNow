"use client";

import { useEffect, useRef, useState } from "react";
import { getStoredAccessToken } from "@/lib/auth";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

export interface PayableBooking {
  id: string;
  make: string;
  model: string;
  year: number;
  startDate: string;
  endDate: string;
  totalDays: number;
  estimatedTotal: number;
}

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  booking: PayableBooking | null;
  defaultPhoneNumber?: string;
  onPaymentSuccess?: () => void;
}

type PaymentStep = "form" | "initiating" | "waiting_pin" | "success" | "failed";

export default function PaymentModal({
  isOpen,
  onClose,
  booking,
  defaultPhoneNumber = "",
  onPaymentSuccess,
}: PaymentModalProps) {
  const [operator, setOperator] = useState<"MTN" | "ORANGE">("MTN");
  const [phone, setPhone] = useState(defaultPhoneNumber);
  const [step, setStep] = useState<PaymentStep>("form");
  const [errorMessage, setErrorMessage] = useState("");
  const [ussdCode, setUssdCode] = useState("*126#");
  const [reference, setReference] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(120);

  const pollingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const countdownTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Sync default phone number when modal opens
  useEffect(() => {
    if (defaultPhoneNumber && !phone) {
      setPhone(defaultPhoneNumber);
    }
  }, [defaultPhoneNumber, phone]);

  // Clean up timers on unmount or close
  useEffect(() => {
    return () => {
      if (pollingTimerRef.current) clearInterval(pollingTimerRef.current);
      if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    };
  }, []);

  if (!isOpen || !booking) return null;

  async function handleStartPayment(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage("");
    setStep("initiating");

    try {
      const token = getStoredAccessToken();
      if (!token) {
        throw new Error("You must be logged in to make a payment.");
      }

      const response = await fetch(`${API_BASE_URL}/payments/initialize`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          bookingId: booking?.id,
          operator,
          phoneNumber: phone,
        }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not initiate payment.");
      }

      setReference(result.data.campayReference);
      setUssdCode(result.data.ussdCode ?? (operator === "MTN" ? "*126#" : "*150*50#"));
      setStep("waiting_pin");
      setSecondsLeft(120);

      startPolling(result.data.campayReference);
      startCountdown();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Payment initialization failed.");
      setStep("failed");
    }
  }

  function startCountdown() {
    if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    countdownTimerRef.current = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
          if (pollingTimerRef.current) clearInterval(pollingTimerRef.current);
          setErrorMessage("Payment timed out. If you already entered your PIN, please refresh your bookings page.");
          setStep("failed");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }

  function startPolling(campayRef: string) {
    if (pollingTimerRef.current) clearInterval(pollingTimerRef.current);

    pollingTimerRef.current = setInterval(async () => {
      try {
        const token = getStoredAccessToken();
        if (!token) return;

        const res = await fetch(`${API_BASE_URL}/payments/status/${campayRef}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) return;

        const data = await res.json();
        if (data.success && data.data) {
          const txStatus = data.data.status?.toLowerCase();
          const pStatus = data.data.paymentStatus?.toLowerCase();

          if (txStatus === "successful" || pStatus === "paid") {
            if (pollingTimerRef.current) clearInterval(pollingTimerRef.current);
            if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
            setStep("success");
            onPaymentSuccess?.();
          } else if (txStatus === "failed") {
            if (pollingTimerRef.current) clearInterval(pollingTimerRef.current);
            if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
            setErrorMessage("Payment was declined or cancelled on your phone. Please try again.");
            setStep("failed");
          }
        }
      } catch (pollErr) {
        console.warn("Polling error:", pollErr);
      }
    }, 3000);
  }

  function handleReset() {
    if (pollingTimerRef.current) clearInterval(pollingTimerRef.current);
    if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    setErrorMessage("");
    setStep("form");
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm animate-in fade-in duration-200 sm:items-center sm:p-4">
      <div className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#e2ded5] bg-[#fffdf9] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:p-8">
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-[#d6dcd5] sm:hidden" aria-hidden="true" />
        {/* Close Button */}
        {step !== "initiating" && (
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 rounded-full p-2 text-[#87928c] transition hover:bg-[#e9eee7] hover:text-[#18211f]"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}

        {/* STEP 1: Form Screen */}
        {step === "form" && (
          <div>
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#d9a441]/20 text-2xl">
                📱
              </div>
              <div>
                <h3 className="text-xl font-bold text-[#123b35]">Pay with Mobile Money</h3>
                <p className="text-xs text-[#68756f]">MTN Mobile Money & Orange Money</p>
              </div>
            </div>

            {/* Booking Summary Card */}
            <div className="mb-6 rounded-2xl border border-[#e2ded5] bg-[#f4f1eb] p-4 text-sm">
              <div className="flex justify-between font-bold text-[#123b35]">
                <span>{booking.make} {booking.model} ({booking.year})</span>
                <span className="text-xs font-semibold uppercase tracking-wider text-[#d9a441] bg-[#123b35] px-2 py-0.5 rounded-full">
                  {booking.totalDays} {booking.totalDays === 1 ? "day" : "days"}
                </span>
              </div>
              <div className="mt-3 space-y-1.5 border-t border-[#d6dcd5] pt-3 text-xs text-[#68756f]">
                <div className="flex justify-between">
                  <span>Rental rate:</span>
                  <span className="font-semibold text-[#18211f]">{booking.estimatedTotal.toLocaleString()} XAF</span>
                </div>
                <div className="flex justify-between items-center text-[#245c4c]">
                  <span>DriveNow Platform fee:</span>
                  <span className="font-bold bg-[#245c4c]/10 px-2 py-0.5 rounded-md">0 XAF (Early Access Promo)</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#d6dcd5] text-sm font-extrabold text-[#123b35]">
                  <span>Total Amount Due:</span>
                  <span className="text-[#d9a441]">{booking.estimatedTotal.toLocaleString()} XAF</span>
                </div>
              </div>
            </div>

            <form onSubmit={handleStartPayment} className="space-y-5">
              {/* Operator Selector */}
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#68756f]">
                  Select Network
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setOperator("MTN")}
                    className={`flex items-center justify-center gap-2.5 rounded-xl border-2 py-3 px-4 font-bold text-sm transition ${
                      operator === "MTN"
                        ? "border-[#d9a441] bg-[#fcf5e7] text-[#123b35] shadow-xs"
                        : "border-[#e2ded5] bg-white text-[#68756f] hover:border-[#b8ccc5]"
                    }`}
                  >
                    <span className="h-4 w-4 rounded-full bg-[#ffcc00] border border-black/20" />
                    MTN MoMo
                  </button>

                  <button
                    type="button"
                    onClick={() => setOperator("ORANGE")}
                    className={`flex items-center justify-center gap-2.5 rounded-xl border-2 py-3 px-4 font-bold text-sm transition ${
                      operator === "ORANGE"
                        ? "border-[#ff6600] bg-[#fff5ee] text-[#123b35] shadow-xs"
                        : "border-[#e2ded5] bg-white text-[#68756f] hover:border-[#b8ccc5]"
                    }`}
                  >
                    <span className="h-4 w-4 rounded-full bg-[#ff6600]" />
                    Orange Money
                  </button>
                </div>
              </div>

              {/* Phone Input */}
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#68756f]">
                  {operator === "MTN" ? "MTN Phone Number" : "Orange Phone Number"}
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#87928c]">
                    +237
                  </span>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="6XX XXX XXX"
                    className="w-full rounded-xl border border-[#d6dcd5] bg-white py-3 pl-16 pr-4 text-sm font-semibold text-[#18211f] shadow-xs outline-hidden transition focus:border-[#123b35] focus:ring-2 focus:ring-[#123b35]/20"
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-[#87928c]">
                  A payment authorization prompt will be pushed to this number.
                </p>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className="w-full rounded-xl bg-[#123b35] py-4 text-sm font-bold text-white shadow-lg shadow-[#123b35]/20 transition hover:bg-[#1a4f47]"
              >
                Pay {booking.estimatedTotal.toLocaleString()} XAF
              </button>
            </form>
          </div>
        )}

        {/* STEP 2: Initiating screen */}
        {step === "initiating" && (
          <div className="py-12 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#d9a441]/20">
              <svg className="h-8 w-8 animate-spin text-[#d9a441]" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
            </div>
            <h4 className="text-lg font-bold text-[#123b35]">Connecting to {operator}...</h4>
            <p className="mt-1 text-xs text-[#68756f]">Sending USSD authorization prompt to your phone</p>
          </div>
        )}

        {/* STEP 3: Waiting for PIN on phone */}
        {step === "waiting_pin" && (
          <div className="py-6 text-center">
            <div className="relative mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-[#fcf5e7]">
              <span className="absolute h-full w-full animate-ping rounded-full bg-[#d9a441]/30" />
              <span className="text-3xl">📲</span>
            </div>

            <h4 className="text-xl font-bold text-[#123b35]">Approve on your phone</h4>
            <p className="mt-2 text-sm text-[#68756f]">
              We sent a prompt to <span className="font-bold text-[#18211f]">{phone}</span>. Please enter your Mobile Money PIN on your phone screen.
            </p>

            <div className="my-6 rounded-2xl border border-[#d6dcd5] bg-[#f4f1eb] p-4 text-xs">
              <div className="flex justify-between items-center text-[#68756f]">
                <span>Amount:</span>
                <span className="font-extrabold text-[#123b35] text-sm">{booking.estimatedTotal.toLocaleString()} XAF</span>
              </div>
              <div className="mt-2 flex justify-between items-center text-[#68756f]">
                <span>Time remaining:</span>
                <span className="font-bold text-[#b42318]">{secondsLeft}s</span>
              </div>
              <div className="mt-3 pt-3 border-t border-[#d6dcd5] text-left text-[11px] text-[#87928c]">
                💡 Didn&apos;t get the prompt? Check your notifications or dial <span className="font-bold text-[#123b35]">{ussdCode}</span> on your phone to validate.
              </div>
            </div>

            <p className="text-xs text-[#87928c] animate-pulse">
              Waiting for confirmation from {operator === "MTN" ? "MTN Mobile Money" : "Orange Money"}…
            </p>
          </div>
        )}

        {/* STEP 4: Success */}
        {step === "success" && (
          <div className="py-6 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-3xl text-emerald-600">
              ✓
            </div>
            <h4 className="text-2xl font-black text-[#123b35]">Payment Confirmed!</h4>
            <p className="mt-2 text-sm text-[#68756f]">
              Your rental for <span className="font-bold text-[#18211f]">{booking.make} {booking.model}</span> is secured. The dealer has been notified!
            </p>

            <div className="my-6 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs text-emerald-900">
              <div className="flex justify-between">
                <span>Amount Paid:</span>
                <span className="font-bold">{booking.estimatedTotal.toLocaleString()} XAF</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span>Method:</span>
                <span className="font-bold">{operator === "MTN" ? "MTN Mobile Money" : "Orange Money"}</span>
              </div>
              {reference && (
                <div className="mt-1 flex justify-between text-[11px] text-emerald-700">
                  <span>Reference:</span>
                  <span className="font-mono">{reference.slice(0, 16)}…</span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-[#123b35] py-3.5 text-sm font-bold text-white shadow-lg transition hover:bg-[#1a4f47]"
            >
              Done & View Bookings
            </button>
          </div>
        )}

        {/* STEP 5: Failed */}
        {step === "failed" && (
          <div className="py-6 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-3xl text-red-600">
              ✕
            </div>
            <h4 className="text-xl font-bold text-[#123b35]">Payment Not Completed</h4>
            <p className="mt-2 text-sm text-red-700 bg-red-50 p-3 rounded-xl border border-red-200">
              {errorMessage || "The transaction could not be completed."}
            </p>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={handleReset}
                className="flex-1 rounded-xl bg-[#123b35] py-3 text-sm font-bold text-white transition hover:bg-[#1a4f47]"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#d6dcd5] bg-[#fffdf9] px-5 py-3 text-sm font-semibold text-[#68756f] transition hover:bg-[#e9eee7]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
