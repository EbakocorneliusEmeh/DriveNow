"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import MobileNav, { MobileDrawer, MobileMenuButton } from "@/components/MobileNav";
import ChatReports from "./ChatReports";

const API_URL = `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api"}/admin`;

type User = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: "customer" | "dealer" | "admin";
  emailVerified: boolean;
  phoneVerified: boolean;
  createdAt: string;
};

type DealerApplication = {
  id: string;
  businessName: string;
  businessEmail: string;
  businessPhone: string;
  businessAddress: string;
  description: string;
  logoUrl: string | null;
  documentUrls: string[];
  approvalStatus: "pending" | "approved" | "rejected";
  applicantName: string;
  applicantEmail: string;
  updatedAt?: string;
};

type DriverLicenseReview = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  licenseNumber: string | null;
  licenseExpiryDate: string | null;
  licenseFrontUrl: string | null;
  licenseBackUrl: string | null;
  submittedAt: string;
};

type AdminDashboardData = {
  stats: {
    totalUsers: number;
    dealerApplications: number;
    pendingDealerApplications: number;
    pendingLicenseReviews: number;
  };
  applications: DealerApplication[];
  users: User[];
  driverLicenseReviews: DriverLicenseReview[];
};

type ApiResponse = {
  success: boolean;
  message?: string;
  data?: AdminDashboardData;
};

type ActiveTab = "overview" | "dealers" | "licenses" | "chats" | "users";

