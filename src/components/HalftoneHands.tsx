"use client";

/* =============================================================
   Halftone hands: the machine's hand and the person's hand,
   reaching for the V from either edge of the screen.

   This is the one picture that tells the whole product story,
   so it gets the one expensive effect on the page. Each hand is
   a small photo I resample into a grid of square pixels that
   keep the photo's own colours: the robot's white plates and
   brass joints, the person's skin. The pixels scatter away from
   a mouse pointer and spring back.

   On load, once: the pixels assemble, then both hands reach in
   until the fingertips nearly touch the V, and stay there. The
   person moves first and the machine answers a beat later, and
   the V's glow swells as they close in. It's over in under three
   seconds, so it needs no pause control (WCAG 2.2.2 only asks
   for one past five), and with reduced motion I skip straight to
   the final pose.

   Each arm runs from its fingertip out past the screen edge by
   exactly the reach distance, so the arm meets the edge at the
   start of the reach and at the end of it, and the place where
   the photo was cropped never shows.

   Where the files came from: both hands are one picture of a
   robot hand and a human hand reaching for each other on black.
   I split it at the empty gap between the fingertips, trimmed
   each half and exported them at native size as WebP files in
   public/hero. Black matters: the sampler treats anything darker
   than MIN_LUMA as empty, so there are no cut-out masks.
   TODO(me): confirm the licence of the source picture before launch.

   Cost: a few thousand pixels in one fill() per colour bucket.
   The loop only runs while something moves and stops itself
   after, so an idle hero costs nothing.
   ============================================================= */

import { useEffect, useRef, type RefObject } from "react";

type Shape = "square" | "round";

interface HandSource {
  src: string;
  /** The side of the V this hand sits on. Its fingertip is on the edge facing the V. */
  side: "left" | "right";
  /** The file's size in px; I scale each hand so its arm spans tip to screen edge. */
  width: number;
  height: number;
  /** Fingertip height as a fraction of the image height, measured on the trimmed file. */
  tipY: number;
  /** Square reads as pixels, round as print halftone. Both hands are pixels now. */
  shape: Shape;
}

const HANDS: readonly HandSource[] = [
  { src: "/hero/hand-machine.webp", side: "left", width: 371, height: 168, tipY: 0.47, shape: "square" },
  { src: "/hero/hand-human.webp", side: "right", width: 315, height: 133, tipY: 0.331, shape: "square" },
];

// Cells darker than this are background. The source sits on black, and 0.07
// clears its JPEG noise (measured at 0.033 for the 99th percentile).
const MIN_LUMA = 0.07;
// Pointer repulsion, in CSS pixels and "pixels per 60 Hz frame" of push.
const REPEL_RADIUS = 120;
const REPEL_FORCE = 2.4;
// Spring back home. These two give a slightly underdamped return: pixels
// overshoot a hair, which reads as physical rather than tweened.
const SPRING = 0.05;
const DAMPING = 0.84;
// Below this much motion (summed over x and y, per pixel) I call the field
// settled and let the loop stop.
const REST_EPSILON = 0.03;
const INTRO_FADE_MS = 650;

// The reach. Fingertip distance from the V's centre, in V widths, before and
// after: 0.56 stops just outside the V's half-width of 0.5, almost touching.
const START_GAP = 1.5;
const TOUCH_GAP = 0.56;
// It starts while the pixels are still assembling, so the two moments read
// as one gesture, and the person leads the machine by REACH_LAG_MS.
const REACH_DELAY_MS = 350;
const REACH_MS = 2200;
const REACH_LAG_MS = 220;
// The hands rise this many px as they reach, so the motion isn't a flat slide.
const REACH_LIFT = 4;
const TAU = Math.PI * 2;

/**
 * Every pixel of both hands in flat typed arrays, sorted by colour bucket so
 * drawing is one fillStyle change and one fill() per bucket rather than per
 * pixel. Bucket b covers pixels [bucketStart[b], bucketStart[b + 1]), and all
 * of a bucket's pixels belong to one hand, which is how the reach knows which
 * way to move them without a per-pixel lookup.
 */
