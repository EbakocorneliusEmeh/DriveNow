"use client";

import { useEffect, useState, useCallback } from "react";
import StarRating from "./StarRating";

const API_ROOT = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

type ReviewItem = {
  id: string;
  bookingId: string;
  rating: number;
  comment: string;
  dealerResponse: string | null;
  dealerRespondedAt: string | null;
  createdAt: string;
  customerName: string;
  customerAvatarUrl: string | null;
};

type ReviewSummary = {
  averageRating: number;
  totalCount: number;
  distribution: Record<number, number>;
};

type VehicleReviewsProps = {
  vehicleId: string;
  onRatingLoaded?: (summary: ReviewSummary) => void;
};

function formatDate(dateString: string) {
  try {
    const d = new Date(dateString);
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(d);
  } catch {
    return dateString;
  }
}

export default function VehicleReviews({ vehicleId, onRatingLoaded }: VehicleReviewsProps) {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [summary, setSummary] = useState<ReviewSummary>({
    averageRating: 0,
    totalCount: 0,
    distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReviews = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_ROOT}/reviews/vehicle/${vehicleId}`);
      const data = await res.json() as {
        success: boolean;
        message?: string;
        data?: {
          reviews: ReviewItem[];
          summary: ReviewSummary;
        };
      };

      if (!res.ok || !data.success || !data.data) {
        throw new Error(data.message ?? "Could not load reviews.");
      }

      setReviews(data.data.reviews);
      setSummary(data.data.summary);
      onRatingLoaded?.(data.data.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load reviews.");
    } finally {
      setLoading(false);
    }
  }, [vehicleId, onRatingLoaded]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  if (loading) {
    return (
      <div className="rounded-3xl border border-[#e2ded5] bg-[#fffdf9] p-6 shadow-sm sm:p-8">
        <p className="text-sm text-[#68756f]">Loading customer reviews…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-[#e2ded5] bg-[#fffdf9] p-6 shadow-sm sm:p-8">
        <p className="text-sm text-[#b42318]">{error}</p>
        <button
          type="button"
          onClick={() => void loadReviews()}
          className="mt-3 text-xs font-semibold text-[#123b35] underline"
        >
          Try loading again
        </button>
      </div>
    );
  }

  return (
    <section id="reviews" className="scroll-mt-8 rounded-3xl border border-[#e2ded5] bg-[#fffdf9] p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#c28d27]">
            Ratings & Feedback
          </span>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#123b35]">
            Customer Reviews
          </h2>
        </div>

        {summary.totalCount > 0 && (
          <div className="flex items-center gap-4 rounded-2xl bg-[#f4f1eb] px-5 py-3.5">
            <span className="text-3xl font-extrabold text-[#123b35]">
              {summary.averageRating.toFixed(1)}
            </span>
            <div>
              <StarRating rating={summary.averageRating} size="md" />
              <p className="mt-0.5 text-xs text-[#68756f]">
                {summary.totalCount} {summary.totalCount === 1 ? "review" : "reviews"}
              </p>
            </div>
          </div>
        )}
      </div>

      {summary.totalCount === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-[#d6dcd5] p-8 text-center">
          <p className="text-base font-semibold text-[#123b35]">No reviews yet</p>
          <p className="mt-1 text-sm text-[#68756f]">
            Rent this vehicle to be the first customer to share your experience!
          </p>
        </div>
      ) : (
        <>
          {/* Rating breakdown bars */}
          <div className="mt-8 grid gap-2 border-y border-[#e9e5dc] py-5 sm:max-w-md">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = summary.distribution[star] ?? 0;
              const percent = summary.totalCount > 0 ? (count / summary.totalCount) * 100 : 0;

              return (
                <div key={star} className="flex items-center gap-3 text-xs text-[#68756f]">
                  <span className="w-12 font-medium">{star} stars</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#e9e5dc]">
                    <div
                      className="h-full rounded-full bg-[#d9a441] transition-all"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <span className="w-8 text-right font-medium">{count}</span>
                </div>
              );
            })}
          </div>

          {/* Reviews list */}
          <div className="mt-8 divide-y divide-[#e9e5dc]">
            {reviews.map((rev) => (
              <article key={rev.id} className="py-6 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e9eee7] text-sm font-bold text-[#123b35]">
                      {rev.customerAvatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={rev.customerAvatarUrl}
                          alt=""
                          className="h-full w-full rounded-full object-cover"
                        />
                      ) : (
                        rev.customerName.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#123b35]">{rev.customerName}</p>
                      <p className="text-xs text-[#87928c]">{formatDate(rev.createdAt)}</p>
                    </div>
                  </div>
                  <StarRating rating={rev.rating} size="sm" />
                </div>

                <p className="mt-3 text-sm leading-relaxed text-[#495450] whitespace-pre-line">
                  {rev.comment}
                </p>

                {rev.dealerResponse && (
                  <div className="mt-4 rounded-xl border-l-3 border-[#245c4c] bg-[#f4f1eb] p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-[#123b35]">Response from Dealer</p>
                      {rev.dealerRespondedAt && (
                        <span className="text-[#87928c]">{formatDate(rev.dealerRespondedAt)}</span>
                      )}
                    </div>
                    <p className="mt-1.5 leading-relaxed text-[#495450]">{rev.dealerResponse}</p>
                  </div>
                )}
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