export default function AdminPage() {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [activeTab, setActiveTab] = useState<ActiveTab>("overview");
  const [lastRefreshed, setLastRefreshed] = useState<string>("");
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Dealer applications filters
  const [dealerSearch, setDealerSearch] = useState("");
  const [dealerStatusFilter, setDealerStatusFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [processingDealerId, setProcessingDealerId] = useState<string | null>(null);
  const [processingLicenseId, setProcessingLicenseId] = useState<string | null>(null);
  const [licenseReviewMessage, setLicenseReviewMessage] = useState("");
  const [licenseRejectionReasons, setLicenseRejectionReasons] = useState<Record<string, string>>({});

  // User directory filters
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<"all" | "customer" | "dealer" | "admin">("all");
  const [userVerifiedFilter, setUserVerifiedFilter] = useState<"all" | "verified" | "unverified">("all");

  // Document preview lightbox modal
  const [previewDocUrl, setPreviewDocUrl] = useState<{ url: string; title: string } | null>(null);

  // Rejection modal
  const [rejectModalTarget, setRejectModalTarget] = useState<DealerApplication | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  async function fetchDashboardData(showRefreshAnimation = false) {
    try {
      if (showRefreshAnimation) setIsRefreshing(true);
      const token = sessionStorage.getItem("drivenow_access_token");
      if (!token) {
        setMessage("You are not authorized to view the admin console. Please sign in with an admin account.");
        setLoading(false);
        setIsRefreshing(false);
        return;
      }

      const response = await fetch(`${API_URL}/dashboard`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const result = (await response.json()) as ApiResponse;
      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Failed to fetch dashboard data.");
      }

      if (result.data) {
        setData(result.data);
        setMessage("");
        const now = new Date();
        setLastRefreshed(
          now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
        );
      } else {
        setMessage("No dashboard records found.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "An unexpected error occurred.");
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }

  useEffect(() => {
    void fetchDashboardData();
  }, []);

  async function handleReviewApplication(applicationId: string, decision: "approved" | "rejected") {
    try {
      setProcessingDealerId(applicationId);
      const token = sessionStorage.getItem("drivenow_access_token");
      const response = await fetch(`${API_URL}/dealer-applications/${applicationId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ decision }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message ?? `Failed to ${decision} application.`);
      }

      await fetchDashboardData();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Unable to complete application review.");
    } finally {
      setProcessingDealerId(null);
      setRejectModalTarget(null);
    }
  }

  async function handleReviewDriverLicense(
    userId: string,
    decision: "approved" | "rejected",
  ) {
    try {
      setProcessingLicenseId(userId);
      setLicenseReviewMessage("");
      const token = sessionStorage.getItem("drivenow_access_token");
      const reason = licenseRejectionReasons[userId]?.trim() ?? "";
      const response = await fetch(`${API_URL}/driver-licenses/${userId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(decision === "rejected" ? { decision, reason } : { decision }),
      });
      const result = (await response.json()) as { success: boolean; message?: string };
      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Unable to complete license review.");
      }
      setLicenseRejectionReasons((current) => {
        const next = { ...current };
        delete next[userId];
        return next;
      });
      await fetchDashboardData();
    } catch (error) {
      setLicenseReviewMessage(error instanceof Error ? error.message : "Unable to complete license review.");
    } finally {
      setProcessingLicenseId(null);
    }
  }

  // Filtered Dealer Applications
  const filteredApplications = useMemo(() => {
    if (!data?.applications) return [];
    return data.applications.filter((app) => {
      const matchesStatus = dealerStatusFilter === "all" || app.approvalStatus === dealerStatusFilter;
      const q = dealerSearch.toLowerCase().trim();
      const matchesSearch =
        !q ||
        app.businessName.toLowerCase().includes(q) ||
        app.applicantName.toLowerCase().includes(q) ||
        app.businessEmail.toLowerCase().includes(q) ||
        app.businessPhone.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [data?.applications, dealerStatusFilter, dealerSearch]);

  // Filtered Users
  const filteredUsers = useMemo(() => {
    if (!data?.users) return [];
    return data.users.filter((user) => {
      const matchesRole = userRoleFilter === "all" || user.role === userRoleFilter;
      const isVerified = user.emailVerified && user.phoneVerified;
      const matchesVerification =
        userVerifiedFilter === "all" ||
        (userVerifiedFilter === "verified" && isVerified) ||
        (userVerifiedFilter === "unverified" && !isVerified);
      const q = userSearch.toLowerCase().trim();
      const matchesSearch =
        !q ||
        user.fullName.toLowerCase().includes(q) ||
        user.email.toLowerCase().includes(q) ||
        user.phone.toLowerCase().includes(q);
      return matchesRole && matchesVerification && matchesSearch;
    });
  }, [data?.users, userRoleFilter, userVerifiedFilter, userSearch]);

  // Count metrics by role
  const roleCounts = useMemo(() => {
    if (!data?.users) return { customers: 0, dealers: 0, admins: 0 };
    return data.users.reduce(
      (acc, u) => {
        if (u.role === "customer") acc.customers++;
        else if (u.role === "dealer") acc.dealers++;
        else if (u.role === "admin") acc.admins++;
        return acc;
      },
      { customers: 0, dealers: 0, admins: 0 }
    );
  }, [data?.users]);

  // Count applications by status
  const appStatusCounts = useMemo(() => {
    if (!data?.applications) return { pending: 0, approved: 0, rejected: 0 };
    return data.applications.reduce(
      (acc, app) => {
        if (app.approvalStatus === "pending") acc.pending++;
        else if (app.approvalStatus === "approved") acc.approved++;
        else if (app.approvalStatus === "rejected") acc.rejected++;
        return acc;
      },
      { pending: 0, approved: 0, rejected: 0 }
    );
  }, [data?.applications]);

  function formatDate(val?: string) {
    if (!val) return "—";
    try {
      return new Date(val).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch {
      return val;
    }
  }

  return (
    <main className="min-h-screen bg-[#f4f1eb] pb-24 text-[#18211f] lg:pb-20">
      <MobileDrawer isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
      {/* Top Header Bar */}
      <header className="sticky top-0 z-40 border-b border-[#e2ded5] bg-[#fffdf9]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-4">
            <MobileMenuButton onClick={() => setMobileMenuOpen(true)} />
            <Link href="/" className="shrink-0 text-xl font-black tracking-[-0.05em] text-[#123b35] sm:text-2xl">
              Drive<span className="text-[#d9a441]">Now</span>
            </Link>
            <div className="hidden h-5 w-px bg-[#d6dcd5] sm:block" />
            <span className="hidden items-center gap-1.5 rounded-full bg-[#123b35]/10 px-3 py-1 text-xs font-bold text-[#123b35] sm:inline-flex">
              <span className="h-2 w-2 rounded-full bg-[#245c4c] animate-pulse" />
              Admin Console
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {lastRefreshed && (
              <span className="hidden text-xs text-[#87928c] sm:inline">
                Synced at {lastRefreshed}
              </span>
            )}
            <button
              type="button"
              onClick={() => void fetchDashboardData(true)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#d6dcd5] bg-[#fffdf9] px-3 py-2 text-xs font-semibold text-[#123b35] transition hover:bg-[#e9eee7] disabled:opacity-60 sm:gap-2 sm:px-3.5"
            >
              <svg
                className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <Link
              href="/dashboard"
              className="rounded-xl bg-[#123b35] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#245c4c] sm:px-4"
            >
              <span className="sm:hidden">Exit →</span>
              <span className="hidden sm:inline">Exit to Dashboard →</span>
            </Link>
          </div>
        </div>

        {/* Tab Navigation Strip */}
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <nav className="flex space-x-1 overflow-x-auto border-t border-[#f0ece3] py-2.5">
            <button
              type="button"
              onClick={() => setActiveTab("overview")}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:px-4 sm:text-sm ${
                activeTab === "overview"
                  ? "bg-[#123b35] text-white shadow-xs"
                  : "text-[#68756f] hover:bg-[#e9eee7] hover:text-[#123b35]"
              }`}
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
              </svg>
              Overview
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("dealers")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                activeTab === "dealers"
                  ? "bg-[#123b35] text-white shadow-xs"
                  : "text-[#68756f] hover:bg-[#e9eee7] hover:text-[#123b35]"
              }`}
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
              Dealer Applications
              {appStatusCounts.pending > 0 && (
                <span className="rounded-full bg-[#d9a441] px-2 py-0.5 text-xs font-bold text-[#123b35]">
                  {appStatusCounts.pending}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("chats")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                activeTab === "chats"
                  ? "bg-[#123b35] text-white shadow-xs"
                  : "text-[#68756f] hover:bg-[#e9eee7] hover:text-[#123b35]"
              }`}
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              Chat Safety & Reports
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("licenses")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                activeTab === "licenses"
                  ? "bg-[#123b35] text-white shadow-xs"
                  : "text-[#68756f] hover:bg-[#e9eee7] hover:text-[#123b35]"
              }`}
            >
              Driver License Reviews
              {data?.stats.pendingLicenseReviews ? (
                <span className="rounded-full bg-[#d9a441] px-2 py-0.5 text-xs font-bold text-[#123b35]">
                  {data.stats.pendingLicenseReviews}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("users")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                activeTab === "users"
                  ? "bg-[#123b35] text-white shadow-xs"
                  : "text-[#68756f] hover:bg-[#e9eee7] hover:text-[#123b35]"
              }`}
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
              User Directory
              {data?.stats.totalUsers ? (
                <span className="rounded-full bg-[#e9eee7] px-2 py-0.5 text-xs font-semibold text-[#123b35]">
                  {data.stats.totalUsers}
                </span>
              ) : null}
            </button>
          </nav>
        </div>
      </header>

      {/* Main Container */}
      <div className="mx-auto mt-8 max-w-7xl px-6">
        {loading ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-[#e2ded5] bg-[#fffdf9] p-16 text-center shadow-xs">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#123b35] border-t-transparent" />
            <p className="mt-4 text-sm font-semibold text-[#123b35]">Loading administration console…</p>
            <p className="mt-1 text-xs text-[#87928c]">Fetching applications, users, and safety reports</p>
          </div>
        ) : message ? (
          <div className="rounded-3xl border border-red-200 bg-red-50 p-8 text-center text-red-800">
            <p className="font-bold">{message}</p>
          </div>
        ) : data ? (
          <>
            {/* TAB 1: OVERVIEW */}
            {activeTab === "overview" && (
              <div className="space-y-8">
                {/* Executive Header Banner */}
                <div className="flex flex-col gap-6 rounded-3xl bg-[#123b35] p-8 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#d9a441]">
                      Platform Operations
                    </span>
                    <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Executive Overview</h1>
                    <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#c6d7d2]">
                      Monitor dealership onboarding pipeline, manage platform membership, and supervise customer interactions.
                    </p>
                  </div>
                  {appStatusCounts.pending > 0 && (
                    <div className="rounded-2xl bg-white/10 p-5 backdrop-blur-xs">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#d9a441]">Action Required</p>
                      <p className="mt-1 text-xl font-bold">
                        {appStatusCounts.pending} Pending {appStatusCounts.pending === 1 ? "Dealer" : "Dealers"}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setDealerStatusFilter("pending");
                          setActiveTab("dealers");
                        }}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#d9a441] px-4 py-2 text-xs font-bold text-[#123b35] transition hover:bg-[#e7b95b]"
                      >
                        Review Applications →
                      </button>
                    </div>
                  )}
                </div>

                {/* KPI Metrics Grid */}
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-3xl border border-[#e2ded5] bg-[#fffdf9] p-6 shadow-xs">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#87928c]">Total Users</p>
                      <span className="rounded-full bg-[#e9eee7] p-2 text-[#123b35]">
                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                      </span>
                    </div>
                    <p className="mt-3 text-3xl font-extrabold text-[#123b35]">{data.stats.totalUsers}</p>
                    <p className="mt-2 text-xs text-[#68756f]">
                      {roleCounts.customers} customers · {roleCounts.dealers} dealers · {roleCounts.admins} admins
                    </p>
                  </div>

                  <div className="rounded-3xl border border-[#e2ded5] bg-[#fffdf9] p-6 shadow-xs">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#87928c]">Dealer Profiles</p>
                      <span className="rounded-full bg-[#fcf5e7] p-2 text-[#b4801e]">
                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                        </svg>
                      </span>
                    </div>
                    <p className="mt-3 text-3xl font-extrabold text-[#123b35]">{data.stats.dealerApplications}</p>
                    <p className="mt-2 text-xs text-[#68756f]">
                      {appStatusCounts.approved} approved · {appStatusCounts.rejected} rejected
                    </p>
                  </div>

                  <div className="rounded-3xl border border-[#e2ded5] bg-[#fffdf9] p-6 shadow-xs">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#87928c]">Pending Approvals</p>
                      <span className={`rounded-full p-2 ${appStatusCounts.pending > 0 ? "bg-[#fff3d6] text-[#b4801e]" : "bg-[#ecfdf3] text-[#027a48]"}`}>
                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </span>
                    </div>
                    <p className="mt-3 text-3xl font-extrabold text-[#123b35]">{data.stats.pendingDealerApplications}</p>
                    <p className="mt-2 text-xs text-[#68756f]">
                      {appStatusCounts.pending > 0 ? "Requires document inspection" : "All applications reviewed"}
                    </p>
                  </div>

                  <div className="rounded-3xl border border-[#e2ded5] bg-[#fffdf9] p-6 shadow-xs">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#87928c]">Security & Trust</p>
                      <span className="rounded-full bg-[#f4ebff] p-2 text-[#6941c6]">
                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                        </svg>
                      </span>
                    </div>
                    <p className="mt-3 text-3xl font-extrabold text-[#123b35]">Active</p>
                    <p className="mt-2 text-xs text-[#68756f]">Socket chat audit logging enabled</p>
                  </div>
                </div>

                {/* Recent Applications Quick Preview */}
                <div className="rounded-3xl border border-[#e2ded5] bg-[#fffdf9] p-6 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-lg font-bold text-[#123b35]">Recent Dealer Applications</h2>
                      <p className="text-xs text-[#68756f]">Latest registered businesses requesting marketplace access</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("dealers")}
                      className="text-xs font-bold text-[#245c4c] underline"
                    >
                      View all ({data.applications.length}) →
                    </button>
                  </div>

                  <div className="mt-5 divide-y divide-[#e9e5dc]">
                    {data.applications.slice(0, 4).map((app) => (
                      <div key={app.id} className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#e9eee7] font-bold text-[#123b35]">
                            {app.businessName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-bold text-[#123b35]">{app.businessName}</p>
                            <p className="text-xs text-[#68756f]">
                              {app.applicantName} ({app.applicantEmail})
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                              app.approvalStatus === "pending"
                                ? "bg-[#fff3d6] text-[#b4801e]"
                                : app.approvalStatus === "approved"
                                ? "bg-[#ecfdf3] text-[#027a48]"
                                : "bg-[#fef3f2] text-[#b42318]"
                            }`}
                          >
                            {app.approvalStatus}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab("dealers");
                              setDealerSearch(app.businessName);
                            }}
                            className="rounded-xl border border-[#d6dcd5] bg-white px-3 py-1.5 text-xs font-semibold text-[#123b35] hover:bg-[#e9eee7]"
                          >
                            Inspect
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: DEALER APPLICATIONS */}
            {activeTab === "dealers" && (
              <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h1 className="text-2xl font-bold text-[#123b35]">Dealer Onboarding</h1>
                    <p className="text-xs text-[#68756f]">Review business credentials and verify commercial documents</p>
                  </div>

                  {/* Filter Status Tabs */}
                  <div className="flex flex-wrap items-center gap-2">
                    {(["all", "pending", "approved", "rejected"] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setDealerStatusFilter(status)}
                        className={`rounded-full px-4 py-2 text-xs font-semibold capitalize transition ${
                          dealerStatusFilter === status
                            ? "bg-[#123b35] text-white"
                            : "border border-[#d6dcd5] bg-[#fffdf9] text-[#68756f] hover:bg-[#e9eee7]"
                        }`}
                      >
                        {status}
                        <span className="ml-1.5 opacity-70">
                          (
                          {status === "all"
                            ? data.applications.length
                            : appStatusCounts[status]}
                          )
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Search Bar */}
                <div className="relative">
                  <input
                    type="text"
                    value={dealerSearch}
                    onChange={(e) => setDealerSearch(e.target.value)}
                    placeholder="Search by business name, applicant, email, or phone…"
                    className="w-full rounded-2xl border border-[#d6dcd5] bg-[#fffdf9] px-4 py-3 pl-11 text-sm text-[#18211f] focus:border-[#245c4c] focus:outline-none focus:ring-2 focus:ring-[#245c4c]/20"
                  />
                  <svg
                    className="absolute left-4 top-3.5 h-4 w-4 text-[#87928c]"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>

                {/* Applications Table / Cards */}
                {filteredApplications.length === 0 ? (
                  <div className="rounded-3xl border border-dashed border-[#d6dcd5] bg-[#fffdf9] p-12 text-center">
                    <p className="text-base font-bold text-[#123b35]">No dealer applications found</p>
                    <p className="mt-1 text-xs text-[#68756f]">Try adjusting your search criteria or status filter.</p>
                  </div>
                ) : (
                  <div className="grid gap-5">
                    {filteredApplications.map((app) => (
                      <div
                        key={app.id}
                        className="overflow-hidden rounded-3xl border border-[#e2ded5] bg-[#fffdf9] p-6 shadow-xs transition hover:border-[#245c4c]/40"
                      >
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                          <div className="flex items-start gap-4">
                            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#e9eee7] text-xl font-bold text-[#123b35]">
                              {app.logoUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={app.logoUrl} alt="" className="h-full w-full rounded-2xl object-cover" />
                              ) : (
                                app.businessName.charAt(0).toUpperCase()
                              )}
                            </div>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-lg font-bold text-[#123b35]">{app.businessName}</h3>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                                    app.approvalStatus === "pending"
                                      ? "bg-[#fff3d6] text-[#b4801e]"
                                      : app.approvalStatus === "approved"
                                      ? "bg-[#ecfdf3] text-[#027a48]"
                                      : "bg-[#fef3f2] text-[#b42318]"
                                  }`}
                                >
                                  {app.approvalStatus}
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-[#68756f]">
                                Applicant: <span className="font-semibold text-[#123b35]">{app.applicantName}</span> ({app.applicantEmail})
                              </p>
                              <p className="mt-1 text-xs text-[#68756f]">
                                📍 {app.businessAddress || "No address provided"} · 📞 {app.businessPhone} · ✉️ {app.businessEmail}
                              </p>
                              {app.description && (
                                <p className="mt-3 max-w-2xl text-xs leading-relaxed text-[#495450] bg-[#f4f1eb] p-3 rounded-xl">
                                  {app.description}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex shrink-0 items-center gap-2 self-end lg:self-start">
                            {app.approvalStatus === "pending" ? (
                              <>
                                <button
                                  type="button"
                                  disabled={processingDealerId === app.id}
                                  onClick={() => void handleReviewApplication(app.id, "approved")}
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#123b35] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#245c4c] disabled:opacity-60"
                                >
                                  {processingDealerId === app.id ? "Processing…" : "✓ Approve"}
                                </button>
                                <button
                                  type="button"
                                  disabled={processingDealerId === app.id}
                                  onClick={() => setRejectModalTarget(app)}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-[#b42318] transition hover:bg-red-100 disabled:opacity-60"
                                >
                                  ✕ Reject
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                disabled={processingDealerId === app.id}
                                onClick={() => void handleReviewApplication(app.id, app.approvalStatus === "approved" ? "rejected" : "approved")}
                                className="rounded-xl border border-[#d6dcd5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#68756f] transition hover:bg-[#e9eee7]"
                              >
                                {app.approvalStatus === "approved" ? "Revoke Approval" : "Re-approve"}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Documents Section */}
                        <div className="mt-5 border-t border-[#e9e5dc] pt-4">
                          <p className="text-xs font-bold uppercase tracking-wider text-[#87928c]">
                            Submitted Verification Documents ({app.documentUrls?.length ?? 0})
                          </p>
                          {app.documentUrls && app.documentUrls.length > 0 ? (
                            <div className="mt-3 flex flex-wrap gap-2.5">
                              {app.documentUrls.map((url, i) => (
                                <button
                                  key={`${url}-${i}`}
                                  type="button"
                                  onClick={() => setPreviewDocUrl({ url, title: `${app.businessName} - Document #${i + 1}` })}
                                  className="inline-flex items-center gap-2 rounded-xl border border-[#d6dcd5] bg-white px-3.5 py-2 text-xs font-medium text-[#123b35] shadow-2xs transition hover:border-[#245c4c] hover:bg-[#e9eee7]"
                                >
                                  <svg className="h-4 w-4 text-[#245c4c]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                  </svg>
                                  Inspect Document {i + 1}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <p className="mt-2 text-xs italic text-[#87928c]">No documents attached to this application.</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* DRIVER LICENSE REVIEW */}
            {activeTab === "licenses" && (
              <div className="space-y-6">
                <div>
                  <h1 className="text-2xl font-bold text-[#123b35]">Driver License Reviews</h1>
                  <p className="mt-1 text-sm text-[#68756f]">
                    Inspect submitted details and both sides of each license. This is a manual document review, not confirmation from the issuing authority.
                  </p>
                </div>

                {licenseReviewMessage && (
                  <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                    {licenseReviewMessage}
                  </p>
                )}

                {data.driverLicenseReviews.length === 0 ? (
                  <div className="rounded-3xl border border-[#e2ded5] bg-[#fffdf9] p-12 text-center">
                    <h2 className="font-bold text-[#123b35]">No licenses waiting for review</h2>
                    <p className="mt-2 text-sm text-[#68756f]">New submissions will appear here.</p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {data.driverLicenseReviews.map((submission) => {
                      const reason = licenseRejectionReasons[submission.id] ?? "";
                      const expired = Boolean(
                        submission.licenseExpiryDate &&
                        submission.licenseExpiryDate <= new Date().toISOString().slice(0, 10),
                      );
                      return (
                        <article key={submission.id} className="rounded-3xl border border-[#e2ded5] bg-[#fffdf9] p-6 shadow-xs">
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div>
                              <h2 className="text-lg font-bold text-[#123b35]">{submission.fullName}</h2>
                              <p className="mt-1 text-sm text-[#68756f]">{submission.email} · {submission.phone}</p>
                              <dl className="mt-4 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
                                <div>
                                  <dt className="text-xs font-semibold uppercase tracking-wide text-[#87928c]">License number</dt>
                                  <dd className="mt-1 font-medium text-[#18211f]">{submission.licenseNumber || "Not provided"}</dd>
                                </div>
                                <div>
                                  <dt className="text-xs font-semibold uppercase tracking-wide text-[#87928c]">Expires</dt>
                                  <dd className={`mt-1 font-medium ${expired ? "text-[#b42318]" : "text-[#18211f]"}`}>
                                    {submission.licenseExpiryDate || "Not provided"}{expired ? " · Expired" : ""}
                                  </dd>
                                </div>
                                <div>
                                  <dt className="text-xs font-semibold uppercase tracking-wide text-[#87928c]">Submitted</dt>
                                  <dd className="mt-1 font-medium text-[#18211f]">{formatDate(submission.submittedAt)}</dd>
                                </div>
                              </dl>
                            </div>
                            <span className="w-fit rounded-full bg-[#fff3d6] px-3 py-1 text-xs font-bold text-[#b4801e]">Pending review</span>
                          </div>

                          <div className="mt-5 grid gap-4 sm:grid-cols-2">
                            {([
                              ["front", submission.licenseFrontUrl],
                              ["back", submission.licenseBackUrl],
                            ] as const).map(([side, url]) => (
                              <div key={side}>
                                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#68756f]">License {side}</p>
                                {url ? (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewDocUrl({ url, title: `${submission.fullName} - License ${side}` })}
                                    className="block w-full overflow-hidden rounded-xl border border-[#d6dcd5] bg-[#f4f1eb] text-left"
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={url} alt={`${submission.fullName}'s license ${side}`} className="h-56 w-full object-contain" />
                                    <span className="block border-t border-[#d6dcd5] px-3 py-2 text-xs font-semibold text-[#245c4c]">Open full-size image</span>
                                  </button>
                                ) : (
                                  <div className="flex h-56 items-center justify-center rounded-xl bg-[#f4f1eb] text-sm text-[#87928c]">Image missing</div>
                                )}
                              </div>
                            ))}
                          </div>

                          <div className="mt-5 border-t border-[#e9e5dc] pt-5">
                            <p className="text-xs leading-5 text-[#68756f]">
                              Approve only after comparing the photo, entered details, and expiry date. An approval means manually reviewed by DriveNow; it does not prove the licence is genuine.
                            </p>
                            <label className="mt-4 block text-xs font-semibold text-[#123b35]">
                              Rejection reason (required to reject)
                              <textarea
                                value={reason}
                                onChange={(event) => setLicenseRejectionReasons((current) => ({ ...current, [submission.id]: event.target.value }))}
                                maxLength={500}
                                rows={2}
                                className="field mt-2 min-h-20"
                                placeholder="Explain what needs correction so the driver can resubmit."
                              />
                            </label>
                            <div className="mt-4 flex flex-wrap gap-3">
                              <button
                                type="button"
                                disabled={processingLicenseId === submission.id || expired}
                                onClick={() => void handleReviewDriverLicense(submission.id, "approved")}
                                className="rounded-xl bg-[#245c4c] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#123b35] disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {processingLicenseId === submission.id ? "Saving…" : "Approve manual review"}
                              </button>
                              <button
                                type="button"
                                disabled={processingLicenseId === submission.id || reason.trim().length < 10}
                                onClick={() => void handleReviewDriverLicense(submission.id, "rejected")}
                                className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-[#b42318] transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                Reject submission
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: CHAT SAFETY & REPORTS */}
            {activeTab === "chats" && (
              <div className="space-y-6">
                <div>
                  <h1 className="text-2xl font-bold text-[#123b35]">Chat Safety & Dispute Reports</h1>
                  <p className="text-xs text-[#68756f]">Review flagged user conversations to protect community standards</p>
                </div>
                <ChatReports />
              </div>
            )}

            {/* TAB 4: USER DIRECTORY */}
            {activeTab === "users" && (
              <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h1 className="text-2xl font-bold text-[#123b35]">User Directory</h1>
                    <p className="text-xs text-[#68756f]">
                      All registered members ({data.users.length} total)
                    </p>
                  </div>

                  {/* Role filter buttons */}
                  <div className="flex flex-wrap items-center gap-2">
                    {(["all", "customer", "dealer", "admin"] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setUserRoleFilter(r)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                          userRoleFilter === r
                            ? "bg-[#123b35] text-white"
                            : "border border-[#d6dcd5] bg-[#fffdf9] text-[#68756f] hover:bg-[#e9eee7]"
                        }`}
                      >
                        {r === "all" ? `All (${data.users.length})` : `${r}s (${roleCounts[r === "customer" ? "customers" : r === "dealer" ? "dealers" : "admins"]})`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Search & Verification Filter */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search users by name, email, or phone…"
                      className="w-full rounded-2xl border border-[#d6dcd5] bg-[#fffdf9] px-4 py-3 pl-11 text-sm text-[#18211f] focus:border-[#245c4c] focus:outline-none focus:ring-2 focus:ring-[#245c4c]/20"
                    />
                    <svg
                      className="absolute left-4 top-3.5 h-4 w-4 text-[#87928c]"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>

                  <select
                    value={userVerifiedFilter}
                    onChange={(e) => setUserVerifiedFilter(e.target.value as any)}
                    className="rounded-2xl border border-[#d6dcd5] bg-[#fffdf9] px-4 py-3 text-xs font-semibold text-[#123b35] focus:outline-none"
                  >
                    <option value="all">Verification: All</option>
                    <option value="verified">Fully Verified</option>
                    <option value="unverified">Unverified</option>
                  </select>
                </div>

                {/* Users Mobile Card List (< md) + Desktop Table (>= md) */}
                <div className="overflow-hidden rounded-3xl border border-[#e2ded5] bg-[#fffdf9] shadow-xs">
                  <div className="divide-y divide-[#e9e5dc] md:hidden">
                    {filteredUsers.length === 0 ? (
                      <p className="py-12 text-center text-xs text-[#87928c]">No users match your criteria.</p>
                    ) : (
                      filteredUsers.map((u) => {
                        const isVerified = u.emailVerified && u.phoneVerified;
                        return (
                          <div key={u.id} className="space-y-2.5 p-4">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2.5">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e9eee7] text-xs font-bold text-[#123b35]">
                                  {u.fullName.charAt(0).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-bold text-[#123b35]">{u.fullName}</p>
                                  <p className="truncate text-xs text-[#87928c]">{u.email}</p>
                                </div>
                              </div>
                              <span
                                className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                                  u.role === "admin"
                                    ? "bg-[#f4ebff] text-[#6941c6]"
                                    : u.role === "dealer"
                                    ? "bg-[#ecfdf3] text-[#027a48]"
                                    : "bg-[#eff8ff] text-[#175cd3]"
                                }`}
                              >
                                {u.role}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#68756f]">
                              <span>{u.phone}</span>
                              <div className="flex items-center gap-2">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                    isVerified ? "bg-[#ecfdf3] text-[#027a48]" : "bg-[#fff3d6] text-[#b4801e]"
                                  }`}
                                >
                                  {isVerified ? "Verified" : "Pending"}
                                </span>
                                <span className="text-[#87928c]">{formatDate(u.createdAt)}</span>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="hidden overflow-x-auto md:block">
                    <table className="min-w-full divide-y divide-[#e9e5dc] text-left text-sm">
                      <thead className="bg-[#f4f1eb] text-xs font-bold uppercase tracking-wider text-[#68756f]">
                        <tr>
                          <th className="px-6 py-4">User</th>
                          <th className="px-6 py-4">Contact</th>
                          <th className="px-6 py-4">Role</th>
                          <th className="px-6 py-4">Verification</th>
                          <th className="px-6 py-4">Joined Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#e9e5dc] bg-[#fffdf9]">
                        {filteredUsers.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-12 text-center text-xs text-[#87928c]">
                              No users match your criteria.
                            </td>
                          </tr>
                        ) : (
                          filteredUsers.map((u) => {
                            const isVerified = u.emailVerified && u.phoneVerified;
                            return (
                              <tr key={u.id} className="transition hover:bg-[#faf8f4]">
                                <td className="px-6 py-4">
                                  <div className="flex items-center gap-3">
                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e9eee7] text-xs font-bold text-[#123b35]">
                                      {u.fullName.charAt(0).toUpperCase()}
                                    </div>
                                    <span className="font-bold text-[#123b35]">{u.fullName}</span>
                                  </div>
                                </td>
                                <td className="px-6 py-4 text-xs">
                                  <div className="text-[#123b35] font-medium">{u.email}</div>
                                  <div className="text-[#87928c]">{u.phone}</div>
                                </td>
                                <td className="px-6 py-4">
                                  <span
                                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
                                      u.role === "admin"
                                        ? "bg-[#f4ebff] text-[#6941c6]"
                                        : u.role === "dealer"
                                        ? "bg-[#ecfdf3] text-[#027a48]"
                                        : "bg-[#eff8ff] text-[#175cd3]"
                                    }`}
                                  >
                                    {u.role}
                                  </span>
                                </td>
                                <td className="px-6 py-4">
                                  <span
                                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                                      isVerified ? "bg-[#ecfdf3] text-[#027a48]" : "bg-[#fff3d6] text-[#b4801e]"
                                    }`}
                                  >
                                    <span className={`h-1.5 w-1.5 rounded-full ${isVerified ? "bg-[#027a48]" : "bg-[#b4801e]"}`} />
                                    {isVerified ? "Verified" : "Pending"}
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-xs text-[#68756f]">
                                  {formatDate(u.createdAt)}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="border-t border-[#e9e5dc] px-6 py-3.5 text-xs text-[#87928c]">
                    Showing {filteredUsers.length} of {data.users.length} users
                  </div>
                </div>
              </div>
            )}
          </>
        ) : null}
      </div>

      {/* Document Preview Lightbox Modal */}
      {previewDocUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#e2ded5] bg-[#fffdf9] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e9e5dc] px-6 py-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#c28d27]">Document Inspection</p>
                <h3 className="font-bold text-[#123b35]">{previewDocUrl.title}</h3>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewDocUrl.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border border-[#d6dcd5] bg-white px-3 py-1.5 text-xs font-semibold text-[#123b35] hover:bg-[#e9eee7]"
                >
                  Open in New Tab ↗
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewDocUrl(null)}
                  className="rounded-xl p-2 text-[#68756f] hover:bg-[#e9eee7] hover:text-[#123b35]"
                >
                  ✕
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-[#e9eee7]/40 p-4 text-center">
              {previewDocUrl.url.match(/\.(jpeg|jpg|gif|png|webp)($|\?)/i) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewDocUrl.url}
                  alt={previewDocUrl.title}
                  className="mx-auto max-h-[70vh] rounded-xl object-contain shadow-sm"
                />
              ) : (
                <iframe
                  src={previewDocUrl.url}
                  title={previewDocUrl.title}
                  className="h-[70vh] w-full rounded-xl border border-[#d6dcd5] bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Rejection Feedback Modal */}
      {rejectModalTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-[#e2ded5] bg-[#fffdf9] p-6 shadow-xl">
            <span className="text-xs font-bold uppercase tracking-wider text-[#b42318]">Rejection Notice</span>
            <h3 className="mt-1 text-xl font-bold text-[#123b35]">
              Reject {rejectModalTarget.businessName}
            </h3>
            <p className="mt-2 text-xs text-[#68756f]">
              Are you sure you want to decline this dealer application? The applicant will be notified of this decision.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setRejectModalTarget(null)}
                className="rounded-xl border border-[#d6dcd5] px-4 py-2 text-xs font-semibold text-[#68756f] hover:bg-[#e9eee7]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleReviewApplication(rejectModalTarget.id, "rejected")}
                className="rounded-xl bg-[#b42318] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#912014]"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
      <MobileNav />
    </main>
  );
}