interface Field {
  count: number;
  hx: Float32Array; // home position, CSS px
  hy: Float32Array;
  ox: Float32Array; // current spring offset from home
  oy: Float32Array;
  vx: Float32Array; // velocity, CSS px per 60 Hz frame
  vy: Float32Array;
  size: Float32Array; // radius for round pixels, half the side for squares
  bucketStart: Int32Array;
  bucketColor: string[];
  bucketShape: Shape[];
  bucketLeft: boolean[];
  /** How far each fingertip travels during the reach, in CSS px. */
  reach: number;
}

/** Where the two fingertips should meet: the V's centre and width, in canvas CSS px. */
interface Meet {
  x: number;
  y: number;
  width: number;
}

/** The reach's contribution on top of the springs: each hand's x shift and the shared lift. */
interface Pose {
  left: number;
  right: number;
  lift: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Ease in and out on a cubic: a slow start, and a long slow approach at the
 * end, so the fingertips seem to hesitate before contact rather than
 * docking like a machine part.
 */
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

/** Load one image and wait until it is decoded, so sampling never sees a half-painted file. */
async function loadImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  await img.decode();
  return img;
}

/**
 * Resample both hands into pixels for a canvas of the given width. Each
 * fingertip starts START_GAP V-widths from the V's centre, and each arm runs
 * from there to the screen edge plus the reach distance.
 *
 * @param images decoded images, in HANDS order
 * @param width  canvas width in CSS px
 * @param meet   the V's centre and width in canvas CSS px
 * @param intro  scatter the pixels outwards so the spring pulls them into place
 * @returns the pixel field, ready to step and draw
 */
function buildField(images: readonly HTMLImageElement[], width: number, meet: Meet, intro: boolean): Field {
  const reach = meet.width * (START_GAP - TOUCH_GAP);
  const leftTip = meet.x - meet.width * START_GAP;
  const rightTip = meet.x + meet.width * START_GAP;
  // Each hand's drawn width: fingertip to screen edge, plus the reach so the
  // arm still meets the edge once it has moved in. The two hands get their
  // own scale from this, so the smaller source hand is drawn a little larger.
  const spans = HANDS.map((hand) => Math.max(0, hand.side === "left" ? leftTip + reach : width + reach - rightTip));
  // One pixel pitch for both hands, so they read as one picture. ~95 pixels
  // across the wider arm looks right on a desktop; the clamp keeps them from
  // turning to dust on a phone or to tiles on a big monitor.
  const spacing = clamp(Math.max(...spans) / 95, 4.5, 7);

  // I collect pixels grouped by bucket key first, then flatten. A Map keeps
  // insertion order, so the machine's buckets draw before the human's.
  const groups = new Map<number, { color: string; shape: Shape; fromLeft: boolean; dots: number[] }>();
  let count = 0;

  // One scratch canvas for sampling, sized per hand. willReadFrequently keeps
  // the backing store on the CPU, which is what getImageData wants.
  const scratch = document.createElement("canvas");
  const sctx = scratch.getContext("2d", { willReadFrequently: true });
  if (!sctx) throw new Error("2D canvas context unavailable for sampling");

  HANDS.forEach((hand, h) => {
    const drawW = spans[h];
    // A stage too narrow to fit the V and a fingertip leaves nothing to draw.
    if (drawW < spacing * 4) return;
    const img = images[h];
    const drawH = hand.height * (drawW / hand.width);
    const x0 = hand.side === "left" ? -reach : rightTip;
    const y0 = meet.y - hand.tipY * drawH;
    const cols = Math.max(1, Math.round(drawW / spacing));
    const rows = Math.max(1, Math.round(drawH / spacing));
    // The grid's real pitch, so the arm ends exactly where I computed.
    const pitchX = drawW / cols;
    const pitchY = drawH / rows;

    // Drawing the photo at one pixel per cell lets the browser average each
    // cell for me, which is far cheaper than averaging blocks in JS.
    scratch.width = cols;
    scratch.height = rows;
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = "high";
    sctx.clearRect(0, 0, cols, rows);
    sctx.drawImage(img, 0, 0, cols, rows);
    const px = sctx.getImageData(0, 0, cols, rows).data;

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const i = (row * cols + col) * 4;
        const r = px[i];
        const g = px[i + 1];
        const b = px[i + 2];
        const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        if (luma < MIN_LUMA) continue;

        // Colour is the photo's own, quantised to 4 bits a channel. 16 levels
        // is below what you can tell apart at this pixel size, and it caps
        // the palette at a few hundred buckets, so a frame is a few hundred
        // fills instead of one per pixel.
        const qr = r >> 4;
        const qg = g >> 4;
        const qb = b >> 4;
        const key = h * 4096 + ((qr << 8) | (qg << 4) | qb);

        let group = groups.get(key);
        if (!group) {
          group = {
            color: `rgb(${qr * 16 + 8} ${qg * 16 + 8} ${qb * 16 + 8})`,
            shape: hand.shape,
            fromLeft: hand.side === "left",
            dots: [],
          };
          groups.set(key, group);
        }
        // Pixels stay close to a full cell so the picture reads as pixels;
        // brightness only trims them a little.
        const size = Math.min(pitchX, pitchY) * (hand.shape === "square" ? 0.44 : 0.5) * (0.45 + 0.55 * Math.sqrt(luma));
        // 0 at the fingertip, 1 at the far end of the arm; staggers the intro.
        const u = col / cols;
        const fromTip = hand.side === "left" ? 1 - u : u;
        group.dots.push(x0 + (col + 0.5) * pitchX, y0 + (row + 0.5) * pitchY, size, fromTip);
        count++;
      }
    }
  });

  const field: Field = {
    count,
    hx: new Float32Array(count),
    hy: new Float32Array(count),
    ox: new Float32Array(count),
    oy: new Float32Array(count),
    vx: new Float32Array(count),
    vy: new Float32Array(count),
    size: new Float32Array(count),
    bucketStart: new Int32Array(groups.size + 1),
    bucketColor: [],
    bucketShape: [],
    bucketLeft: [],
    reach,
  };

  let n = 0;
  let b = 0;
  for (const group of groups.values()) {
    field.bucketStart[b++] = n;
    field.bucketColor.push(group.color);
    field.bucketShape.push(group.shape);
    field.bucketLeft.push(group.fromLeft);
    for (let k = 0; k < group.dots.length; k += 4) {
      field.hx[n] = group.dots[k];
      field.hy[n] = group.dots[k + 1];
      field.size[n] = group.dots[k + 2];
      if (intro) {
        // Pixels start pushed outwards, further the further they are from
        // the fingertip, so each hand sweeps in from its own side and the
        // tips land first. The spring does the rest; there is no tween here.
        const travel = 40 + group.dots[k + 3] * 260 + Math.random() * 70;
        field.ox[n] = group.fromLeft ? -travel : travel;
        field.oy[n] = (Math.random() - 0.5) * 70;
      }
      n++;
    }
  }
  field.bucketStart[b] = n;
  return field;
}

