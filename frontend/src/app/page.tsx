"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

type MarketplaceVehicle = {
  id: string;
  make: string;
  model: string;
  year: number;
  dailyRate: number;
  location: string;
  imageUrls: string[];
};

const categories = [
  { name: "City cars", detail: "Easy to park", icon: "01" },
  { name: "SUVs", detail: "Comfort for every road", icon: "02" },
  { name: "Family cars", detail: "Extra room for everyone", icon: "03" },
];

function SearchIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
      <circle cx="11" cy="11" r="6" />
      <path d="m16 16 4 4" />
    </svg>
  );
}

export default function Home() {
  const [vehicles, setVehicles] = useState<MarketplaceVehicle[]>([]);
  const [isLoadingVehicles, setIsLoadingVehicles] = useState(true);
  const [location, setLocation] = useState("");

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";
    fetch(`${apiUrl}/vehicles`)
      .then((response) => response.json())
      .then((result: { success?: boolean; data?: { vehicles?: MarketplaceVehicle[] } }) => {
        if (result.success) setVehicles(result.data?.vehicles?.slice(0, 3) ?? []);
      })
      .finally(() => setIsLoadingVehicles(false));
  }, []);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (location.trim()) params.set("query", location.trim());
    window.location.assign(`/dashboard${params.size ? `?${params.toString()}` : ""}`);
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#f4f1eb] text-[#18211f]">
      <nav className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-10 sm:py-6 lg:px-14">
        <Link href="/" className="text-xl font-bold tracking-[-0.06em] text-[#123b35]" aria-label="DriveNow home">
          Drive<span className="text-[#d9a441]">Now</span>
        </Link>
        <div className="hidden items-center gap-7 text-sm font-semibold text-[#4f5f59] md:flex">
          <Link href="#fleet" className="transition hover:text-[#123b35]">Our fleet</Link>
          <Link href="#how-it-works" className="transition hover:text-[#123b35]">How it works</Link>
          <Link href="/become-a-dealer" className="transition hover:text-[#123b35]">For dealers</Link>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <Link href="/login" className="rounded-full border border-[#d6dcd5] bg-[#fffdf9] px-3.5 py-2 text-xs font-semibold text-[#123b35] transition hover:bg-white sm:px-4 sm:text-sm">
            Log in
          </Link>
          <Link href="/register" className="rounded-full bg-[#123b35] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1d5148] sm:px-5 sm:py-3 sm:text-sm">
            Get started
          </Link>
        </div>
      </nav>

      <section className="mx-auto max-w-7xl px-4 pb-10 pt-4 sm:px-10 sm:pt-8 lg:px-14">
        <div className="relative min-h-[520px] overflow-hidden rounded-[1.75rem] bg-[#123b35] text-[#f4f1eb] shadow-xl sm:min-h-[590px] sm:rounded-[2.25rem]">
          <div className="absolute inset-0 opacity-25">
            <div className="absolute -bottom-44 -right-24 h-[470px] w-[470px] rounded-full border-[90px] border-[#d9a441]/40" />
            <div className="absolute right-12 top-10 h-32 w-32 rounded-full bg-[#dce9e3]/10 blur-2xl" />
          </div>
          <div className="relative z-10 max-w-2xl px-6 pt-10 sm:px-12 sm:pt-14 lg:px-16 lg:pt-16">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#d9a441]">Cameroon car rental marketplace</p>
            <h1 className="mt-4 max-w-xl text-[2.7rem] font-semibold leading-[1.02] tracking-[-0.055em] sm:text-6xl lg:text-[4.5rem]">
              Your next journey starts with a better ride.
            </h1>
            <p className="mt-5 max-w-lg text-sm leading-6 text-[#dce9e3] sm:text-base sm:leading-7">
              Find the right vehicle from trusted local dealers. Simple booking, clear prices, and secure Mobile Money payments.
            </p>
          </div>

          <form onSubmit={handleSearch} className="absolute bottom-5 left-4 right-4 z-20 rounded-[1.25rem] bg-[#fffdf9] p-3 text-[#18211f] shadow-2xl sm:bottom-8 sm:left-12 sm:right-12 sm:p-4 lg:left-16 lg:right-16">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_auto]">
              <label className="flex min-h-14 items-center gap-3 rounded-xl border border-[#dfe4de] px-4">
                <SearchIcon />
                <span className="flex-1">
                  <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#87928c]">Location</span>
                  <input
                    value={location}
                    onChange={(event) => setLocation(event.target.value)}
                    placeholder="City or area"
                    className="mt-1 w-full bg-transparent text-sm font-semibold outline-none placeholder:font-normal placeholder:text-[#87928c]"
                  />
                </span>
              </label>
              <label className="flex min-h-14 flex-col justify-center rounded-xl border border-[#dfe4de] px-4">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#87928c]">Pick-up</span>
                <input type="date" className="mt-1 w-full bg-transparent text-sm font-semibold outline-none" />
              </label>
              <label className="flex min-h-14 flex-col justify-center rounded-xl border border-[#dfe4de] px-4">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#87928c]">Return</span>
                <input type="date" className="mt-1 w-full bg-transparent text-sm font-semibold outline-none" />
              </label>
              <button type="submit" className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-[#d9a441] px-5 text-sm font-bold text-[#18211f] transition hover:bg-[#e8b85a]">
                <SearchIcon />
                Search
              </button>
            </div>
          </form>
        </div>
      </section>

      <section id="fleet" className="mx-auto max-w-7xl px-4 py-14 sm:px-10 sm:py-20 lg:px-14">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#a57a2b]">Featured rides</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-[#123b35] sm:text-4xl">Find the perfect match</h2>
          </div>
          <Link href="/dashboard" className="hidden text-sm font-bold text-[#245c4c] sm:block">View all vehicles →</Link>
        </div>

        {isLoadingVehicles ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((item) => <div key={item} className="h-72 animate-pulse rounded-[1.5rem] bg-[#e7e7df]" />)}
          </div>
        ) : vehicles.length ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {vehicles.map((vehicle) => (
              <article key={vehicle.id} className="group overflow-hidden rounded-[1.5rem] border border-[#e1dfd6] bg-[#fffdf9] transition hover:-translate-y-1 hover:shadow-xl">
                <div className="relative h-52 overflow-hidden bg-[#dde5df]">
                  {vehicle.imageUrls[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={vehicle.imageUrls[0]} alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm font-semibold text-[#87928c]">Vehicle photo coming soon</div>
                  )}
                </div>
                <div className="p-5">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#a57a2b]">{vehicle.location}</p>
                  <h3 className="mt-2 text-xl font-semibold text-[#123b35]">{vehicle.year} {vehicle.make} {vehicle.model}</h3>
                  <div className="mt-5 flex items-center justify-between border-t border-[#ebe8df] pt-4">
                    <p className="font-bold text-[#123b35]">{vehicle.dailyRate.toLocaleString()} FCFA <span className="text-xs font-normal text-[#87928c]">/ day</span></p>
                    <Link href={`/vehicles/${vehicle.id}`} className="rounded-lg bg-[#edf2ed] px-3 py-2 text-xs font-bold text-[#245c4c]">View</Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-3">
            {categories.map((category) => (
              <Link key={category.name} href="/dashboard" className="rounded-[1.5rem] border border-[#e1dfd6] bg-[#fffdf9] p-6 transition hover:-translate-y-1 hover:shadow-lg">
                <span className="text-xs font-bold text-[#a57a2b]">{category.icon}</span>
                <h3 className="mt-12 text-xl font-semibold text-[#123b35]">{category.name}</h3>
                <p className="mt-1 text-sm text-[#87928c]">{category.detail}</p>
              </Link>
            ))}
          </div>
        )}
        <Link href="/dashboard" className="mt-6 inline-flex text-sm font-bold text-[#245c4c] sm:hidden">View all vehicles →</Link>
      </section>

      <section className="bg-[#123b35] text-[#f4f1eb]">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-10 lg:grid-cols-[1fr_1.15fr] lg:px-14 lg:py-20">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#d9a441]">Why DriveNow</p>
            <h2 className="mt-4 max-w-md text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-5xl">A smoother road from search to handover.</h2>
          </div>
          <div className="grid gap-px overflow-hidden rounded-[1.5rem] bg-white/10 sm:grid-cols-2">
            {[
              ["01", "Verified dealers", "Rent from businesses reviewed and approved on DriveNow."],
              ["02", "Transparent pricing", "See daily rates up front without hidden surprises."],
              ["03", "Flexible booking", "Choose your dates and send a rental request in minutes."],
              ["04", "Local payment", "Pay securely through MTN Mobile Money or Orange Money."],
            ].map(([number, title, detail]) => (
              <div key={number} className="bg-[#123b35] p-6 sm:p-7">
                <span className="text-xs font-bold text-[#d9a441]">{number}</span>
                <h3 className="mt-8 font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#b8ccc5]">{detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-10 sm:py-20 lg:px-14">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#a57a2b]">Three simple steps</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-[#123b35] sm:text-4xl">Ready to hit the road</h2>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[
            ["1", "Search", "Browse available vehicles and filter by what matters to you."],
            ["2", "Book", "Choose your dates and send a request to the dealer."],
            ["3", "Drive", "Confirm the details, pay, collect the keys, and enjoy the journey."],
          ].map(([number, title, detail]) => (
            <div key={number} className="rounded-[1.5rem] border border-[#e1dfd6] bg-[#fffdf9] p-7 text-center">
              <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#d9a441] text-sm font-bold text-[#18211f]">{number}</span>
              <h3 className="mt-5 text-lg font-semibold text-[#123b35]">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#68756f]">{detail}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-10 sm:pb-20 lg:px-14">
        <div className="relative overflow-hidden rounded-[1.75rem] bg-[#d9a441] px-6 py-10 text-[#18211f] sm:px-12 sm:py-12">
          <div className="absolute -bottom-32 -right-20 h-64 w-64 rounded-full border-[3rem] border-[#123b35]/10" />
          <div className="relative max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#123b35]/70">Grow with DriveNow</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">Have vehicles to rent out?</h2>
            <p className="mt-3 max-w-lg text-sm leading-6 text-[#4f4a3e]">Join a growing marketplace and turn your fleet into new bookings.</p>
            <Link href="/become-a-dealer" className="mt-6 inline-flex rounded-xl bg-[#123b35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#245c4c]">
              Become a dealer →
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#dddacd]">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-8 text-sm sm:px-10 md:flex-row md:items-center md:justify-between lg:px-14">
          <Link href="/" className="text-lg font-bold tracking-[-0.06em] text-[#123b35]">Drive<span className="text-[#d9a441]">Now</span></Link>
          <p className="text-[#87928c]">© {new Date().getFullYear()} DriveNow. Move freely.</p>
          <div className="flex gap-5 font-semibold text-[#4f5f59]">
            <Link href="/login">Log in</Link>
            <Link href="/register">Sign up</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}