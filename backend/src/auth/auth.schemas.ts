import { z } from "zod";

export const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().min(7).max(30),
  password: z.string().min(8).max(72),
});

export type RegisterInput = z.infer<typeof registerSchema>;



export const loginSchema = z.object({
  identifier: z.string().trim().min(3),
  password: z.string().min(1).max(72),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(40),
});

export const resetRequestSchema = z.object({
  identifier: z.string().trim().min(3),
});

export const resetPasswordSchema = z.object({
  token: z.string().length(64),
  password: z.string().min(8).max(72),
});

export const googleLoginSchema = z.object({
  token: z.string().min(1).max(8192),
  phone: z.string().trim().min(7).max(30).optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  licenseNumber: z.string().trim().max(50).optional().nullable(),
  licenseExpiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (expected YYYY-MM-DD)").optional().nullable(),
  licenseFrontUrl: z.string().url().optional().nullable(),
  licenseBackUrl: z.string().url().optional().nullable(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;