"use client";

/* =============================================================
   Hero: a plain headline on the left, and on the right the one
   thing I want people to remember, the product itself as two
   layered frosted panes. The work queue sits behind; the
   evidence-pack check lands over its corner, and the blurred
   rows show through the glass. Everything around it stays quiet.
   ============================================================= */

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { QueueWindow, EvidenceWindow } from "@/components/console";

gsap.registerPlugin(useGSAP);

/**
 * Landing hero. The only orchestrated motion on the whole page lives here:
 * the queue pane settles in, then the evidence pane lands on top of it.
 */
export default function Hero() {
  const panesRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      // I only tween towards the resting state. The hidden first frame comes
      // from CSS under the same media query ([data-hero-pane] in globals.css),
      // so with reduced motion this branch never runs and the panes simply
      // render in place, and in a browser that can't evaluate the CSS gate the
      // panes are already visible and these tweens are no-ops.
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap
          .timeline({ defaults: { ease: "power2.out", duration: 0.5 } })
          .to("[data-hero-pane='queue']", { opacity: 1, y: 0 }, 0.1)
          .to("[data-hero-pane='evidence']", { opacity: 1, y: 0 }, 0.45);
      });

      return () => mm.revert();
    },
    { scope: panesRef }
  );

  return (
    <section
      aria-labelledby="hero-title"
      className="mx-auto grid max-w-[72rem] items-center gap-14 px-5 pb-24 pt-14 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-12 lg:pb-48 lg:pt-24"
    >
      <div>
        <h1 id="hero-title" className="text-balance text-h3 sm:text-h1">
          Triage every client&apos;s EDR alerts, and prove what you did.
        </h1>
        <p className="mt-6 max-w-[34rem] text-lead text-ink-2">
          Vyrox sorts the alerts your EDRs already send, with rules first and a model second. Nothing is
          contained until a person approves it, and every step goes into a signed audit trail your clients can
          verify themselves.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <a href="#access" className="btn btn-primary">
            Request access
          </a>
          <a href="https://docs.vyrox.dev" className="btn btn-secondary">
            Read the docs
          </a>
        </div>
      </div>

      {/* The panes. I place the evidence pane by its top edge, a fixed 3.75rem
          above the queue's bottom, rather than by its own bottom. 3.75rem is
          the queue's last row (one line, since "nmap scan" never wraps) plus
          the window's bottom padding, so the pane's top lands on the divider
          above that row: it hides the whole closed row and nothing of the row
          above it. I measured this in the browser at 1024 and 1440 wide; a
          longer title there wraps, and its first line pokes out above the
          pane, so keep that alert's title short. Below lg the columns are narrow and rows wrap to
          two lines, so there I keep the overlap to the queue's bottom padding
          and let the stacked edges do the layering. From lg the pane hangs into
          the gutter, which is why the section has extra bottom padding there. */}
      <div>
        <div ref={panesRef} className="relative">
          <div data-hero-pane="queue">
            <QueueWindow />
          </div>
          <div
            data-hero-pane="evidence"
            className="relative z-10 -mt-5 ml-auto mr-3 w-[min(88%,20rem)] sm:mr-6 lg:absolute lg:-left-8 lg:top-[calc(100%-3.75rem)] lg:m-0 lg:w-[19rem]"
          >
            <EvidenceWindow />
          </div>
        </div>
        <p className="mt-5 text-small text-ink-3 lg:ml-auto lg:mt-4 lg:max-w-[15rem] lg:text-right">
          Example data. The clients shown are made up.
        </p>
      </div>
    </section>
  );
}
