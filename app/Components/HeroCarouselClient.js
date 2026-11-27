"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import Image, { getImageProps } from "next/image";
import { useRouter } from "next/navigation";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Gift,
  Percent,
  Play,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  Zap,
} from "lucide-react";

// ─── Config ───────────────────────────────────────────────────────────────────

const AUTOPLAY_DELAY = 7000;
const MOBILE_QUERY = "(max-width: 767px)";
const SEARCH_PATH = "/stores";
const COUNTRY_COOKIE = "country";

const ICONS = { ArrowRight, ChevronRight, Gift, Percent, Play, ShoppingBag, Sparkles, Tag, Zap };

const ALIGN = {
  left: { block: "items-start text-left", row: "justify-start" },
  center: { block: "items-center text-center mx-auto", row: "justify-center" },
  right: { block: "items-end text-right ml-auto", row: "justify-end" },
};

// VestoriaHub Deep Forest (#10201B), Warm Cream (#FDFBF7) & Gold (#D9A441) Palette
const THEME = {
  dark: {
    heading: "text-[#FDFBF7] [text-shadow:0_2px_16px_rgba(0,0,0,0.45)]",
    body: "text-[#E2D9CC] [text-shadow:0_1px_10px_rgba(0,0,0,0.4)]",
    badge: "bg-[#162B24]/85 text-[#FDFBF7] border-[#25473C] backdrop-blur-md",
    badgeIcon: "text-[#D9A441]",
  },
  light: {
    heading: "text-[#10201B]",
    body: "text-[#162B24]/90",
    badge: "bg-[#FDFBF7] text-[#10201B] border-[#D9A441]/40",
    badgeIcon: "text-[#BE8E34]",
  },
};

const CTA_BASE =
  "inline-flex items-center gap-2 rounded-full px-6 py-3 sm:px-7 sm:py-3.5 text-[14px] sm:text-[16px] font-heading font-bold transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#D9A441]/30";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function readCookie(name) {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : "";
}

function clampOpacity(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0.5;
}

function hexToRgba(hex, alpha) {
  let h = String(hex || "").replace("#", "").trim();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (!/^[0-9a-f]{6}$/i.test(h)) return `rgba(16, 32, 27, ${alpha})`; // #10201B Deep Forest fallback
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function overlayStyle(overlay, alignment) {
  const alpha = clampOpacity(overlay.opacity);
  const solid = hexToRgba(overlay.color, alpha);
  const soft = hexToRgba(overlay.color, alpha * 0.5);
  const clear = hexToRgba(overlay.color, 0);

  if (alignment === "right") {
    return { backgroundImage: `linear-gradient(to left, ${solid} 0%, ${soft} 35%, ${clear} 65%)` };
  }
  if (alignment === "center") {
    return { backgroundImage: `radial-gradient(ellipse at center, ${solid} 0%, ${soft} 40%, ${clear} 75%)` };
  }
  return { backgroundImage: `linear-gradient(to right, ${solid} 0%, ${soft} 35%, ${clear} 65%)` };
}

function isInternalUrl(url = "") {
  return url.startsWith("/") && !url.startsWith("//");
}

function ctaClass(style = "primary", theme = "dark") {
  const dark = theme === "dark";
  if (style === "secondary") {
    return dark
      ? "border-2 border-[#FDFBF7] text-[#FDFBF7] hover:bg-[#FDFBF7] hover:text-[#10201B]"
      : "border-2 border-[#10201B] text-[#10201B] hover:bg-[#10201B] hover:text-[#FDFBF7]";
  }
  if (style === "ghost") {
    return dark
      ? "text-[#FDFBF7] underline-offset-4 hover:underline"
      : "text-[#10201B] underline-offset-4 hover:underline";
  }
  return "bg-gradient-to-r from-[#D9A441] to-[#BE8E34] hover:from-[#E5B558] hover:to-[#D9A441] text-[#16241F] shadow-md";
}

function matchesViewer(slide, viewer) {
  const device = slide.targeting?.deviceVisibility || "all";
  const countries = slide.targeting?.countries || [];

  if (!viewer.ready) return device === "all" && countries.length === 0;

  if (device === "desktop_only" && viewer.isMobile) return false;
  if (device === "mobile_only" && !viewer.isMobile) return false;

  if (countries.length > 0 && !countries.includes(viewer.country)) return false;

  const start = slide.schedule?.startDate ? new Date(slide.schedule.startDate).getTime() : null;
  const end = slide.schedule?.endDate ? new Date(slide.schedule.endDate).getTime() : null;
  if (start && start > viewer.now) return false;
  if (end && end < viewer.now) return false;

  return true;
}

function trackClick(slide, cta) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  window.gtag("event", "hero_slide_click", {
    slide_id: slide._id,
    campaign: slide.campaignRef || "",
    cta,
  });
}

