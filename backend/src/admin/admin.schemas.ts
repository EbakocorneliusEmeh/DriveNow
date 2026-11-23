import { z } from "zod";

export const reviewDealerApplicationSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
});

export const reviewDriverLicenseSchema = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("approved") }),
  z.object({
    decision: z.literal("rejected"),
    reason: z.string().trim().min(10).max(500),
  }),
]);
