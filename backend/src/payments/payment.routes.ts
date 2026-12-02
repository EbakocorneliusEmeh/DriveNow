import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole, type AuthenticatedRequest } from "../auth/auth.middleware.js";
import {
  checkPaymentStatus,
  getBookingPayment,
  initializeBookingPayment,
  processPaymentWebhook,
} from "./payment.service.js";

const router = Router();

const initializeSchema = z.object({
  bookingId: z.string().uuid(),
  operator: z.enum(["MTN", "ORANGE"]),
  phoneNumber: z.string().min(9).max(15),
});

/**
 * POST /api/payments/initialize
 * Customer initiates Mobile Money payment for their accepted booking
 */
router.post("/initialize", requireAuth, requireRole("customer"), async (req, res) => {
  try {
    const parsed = initializeSchema.parse(req.body);
    const user = (req as AuthenticatedRequest).user;

    const result = await initializeBookingPayment({
      bookingId: parsed.bookingId,
      customerId: user.id,
      operator: parsed.operator,
      phoneNumber: parsed.phoneNumber,
    });

    res.status(200).json({
      success: true,
      message: "Payment prompt sent to your phone. Please approve the Mobile Money prompt.",
      data: result,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ success: false, message: error.issues?.[0]?.message ?? "Invalid payment data" });
      return;
    }

    const err = error as Error;
    const statusMap: Record<string, number> = {
      NotFoundError: 404,
      InvalidBookingStateError: 400,
      AlreadyPaidError: 409,
      ValidationError: 400,
    };

    const status = statusMap[err.name] ?? 500;
    res.status(status).json({ success: false, message: err.message ?? "Unable to initialize payment" });
  }
});

/**
 * POST /api/payments/webhook
 * CamPay sends instant payment notification when user enters their PIN
 */
router.post("/webhook", async (req, res) => {
  try {
    console.log("[CamPay Webhook Received]:", JSON.stringify(req.body));
    const result = await processPaymentWebhook(req.body);
    res.status(200).json(result);
  } catch (error) {
    console.error("[CamPay Webhook Error]:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
});

/**
 * GET /api/payments/status/:reference
 * Frontend polls to check if user has approved the Mobile Money prompt
 */
router.get("/status/:reference", requireAuth, async (req, res) => {
  try {
    const user = (req as AuthenticatedRequest).user;
    const reference = Array.isArray(req.params.reference) ? req.params.reference[0] : req.params.reference;

    if (!reference) {
      res.status(400).json({ success: false, message: "Transaction reference is required" });
      return;
    }

    const status = await checkPaymentStatus(reference, user.id);
    res.status(200).json({ success: true, data: status });
  } catch (error) {
    const err = error as Error;
    const status = err.name === "NotFoundError" ? 404 : 500;
    res.status(status).json({ success: false, message: err.message ?? "Failed to check payment status" });
  }
});

/**
 * GET /api/payments/booking/:bookingId
 * Returns the payment record for a given booking
 */
router.get("/booking/:bookingId", requireAuth, async (req, res) => {
  try {
    const bookingId = Array.isArray(req.params.bookingId) ? req.params.bookingId[0] : req.params.bookingId;
    if (!bookingId) {
      res.status(400).json({ success: false, message: "Booking ID is required" });
      return;
    }
    const payment = await getBookingPayment(bookingId);
    res.status(200).json({ success: true, data: payment });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: "Failed to fetch payment details" });
  }
});

export default router;
