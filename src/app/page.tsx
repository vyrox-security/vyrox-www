import Header from "@/components/Header";
import Hero from "@/components/Hero";
import AlertStory from "@/components/AlertStory";
import Pricing from "@/components/Pricing";
import Footer from "@/components/Footer";

/**
 * Landing page, top to bottom:
 *  1. Hero        - headline, the two CTAs, the pixel hands reaching for the V
 *  2. AlertStory  - be the analyst for one alert (#how), then try to change
 *                   the record your decision wrote (#record)
 *  3. Pricing     - the free 30-day design-partner pilot
 *  Footer         - the final call to action and the links
 *
 * Header and Footer sit outside <main> so they become the banner and
 * contentinfo landmarks; the skip link jumps past the sticky nav.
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
        <Pricing />
      </main>
      <Footer />
    </>
  );
}
