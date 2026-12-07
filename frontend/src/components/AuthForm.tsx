"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import GoogleSignInButton from "./GoogleSignInButton";
import { setStoredTokens } from "@/lib/auth";

const API_URL = `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api"}/auth`;

type AuthMode = "register" | "login";
type ApiResponse = {
  success: boolean;
  message?: string;
  data?: {
    accessToken?: string;
    refreshToken?: string;
    needsPhone?: boolean;
    user?: {
      id: string;
      fullName: string;
      email: string;
      role: string;
    };
  };
};

export default function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [message, setMessage] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [googleToken, setGoogleToken] = useState("");
  const [googlePhone, setGooglePhone] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    const body = mode === "register" ? { fullName, email, phone, password } : { identifier, password };

    try {
      const response = await fetch(`${API_URL}/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = (await response.json()) as ApiResponse;
      if (!response.ok || !result.success) throw new Error(result.message ?? "Something went wrong");
      setMessage(result.message ?? (mode === "register" ? "Account created" : "Logged in"));
      if (result.data?.accessToken) {
        setAccessToken(result.data.accessToken);
        setStoredTokens(result.data.accessToken, result.data.refreshToken);
        router.push("/dashboard");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to connect to the backend");
    } finally {
      setLoading(false);
    }
  }

  async function signInWithGoogle(token: string, phone?: string) {
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch(`${API_URL}/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, ...(phone ? { phone } : {}) }),
      });
      const result = (await response.json()) as ApiResponse;
      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Unable to sign in with Google");
      }
      if (result.data?.needsPhone) {
        setGoogleToken(token);
        setMessage("Add a phone number to finish setting up your account.");
        return;
      }
      if (!result.data?.accessToken || !result.data.refreshToken) {
        throw new Error("Google sign-in did not return a complete session. Please try again.");
      }

      setStoredTokens(result.data.accessToken, result.data.refreshToken);
      router.push("/dashboard");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to sign in with Google");
    } finally {
      setLoading(false);
    }
  }

  async function completeGoogleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!googleToken) return;
    await signInWithGoogle(googleToken, googlePhone);
  }



  return (
    <main className="min-h-screen bg-[#f4f1eb] px-4 py-5 text-[#18211f] sm:px-10 sm:py-12">
      <div className="mx-auto grid max-w-6xl overflow-hidden rounded-[1.5rem] bg-[#123b35] shadow-2xl shadow-[#123b35]/20 sm:rounded-[2rem] lg:min-h-[calc(100vh-6rem)] lg:grid-cols-[0.9fr_1.1fr]">
        <section className="relative overflow-hidden p-6 text-[#f4f1eb] sm:p-10 lg:p-16">
          <div className="absolute -right-24 -top-24 hidden h-72 w-72 rounded-full border-[3rem] border-[#d9a441]/30 sm:block" />
          <div className="relative flex h-full flex-col justify-between gap-4 sm:gap-10 lg:gap-16">
            <Link href="/" className="text-sm font-bold uppercase tracking-[0.3em] text-[#d9a441]">DriveNow</Link>
            <div>
              <p className="mb-2 text-xs uppercase tracking-[0.2em] text-[#b8ccc5] sm:mb-5 sm:text-sm">Your journey starts here</p>
              <h1 className="max-w-lg text-3xl font-semibold leading-[1.02] tracking-[-0.04em] sm:text-5xl lg:text-7xl lg:leading-[0.95] lg:tracking-[-0.05em]">
                Move freely.<br />Arrive fully.
              </h1>
            </div>
            <p className="hidden max-w-sm text-base leading-7 text-[#dce9e3] sm:block lg:text-lg lg:leading-8">
              Rent, buy, or list vehicles with a marketplace built around your next move.
            </p>
          </div>
        </section>

        <section className="bg-[#fffdf9] p-5 sm:p-10 lg:p-16">
          <div className="mx-auto max-w-md">
            <div className="mb-6 flex gap-8 border-b border-[#d9ded8] sm:mb-10"><Link href="/register" className={`border-b-2 pb-3 text-sm font-semibold sm:pb-4 ${mode === "register" ? "border-[#d9a441] text-[#123b35]" : "border-transparent text-[#75817c]"}`}>Register</Link><Link href="/login" className={`border-b-2 pb-3 text-sm font-semibold sm:pb-4 ${mode === "login" ? "border-[#d9a441] text-[#123b35]" : "border-transparent text-[#75817c]"}`}>Log in</Link></div>
            <h2 className="mb-2 text-2xl font-semibold tracking-[-0.04em] text-[#123b35] sm:text-3xl">{mode === "register" ? "Create your account" : "Welcome back"}</h2>
            <p className="mb-6 text-sm leading-6 text-[#68756f] sm:mb-8">{mode === "register" ? "Join DriveNow with your contact details." : "Log in with your email or phone number."}</p>
            <form onSubmit={submit} className="space-y-4">
              {mode === "register" && <input value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Full name" required className="field" />}
              {mode === "register" ? <><input value={email} onChange={(event) => setEmail(event.target.value)} type="email" placeholder="Email address" required className="field" /><input value={phone} onChange={(event) => setPhone(event.target.value)} type="tel" placeholder="Phone number" required className="field" /></> : <input value={identifier} onChange={(event) => setIdentifier(event.target.value)} placeholder="Email or phone number" required className="field" />}
              <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" placeholder="Password" required className="field" />
              <button disabled={loading} className="w-full rounded-xl bg-[#d9a441] px-5 py-4 text-sm font-bold text-[#18211f] transition hover:bg-[#e7b95b] disabled:opacity-60">{loading ? "Please wait..." : mode === "register" ? "Create account" : "Log in"}</button>
            </form>
            <div className="my-6 flex items-center gap-4 text-xs uppercase tracking-[0.15em] text-[#75817c]">
              <span className="h-px flex-1 bg-[#d9ded8]" />
              or
              <span className="h-px flex-1 bg-[#d9ded8]" />
            </div>
            <GoogleSignInButton
              disabled={loading}
              onCredential={(token) => void signInWithGoogle(token)}
              onError={setMessage}
            />
            {googleToken && (
              <form onSubmit={completeGoogleSignIn} className="mt-5 space-y-3">
                <label htmlFor="google-phone" className="block text-sm font-medium text-[#123b35]">
                  Phone number
                </label>
                <input
                  id="google-phone"
                  value={googlePhone}
                  onChange={(event) => setGooglePhone(event.target.value)}
                  type="tel"
                  autoComplete="tel"
                  placeholder="Phone number"
                  minLength={7}
                  maxLength={30}
                  required
                  className="field"
                />
                <button
                  disabled={loading}
                  className="w-full rounded-xl bg-[#123b35] px-5 py-4 text-sm font-bold text-white transition hover:bg-[#1c5148] disabled:opacity-60"
                >
                  {loading ? "Please wait..." : "Continue with Google"}
                </button>
                <button
                  type="button"
                  onClick={() => setGoogleToken("")}
                  className="w-full text-sm text-[#68756f] underline"
                >
                  Cancel
                </button>
              </form>
            )}
            {message && <p className="mt-5 rounded-xl bg-[#edf4ef] p-4 text-sm leading-6 text-[#245c4c]">{message}</p>}

            {accessToken && <div className="mt-6 rounded-2xl bg-[#123b35] p-5 text-xs text-[#dce9e3]"><p className="mb-2 font-semibold text-[#d9a441]">Session created</p><p className="break-all">Access token: {accessToken}</p></div>}
          </div>
        </section>
      </div>
    </main>
  );
}