/**
 * Advance the springs by t frames (1 at 60 Hz, 0.5 at 120 Hz) and push
 * pixels away from the pointer when there is one. The pointer test uses each
 * pixel's drawn position, reach included, so you push what you see.
 *
 * @returns the largest per-pixel motion this step, used to decide when to stop
 */
function stepField(f: Field, t: number, pose: Pose, hasPointer: boolean, px: number, py: number): number {
  const damp = Math.pow(DAMPING, t);
  const r2 = REPEL_RADIUS * REPEL_RADIUS;
  let energy = 0;
  for (let b = 0; b < f.bucketColor.length; b++) {
    const shift = f.bucketLeft[b] ? pose.left : pose.right;
    const end = f.bucketStart[b + 1];
    for (let i = f.bucketStart[b]; i < end; i++) {
      let vx = f.vx[i];
      let vy = f.vy[i];
      const ox = f.ox[i];
      const oy = f.oy[i];

      if (hasPointer) {
        const dx = f.hx[i] + ox + shift - px;
        const dy = f.hy[i] + oy - pose.lift - py;
        const d2 = dx * dx + dy * dy;
        // The 0.01 floor avoids dividing by zero when the pointer sits exactly on a pixel.
        if (d2 < r2 && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const push = (1 - d / REPEL_RADIUS) * REPEL_FORCE * t;
          vx += (dx / d) * push;
          vy += (dy / d) * push;
        }
      }

      vx = (vx - ox * SPRING * t) * damp;
      vy = (vy - oy * SPRING * t) * damp;
      f.vx[i] = vx;
      f.vy[i] = vy;
      f.ox[i] = ox + vx * t;
      f.oy[i] = oy + vy * t;

      // With a pointer present the pixels rest pushed aside, so only velocity
      // says whether we are still moving. Without one they must also be home.
      const m = Math.abs(vx) + Math.abs(vy) + (hasPointer ? 0 : Math.abs(ox) + Math.abs(oy));
      if (m > energy) energy = m;
    }
  }
  return energy;
}

