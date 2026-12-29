"use client";

/* =============================================================
   The How it works video.

   It plays muted on its own once 40% of it is on screen and
   pauses when it scrolls away, the way a GIF would, so it costs
   nothing until someone's looking. If you pause it yourself, I
   leave it paused when you scroll back. Under reduced motion it
   never starts by itself: the poster and the play button wait.

   It never plays sound, so play is the only control. The
   captions are burned into the frames and a screen reader can't
   read those, so I hand it the transcript instead, out of the
   chapters.json that video/build.sh writes from the same voice
   timeline that cut the video.
   ============================================================= */

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import CHAPTERS from "@/lib/chapters.json";

/** Everything the captions say, start to end, as one paragraph. */
const TRANSCRIPT = CHAPTERS.map((c) => c.said).join(" ");

/**
 * play() rejects when the browser blocks it or a pause() interrupts it.
 * Both leave the video paused with the play button showing, which is the
 * right state, so there's nothing to handle.
 */
const play = (v: HTMLVideoElement) => void v.play().catch(() => {});

/** The demo video in its glass frame, with its play button. */
export default function DemoVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const userPaused = useRef(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    // React sets muted as a property only, and only muted video may autoplay.
    v.muted = true;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.intersectionRatio < 0.4) v.pause();
        else if (!userPaused.current) play(v);
      },
      { threshold: 0.4 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);

  /** Play or pause, and remember a pause so scrolling doesn't undo it. */
  const toggle = () => {
    const v = video.current!;
    userPaused.current = !v.paused;
    if (v.paused) play(v);
    else v.pause();
  };

  return (
    <div className="demo-frame mt-14 lg:mt-20">
      <video
        ref={video}
        src="/demo/how-it-works.mp4"
        poster="/demo/poster.webp"
        muted
        playsInline
        preload="metadata"
        aria-label="How it works: a 39-second walk through the Vyrox console, with captions."
        aria-describedby="demo-transcript"
        onClick={toggle}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <p id="demo-transcript" className="sr-only">
        {TRANSCRIPT}
      </p>
      <div className="demo-controls">
        <button type="button" className="demo-btn" aria-label={playing ? "Pause" : "Play"} onClick={toggle}>
          {playing ? <Pause aria-hidden="true" className="size-4" /> : <Play aria-hidden="true" className="size-4" />}
        </button>
      </div>
    </div>
  );
}
