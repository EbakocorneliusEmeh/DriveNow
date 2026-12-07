import { z } from "zod";

export const bookingRequestSchema = z.object({
  vehicleId: z.string().uuid(),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  message: z.string().trim().max(1_000).default(""),
  isSelfDriving: z.boolean().default(true),
  driverName: z.string().trim().max(120).optional().nullable(),
  driverEmail: z.string().trim().toLowerCase().email().optional().nullable(),
  driverPhone: z.string().trim().max(30).optional().nullable(),
  driverLicenseNumber: z.string().trim().max(50).optional().nullable(),
  driverLicenseExpiry: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format").optional().nullable(),
  driverLicenseFrontUrl: z.string().url().optional().nullable(),
  driverLicenseBackUrl: z.string().url().optional().nullable(),
}).refine((value) => value.endDate > value.startDate, {
  path: ["endDate"],
  message: "Return date must be after the pickup date.",
}).refine((value) => {
  if (value.isSelfDriving === false) {
    return Boolean(value.driverName && value.driverPhone && value.driverLicenseNumber);
  }
  return true;
}, {
  path: ["driverName"],
  message: "Designated driver's full name, phone number, and license number are required when renting for someone else.",
});

export const bookingStatusSchema = z.object({
  status: z.enum(["confirmed", "declined"]),
});

export const bookingCancellationSchema = z.object({
  reason: z.string().trim().max(1_000).optional().default(""),
});

export const bookingIdSchema = z.string().uuid();
