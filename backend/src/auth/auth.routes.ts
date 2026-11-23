import express, { Router, type Router as ExpressRouter } from "express";
import { ZodError } from "zod";
import {
  loginSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
  resetRequestSchema,
  updateProfileSchema,
} from "./auth.schemas.js";
import {
  getUserProfile,
  loginUser,
  logoutUser,
  refreshUserSession,
  registerUser,
  requestPasswordReset,
  resetUserPassword,
  submitDriverLicenseForReview,
  updateUserProfile,
  updateUserProfilePicture,
  updateUserDriverLicensePhoto,
} from "./auth.service.js";
import { requireAuth, type AuthenticatedRequest } from "./auth.middleware.js";
import { googleLoginSchema } from "./auth.schemas.js";
import { signInWithGoogle, verifyGoogleToken } from "./auth.google.js";

const router: ExpressRouter = Router();

router.post("/google", async (req, res) => {
  try {
    const { token, phone } = googleLoginSchema.parse(req.body);
    const payload = await verifyGoogleToken(token);
    if (!payload.email || !payload.sub || !payload.name) {
      return res.status(400).json({ success: false, message: "Invalid Google token payload" });
    }
    const result = await signInWithGoogle(
      payload.sub,
      payload.email.toLowerCase(),
      payload.name,
      payload.picture ?? "",
      phone,
    );
    if ("needsPhone" in result) {
      return res.status(202).json({
        success: true,
        data: { needsPhone: true },
      });
    }
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    if (error instanceof ZodError) {
      return res.status(400).json({ success: false, message: "Invalid request body" });
    }
    if (error instanceof Error && error.name === "InvalidGoogleTokenError") {
      return res.status(401).json({ success: false, message: error.message });
    }
    if (error instanceof Error && error.name === "GoogleEmailNotVerifiedError") {
      return res.status(403).json({ success: false, message: error.message });
    }
    if (error instanceof Error && error.name === "ConflictError") {
      return res.status(409).json({ success: false, message: error.message });
    }
    console.error(error);
    res.status(500).json({ success: false, message: "Unable to sign in with Google" });
  }
});

router.post("/register", async (req, res) => {
  try {
    const input = registerSchema.parse(req.body);
    const result = await registerUser(input);

    res.status(201).json({
      success: true,
      message: "Account created. Verify your email before logging in.",
      data: result,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        message: "Invalid registration details",
        errors: error.flatten().fieldErrors,
      });
      return;
    }

    if (error instanceof Error && error.name === "ConflictError") {
      res.status(409).json({ success: false, message: error.message });
      return;
    }

    console.error(error);
    res.status(500).json({ success: false, message: "Unable to create account" });
  }
});



router.post("/login", async (req, res) => {
  try {
    const result = await loginUser(loginSchema.parse(req.body));
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    if (error instanceof ZodError) {
      res.status(400).json({ success: false, message: "Invalid login details" });
      return;
    }
    if (error instanceof Error && error.name === "InvalidCredentialsError") {
      res.status(401).json({ success: false, message: error.message });
      return;
    }
    if (error instanceof Error && error.name === "UnverifiedUserError") {
      res.status(403).json({ success: false, message: error.message });
      return;
    }
    console.error(error);
    res.status(500).json({ success: false, message: "Unable to log in" });
  }
});

router.post("/refresh", async (req, res) => {
  try {
    const { refreshToken } = refreshSchema.parse(req.body);
    const result = await refreshUserSession(refreshToken);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    if (error instanceof ZodError || (error instanceof Error && error.name === "InvalidTokenError")) {
      res.status(401).json({ success: false, message: "Invalid or expired refresh token" });
      return;
    }
    console.error(error);
    res.status(500).json({ success: false, message: "Unable to refresh session" });
  }
});

