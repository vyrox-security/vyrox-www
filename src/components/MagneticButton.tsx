/* =============================================================
   Magnetic button: a link styled as a button that leans towards
   the pointer as it comes near (React Bits Magnet). Only the
   calls to action get it, so the pull itself says "this is the
   thing to press". Magnet ignores touch and reduced motion on
   its own, so on a phone this is just the link.
   ============================================================= */

import type { ReactNode } from "react";
import Magnet from "@/components/reactbits/Magnet";

interface MagneticButtonProps {
  href: string;
  children: ReactNode;
  /** Classes for the link itself, usually "btn btn-primary". */
  className?: string;
}

/** A call-to-action link with a gentle magnetic pull. */
export default function MagneticButton({ href, children, className }: MagneticButtonProps) {
  return (
    // 60px of reach and a 10px cap: enough to feel the pull as you approach,
    // never so much that the button slides away from a click.
    <Magnet padding={60} magnetStrength={3} maxOffset={10}>
      <a href={href} className={className}>
        {children}
      </a>
    </Magnet>
  );
}