/** Paint the field at the given pose. The context is already scaled for the device pixel ratio. */
function drawField(ctx: CanvasRenderingContext2D, f: Field, width: number, height: number, alpha: number, pose: Pose) {
  ctx.clearRect(0, 0, width, height);
  ctx.globalAlpha = alpha;
  const lift = pose.lift;
  for (let b = 0; b < f.bucketColor.length; b++) {
    const shift = f.bucketLeft[b] ? pose.left : pose.right;
    const end = f.bucketStart[b + 1];
    ctx.fillStyle = f.bucketColor[b];
    ctx.beginPath();
    if (f.bucketShape[b] === "square") {
      for (let i = f.bucketStart[b]; i < end; i++) {
        const s = f.size[i];
        ctx.rect(f.hx[i] + f.ox[i] + shift - s, f.hy[i] + f.oy[i] - lift - s, s * 2, s * 2);
      }
    } else {
      for (let i = f.bucketStart[b]; i < end; i++) {
        const x = f.hx[i] + f.ox[i] + shift;
        const y = f.hy[i] + f.oy[i] - lift;
        const s = f.size[i];
        // moveTo first, or every arc would be joined to the last by a line.
        ctx.moveTo(x + s, y);
        ctx.arc(x, y, s, 0, TAU);
      }
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

interface HalftoneHandsProps {
  /** The hero section. I listen for the pointer on it, not on the canvas, so text above the canvas still counts. */
  stageRef: RefObject<HTMLElement | null>;
  /** The V's box. The fingertips aim at its centre, and its --reach drives the V's glow. */
  meetRef: RefObject<HTMLElement | null>;
  className?: string;
}

/** Decorative canvas: the two halftone hands reaching for the V. */
export default function HalftoneHands({ stageRef, meetRef, className }: HalftoneHandsProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    const meetEl = meetRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !stage || !meetEl || !ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let images: HTMLImageElement[] | null = null;
    let field: Field | null = null;
    let cssW = 0;
    let cssH = 0;
    let raf = 0;
    let lastFrame = 0;
    let introStart = 0;
    let layoutPending = 0;
    // When the one reach started (performance.now()), or 0 if it never will:
    // with reduced motion, or after a rebuild, the hands are simply in place.
    let reachStart = 0;
    let lastCloseness = "";
    // One pose object, rewritten each frame, so the loop allocates nothing.
    const pose: Pose = { left: 0, right: 0, lift: 0 };
    // The pointer, in canvas CSS px, as plain numbers for the same reason.
    let hasPointer = false;
    let pointerX = 0;
    let pointerY = 0;
    let disposed = false;

    /**
     * Set the pose for this moment of the reach.
     * @returns true while the reach is still under way
     */
    const updatePose = (now: number): boolean => {
      if (!field) return false;
      let person = 1;
      let machine = 1;
      if (reachStart && !reduceMotion.matches) {
        const t = now - reachStart - REACH_DELAY_MS;
        person = easeInOutCubic(clamp(t / REACH_MS, 0, 1));
        machine = easeInOutCubic(clamp((t - REACH_LAG_MS) / REACH_MS, 0, 1));
      }
      pose.left = field.reach * machine;
      pose.right = -field.reach * person;
      const closeness = (person + machine) / 2;
      pose.lift = REACH_LIFT * closeness;
      // The V's glow swells with the reach. Once it's done I drop the
      // property and let the CSS fallback hold the glow at full.
      const value = closeness < 1 ? closeness.toFixed(3) : "";
      if (value !== lastCloseness) {
        if (value) meetEl.style.setProperty("--reach", value);
        else meetEl.style.removeProperty("--reach");
        lastCloseness = value;
      }
      return machine < 1;
    };

    const frame = (now: number) => {
      raf = 0;
      if (!field) return;
      // Real elapsed time, so 120 Hz screens don't run the springs twice as
      // fast. Capped at two frames, so a stalled tab comes back with one
      // gentle step instead of flinging every pixel off screen.
      const dt = lastFrame ? Math.min(now - lastFrame, 1000 / 30) : 1000 / 60;
      lastFrame = now;
      const reaching = updatePose(now);
      const energy = stepField(field, dt / (1000 / 60), pose, hasPointer, pointerX, pointerY);
      const alpha = introStart ? Math.min(1, (now - introStart) / INTRO_FADE_MS) : 1;
      drawField(ctx, field, cssW, cssH, alpha, pose);
      if (reaching || energy > REST_EPSILON || alpha < 1) {
        raf = requestAnimationFrame(frame);
      } else {
        lastFrame = 0;
        introStart = 0;
      }
    };

    const wake = () => {
      if (!raf && field && !reduceMotion.matches) raf = requestAnimationFrame(frame);
    };

    /** Size the backing store and rebuild the pixels for the current layout. */
    const layout = (intro: boolean) => {
      layoutPending = 0;
      if (!images) return;
      cssW = canvas.clientWidth;
      cssH = canvas.clientHeight;
      if (!cssW || !cssH) return;
      // 2x is plenty for pixels this size; 3x phones would more than double
      // the fill cost for no visible gain.
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // I measure the V relative to the canvas, so any transform both share
      // (the scroll-out drift in globals.css) cancels out.
      const c = canvas.getBoundingClientRect();
      const m = meetEl.getBoundingClientRect();
      const meet = { x: m.left + m.width / 2 - c.left, y: m.top + m.height / 2 - c.top, width: m.width };

      const animate = intro && !reduceMotion.matches;
      field = buildField(images, cssW, meet, animate);
      // A rebuild mid-reach (the fonts swapping in, say) keeps reachStart, so
      // the reach carries on from the same moment at the new size.
      if (animate) introStart = reachStart = performance.now();
      const now = performance.now();
      updatePose(now);
      drawField(ctx, field, cssW, cssH, animate ? 0 : 1, pose);
      wake();
    };

    // Resizes come in bursts; one rebuild per frame is enough.
    const scheduleLayout = () => {
      if (!layoutPending) layoutPending = requestAnimationFrame(() => layout(false));
    };

    const onPointerMove = (e: PointerEvent) => {
      // Touch drags are scrolls. Pushing pixels around under a thumb would
      // fight the scroll and burn battery, so only mice and pens count.
      if (e.pointerType === "touch") return;
      const c = canvas.getBoundingClientRect();
      pointerX = e.clientX - c.left;
      pointerY = e.clientY - c.top;
      hasPointer = true;
      wake();
    };
    const onPointerLeave = () => {
      hasPointer = false;
      wake();
    };
    const onMotionChange = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      layout(false);
    };

    // I observe the stage for width changes and the V's parent for height:
    // when the fonts swap in, the headline reflows and the V moves even
    // though the stage itself stays the same size.
    const resizeObserver = new ResizeObserver(scheduleLayout);
    resizeObserver.observe(stage);
    if (meetEl.parentElement) resizeObserver.observe(meetEl.parentElement);
    stage.addEventListener("pointermove", onPointerMove);
    stage.addEventListener("pointerleave", onPointerLeave);
    reduceMotion.addEventListener("change", onMotionChange);

    Promise.all(HANDS.map((h) => loadImage(h.src)))
      .then((loaded) => {
        if (disposed) return;
        images = loaded;
        layout(true);
      })
      .catch((err: unknown) => {
        // The hands are decoration, so the hero works without them. I still
        // log it: a missing file here means a broken deploy, not a slow network.
        console.error("Hero hands failed to load", err);
      });

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(layoutPending);
      resizeObserver.disconnect();
      stage.removeEventListener("pointermove", onPointerMove);
      stage.removeEventListener("pointerleave", onPointerLeave);
      reduceMotion.removeEventListener("change", onMotionChange);
    };
  }, [stageRef, meetRef]);

  return <canvas ref={canvasRef} aria-hidden="true" className={className} />;
}