router.post("/logout", async (req, res) => {
  try {
    const { refreshToken } = refreshSchema.parse(req.body);
    await logoutUser(refreshToken);
    res.status(204).send();
  } catch (error) {
    if (error instanceof ZodError) {
      res.status(400).json({ success: false, message: "Refresh token is required" });
      return;
    }
    console.error(error);
    res.status(500).json({ success: false, message: "Unable to log out" });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  const user = await getUserProfile((req as AuthenticatedRequest).user.id);
  if (!user) {
    res.status(404).json({ success: false, message: "User account not found" });
    return;
  }
  res.status(200).json({ success: true, data: { user } });
});

router.patch("/me", requireAuth, async (req, res) => {
  try {
    const input = updateProfileSchema.parse(req.body);
    const user = await updateUserProfile((req as AuthenticatedRequest).user.id, input);
    if (!user) {
      res.status(404).json({ success: false, message: "User account not found" });
      return;
    }
    res.status(200).json({ success: true, data: { user } });
  } catch (error) {
    if (error instanceof ZodError) {
      res.status(400).json({ success: false, message: "Enter a name between 2 and 120 characters" });
      return;
    }
    console.error(error);
    res.status(500).json({ success: false, message: "Unable to update your profile" });
  }
});

router.post("/me/license/submit", requireAuth, async (req, res) => {
  try {
    const user = await submitDriverLicenseForReview((req as AuthenticatedRequest).user.id);
    if (!user) {
      res.status(404).json({ success: false, message: "User account not found" });
      return;
    }
    res.status(200).json({
      success: true,
      message: "Your license has been submitted for manual admin review.",
      data: { user },
    });
  } catch (error) {
    if (error instanceof Error && (error.name === "IncompleteDriverLicenseError" || error.name === "ExpiredDriverLicenseError")) {
      res.status(400).json({ success: false, message: error.message });
      return;
    }
    console.error(error);
    res.status(500).json({ success: false, message: "Unable to submit your license for review" });
  }
});

router.post(
  "/me/profile-picture",
  requireAuth,
  express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "5mb" }),
  async (req, res) => {
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      res.status(400).json({ success: false, message: "Choose an image to upload" });
      return;
    }

    try {
      const user = await updateUserProfilePicture(
        (req as AuthenticatedRequest).user.id,
        req.header("content-type") ?? "",
        req.body,
      );
      res.status(200).json({ success: true, data: { user } });
    } catch (error) {
      if (error instanceof Error && error.name === "InvalidProfileImageError") {
        res.status(400).json({ success: false, message: error.message });
        return;
      }
      if (error instanceof Error && error.name === "CloudinaryConfigError") {
        res.status(503).json({ success: false, message: error.message });
        return;
      }
      if (error instanceof Error && error.name === "CloudinaryUploadError") {
        res.status(502).json({ success: false, message: error.message });
        return;
      }
      console.error(error);
      res.status(500).json({ success: false, message: "Unable to upload your profile picture" });
    }
  },
);

router.post(
  "/me/license-photo",
  requireAuth,
  express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "5mb" }),
  async (req, res) => {
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      res.status(400).json({ success: false, message: "Choose an image to upload" });
      return;
    }

    const side = (req.header("x-license-side") ?? "front").toLowerCase();
    if (side !== "front" && side !== "back") {
      res.status(400).json({ success: false, message: "Header x-license-side must be 'front' or 'back'" });
      return;
    }

    try {
      const user = await updateUserDriverLicensePhoto(
        (req as AuthenticatedRequest).user.id,
        side,
        req.header("content-type") ?? "",
        req.body,
      );
      res.status(200).json({ success: true, data: { user } });
    } catch (error) {
      if (error instanceof Error && error.name === "InvalidProfileImageError") {
        res.status(400).json({ success: false, message: error.message });
        return;
      }
      if (error instanceof Error && (error.name === "CloudinaryConfigError" || error.name === "CloudinaryUploadError")) {
        res.status(502).json({ success: false, message: error.message });
        return;
      }
      console.error(error);
      res.status(500).json({ success: false, message: "Unable to upload your license photo" });
    }
  },
);

router.post("/forgot-password", async (req, res) => {
  try {
    const { identifier } = resetRequestSchema.parse(req.body);
    const resetToken = await requestPasswordReset(identifier);
    res.status(200).json({
      success: true,
      message: "If an account exists, password reset instructions have been sent",
      ...(process.env.NODE_ENV === "production" ? {} : { resetToken }),
    });
  } catch (error) {
    if (error instanceof ZodError) {
      res.status(400).json({ success: false, message: "Email or phone number is required" });
      return;
    }
    console.error(error);
    res.status(500).json({ success: false, message: "Unable to request password reset" });
  }
});

router.post("/reset-password", async (req, res) => {
  try {
    const { token, password } = resetPasswordSchema.parse(req.body);
    await resetUserPassword(token, password);
    res.status(200).json({ success: true, message: "Password reset successfully" });
  } catch (error) {
    if (error instanceof ZodError) {
      res.status(400).json({ success: false, message: "Invalid password reset details" });
      return;
    }
    if (error instanceof Error && error.name === "InvalidTokenError") {
      res.status(400).json({ success: false, message: error.message });
      return;
    }
    console.error(error);
    res.status(500).json({ success: false, message: "Unable to reset password" });
  }
});

export default router;