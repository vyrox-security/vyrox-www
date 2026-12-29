import Header from "@/components/Header";
import Hero from "@/components/Hero";
import AlertStory from "@/components/AlertStory";
import Pilot from "@/components/Pilot";
import Footer from "@/components/Footer";

/**
 * Landing page, top to bottom:
 *  1. Hero        - headline, the two CTAs, the pixel hands reaching for the V
 *  2. AlertStory  - a step tour of one alert beside the console (#how),
 *                   then try to change the record your decision wrote (#record)
 *  3. Pilot       - the free 30-day pilot as a printed receipt, and the ask (#access)
 *  Footer         - brand, release and links
 *
 * Header and Footer sit outside <main> so they become the banner and
 * contentinfo landmarks; the skip link jumps past the fixed nav.
 */
export default function Home() {
  return (
    <>
      <a
        href="#main"
        className="btn btn-primary sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50"
      >
        Skip to content
      </a>
      <Header />
      <main id="main">
        <Hero />
        <AlertStory />
        <Pilot />
      </main>
      <Footer />
    </>
  );
}
