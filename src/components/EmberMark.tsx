"use client";

/* =============================================================
   Ember mark: the Vyrox V as a solid, lit object, hanging where
   the two hands meet.

   It is the V from vyrox-mark.png, traced once into an 8-point
   polygon and extruded the cheap way: LAYERS copies of the same
   clip-path stacked along Z inside a preserve-3d box. The front
   face carries the light; each layer behind it is a little
   darker, so the stack reads as a solid edge once it tilts. No
   WebGL and no canvas, just transforms the compositor already
   knows how to do.

   At rest it holds a slight three-quarter turn so the depth is
   visible without any motion. With a mouse it turns to face the
   pointer, eased by GSAP's quickTo so it lags behind like
   something with weight. The mark itself never moves on its own;
   its glow swells once as the hands reach for it on load (driven
   from HalftoneHands), and then holds still.
   ============================================================= */

import { useEffect, useRef, type RefObject } from "react";
import gsap from "gsap";

const LAYERS = 12;
// Depth per layer in px. Twelve layers at 1.6px gives a ~18px slab, about a
// sixth of the mark's width, which is as thick as the PNG's flat V can look
// before it stops reading as the same logo.
const LAYER_DEPTH = 1.6;
// The resting three-quarter turn, and how far the pointer can push it.
const REST_X = 8;
const REST_Y = -22;
const REACH_X = 16;
const REACH_Y = 30;

interface EmberMarkProps {
  /** The hero section; the mark follows the pointer anywhere inside it. */
  stageRef: RefObject<HTMLElement | null>;
}

/** The extruded, pointer-following V at the centre of the hero. */
export default function EmberMark({ stageRef }: EmberMarkProps) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<HTMLSpanElement>(null);

  // A passive effect on purpose, not useGSAP. useGSAP runs as a layout
  // effect, and React runs a child's layout effects before it attaches the
  // parent's refs, so stageRef (the Hero's <section>) is still null there and
  // the tilt silently never wires up. Passive effects run after every ref in
  // the commit is attached. The resting turn lives in CSS, so nothing visible
  // waits on this effect.
  useEffect(() => {
    const body = bodyRef.current;
    const sheen = sheenRef.current;
    const stage = stageRef.current;
    if (!body || !sheen || !stage) return;

    const mm = gsap.matchMedia();
    // Only for a real hovering pointer with motion welcome. A phone has no
    // hover to follow, and its first tap would just jerk the mark around.
    mm.add("(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)", () => {
      // CSS already holds the same resting turn, so this set changes nothing
      // visually. It hands the transform to GSAP so quickTo starts from known
      // numbers instead of decomposing a matrix, and mm.revert() hands it
      // back to CSS.
      gsap.set(body, { rotationX: REST_X, rotationY: REST_Y });
      const ease = { duration: 1.1, ease: "power3.out" };
      const toX = gsap.quickTo(body, "rotationX", ease);
      const toY = gsap.quickTo(body, "rotationY", ease);
      const toSheen = gsap.quickTo(sheen, "xPercent", ease);

      const onMove = (e: PointerEvent) => {
        const r = stage.getBoundingClientRect();
        // -1..1 across the stage, so the turn doesn't depend on screen size.
        const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
        const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
        toY(REST_Y + nx * REACH_Y);
        toX(REST_X - ny * REACH_X);
        // The highlight slides the opposite way to the turn, the way a real
        // reflection crosses a surface as it rotates under a light.
        toSheen(nx * -18);
      };
      const onLeave = () => {
        toX(REST_X);
        toY(REST_Y);
        toSheen(0);
      };

      stage.addEventListener("pointermove", onMove);
      stage.addEventListener("pointerleave", onLeave);
      return () => {
        stage.removeEventListener("pointermove", onMove);
        stage.removeEventListener("pointerleave", onLeave);
      };
    });

    return () => mm.revert();
  }, [stageRef]);

  return (
    <div className="ember" data-intro="mark" aria-hidden="true">
      <div className="ember-rays" />
      <div className="ember-glow" />
      <div ref={bodyRef} className="ember-body">
        {Array.from({ length: LAYERS }, (_, i) => (
          <span
            key={i}
            className="ember-face"
            style={{
              transform: `translateZ(${-i * LAYER_DEPTH}px)`,
              // The front face (i = 0) gets its gradient from CSS; the rest
              // darken towards the back so the edge reads as a lit solid.
              background:
                i === 0
                  ? undefined
                  : `color-mix(in oklab, var(--color-ember), #160401 ${Math.round(35 + (i / (LAYERS - 1)) * 55)}%)`,
            }}
          >
            {i === 0 && <span ref={sheenRef} className="ember-sheen" />}
          </span>
        ))}
      </div>
    </div>
  );
}