function renderHeading(text = "", highlight = "") {
  if (!highlight || !text) return text;
  const escaped = highlight.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.split(new RegExp(`(${escaped})`, "gi")).map((part, i) =>
    part.toLowerCase() === highlight.toLowerCase() ? (
      <span
        key={i}
        className="text-transparent bg-clip-text bg-gradient-to-r from-[#E5B558] via-[#F8F0E5] to-[#D9A441]"
      >
        {part}
      </span>
    ) : (
      part
    ),
  );
}

// ─── Hooks ────────────────────────────────────────────────────────────────────

function useViewer() {
  const [viewer, setViewer] = useState({
    ready: false,
    isMobile: false,
    reducedMotion: false,
    country: "",
    now: 0,
  });

  useEffect(() => {
    const mobileMq = window.matchMedia(MOBILE_QUERY);
    const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");

    const update = () =>
      setViewer({
        ready: true,
        isMobile: mobileMq.matches,
        reducedMotion: motionMq.matches,
        country: readCookie(COUNTRY_COOKIE).toUpperCase(),
        now: Date.now(),
      });

    update();
    mobileMq.addEventListener("change", update);
    motionMq.addEventListener("change", update);
    return () => {
      mobileMq.removeEventListener("change", update);
      motionMq.removeEventListener("change", update);
    };
  }, []);

  return viewer;
}

// ─── Media (Full-Frame / Uncropped Responsive Rendering) ──────────────────────

function SlideImage({ media, priority }) {
  const alt = media.altText || "";

  if (!media.mobileUrl) {
    return (
      <Image
        src={media.desktopUrl}
        alt={alt}
        width={1920}
        height={700}
        sizes="100vw"
        priority={priority}
        quality={85}
        className="block h-auto w-full object-contain"
      />
    );
  }

  const {
    props: { srcSet: desktopSrcSet, ...rest },
  } = getImageProps({
    alt,
    src: media.desktopUrl,
    width: 1920,
    height: 700,
    sizes: "100vw",
    priority,
    quality: 85,
  });

  const {
    props: { srcSet: mobileSrcSet },
  } = getImageProps({
    alt,
    src: media.mobileUrl,
    width: 768,
    height: 900,
    sizes: "100vw",
    priority,
    quality: 80,
  });

  return (
    <picture className="block w-full">
      <source media={MOBILE_QUERY} srcSet={mobileSrcSet} />
      <source media="(min-width: 768px)" srcSet={desktopSrcSet} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img {...rest} alt={alt} className="block h-auto w-full object-contain" />
    </picture>
  );
}

function SlideVideo({ media, isActive, isMobile, ready, priority }) {
  const videoRef = useRef(null);
  const settings = media.videoSettings || {};
  const autoPlay = settings.autoPlay !== false;
  const muted = settings.muted !== false;
  const loop = settings.loop !== false;
  const src = isMobile && media.mobileUrl ? media.mobileUrl : media.desktopUrl;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = muted;
    if (isActive && autoPlay) video.play().catch(() => {});
    else video.pause();
  }, [isActive, autoPlay, muted, src]);

  if (!ready) {
    return media.posterUrl ? (
      <Image
        src={media.posterUrl}
        alt={media.altText || ""}
        width={1920}
        height={700}
        priority={priority}
        sizes="100vw"
        className="block h-auto w-full object-contain"
      />
    ) : (
      <div className="aspect-[16/9] w-full bg-[#10201B] md:aspect-[1920/700]" />
    );
  }

  return (
    <video
      key={src}
      ref={videoRef}
      src={src}
      poster={media.posterUrl || undefined}
      muted={muted}
      loop={loop}
      playsInline
      preload={isActive ? "auto" : "metadata"}
      controls={!autoPlay || !muted}
      aria-label={media.altText || undefined}
      className="block h-auto w-full object-contain"
    />
  );
}

// ─── Links & CTAs ─────────────────────────────────────────────────────────────

