"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type TouchEvent } from "react";

type Slide = {
  id: string;
  src: string;
  alt: string;
  brand: string;
};

const SLIDES: readonly Slide[] = [
  {
    id: "tirtir",
    src: "/banners/tirtir-red-line-up.jpg",
    brand: "TIRTIR",
    alt: "Banner TIRTIR Red Line Up: foundation, cushion, dan lip tint nuansa merah dengan tiga model.",
  },
  {
    id: "espoir",
    src: "/banners/espoir-eye-core-palette.jpg",
    brand: "espoir",
    alt: "Banner espoir Eye Core Palette: palet eyeshadow bernuansa oranye dan peach.",
  },
  {
    id: "holika",
    src: "/banners/holika-holika-magic-inside.jpg",
    brand: "Holika Holika",
    alt: "Banner Holika Holika: maskara dan lip tint bernuansa ungu dan pink.",
  },
  {
    id: "jung-saem-mool",
    src: "/banners/jung-saem-mool-find-youtiful.jpg",
    brand: "JUNG SAEM MOOL",
    alt: "Banner JUNG SAEM MOOL Find Youtiful: cushion, blush, lip serum, dan compact bernuansa biru lembut.",
  },
  {
    id: "judydoll",
    src: "/banners/judydoll-spf-50-powder.jpg",
    brand: "JUDYDOLL",
    alt: "Banner JUDYDOLL SPF 50+ PA+++ Powder 24-Hour Oil Control: dua model dengan compact powder pink, bedak tabur, dan klaim #1 best-selling powder, 24-hour long-lasting, acne friendly.",
  },
];

const AUTOPLAY_MS = 5500;

export function HeroCarousel() {
  const [index, setIndex] = useState(0);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const count = SLIDES.length;

  const goTo = useCallback((nextIndex: number) => {
    setIndex(((nextIndex % SLIDES.length) + SLIDES.length) % SLIDES.length);
  }, []);
  const goNext = useCallback(() => {
    setIndex((current) => (current + 1) % SLIDES.length);
  }, []);
  const goPrev = useCallback(() => {
    setIndex((current) => (current - 1 + SLIDES.length) % SLIDES.length);
  }, []);

  useEffect(() => {
    if (hoverPaused || userPaused) return;
    const timer = window.setInterval(() => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      setIndex((current) => (current + 1) % SLIDES.length);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [hoverPaused, userPaused]);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goPrev();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goNext();
    }
  }

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const start = touchStartX.current;
    touchStartX.current = null;
    if (start === null) return;
    const end = event.changedTouches[0]?.clientX ?? start;
    const delta = end - start;
    if (Math.abs(delta) < 45) return;
    if (delta < 0) goNext();
    else goPrev();
  }

  const current = SLIDES[index];

  return (
    <section aria-label="Banner promo pilihan" className="relative">
      <div
        role="region"
        aria-roledescription="carousel"
        aria-label="Slider banner produk beauty"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onMouseEnter={() => setHoverPaused(true)}
        onMouseLeave={() => setHoverPaused(false)}
        onFocus={() => setHoverPaused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setHoverPaused(false);
        }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative overflow-hidden rounded-3xl border border-border bg-surface shadow-[0_24px_60px_-36px_rgba(233,30,120,0.55)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <div
          className="flex transition-transform duration-500 ease-out motion-reduce:transition-none"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {SLIDES.map((slide, slideIndex) => (
            <div
              key={slide.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${slideIndex + 1} dari ${count}: ${slide.brand}`}
              aria-hidden={slideIndex !== index}
              className="min-w-full"
            >
              <div className="aspect-[2.1/1] w-full bg-surface sm:aspect-[16/6] lg:aspect-[1663/413]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={slide.src}
                  alt={slide.alt}
                  loading={slideIndex === 0 ? "eager" : "lazy"}
                  fetchPriority={slideIndex === 0 ? "high" : "auto"}
                  draggable={false}
                  className="h-full w-full select-none object-cover object-center"
                />
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={goPrev}
          aria-label="Banner sebelumnya"
          className="absolute left-2 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-white/90 text-lg font-bold text-foreground shadow-md backdrop-blur transition hover:border-accent hover:bg-accent hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent sm:left-3 sm:h-10 sm:w-10"
        >
          <span aria-hidden="true">‹</span>
        </button>
        <button
          type="button"
          onClick={goNext}
          aria-label="Banner berikutnya"
          className="absolute right-2 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-white/90 text-lg font-bold text-foreground shadow-md backdrop-blur transition hover:border-accent hover:bg-accent hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent sm:right-3 sm:h-10 sm:w-10"
        >
          <span aria-hidden="true">›</span>
        </button>

        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/70 bg-white/85 px-2.5 py-1.5 shadow-md backdrop-blur">
          {SLIDES.map((slide, slideIndex) => {
            const active = slideIndex === index;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => goTo(slideIndex)}
                aria-label={`Tampilkan banner ${slideIndex + 1}: ${slide.brand}`}
                aria-current={active ? "true" : undefined}
                className={`h-2 rounded-full transition-all ${
                  active ? "w-6 bg-accent" : "w-2 bg-foreground/25 hover:bg-accent/60"
                }`}
              />
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setUserPaused((value) => !value)}
          aria-label={userPaused ? "Lanjutkan rotasi otomatis banner" : "Jeda rotasi otomatis banner"}
          className="absolute bottom-3 right-3 inline-flex h-8 items-center gap-1 rounded-full border border-border bg-white/90 px-3 text-xs font-semibold text-foreground shadow-md backdrop-blur transition hover:border-accent hover:bg-accent hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          <span aria-hidden="true">{userPaused ? "▶" : "⏸"}</span>
          <span className="hidden sm:inline">{userPaused ? "Lanjut" : "Jeda"}</span>
        </button>
      </div>

      <p className="sr-only" aria-live="polite">
        Banner {index + 1} dari {count}: {current.brand}
      </p>
    </section>
  );
}
