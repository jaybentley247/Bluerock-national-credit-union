"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Poppins } from "next/font/google";
import { ChevronDown, ChevronUp, ChevronsRight, HandCoins, Menu, MessageCircle, X } from "lucide-react";
import { useAuth } from "@/context/auth-context";
import GoogleTranslate from "./GoogleTranslate";
import ThemeToggle from "./ThemeToggle";
import Logo from "./Logo";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });

const SLIDE_MS = 6000;
const photo = (id: string) => `https://images.unsplash.com/photo-${id}?q=80&w=2000&auto=format&fit=crop`;
const SLIDES = [
  { src: photo("1600880292203-757bb62b4baf"), alt: "Two colleagues celebrating with a high five" },
  { src: photo("1551836022-d5d88e9218df"), alt: "An advisor meeting with a member" },
  { src: photo("1521791136064-7986c2920216"), alt: "A handshake closing an agreement" },
];

export default function HomeHero() {
  const { user } = useAuth();
  const [slide, setSlide] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => setSlide((s) => (s + 1) % SLIDES.length), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [slide]);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 300);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const account = user
    ? [{ href: "/dashboard", label: "Dashboard" }, { href: "/transfer", label: "Transfer" }, { href: "/settings", label: "Settings" }]
    : [{ href: "/register", label: "Open an Account" }, { href: "/login", label: "Sign In" }, { href: "/loan", label: "Apply for a Loan" }];

  const links = [
    { href: "/", label: "Home" },
    { href: "/about", label: "About" },
    { href: "/solutions", label: "Services" },
  ];

  const signIn = { href: user ? "/dashboard" : "/login", label: user ? "My Account" : "Sign In account" };
  const navLink = "text-[17px] font-bold transition-colors hover:text-[#3D8BFF]";

  return (
    <section id="hero" className={`${poppins.className} relative flex min-h-[max(640px,100svh)] flex-col overflow-hidden bg-slate-900 text-white`}>
      {SLIDES.map((s, i) => (
        <img
          key={s.src}
          src={s.src}
          alt={s.alt}
          aria-hidden={i !== slide}
          className="absolute inset-0 h-full w-full object-cover"
          style={{
            opacity: i === slide ? 1 : 0,
            transform: i === slide ? "scale(1.08)" : "scale(1)",
            transition: `opacity 1.2s ease, transform ${SLIDE_MS + 1200}ms ease-out`,
          }}
        />
      ))}
      <div className="absolute inset-0 bg-black/60" />
      <div className="absolute inset-x-0 top-0 h-2 bg-[#0E3DAA]" />

      <header className="relative z-20 flex items-center justify-between gap-4 px-4 pt-8 sm:px-10">
        <Link href="/" className="shrink-0">
          <Logo light className="h-11 w-auto sm:h-16" />
        </Link>

        <nav className="hidden items-center gap-12 xl:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={`${navLink} ${l.href === "/" ? "text-[#0A66FF]" : ""}`}>
              {l.label}
            </Link>
          ))}
          <div className="group relative">
            <button className={`${navLink} flex items-center gap-1`} aria-haspopup="true">
              Account <ChevronDown className="h-4 w-4" />
            </button>
            <div className="invisible absolute left-0 top-full pt-3 opacity-0 transition-all group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
              <div className="w-52 overflow-hidden rounded-lg bg-white py-2 text-sm font-semibold text-gray-800 shadow-xl">
                {account.map((l) => (
                  <Link key={l.href} href={l.href} className="block px-4 py-2.5 hover:bg-blue-50 hover:text-[#0A5CF5]">
                    {l.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>
          <Link href="/contact" className={navLink}>Contact</Link>
        </nav>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          <GoogleTranslate />
          <Link href={signIn.href} className="hidden rounded-full bg-[#0A5CF5] px-6 py-4 font-medium transition-colors hover:bg-[#0E3DAA] md:inline-block">
            {signIn.label}
          </Link>
          <button onClick={() => setMenuOpen((v) => !v)} className="p-2 xl:hidden" aria-label="Toggle menu" aria-expanded={menuOpen}>
            {menuOpen ? <X className="h-7 w-7" /> : <Menu className="h-7 w-7" />}
          </button>
        </div>
      </header>

      {menuOpen && (
        <nav className="relative z-30 mx-4 mt-3 rounded-lg bg-white py-2 text-sm font-semibold text-gray-800 shadow-xl xl:hidden">
          {[...links, ...account, { href: "/contact", label: "Contact" }].map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setMenuOpen(false)} className="block px-5 py-2.5 hover:bg-blue-50">
              {l.label}
            </Link>
          ))}
        </nav>
      )}

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 py-16 text-center">
        <p className="text-sm uppercase tracking-[0.15em] sm:text-lg">Simple. Transparent. Secure</p>
        <h1 className="mt-3 text-[clamp(2.25rem,4.6vw,4.5rem)] font-extrabold uppercase leading-tight text-[#0A66FF]">
          Blue Rock National Credit Union
        </h1>
        <p className="mt-2 text-xl font-medium sm:text-4xl">Your financial future, built together</p>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <Link href={user ? "/dashboard" : "/register"} className="flex items-center gap-2 rounded-full bg-[#0A5CF5] px-6 py-4 transition-colors hover:bg-[#0E3DAA]">
            Get Started <ChevronsRight className="h-4 w-4" />
          </Link>
          <Link href="/loan" className="flex items-center gap-2 rounded-full border-2 border-white px-6 py-3.5 font-semibold uppercase transition-colors hover:bg-white hover:text-gray-900">
            <HandCoins className="h-5 w-5" /> Apply for Loan
          </Link>
        </div>
      </div>

      <div className="relative z-10 flex justify-center gap-2 pb-6">
        {SLIDES.map((s, i) => (
          <button
            key={s.src}
            onClick={() => setSlide(i)}
            aria-label={`Show photo ${i + 1}`}
            className={`h-2 rounded-full transition-all ${i === slide ? "w-8 bg-[#0A66FF]" : "w-2 bg-white/60"}`}
          />
        ))}
      </div>

      <div className="fixed bottom-6 right-6 z-40 flex flex-col items-center gap-3">
        {showTop && (
          <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} aria-label="Back to top" className="rounded bg-[#0A5CF5] p-3 shadow-lg">
            <ChevronUp className="h-5 w-5" />
          </button>
        )}
        <Link href="/support" aria-label="Chat with support" className="rounded-full bg-[#0A5CF5] p-4 shadow-lg">
          <MessageCircle className="h-6 w-6" />
        </Link>
      </div>
    </section>
  );
}