function SlideLink({ href, className, ariaLabel, onClick, children }) {
  if (isInternalUrl(href)) {
    return (
      <Link href={href} className={className} aria-label={ariaLabel} onClick={onClick}>
        {children}
      </Link>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="sponsored nofollow noopener noreferrer"
      className={className}
      aria-label={ariaLabel}
      onClick={onClick}
    >
      {children}
    </a>
  );
}

function CtaButton({ cta, theme, onClick }) {
  if (!cta?.label || !cta?.url) return null;
  const Icon = cta.icon ? ICONS[cta.icon] || ArrowRight : null;

  return (
    <SlideLink
      href={cta.url}
      className={`group/cta ${CTA_BASE} ${ctaClass(cta.style, theme)}`}
      onClick={onClick}
    >
      {cta.label}
      {Icon && (
        <Icon
          size={18}
          strokeWidth={2.5}
          className="transition-transform group-hover/cta:translate-x-1"
        />
      )}
    </SlideLink>
  );
}

function SearchBar() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const onSubmit = (e) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    router.push(`${SEARCH_PATH}?search=${encodeURIComponent(q)}`);
  };

  return (
    <form role="search" onSubmit={onSubmit} className="group/search relative mb-6 w-full max-w-[580px] lg:mb-8">
      <label htmlFor="hero-search" className="sr-only">
        Search stores, brands, or coupons
      </label>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#A8C3B0] transition-colors group-focus-within/search:text-[#D9A441]"
      />
      <input
        id="hero-search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search stores, brands, or coupons (e.g. Nike, Amazon)..."
        className="block h-[54px] sm:h-[60px] w-full rounded-full border-2 border-[#25473C] bg-[#162B24] pl-14 pr-[124px] sm:pr-[136px] text-[14px] sm:text-[16px] text-[#FDFBF7] shadow-[0_12px_32px_rgba(0,0,0,0.45)] transition-all placeholder:text-[#A8C3B0]/80 focus:border-[#D9A441] focus:outline-none focus:ring-4 focus:ring-[#D9A441]/20"
      />
      <button
        type="submit"
        className="absolute bottom-2 right-2 top-2 rounded-full bg-gradient-to-r from-[#D9A441] to-[#BE8E34] hover:from-[#E5B558] hover:to-[#D9A441] px-5 sm:px-6 text-[13px] sm:text-[15px] font-heading font-bold text-[#16241F] shadow-md transition-all flex items-center gap-1.5"
      >
        <span>Search</span>
        <ArrowRight size={15} strokeWidth={2.5} />
      </button>
    </form>
  );
}

// ─── Slide content ────────────────────────────────────────────────────────────

