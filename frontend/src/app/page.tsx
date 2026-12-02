import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#f4f1eb] text-[#18211f]">
      <nav className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-10 sm:py-6 lg:px-14">
        <Link href="/" className="text-xl font-bold tracking-[-0.06em] text-[#123b35]">
          Drive<span className="text-[#d9a441]">Now</span>
        </Link>
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/login"
            className="rounded-full border border-[#d6dcd5] bg-[#fffdf9] px-3.5 py-2 text-xs font-semibold text-[#123b35] transition hover:bg-white sm:border-transparent sm:bg-transparent sm:px-4 sm:text-sm"
          >
            Log in
          </Link>
          <Link
            href="/register"
            className="rounded-full bg-[#123b35] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1d5148] sm:px-5 sm:py-3 sm:text-sm"
          >
            Get started
          </Link>
        </div>
      </nav>

      <section className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-10 sm:pt-12 lg:px-14">
        <div className="relative overflow-hidden rounded-[1.75rem] bg-[#123b35] px-6 py-10 text-[#f4f1eb] shadow-xl sm:rounded-[2.25rem] sm:px-12 sm:py-16">
          <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full border-[2.5rem] border-[#d9a441]/25 sm:h-80 sm:w-80 sm:border-[4rem]" />
          <div className="relative max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#d9a441]">
              Cameroon Car Rental Marketplace
            </p>
            <h1 className="mt-4 text-4xl font-semibold leading-[1.02] tracking-[-0.05em] sm:text-6xl">
              Move freely.<br />
              <span className="text-[#d9a441]">Arrive fully.</span>
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-6 text-[#dce9e3] sm:text-base sm:leading-7">
              Browse verified cars from trusted local dealers, request dates in seconds, and pay securely with MTN Mobile Money or Orange Money.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/dashboard"
                className="inline-flex items-center justify-center rounded-xl bg-[#d9a441] px-6 py-3.5 text-sm font-bold text-[#18211f] transition hover:bg-[#e7b95b]"
              >
                Browse vehicles →
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center justify-center rounded-xl border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                Create free account
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}