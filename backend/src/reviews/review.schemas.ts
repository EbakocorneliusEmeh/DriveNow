import { z } from "zod";

export const createReviewSchema = z.object({
  bookingId: z.string().uuid({ message: "A valid booking ID is required." }),
  rating: z.number().int().min(1, "Rating must be at least 1 star.").max(5, "Rating cannot exceed 5 stars."),
  comment: z
    .string()
    .trim()
    .min(3, "Review comment must be at least 3 characters.")
    .max(1000, "Review comment cannot exceed 1000 characters."),
});

export const dealerReplySchema = z.object({
  response: z
    .string()
    .trim()
    .min(1, "Response cannot be empty.")
    .max(1000, "Response cannot exceed 1000 characters."),
});

export const reviewIdSchema = z.string().uuid({ message: "Invalid review ID." });

export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type DealerReplyInput = z.infer<typeof dealerReplySchema>;