function SlideContent({ slide, isFirst, onLinkClick }) {
  const type = slide.slideType;
  const theme = slide.design?.theme === "light" ? "light" : "dark";
  const align = ALIGN[slide.design?.alignment] || ALIGN.left;
  const colors = THEME[theme];
  const { badge, heading, subheading, highlightWord } = slide.content || {};

  const showText = type !== "image_only";
  const showCta = type === "full_cta";
  const globalLink = slide.media?.globalLink;
  const HeadingTag = isFirst ? "h1" : "h2";

  return (
    <>
      {globalLink && !showCta && (
        <SlideLink
          href={globalLink}
          ariaLabel={slide.media?.altText || heading || "Open offer"}
          className="absolute inset-0 z-10 block"
          onClick={(e) => onLinkClick(e, slide, "global")}
        />
      )}

      {isFirst && !(showText && heading) && (
        <h1 className="sr-only">{slide.media?.altText}</h1>
      )}

      {showText && (
        <div className="pointer-events-none absolute inset-0 z-20 mx-auto flex h-full w-full max-w-[1280px] items-center px-4 py-8 sm:px-6 md:py-12 lg:px-8">
          <div
            className={`flex w-full max-w-[650px] flex-col ${align.block} ${
              showCta ? "pointer-events-auto" : ""
            }`}
          >
            {badge && (
              <span
                className={`mb-3 sm:mb-5 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 sm:px-4 sm:py-1.5 text-[11px] sm:text-[12px] md:text-[13px] font-bold tracking-wide shadow-md ${colors.badge}`}
              >
                <Zap size={14} aria-hidden="true" className={colors.badgeIcon} />
                {badge}
              </span>
            )}

            {heading && (
              <HeadingTag
                className={`mb-3 sm:mb-4 font-heading text-[26px] sm:text-[38px] font-extrabold leading-[1.1] tracking-tight md:text-[48px] lg:mb-6 lg:text-[56px] ${colors.heading}`}
              >
                {renderHeading(heading, highlightWord)}
              </HeadingTag>
            )}

            {subheading && (
              <p
                className={`mb-5 sm:mb-8 text-[14px] sm:text-[16px] font-normal leading-[1.6] md:text-[18px] lg:mb-10 ${colors.body}`}
              >
                {subheading}
              </p>
            )}

            {showCta && (
              <>
                <SearchBar />
                <div className={`flex w-full flex-wrap items-center gap-3 sm:gap-4 ${align.row}`}>
                  <CtaButton
                    cta={slide.buttons?.primary}
                    theme={theme}
                    onClick={(e) => onLinkClick(e, slide, "primary")}
                  />
                  <CtaButton
                    cta={slide.buttons?.secondary}
                    theme={theme}
                    onClick={(e) => onLinkClick(e, slide, "secondary")}
                  />
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export default function HeroCarouselClient({ slides = [], fallback = null }) {
  const viewer = useViewer();

  const visibleSlides = useMemo(
    () => slides.filter((s) => s?.media?.desktopUrl && matchesViewer(s, viewer)),
    [slides, viewer],
  );
  const total = visibleSlides.length;

  const [autoplay] = useState(() =>
    Autoplay({
      delay: AUTOPLAY_DELAY,
      playOnInit: false,
      stopOnInteraction: false,
      stopOnMouseEnter: true,
    }),
  );

  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true, duration: 30 }, [autoplay]);
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setSelectedIndex(emblaApi.selectedScrollSnap());
    onSelect();
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
    };
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    if (total > 1 && !viewer.reducedMotion) autoplay.play();
    else autoplay.stop();
  }, [emblaApi, autoplay, total, viewer.reducedMotion]);

  const restartTimer = useCallback(() => {
    if (autoplay.isPlaying()) autoplay.reset();
  }, [autoplay]);

  const scrollPrev = useCallback(() => {
    emblaApi?.scrollPrev();
    restartTimer();
  }, [emblaApi, restartTimer]);

  const scrollNext = useCallback(() => {
    emblaApi?.scrollNext();
    restartTimer();
  }, [emblaApi, restartTimer]);

  const scrollTo = useCallback(
    (index) => {
      emblaApi?.scrollTo(index);
      restartTimer();
    },
    [emblaApi, restartTimer],
  );

  const handleLinkClick = useCallback(
    (e, slide, cta) => {
      if (emblaApi?.clickAllowed && !emblaApi.clickAllowed()) {
        e.preventDefault();
        return;
      }
      trackClick(slide, cta);
    },
    [emblaApi],
  );

  const handleKeyDown = (e) => {
    if (e.target.tagName === "INPUT") return;
    if (e.key === "ArrowLeft") scrollPrev();
    if (e.key === "ArrowRight") scrollNext();
  };

  if (total === 0) return fallback;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured offers"
      onKeyDown={handleKeyDown}
      className="group relative w-full overflow-hidden border-b border-[#25473C] bg-[#10201B] font-sans"
    >
      <div ref={emblaRef} className="relative w-full overflow-hidden">
        <div className="flex items-start touch-pan-y">
          {visibleSlides.map((slide, index) => {
            const media = slide.media || {};
            const overlay = slide.design?.overlay;
            const isActive = index === selectedIndex;
            const showOverlay =
              overlay?.active === true &&
              clampOpacity(overlay.opacity) > 0 &&
              slide.slideType !== "image_only";

            return (
              <div
                key={slide._id || index}
                role="group"
                aria-roledescription="slide"
                aria-label={`${index + 1} of ${total}`}
                className="relative w-full min-w-0 flex-[0_0_100%] select-none bg-[#10201B]"
              >
                <div className="relative z-0 w-full">
                  {media.mediaType === "video" ? (
                    <SlideVideo
                      media={media}
                      isActive={isActive}
                      isMobile={viewer.isMobile}
                      ready={viewer.ready}
                      priority={index === 0}
                    />
                  ) : (
                    <SlideImage media={media} priority={index === 0} />
                  )}
                </div>

                {showOverlay && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-[1]"
                    style={overlayStyle(overlay, slide.design?.alignment)}
                  />
                )}

                <SlideContent
                  slide={slide}
                  isFirst={index === 0}
                  onLinkClick={handleLinkClick}
                />
              </div>
            );
          })}
        </div>
      </div>

      {total > 1 && (
        <>
          <button
            type="button"
            onClick={scrollPrev}
            aria-label="Previous slide"
            className="absolute left-4 top-1/2 z-40 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-[#25473C] bg-[#162B24]/85 text-[#FDFBF7] opacity-0 shadow-md backdrop-blur-md transition-opacity hover:border-[#D9A441] hover:text-[#D9A441] focus-visible:opacity-100 group-hover:opacity-100 md:flex"
          >
            <ChevronLeft size={24} />
          </button>
          <button
            type="button"
            onClick={scrollNext}
            aria-label="Next slide"
            className="absolute right-4 top-1/2 z-40 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-[#25473C] bg-[#162B24]/85 text-[#FDFBF7] opacity-0 shadow-md backdrop-blur-md transition-opacity hover:border-[#D9A441] hover:text-[#D9A441] focus-visible:opacity-100 group-hover:opacity-100 md:flex"
          >
            <ChevronRight size={24} />
          </button>

          <div className="absolute bottom-4 sm:bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2">
            {visibleSlides.map((slide, index) => (
              <button
                type="button"
                key={slide._id || index}
                onClick={() => scrollTo(index)}
                aria-label={`Go to slide ${index + 1}`}
                aria-current={selectedIndex === index ? "true" : undefined}
                className={`h-2 rounded-full transition-all duration-300 ${
                  selectedIndex === index
                    ? "w-8 bg-[#D9A441]"
                    : "w-2 bg-[#A8C3B0]/50 hover:bg-[#A8C3B0]"
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}