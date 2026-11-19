"use client";

import { useState, type FormEvent } from "react";
import StarRating from "./StarRating";

const API_ROOT = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

type ReviewModalProps = {
  bookingId: string;
  vehicleName: string;
  isOpen: boolean;
  onClose: () => void;
  onSubmitted?: () => void;
};

export default function ReviewModal({
  bookingId,
  vehicleName,
  isOpen,
  onClose,
  onSubmitted,
}: ReviewModalProps) {
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    const token = sessionStorage.getItem("drivenow_access_token");
    if (!token) {
      setError("Please sign in again to submit a review.");
      return;
    }

    if (comment.trim().length < 3) {
      setError("Please write at least a few words about your experience (minimum 3 characters).");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`${API_ROOT}/reviews`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          bookingId,
          rating,
          comment: comment.trim(),
        }),
      });

      const result = await response.json() as { success: boolean; message?: string };
      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Failed to submit review.");
      }

      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        onSubmitted?.();
        onClose();
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to submit review.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div
        className="w-full max-w-lg overflow-hidden rounded-3xl border border-[#e2ded5] bg-[#fffdf9] p-6 shadow-xl sm:p-8"
        role="dialog"
        aria-labelledby="review-modal-title"
        aria-modal="true"
      >
        <div className="flex items-start justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#c28d27]">
              Feedback
            </span>
            <h2 id="review-modal-title" className="mt-1 text-2xl font-bold text-[#123b35]">
              Rate your rental
            </h2>
            <p className="mt-1 text-sm text-[#68756f]">{vehicleName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-full p-2 text-[#68756f] transition hover:bg-[#e9eee7] hover:text-[#123b35]"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {success ? (
          <div className="mt-6 rounded-2xl bg-[#ecfdf3] p-6 text-center text-[#027a48]">
            <p className="text-lg font-bold">Thank you!</p>
            <p className="mt-1 text-sm">Your review has been successfully submitted.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label className="block text-sm font-semibold text-[#123b35]">
                How would you rate your trip?
              </label>
              <div className="mt-2.5 flex items-center gap-3">
                <StarRating
                  rating={rating}
                  size="lg"
                  interactive
                  onChange={(val) => setRating(val)}
                />
                <span className="text-sm font-bold text-[#123b35]">
                  {rating === 5 && "Excellent (5/5)"}
                  {rating === 4 && "Very Good (4/5)"}
                  {rating === 3 && "Average (3/5)"}
                  {rating === 2 && "Poor (2/5)"}
                  {rating === 1 && "Terrible (1/5)"}
                </span>
              </div>
            </div>

            <div>
              <label htmlFor="review-comment" className="block text-sm font-semibold text-[#123b35]">
                Your review
              </label>
              <textarea
                id="review-comment"
                rows={4}
                required
                maxLength={1000}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="How was the vehicle condition, pickup experience, and communication with the dealer?"
                className="mt-2 block w-full resize-y rounded-xl border border-[#d6dcd5] bg-white p-3.5 text-sm text-[#18211f] focus:border-[#245c4c] focus:outline-none focus:ring-2 focus:ring-[#245c4c]/20"
              />
              <div className="mt-1.5 flex justify-end text-xs text-[#87928c]">
                {comment.length} / 1000
              </div>
            </div>

            {error && (
              <p role="alert" className="text-sm font-semibold text-[#b42318]">
                {error}
              </p>
            )}

            <div className="mt-7 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="rounded-xl border border-[#d6dcd5] px-5 py-2.5 text-sm font-semibold text-[#68756f] transition hover:bg-[#e9eee7]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-xl bg-[#123b35] px-6 py-2.5 text-sm font-bold text-white transition hover:bg-[#245c4c] disabled:opacity-60"
              >
                {isSubmitting ? "Submitting…" : "Post Review"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
