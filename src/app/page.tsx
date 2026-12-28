import Header from "@/components/Header";
import Hero from "@/components/Hero";
import HowItWorks from "@/components/HowItWorks";
import Personas from "@/components/Personas";
import TrustModel from "@/components/TrustModel";
import Pricing from "@/components/Pricing";
import Footer from "@/components/Footer";

/**
 * Landing page, top to bottom:
 *  1. Hero        - headline, the two CTAs, the pixel hands reaching for the V
 *  2. HowItWorks  - the five steps every alert goes through, in order
 *  3. Personas    - who it's for: MSSPs and MDR vs lean in-house teams
 *  4. TrustModel  - what you can check yourself without trusting us
 *  5. Pricing     - the free 30-day design-partner pilot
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
        <HowItWorks />
        <Personas />
        <TrustModel />
        <Pricing />
      </main>
      <Footer />
    </>
  );
}
