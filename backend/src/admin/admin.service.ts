import { and, count, desc, eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { dealerProfiles, users } from "../db/schema.js";

const applicationFields = {
  id: dealerProfiles.id,
  businessName: dealerProfiles.businessName,
  businessEmail: dealerProfiles.businessEmail,
  businessPhone: dealerProfiles.businessPhone,
  businessAddress: dealerProfiles.businessAddress,
  description: dealerProfiles.description,
  logoUrl: dealerProfiles.logoUrl,
  documentUrls: dealerProfiles.documentUrls,
  approvalStatus: dealerProfiles.approvalStatus,
  updatedAt: dealerProfiles.updatedAt,
  applicantName: users.fullName,
  applicantEmail: users.email,
};

const userFields = {
  id: users.id,
  fullName: users.fullName,
  email: users.email,
  phone: users.phone,
  role: users.role,
  emailVerified: users.emailVerified,
  phoneVerified: users.phoneVerified,
  createdAt: users.createdAt,
};

export async function getAdminDashboardStats() {
  const [[userTotal], [dealerTotal], [pendingTotal], [pendingLicenseTotal]] = await Promise.all([
    db.select({ value: count() }).from(users),
    db.select({ value: count() }).from(dealerProfiles),
    db
      .select({ value: count() })
      .from(dealerProfiles)
      .where(eq(dealerProfiles.approvalStatus, "pending")),
    db
      .select({ value: count() })
      .from(users)
      .where(eq(users.licenseReviewStatus, "pending")),
  ]);

  return {
    totalUsers: userTotal?.value ?? 0,
    dealerApplications: dealerTotal?.value ?? 0,
    pendingDealerApplications: pendingTotal?.value ?? 0,
    pendingLicenseReviews: pendingLicenseTotal?.value ?? 0,
  };
}

export async function listDealerApplications() {
  return db
    .select(applicationFields)
    .from(dealerProfiles)
    .innerJoin(users, eq(dealerProfiles.userId, users.id))
    .orderBy(desc(dealerProfiles.updatedAt));
}

export async function listUsers() {
  return db
    .select(userFields)
    .from(users)
    .orderBy(desc(users.createdAt));
}

export async function listDriverLicenseReviews() {
  return db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      phone: users.phone,
      licenseNumber: users.licenseNumber,
      licenseExpiryDate: users.licenseExpiryDate,
      licenseFrontUrl: users.licenseFrontUrl,
      licenseBackUrl: users.licenseBackUrl,
      submittedAt: users.updatedAt,
    })
    .from(users)
    .where(eq(users.licenseReviewStatus, "pending"))
    .orderBy(desc(users.updatedAt));
}

export async function reviewDriverLicense(
  userId: string,
  adminId: string,
  decision: "approved" | "rejected",
  reason?: string,
) {
  return db.transaction(async (transaction) => {
    const [submission] = await transaction
      .select({
        id: users.id,
        licenseNumber: users.licenseNumber,
        licenseExpiryDate: users.licenseExpiryDate,
        licenseFrontUrl: users.licenseFrontUrl,
        licenseBackUrl: users.licenseBackUrl,
      })
      .from(users)
      .where(and(eq(users.id, userId), eq(users.licenseReviewStatus, "pending")))
      .for("update");

    if (!submission) return undefined;

    if (decision === "approved") {
      if (!submission.licenseNumber || !submission.licenseExpiryDate || !submission.licenseFrontUrl || !submission.licenseBackUrl) {
        const error = new Error("The submission is incomplete and cannot be approved.");
        error.name = "IncompleteDriverLicenseError";
        throw error;
      }
      if (submission.licenseExpiryDate <= new Date().toISOString().slice(0, 10)) {
        const error = new Error("The license is expired and cannot be approved.");
        error.name = "ExpiredDriverLicenseError";
        throw error;
      }
    }

    const [reviewed] = await transaction
      .update(users)
      .set({
        licenseReviewStatus: decision === "approved" ? "verified" : "rejected",
        licenseVerified: decision === "approved",
        licenseReviewNote: decision === "rejected" ? reason ?? null : null,
        licenseReviewedAt: new Date(),
        licenseReviewedById: adminId,
        updatedAt: new Date(),
      })
      .where(and(eq(users.id, userId), eq(users.licenseReviewStatus, "pending")))
      .returning({
        id: users.id,
        licenseReviewStatus: users.licenseReviewStatus,
        licenseReviewedAt: users.licenseReviewedAt,
      });

    return reviewed;
  });
}

export async function reviewDealerApplication(
  applicationId: string,
  decision: "approved" | "rejected",
) {
  return db.transaction(async (transaction) => {
    const [application] = await transaction
      .update(dealerProfiles)
      .set({ approvalStatus: decision, updatedAt: new Date() })
      .where(eq(dealerProfiles.id, applicationId))
      .returning({ userId: dealerProfiles.userId, approvalStatus: dealerProfiles.approvalStatus });

    if (!application) return undefined;

    if (decision === "approved") {
      await transaction
        .update(users)
        .set({ role: "dealer", updatedAt: new Date() })
        .where(eq(users.id, application.userId));
    }

    return application;
  });
}
