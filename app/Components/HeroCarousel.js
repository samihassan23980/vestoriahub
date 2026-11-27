import HeroFallback from "./HeroFallback";
import HeroCarouselClient from "./HeroCarouselClient";

async function getHeroSlides() {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

    const res = await fetch(
      `${baseUrl}/api/admin/hero-slides?live=true&status=active&limit=20&page=1`,
      { next: { revalidate: 60 } }
    );

    if (!res.ok) return [];

    const data = await res.json();
    return Array.isArray(data.slides)
      ? data.slides.filter((slide) => {
          const statusAllowed =
            slide.status === "active" || slide.status === "scheduled";
          const hasDesktopMedia = Boolean(slide.media?.desktopUrl);
          return statusAllowed && hasDesktopMedia;
        })
      : [];
  } catch (error) {
    console.error("Failed to fetch hero slides on server:", error);
    return [];
  }
}

export default async function HeroCarousel() {
  const slides = await getHeroSlides();

  if (!slides.length) return <HeroFallback />;

  // Fallback tab dikhega jab client par country/device filter ke baad koi slide na bache
  return <HeroCarouselClient slides={slides} fallback={<HeroFallback />} />;
}