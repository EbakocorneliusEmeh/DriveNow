import { and, desc, eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { bookings, dealerProfiles, payments, users, vehicles } from "../db/schema.js";
import { campayService } from "./campay.service.js";
import { createNotification } from "../notifications/notifications.service.js";

export async function initializeBookingPayment(params: {
  bookingId: string;
  customerId: string;
  operator: "MTN" | "ORANGE";
  phoneNumber: string;
}) {
  // 1. Fetch and validate booking
  const [booking] = await db
    .select({
      id: bookings.id,
      customerId: bookings.customerId,
      vehicleId: bookings.vehicleId,
      status: bookings.status,
      paymentStatus: bookings.paymentStatus,
      estimatedTotal: bookings.estimatedTotal,
      startDate: bookings.startDate,
      endDate: bookings.endDate,
      totalDays: bookings.totalDays,
      dealerProfileId: vehicles.dealerProfileId,
      dealerUserId: dealerProfiles.userId,
      make: vehicles.make,
      model: vehicles.model,
    })
    .from(bookings)
    .innerJoin(vehicles, eq(bookings.vehicleId, vehicles.id))
    .innerJoin(dealerProfiles, eq(vehicles.dealerProfileId, dealerProfiles.id))
    .where(and(eq(bookings.id, params.bookingId), eq(bookings.customerId, params.customerId)))
    .limit(1);

  if (!booking) {
    const error = new Error("Booking not found or you are not authorized to pay for it.");
    error.name = "NotFoundError";
    throw error;
  }

  if (booking.status !== "confirmed") {
    const error = new Error("This booking must be confirmed by the dealer before payment can be made.");
    error.name = "InvalidBookingStateError";
    throw error;
  }

  if (booking.paymentStatus === "paid") {
    const error = new Error("This booking has already been paid for.");
    error.name = "AlreadyPaidError";
    throw error;
  }

  const formattedPhone = campayService.formatPhoneNumber(params.phoneNumber);
  if (!formattedPhone || formattedPhone.length < 9) {
    const error = new Error("Please provide a valid Cameroon Mobile Money phone number.");
    error.name = "ValidationError";
    throw error;
  }

  const description = `DriveNow: Rental payment for ${booking.make} ${booking.model} (${booking.totalDays} days)`;

  // 2. Call CamPay collect API
  const campayResult = await campayService.collect({
    amount: booking.estimatedTotal,
    from: formattedPhone,
    description,
    externalReference: booking.id,
  });

  // 3. Store pending payment in database (0% platform fee, 100% to dealer)
  const [createdPayment] = await db
    .insert(payments)
    .values({
      bookingId: booking.id,
      customerId: booking.customerId,
      dealerProfileId: booking.dealerProfileId,
      amount: booking.estimatedTotal,
      currency: "XAF",
      operator: params.operator,
      phoneNumber: formattedPhone,
      campayReference: campayResult.reference,
      status: "pending",
      platformFee: 0,
      dealerPayoutAmount: booking.estimatedTotal,
      description,
    })
    .returning();

  return {
    paymentId: createdPayment.id,
    campayReference: campayResult.reference,
    ussdCode: campayResult.ussd_code ?? (params.operator === "MTN" ? "*126#" : "*150*50#"),
    operator: params.operator,
    amount: booking.estimatedTotal,
    currency: "XAF",
    phoneNumber: formattedPhone,
  };
}

export async function processPaymentWebhook(payload: {
  reference: string;
  status: string;
  amount?: number;
  currency?: string;
  operator?: string;
  operator_reference?: string;
  external_reference?: string;
}) {
  if (!payload.reference) {
    return { success: false, message: "Missing transaction reference in webhook" };
  }

  const isSuccess = payload.status?.toUpperCase() === "SUCCESSFUL";
  const isFailed = payload.status?.toUpperCase() === "FAILED";

  const [existingPayment] = await db
    .select({
      id: payments.id,
      bookingId: payments.bookingId,
      customerId: payments.customerId,
      dealerProfileId: payments.dealerProfileId,
      amount: payments.amount,
      status: payments.status,
    })
    .from(payments)
    .where(eq(payments.campayReference, payload.reference))
    .limit(1);

  if (!existingPayment) {
    console.warn(`[CamPay Webhook] No payment found for reference ${payload.reference}`);
    return { success: false, message: "Payment record not found" };
  }

  if (existingPayment.status === "successful") {
    // Already marked successful, avoid double notification
    return { success: true, message: "Payment already processed" };
  }

  if (isSuccess) {
    await db.transaction(async (tx) => {
      await tx
        .update(payments)
        .set({
          status: "successful",
          operatorReference: payload.operator_reference ?? null,
          paidAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(payments.id, existingPayment.id));

      await tx
        .update(bookings)
        .set({
          paymentStatus: "paid",
          updatedAt: new Date(),
        })
        .where(eq(bookings.id, existingPayment.bookingId));
    });

    // Notify customer
    await createNotification({
      userId: existingPayment.customerId,
      title: "Payment Received",
      body: `Your payment of ${existingPayment.amount.toLocaleString()} XAF has been confirmed. Your car booking is secured!`,
      link: "/dashboard/bookings",
    });

    // Notify dealer
    const [dealer] = await db
      .select({ userId: dealerProfiles.userId })
      .from(dealerProfiles)
      .where(eq(dealerProfiles.id, existingPayment.dealerProfileId))
      .limit(1);

    if (dealer) {
      await createNotification({
        userId: dealer.userId,
        title: "Rental Paid by Customer",
        body: `Customer paid ${existingPayment.amount.toLocaleString()} XAF for booking. Payout amount: ${existingPayment.amount.toLocaleString()} XAF (0% fee promo).`,
        link: "/dashboard/dealer",
      });
    }

    console.log(`[CamPay Webhook] Successfully processed payment ${existingPayment.id}`);
    return { success: true, status: "successful" };
  }

  if (isFailed) {
    await db
      .update(payments)
      .set({
        status: "failed",
        failureReason: "Payment cancelled or rejected by user",
        updatedAt: new Date(),
      })
      .where(eq(payments.id, existingPayment.id));

    return { success: true, status: "failed" };
  }

  return { success: true, status: "pending" };
}

export async function checkPaymentStatus(reference: string, userId: string) {
  const [payment] = await db
    .select({
      id: payments.id,
      bookingId: payments.bookingId,
      customerId: payments.customerId,
      amount: payments.amount,
      currency: payments.currency,
      operator: payments.operator,
      phoneNumber: payments.phoneNumber,
      status: payments.status,
      paidAt: payments.paidAt,
      paymentStatus: bookings.paymentStatus,
    })
    .from(payments)
    .innerJoin(bookings, eq(payments.bookingId, bookings.id))
    .where(and(eq(payments.campayReference, reference), eq(payments.customerId, userId)))
    .limit(1);

  if (!payment) {
    const error = new Error("Payment record not found");
    error.name = "NotFoundError";
    throw error;
  }

  // If still pending, query CamPay directly to sync latest state
  if (payment.status === "pending") {
    try {
      const campayStatus = await campayService.getTransaction(reference);
      if (campayStatus.status === "SUCCESSFUL" || campayStatus.status === "FAILED") {
        await processPaymentWebhook(campayStatus);
        return {
          ...payment,
          status: campayStatus.status.toLowerCase(),
          paymentStatus: campayStatus.status === "SUCCESSFUL" ? "paid" : "unpaid",
        };
      }
    } catch (err) {
      console.warn("Could not poll CamPay transaction status:", err);
    }
  }

  return payment;
}

export async function getBookingPayment(bookingId: string) {
  const [payment] = await db
    .select({
      id: payments.id,
      bookingId: payments.bookingId,
      amount: payments.amount,
      currency: payments.currency,
      operator: payments.operator,
      phoneNumber: payments.phoneNumber,
      status: payments.status,
      platformFee: payments.platformFee,
      dealerPayoutAmount: payments.dealerPayoutAmount,
      paidAt: payments.paidAt,
      createdAt: payments.createdAt,
    })
    .from(payments)
    .where(eq(payments.bookingId, bookingId))
    .orderBy(desc(payments.createdAt))
    .limit(1);

  return payment ?? null;
}
