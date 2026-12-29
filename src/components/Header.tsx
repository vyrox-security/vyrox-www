"use client";

/* =============================================================
   Site header: one rounded pill, dead centre, holding the whole
   header. Brand on the left, the section links in the middle,
   the access button on the right, so the eye has one object to
   find instead of three things spread across the width.

   The pill is the one piece of chrome that answers the pointer.
   A soft highlight slides to whichever link you're on (CSS
   anchor positioning, no JS), and a light follows the pointer
   across the glass and lights the rim in ember. The only script
   here writes the pointer position into two custom properties;
   all the drawing happens in globals.css.

   One list serves every width. On a phone the pill runs the width
   of the screen and the list is a native popover opened by the
   Menu button, so Escape, light dismiss and focus handling come
   from the browser rather than from me. From 64rem up the same
   list is shown inline inside the pill.
   ============================================================= */

import Image from "next/image";
import type { MouseEvent, PointerEvent } from "react";
import { Menu } from "lucide-react";

const NAV = [
  { href: "#how", label: "How it works" },
  { href: "#record", label: "The record" },
  { href: "#access", label: "Pricing" },
  { href: "https://docs.vyrox.dev", label: "Docs" },
];

/**
 * Write the pointer's position on the pill into --spot-x and --spot-y.
 * I set the properties directly instead of holding them in React state:
 * re-rendering the header on every pointermove would be pure waste.
 */
function trackSpot(e: PointerEvent<HTMLDivElement>) {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  el.style.setProperty("--spot-x", `${e.clientX - r.left}px`);
  el.style.setProperty("--spot-y", `${e.clientY - r.top}px`);
}

/**
 * Close the phone menu once a link is chosen. Light dismiss only covers
 * clicks outside the popover, and an in-page link doesn't leave the page,
 * so without this the panel would stay open over the section you jumped to.
 */
function closeOnNavigate(e: MouseEvent<HTMLUListElement>) {
  const list = e.currentTarget;
  if ((e.target as Element).closest("a") && list.matches(":popover-open")) list.hidePopover();
}

/** Fixed header: brand, section links and the access CTA, all in one pointer-responsive pill. */
export default function Header() {
  return (
    <header className="site-header">
      {/* The pointer is tracked on the whole pill, not just the links, so
          the glow follows you over the brand and the button too. */}
      <div className="nav-shell" onPointerMove={trackSpot}>
        <a
          href="#"
          className="mr-auto flex items-center gap-2.5 rounded-control lg:mr-0"
          aria-label="Vyrox Security home"
        >
          <Image src="/vyrox-mark.png" alt="" width={581} height={569} priority className="size-6 object-contain" />
          <span className="whitespace-nowrap text-lead font-bold tracking-[-0.01em]">
            Vyrox <span className="font-normal text-ink-2">Security</span>
          </span>
        </a>

        <nav aria-label="Primary">
          <button type="button" className="nav-menu-btn" popoverTarget="site-menu" aria-controls="site-menu">
            <Menu aria-hidden="true" className="size-4" />
            Menu
          </button>
          {/* No link is marked aria-current: this is one page of in-page
              anchors, and none of them is "the page you are on". */}
          <ul id="site-menu" popover="auto" className="nav-pill" onClick={closeOnNavigate}>
            {NAV.map((n) => (
              <li key={n.href}>
                <a href={n.href}>{n.label}</a>
              </li>
            ))}
          </ul>
        </nav>

        <a href="#access" className="btn btn-primary hidden min-h-10 px-5 text-ui sm:inline-flex">
          Request access
        </a>
      </div>
    </header>
  );
}
