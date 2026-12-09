"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import MobileNav, { MobileDrawer, MobileMenuButton } from "@/components/MobileNav";

const API_ROOT = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api").replace(/\/$/, "");
const API_ORIGIN = new URL(API_ROOT).origin;
const API_URL = `${API_ROOT}/auth`;

type ProfileUser = {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  email: string;
  phone: string;
  role: "customer" | "dealer" | "admin";
  licenseNumber?: string | null;
  licenseExpiryDate?: string | null;
  licenseFrontUrl?: string | null;
  licenseBackUrl?: string | null;
  licenseVerified?: boolean;
  licenseReviewStatus?: "not_submitted" | "pending" | "verified" | "rejected";
  licenseReviewNote?: string | null;
  licenseReviewedAt?: string | null;
};

type ApiResponse = {
  success: boolean;
  message?: string;
  data?: { user: ProfileUser; accessToken?: string };
};

function getAvatarSource(avatarUrl: string | null) {
  if (!avatarUrl) return "";
  return avatarUrl.startsWith("/") ? `${API_ORIGIN}${avatarUrl}` : avatarUrl;
}

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<ProfileUser | null>(null);
  const [fullName, setFullName] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [licenseExpiryDate, setLicenseExpiryDate] = useState("");
  const [uploadingLicenseSide, setUploadingLicenseSide] = useState<"front" | "back" | null>(null);
  const [selectedPicture, setSelectedPicture] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [licenseMessage, setLicenseMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  function authorizationHeaders() {
    const token = sessionStorage.getItem("drivenow_access_token");
    return token ? { Authorization: `Bearer ${token}` } : null;
  }

  useEffect(() => {
    const headers = authorizationHeaders();
    if (!headers) {
      setLoading(false);
      router.replace("/login");
      return;
    }
    const requestHeaders: HeadersInit = headers;

    async function loadProfile() {
      try {
        const response = await fetch(`${API_URL}/me`, { headers: requestHeaders });
        if (response.status === 401) {
          sessionStorage.removeItem("drivenow_access_token");
          router.replace("/login");
          return;
        }
        const result = (await response.json()) as ApiResponse;
        if (!response.ok || !result.success || !result.data?.user) {
          throw new Error(result.message ?? "Unable to load your profile");
        }
        setUser(result.data.user);
        setFullName(result.data.user.fullName);
        setLicenseNumber(result.data.user.licenseNumber ?? "");
        setLicenseExpiryDate(result.data.user.licenseExpiryDate ?? "");
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Unable to load your profile");
      } finally {
        setLoading(false);
      }
    }

    void loadProfile();
  }, [router]);

  const previewUrl = useMemo(() => {
    if (!selectedPicture) return "";
    return URL.createObjectURL(selectedPicture);
  }, [selectedPicture]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const headers = authorizationHeaders();
    if (!headers) {
      router.replace("/login");
      return;
    }

    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(`${API_URL}/me`, {
        method: "PATCH",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          licenseNumber: licenseNumber.trim() || null,
          licenseExpiryDate: licenseExpiryDate || null,
        }),
      });
      const result = (await response.json()) as ApiResponse;
      if (!response.ok || !result.success || !result.data?.user) {
        throw new Error(result.message ?? "Unable to save your profile");
      }
      setUser(result.data.user);
      setFullName(result.data.user.fullName);
      setMessage("Your profile and license information have been updated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save your profile");
    } finally {
      setSaving(false);
    }
  }

  async function uploadLicensePhoto(file: File, side: "front" | "back") {
    const headers = authorizationHeaders();
    if (!headers) {
      router.replace("/login");
      return;
    }

    setUploadingLicenseSide(side);
    setLicenseMessage("");
    try {
      const response = await fetch(`${API_URL}/me/license-photo`, {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": file.type,
          "x-license-side": side,
        },
        body: file,
      });
      const result = (await response.json()) as ApiResponse;
      if (!response.ok || !result.success || !result.data?.user) {
        throw new Error(result.message ?? `Unable to upload ${side} license photo`);
      }
      setUser(result.data.user);
      setLicenseMessage(`Your driver's license (${side}) photo was uploaded successfully.`);
    } catch (err) {
      setLicenseMessage(err instanceof Error ? err.message : `Unable to upload ${side} license photo`);
    } finally {
      setUploadingLicenseSide(null);
    }
  }

  async function submitLicenseForReview() {
    const headers = authorizationHeaders();
    if (!headers) {
      router.replace("/login");
      return;
    }

    setSaving(true);
    setLicenseMessage("");
    try {
      const saveResponse = await fetch(`${API_URL}/me`, {
        method: "PATCH",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          licenseNumber: licenseNumber.trim() || null,
          licenseExpiryDate: licenseExpiryDate || null,
        }),
      });
      const saveResult = (await saveResponse.json()) as ApiResponse;
      if (!saveResponse.ok || !saveResult.success || !saveResult.data?.user) {
        throw new Error(saveResult.message ?? "Unable to save your license details");
      }
      setUser(saveResult.data.user);

      const response = await fetch(`${API_URL}/me/license/submit`, {
        method: "POST",
        headers,
      });
      const result = (await response.json()) as ApiResponse;
      if (!response.ok || !result.success || !result.data?.user) {
        throw new Error(result.message ?? "Unable to submit your license for review");
      }
      setUser(result.data.user);
      setLicenseMessage(result.message ?? "Your license was submitted for manual admin review.");
    } catch (error) {
      setLicenseMessage(error instanceof Error ? error.message : "Unable to submit your license for review");
    } finally {
      setSaving(false);
    }
  }

  async function uploadPicture(picture: File) {
    const headers = authorizationHeaders();
    if (!headers) {
      router.replace("/login");
      return;
    }

    setUploading(true);
    setMessage("");
    try {
      const response = await fetch(`${API_URL}/me/profile-picture`, {
        method: "POST",
        headers: { ...headers, "Content-Type": picture.type },
        body: picture,
      });
      const result = (await response.json()) as ApiResponse;
      if (!response.ok || !result.success || !result.data?.user) {
        throw new Error(result.message ?? "Unable to upload your profile picture");
      }
      setUser(result.data.user);
      if (result.data.accessToken) {
        sessionStorage.setItem("drivenow_access_token", result.data.accessToken);
      }
      setSelectedPicture(null);
      setMessage("Your profile picture has been updated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to upload your profile picture");
    } finally {
      setUploading(false);
    }
  }

  function choosePicture(event: ChangeEvent<HTMLInputElement>) {
    const picture = event.target.files?.[0] ?? null;
    setMessage("");
    if (picture && picture.size > 5 * 1024 * 1024) {
      setSelectedPicture(null);
      setMessage("Choose an image smaller than 5 MB.");
      event.target.value = "";
      return;
    }
    if (picture && !["image/jpeg", "image/png", "image/webp"].includes(picture.type)) {
      setSelectedPicture(null);
      setMessage("Choose a JPEG, PNG, or WebP image.");
      event.target.value = "";
      return;
    }
    setSelectedPicture(picture);
    if (picture) void uploadPicture(picture);
  }

  const licenseIsComplete =
    Boolean(licenseNumber.trim()) &&
    Boolean(licenseExpiryDate) &&
    Boolean(user?.licenseFrontUrl) &&
    Boolean(user?.licenseBackUrl) &&
    licenseExpiryDate > new Date().toISOString().slice(0, 10);

  if (loading) {
    return <main className="min-h-screen bg-[#f4f1eb] p-8 text-center text-sm text-[#68756f]">Loading your profile…</main>;
  }

  return (
    <main className="min-h-screen bg-[#f4f1eb] px-4 py-5 pb-24 text-[#18211f] sm:px-10 sm:py-12 lg:pb-12">
      <MobileDrawer isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <MobileMenuButton onClick={() => setMobileMenuOpen(true)} />
            <Link href="/dashboard" className="text-sm font-bold text-[#245c4c]">← Back to dashboard</Link>
          </div>
        </div>
        <section className="mt-5 overflow-hidden rounded-[1.5rem] bg-[#fffdf9] shadow-xl shadow-[#123b35]/10 sm:mt-7 sm:rounded-[2rem]">
          <div className="bg-[#123b35] px-5 py-7 text-[#f4f1eb] sm:px-10 sm:py-10">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#d9a441]">Your account</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-[-0.05em] sm:mt-4 sm:text-5xl sm:tracking-[-0.06em]">Edit your profile.</h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#b8ccc5] sm:mt-4">Update your name and profile picture. Your contact details stay protected by account verification.</p>
          </div>

          {user ? (
            <div className="grid gap-8 p-5 sm:gap-10 sm:p-10 md:grid-cols-[200px_1fr]">
              <section>
                <h2 className="text-sm font-bold text-[#123b35]">Profile picture</h2>
                <div className="mt-4 flex h-32 w-32 items-center justify-center overflow-hidden rounded-full bg-[#d9a441] text-3xl font-bold text-[#123b35]">
                  {(previewUrl || user.avatarUrl) ? (
                    <Image
                      src={previewUrl || getAvatarSource(user.avatarUrl)}
                      alt={`${user.fullName}'s profile`}
                      width={128}
                      height={128}
                      unoptimized
                      className="h-full w-full object-cover"
                    />
                  ) : user.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("")}
                </div>
                <label className="mt-5 block cursor-pointer rounded-xl border border-[#d6dcd5] px-4 py-3 text-center text-sm font-bold text-[#245c4c] transition hover:bg-[#f4f1eb]">
                  {uploading ? "Uploading picture…" : "Choose and upload picture"}
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePicture} disabled={uploading} className="sr-only" />
                </label>
                <p className="mt-2 text-xs leading-5 text-[#87928c]">JPEG, PNG, or WebP. Maximum 5 MB.</p>
                {uploading && <p role="status" className="mt-3 text-xs font-semibold text-[#245c4c]">Saving your picture to Cloudinary…</p>}
              </section>

              <form onSubmit={saveProfile} className="space-y-5">
                <label className="block text-sm font-semibold text-[#123b35]">Full name
                  <input value={fullName} onChange={(event) => setFullName(event.target.value)} required minLength={2} maxLength={120} className="field mt-2" />
                </label>
                <label className="block text-sm font-semibold text-[#123b35]">Email address
                  <input value={user.email} readOnly className="field mt-2 cursor-not-allowed bg-[#f4f1eb] text-[#68756f]" />
                  <span className="mt-2 block text-xs font-normal text-[#87928c]">Email changes will be available with verification.</span>
                </label>
                <label className="block text-sm font-semibold text-[#123b35]">Phone number
                  <input value={user.phone} readOnly className="field mt-2 cursor-not-allowed bg-[#f4f1eb] text-[#68756f]" />
                  <span className="mt-2 block text-xs font-normal text-[#87928c]">Phone changes will be available with verification.</span>
                </label>

                {/* Driver's License Section */}
                <div className="mt-6 rounded-2xl border border-[#e2ded5] bg-[#fdfbf7] p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-[#123b35]">Driver&apos;s License &amp; Verification</h3>
                      <p className="mt-0.5 text-xs text-[#87928c]">Required to rent vehicles or drive on the platform</p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        user.licenseReviewStatus === "verified" || user.licenseVerified
                          ? "bg-[#ecfdf3] text-[#027a48]"
                          : user.licenseReviewStatus === "pending"
                          ? "bg-[#fff3d6] text-[#b4801e]"
                          : user.licenseReviewStatus === "rejected"
                          ? "bg-[#fef3f2] text-[#b42318]"
                          : "bg-[#f4f1eb] text-[#68756f]"
                      }`}
                    >
                      {user.licenseReviewStatus === "verified" || user.licenseVerified
                        ? "Manually reviewed"
                        : user.licenseReviewStatus === "pending"
                        ? "Pending admin review"
                        : user.licenseReviewStatus === "rejected"
                        ? "Changes requested"
                        : "Not submitted"}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-[#68756f]">
                    Admin review checks the submitted details and images; it does not confirm authenticity with the licensing authority.
                  </p>

                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <label className="block text-xs font-semibold text-[#123b35]">
                      License number
                      <input
                        value={licenseNumber}
                        onChange={(e) => setLicenseNumber(e.target.value)}
                        placeholder="e.g. DL-987654321"
                        maxLength={50}
                        className="field mt-1.5"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-[#123b35]">
                      Expiration date
                      <input
                        type="date"
                        value={licenseExpiryDate}
                        onChange={(e) => setLicenseExpiryDate(e.target.value)}
                        className="field mt-1.5"
                      />
                    </label>
                  </div>

                  {/* License Front & Back Photo Uploads */}
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#d6dcd5] bg-white p-3.5">
                      <p className="text-xs font-bold text-[#123b35]">License (Front)</p>
                      {user.licenseFrontUrl ? (
                        <div className="mt-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={user.licenseFrontUrl}
                            alt="Driver License Front"
                            className="h-28 w-full rounded-lg object-cover"
                          />
                        </div>
                      ) : (
                        <div className="mt-2 flex h-28 items-center justify-center rounded-lg bg-[#f4f1eb] text-xs text-[#87928c]">
                          No photo uploaded
                        </div>
                      )}
                      <label className="mt-3 block cursor-pointer rounded-lg border border-[#d6dcd5] py-2 text-center text-xs font-bold text-[#245c4c] transition hover:bg-[#e9eee7]">
                        {uploadingLicenseSide === "front" ? "Uploading…" : "Upload Front Photo"}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={uploadingLicenseSide !== null}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void uploadLicensePhoto(file, "front");
                          }}
                          className="sr-only"
                        />
                      </label>
                    </div>

                    <div className="rounded-xl border border-[#d6dcd5] bg-white p-3.5">
                      <p className="text-xs font-bold text-[#123b35]">License (Back)</p>
                      {user.licenseBackUrl ? (
                        <div className="mt-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={user.licenseBackUrl}
                            alt="Driver License Back"
                            className="h-28 w-full rounded-lg object-cover"
                          />
                        </div>
                      ) : (
                        <div className="mt-2 flex h-28 items-center justify-center rounded-lg bg-[#f4f1eb] text-xs text-[#87928c]">
                          No photo uploaded
                        </div>
                      )}
                      <label className="mt-3 block cursor-pointer rounded-lg border border-[#d6dcd5] py-2 text-center text-xs font-bold text-[#245c4c] transition hover:bg-[#e9eee7]">
                        {uploadingLicenseSide === "back" ? "Uploading…" : "Upload Back Photo"}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={uploadingLicenseSide !== null}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void uploadLicensePhoto(file, "back");
                          }}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  </div>

                  {licenseMessage && (
                    <p className="mt-3 text-xs font-semibold text-[#245c4c]">{licenseMessage}</p>
                  )}
                  {user.licenseReviewStatus === "rejected" && user.licenseReviewNote && (
                    <p className="mt-3 rounded-xl bg-[#fef3f2] px-3 py-2 text-xs leading-5 text-[#b42318]">
                      Admin feedback: {user.licenseReviewNote}
                    </p>
                  )}
                  {user.licenseReviewStatus === "verified" && user.licenseReviewedAt && (
                    <p className="mt-3 text-xs text-[#68756f]">
                      Manually reviewed on {new Date(user.licenseReviewedAt).toLocaleDateString()}.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => void submitLicenseForReview()}
                    disabled={
                      saving ||
                      uploadingLicenseSide !== null ||
                      !licenseIsComplete ||
                      user.licenseReviewStatus === "pending" ||
                      (user.licenseReviewStatus === "verified" && user.licenseVerified)
                    }
                    className="mt-4 rounded-xl bg-[#123b35] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#245c4c] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {user.licenseReviewStatus === "pending"
                      ? "Submitted for review"
                      : user.licenseReviewStatus === "verified" && user.licenseVerified
                      ? "Manually reviewed"
                      : "Submit license for review"}
                  </button>
                  {!licenseIsComplete && user.licenseReviewStatus !== "pending" && (
                    <p className="mt-2 text-xs text-[#87928c]">
                      Save your license number and future expiry date, then upload clear photos of both sides before submitting.
                    </p>
                  )}
                </div>

                {message && <p role="status" className="rounded-xl bg-[#edf4ef] p-4 text-sm leading-6 text-[#245c4c]">{message}</p>}
                <button disabled={saving} className="w-full rounded-xl bg-[#123b35] px-6 py-4 text-sm font-bold text-white transition hover:bg-[#1d5148] disabled:opacity-60 sm:w-auto">{saving ? "Saving…" : "Save changes"}</button>
              </form>
            </div>
          ) : (
            <p role="alert" className="p-8 text-sm text-[#943d22]">{message || "Unable to load your profile."}</p>
          )}
        </section>
      </div>
      <MobileNav />
    </main>
  );
}