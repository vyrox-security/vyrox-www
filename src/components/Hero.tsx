"use client";

/* =============================================================
   Hero: the machine's hand and the person's hand reaching for
   the V, under the one sentence the product stands on.

   Everything here serves that picture. The model sorts (the
   machine's hand, left), a person decides (the human hand,
   right), and the V is where they meet. The headline says the
   same thing in words, one line per hand, and the dotted row at
   the bottom is the five steps every alert goes through, which
   How it works spells out further down.

   Load order is one orchestrated moment: the dots sweep in, the
   V ignites, then the five steps light up left to right. The
   headline and buttons are never hidden for it. If the bundle
   fails, the worst case is a dim mark and dim icons, not a
   blank hero, and the headline paints with the HTML for LCP.
   ============================================================= */

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import HalftoneHands from "@/components/HalftoneHands";
import EmberMark from "@/components/EmberMark";
import MagneticButton from "@/components/MagneticButton";
import { DOTTED, PIPELINE } from "@/components/pipeline";

gsap.registerPlugin(useGSAP);

/** Landing hero: headline, CTAs, the halftone hands, the V, and the five-step row. */
export default function Hero() {
  const stageRef = useRef<HTMLElement>(null);
  const meetRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      // I only tween towards the resting state. The dim first frame comes
      // from CSS under the same media query ([data-intro] in globals.css), so
      // with reduced motion this never runs and everything renders lit.
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap
          .timeline({ defaults: { ease: "expo.out" } })
          // The dots take ~0.6s to land; the V ignites as the fingertips arrive.
          .to("[data-intro='mark']", { opacity: 1, scale: 1, duration: 1.6 }, 0.45)
          .to("[data-intro='step']", { opacity: 1, y: 0, duration: 0.7, stagger: 0.1, ease: "power2.out" }, 1.05);
      });

      return () => mm.revert();
    },
    { scope: stageRef }
  );

  return (
    <section ref={stageRef} aria-labelledby="hero-title" className="hero-stage">
      <HalftoneHands stageRef={stageRef} meetRef={meetRef} className="hero-hands hero-recede" />

      <div className="relative z-10 mx-auto w-full max-w-[60rem] px-6 pt-[clamp(7rem,15svh,10rem)] text-center">
        <h1 id="hero-title" className="text-balance text-display">
          <span className="block">The model sorts every alert.</span>
          <span className="block text-ink/50">A person makes every call.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-[46rem] text-pretty text-lead text-ink-2">
          AI triage for your EDR alerts. Nothing gets contained until your analyst approves.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-7 gap-y-4">
          <MagneticButton href="#access" className="btn btn-primary">
            Request access
          </MagneticButton>
          <a href="#how" className="link-quiet">
            See how it works
          </a>
        </div>
      </div>

      {/* The V takes whatever height is left between the copy and the step
          row, so it always sits in the open space. The hands read its box
          and meet at its centre. */}
      <div className="hero-scene hero-recede">
        <div ref={meetRef}>
          <EmberMark stageRef={stageRef} />
        </div>
      </div>

      <ol aria-label="What happens to every alert" className="hero-steps">
        {PIPELINE.map(({ Icon, label }) => (
          <li key={label}>
            <span data-intro="step" className="grid">
              <Icon aria-hidden="true" className="size-7" strokeWidth={1.75} {...DOTTED} />
            </span>
            <span className="sr-only sm:not-sr-only sm:whitespace-nowrap sm:text-small sm:text-ink-3">{label}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
