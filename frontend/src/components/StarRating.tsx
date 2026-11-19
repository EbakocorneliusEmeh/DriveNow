"use client";

import { useState } from "react";

type StarRatingProps = {
  rating: number; // 0 to 5
  max?: number;
  size?: "sm" | "md" | "lg";
  interactive?: boolean;
  onChange?: (rating: number) => void;
  showScore?: boolean;
};

export default function StarRating({
  rating,
  max = 5,
  size = "md",
  interactive = false,
  onChange,
  showScore = false,
}: StarRatingProps) {
  const [hoverRating, setHoverRating] = useState<number | null>(null);

  const activeRating = interactive && hoverRating !== null ? hoverRating : rating;

  const sizeClasses = {
    sm: "w-4 h-4 text-xs",
    md: "w-5 h-5 text-sm",
    lg: "w-7 h-7 text-lg",
  }[size];

  return (
    <div className="inline-flex items-center gap-1.5" role="group" aria-label={`Rating: ${rating} out of ${max} stars`}>
      <div className="flex items-center gap-0.5">
        {Array.from({ length: max }, (_, index) => {
          const starValue = index + 1;
          const isFilled = starValue <= activeRating;

          return (
            <button
              key={starValue}
              type="button"
              disabled={!interactive}
              onClick={() => interactive && onChange?.(starValue)}
              onMouseEnter={() => interactive && setHoverRating(starValue)}
              onMouseLeave={() => interactive && setHoverRating(null)}
              aria-label={`${starValue} star${starValue > 1 ? "s" : ""}`}
              className={`transition-colors ${
                interactive ? "cursor-pointer hover:scale-110" : "cursor-default"
              } focus:outline-none`}
            >
              <svg
                className={`${sizeClasses} ${
                  isFilled ? "text-[#d9a441] fill-[#d9a441]" : "text-[#d6dcd5] fill-transparent"
                } stroke-current stroke-2 transition-transform`}
                viewBox="0 0 24 24"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
            </button>
          );
        })}
      </div>
      {showScore && (
        <span className="text-sm font-semibold text-[#123b35]">
          {rating.toFixed(1)}
        </span>
      )}
    </div>
  );
}
