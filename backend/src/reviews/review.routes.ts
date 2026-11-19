import { Router, type Request, type Router as ExpressRouter } from "express";
import { ZodError, z } from "zod";
import { requireAuth, type AuthenticatedRequest } from "../auth/auth.middleware.js";
import {
  createReview,
  getCustomerReviewedBookingIds,
  getVehicleReviews,
  replyToReview,
} from "./review.service.js";
import {
  createReviewSchema,
  dealerReplySchema,
  reviewIdSchema,
} from "./review.schemas.js";

const router: ExpressRouter = Router();

function authenticatedUserId(req: Request) {
  return (req as Request & AuthenticatedRequest).user.id;
}

// Public: Get reviews and rating summary for a vehicle
router.get("/vehicle/:vehicleId", async (req, res) => {
  try {
    const { vehicleId } = req.params;
    if (!vehicleId) {
      res.status(400).json({ success: false, message: "Vehicle ID is required." });
      return;
    }
    const data = await getVehicleReviews(vehicleId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Error fetching vehicle reviews:", error);
    res.status(500).json({ success: false, message: "Unable to load reviews." });
  }
});

// Authenticated: Create a review for a booking
router.post("/", requireAuth, async (req, res) => {
  try {
    const userId = authenticatedUserId(req);
    const input = createReviewSchema.parse(req.body);
    const review = await createReview(userId, input);
    res.status(201).json({ success: true, data: { review } });
  } catch (error) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        message: error.issues[0]?.message ?? "Invalid review submission.",
      });
      return;
    }
    if (error instanceof Error) {
      if (
        error.name === "BookingNotFoundError" ||
        error.name === "UnauthorizedReviewError" ||
        error.name === "InvalidBookingStateError" ||
        error.name === "DuplicateReviewError"
      ) {
        res.status(400).json({ success: false, message: error.message });
        return;
      }
    }
    console.error("Error creating review:", error);
    res.status(500).json({ success: false, message: "Unable to submit your review." });
  }
});

// Authenticated: Query which of the given booking IDs are already reviewed
const checkReviewedSchema = z.object({
  bookingIds: z.array(z.string().uuid()),
});

router.post("/reviewed-bookings", requireAuth, async (req, res) => {
  try {
    const userId = authenticatedUserId(req);
    const { bookingIds } = checkReviewedSchema.parse(req.body);
    const reviewedIds = await getCustomerReviewedBookingIds(userId, bookingIds);
    res.status(200).json({ success: true, data: { reviewedBookingIds: reviewedIds } });
  } catch (error) {
    if (error instanceof ZodError) {
      res.status(400).json({ success: false, message: "Invalid booking IDs." });
      return;
    }
    console.error("Error checking reviewed bookings:", error);
    res.status(500).json({ success: false, message: "Unable to check reviews." });
  }
});

// Authenticated: Dealer reply to a review
router.post("/:reviewId/reply", requireAuth, async (req, res) => {
  try {
    const userId = authenticatedUserId(req);
    const parsedReviewId = reviewIdSchema.safeParse(req.params.reviewId);
    if (!parsedReviewId.success) {
      res.status(400).json({ success: false, message: "Invalid review ID." });
      return;
    }
    const { response } = dealerReplySchema.parse(req.body);
    const updated = await replyToReview(userId, parsedReviewId.data, response);
    res.status(200).json({ success: true, data: { review: updated } });
  } catch (error) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        message: error.issues[0]?.message ?? "Invalid response content.",
      });
      return;
    }
    if (error instanceof Error) {
      if (
        error.name === "ReviewNotFoundError" ||
        error.name === "UnauthorizedDealerError"
      ) {
        res.status(400).json({ success: false, message: error.message });
        return;
      }
    }
    console.error("Error replying to review:", error);
    res.status(500).json({ success: false, message: "Unable to post reply." });
  }
});

export default router;
