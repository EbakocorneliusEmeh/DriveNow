import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { bookings, dealerProfiles, reviews, users, vehicles } from "../db/schema.js";
import { createNotification } from "../notifications/notifications.service.js";
import type { CreateReviewInput } from "./review.schemas.js";

export async function createReview(customerId: string, input: CreateReviewInput) {
  const [booking] = await db
    .select({
      id: bookings.id,
      customerId: bookings.customerId,
      status: bookings.status,
      vehicleId: bookings.vehicleId,
      dealerProfileId: vehicles.dealerProfileId,
      dealerUserId: dealerProfiles.userId,
      vehicleMake: vehicles.make,
      vehicleModel: vehicles.model,
      vehicleYear: vehicles.year,
    })
    .from(bookings)
    .innerJoin(vehicles, eq(bookings.vehicleId, vehicles.id))
    .innerJoin(dealerProfiles, eq(vehicles.dealerProfileId, dealerProfiles.id))
    .where(eq(bookings.id, input.bookingId));

  if (!booking) {
    const error = new Error("Booking was not found.");
    error.name = "BookingNotFoundError";
    throw error;
  }

  if (booking.customerId !== customerId) {
    const error = new Error("You can only review your own bookings.");
    error.name = "UnauthorizedReviewError";
    throw error;
  }

  if (booking.status !== "confirmed") {
    const error = new Error("Only confirmed rentals can be reviewed.");
    error.name = "InvalidBookingStateError";
    throw error;
  }

  // Check if already reviewed
  const [existingReview] = await db
    .select({ id: reviews.id })
    .from(reviews)
    .where(eq(reviews.bookingId, input.bookingId));

  if (existingReview) {
    const error = new Error("You have already reviewed this rental.");
    error.name = "DuplicateReviewError";
    throw error;
  }

  const [newReview] = await db
    .insert(reviews)
    .values({
      bookingId: booking.id,
      vehicleId: booking.vehicleId,
      dealerProfileId: booking.dealerProfileId,
      customerId,
      rating: input.rating,
      comment: input.comment,
    })
    .returning();

  // Notify dealer
  try {
    await createNotification({
      userId: booking.dealerUserId,
      title: "New vehicle review received",
      body: `A customer left a ${input.rating}-star review for your ${booking.vehicleYear} ${booking.vehicleMake} ${booking.vehicleModel}.`,
      link: `/vehicles/${booking.vehicleId}#reviews`,
    });
  } catch (notificationError) {
    console.error("Failed to notify dealer of new review:", notificationError);
  }

  return newReview;
}

export async function getVehicleReviews(vehicleId: string) {
  const items = await db
    .select({
      id: reviews.id,
      bookingId: reviews.bookingId,
      rating: reviews.rating,
      comment: reviews.comment,
      dealerResponse: reviews.dealerResponse,
      dealerRespondedAt: reviews.dealerRespondedAt,
      createdAt: reviews.createdAt,
      customerName: users.fullName,
      customerAvatarUrl: users.avatarUrl,
    })
    .from(reviews)
    .innerJoin(users, eq(reviews.customerId, users.id))
    .where(eq(reviews.vehicleId, vehicleId))
    .orderBy(desc(reviews.createdAt));

  const totalCount = items.length;
  const ratingDistribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

  let sum = 0;
  for (const item of items) {
    sum += item.rating;
    if (ratingDistribution[item.rating] !== undefined) {
      ratingDistribution[item.rating] += 1;
    }
  }

  const averageRating = totalCount > 0 ? Number((sum / totalCount).toFixed(1)) : 0;

  return {
    reviews: items,
    summary: {
      averageRating,
      totalCount,
      distribution: ratingDistribution,
    },
  };
}

export async function getCustomerReviewedBookingIds(customerId: string, bookingIds: string[]) {
  if (bookingIds.length === 0) return [];
  const reviewed = await db
    .select({ bookingId: reviews.bookingId })
    .from(reviews)
    .where(and(eq(reviews.customerId, customerId), inArray(reviews.bookingId, bookingIds)));

  return reviewed.map((r) => r.bookingId);
}

export async function replyToReview(dealerUserId: string, reviewId: string, replyText: string) {
  const [targetReview] = await db
    .select({
      id: reviews.id,
      customerId: reviews.customerId,
      vehicleId: reviews.vehicleId,
      dealerUserId: dealerProfiles.userId,
    })
    .from(reviews)
    .innerJoin(dealerProfiles, eq(reviews.dealerProfileId, dealerProfiles.id))
    .where(eq(reviews.id, reviewId));

  if (!targetReview) {
    const error = new Error("Review not found.");
    error.name = "ReviewNotFoundError";
    throw error;
  }

  if (targetReview.dealerUserId !== dealerUserId) {
    const error = new Error("You can only respond to reviews on your own vehicles.");
    error.name = "UnauthorizedDealerError";
    throw error;
  }

  const [updated] = await db
    .update(reviews)
    .set({
      dealerResponse: replyText,
      dealerRespondedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(reviews.id, reviewId))
    .returning();

  try {
    await createNotification({
      userId: targetReview.customerId,
      title: "Dealer responded to your review",
      body: "The dealer replied to your feedback.",
      link: `/vehicles/${targetReview.vehicleId}#reviews`,
    });
  } catch (err) {
    console.error("Failed to notify customer of dealer reply:", err);
  }

  return updated;
}
