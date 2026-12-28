"use client";

/* =============================================================
   Alert story: everything between the hero and the pilot. You
   follow one alert through the five steps and, halfway down, the
   page stops and waits for you to make the call. Then you get to
   try to change the record your decision just wrote.

   The page enacts the product instead of describing it: the model
   can't act, so neither does the page, until a person (you)
   presses Approve. Skip the decision and scroll on, and the later
   steps say so honestly instead of pretending it happened.

   State lives here because two sections share it: the decision
   drives both the case file and the audit chain. Scroll position
   picks the active step via one IntersectionObserver watching a
   thin band of the viewport, so nothing runs on scroll.
   ============================================================= */

import { useEffect, useRef, useState, type ReactNode } from "react";
import AuditChain from "@/components/AuditChain";
import CaseFile from "@/components/CaseFile";
import { CASE, storyEntries, type Decision } from "@/lib/story";

/** One step of the story: its heading and body for the current decision. */
interface Step {
  title: (d: Decision) => string;
  body: (d: Decision) => ReactNode;
}

const STEPS: readonly Step[] = [
  {
    title: () => `${CASE.times.alert.slice(0, 5)}. An alert lands.`,
    body: () =>
      `${CASE.edr} flags encoded PowerShell on ${CASE.host}, a finance laptop at ${CASE.client}. Vyrox checks it really came from ${CASE.edr} and files it under that client.`,
  },
  {
    title: () => "Rules first, then a model.",
    body: () => `No rule settles it, so a model reads it: likely credential theft, ${CASE.confidence}% sure. It writes down why. It can't press anything.`,
  },
  {
    title: () => "Your call.",
    body: () => `Isolate ${CASE.host} from the network? Nothing touches the host until you decide.`,
  },
  {
    title: (d) => (d === "approved" ? "The proxy acts." : d === "denied" ? "Nothing happens." : "Still waiting on you."),
    body: (d) =>
      d === "approved" ? (
        <>
          Our open-source Rust proxy checks your signed approval, isolates the host through {CASE.edr}, and can undo it the
          same way.{" "}
          <a className="link-quiet" href="https://github.com/vyrox-security/vyrox-proxy">
            Read the proxy source
          </a>
        </>
      ) : d === "denied" ? (
        "The proxy never hears about it. Your denial goes on the record like any other decision."
      ) : (
        <>
          The proxy only acts on a signed approval, so {CASE.host} stays as it is.{" "}
          <a className="link-quiet" href="#decide">
            Make the call
          </a>
        </>
      ),
  },
  {
    title: () => "It's all on the record.",
    body: (d) =>
      d === "pending"
        ? "So far, two entries. Your decision will be the third."
        : "Every step above is now an entry in a hash-chained audit trail. Go on, try to change one.",
  },
];

/** The interactive walkthrough (#how) and the editable audit chain (#record). */
export default function AlertStory() {
  const [stage, setStage] = useState(0);
  const [decision, setDecision] = useState<Decision>("pending");
  const stepRefs = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    // The band sits just below the middle of the viewport: the step whose
    // text crosses it is the one you're reading. On a phone the case file
    // covers the top of the screen, so the band has to sit below it anyway.
    const observer = new IntersectionObserver(
      (records) => {
        for (const r of records) {
          if (r.isIntersecting) setStage(Number((r.target as HTMLElement).dataset.step));
        }
      },
      { rootMargin: "-58% 0px -38% 0px" },
    );
    for (const el of stepRefs.current) if (el) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const entries = storyEntries(decision).length;
  const announcement =
    decision === "approved"
      ? `Approved. The proxy will isolate ${CASE.host}.`
      : decision === "denied"
        ? `Denied. ${CASE.host} is left alone, and the denial is recorded.`
        : "";

  return (
    <>
      <section id="how" aria-labelledby="how-title" className="mx-auto max-w-[76rem] px-5 pt-24 sm:px-8 lg:pt-36">
        <h2 id="how-title" className="max-w-[16ch] text-balance text-h2">
          Be the analyst for one alert.
        </h2>
        <p className="mt-4 max-w-[36ch] text-lead text-ink-2">Scroll to follow it. Halfway down, it waits for you.</p>

        <div className="mt-14 grid gap-x-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
          <div className="story-case">
            <CaseFile stage={stage} decision={decision} entries={entries} />
          </div>

          <ol className="story-steps">
            {STEPS.map((step, i) => (
              <li
                key={i}
                id={i === 2 ? "decide" : undefined}
                data-step={i}
                data-active={stage === i}
                ref={(el) => {
                  stepRefs.current[i] = el;
                }}
                className="story-step"
              >
                <span aria-hidden="true" className="text-title tabular-nums text-ink-3">
                  {i + 1}
                </span>
                <h3 className="mt-3 text-h3">{step.title(decision)}</h3>
                <p className="mt-4 max-w-[38ch] text-lead text-ink-2">{step.body(decision)}</p>

                {i === 2 && (
                  <>
                    {/* A two-way choice, so each button says whether it's the
                        one chosen; pressing the other switches. They never
                        disappear, so focus is never dropped. */}
                    <div className="mt-8 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        className="btn btn-primary"
                        aria-pressed={decision === "approved"}
                        onClick={() => setDecision("approved")}
                      >
                        Approve isolation
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        aria-pressed={decision === "denied"}
                        onClick={() => setDecision("denied")}
                      >
                        Deny
                      </button>
                      {decision !== "pending" && (
                        <button type="button" className="link-quiet ml-2 text-ui" onClick={() => setDecision("pending")}>
                          Start over
                        </button>
                      )}
                    </div>
                    <p aria-live="polite" className="sr-only">
                      {announcement}
                    </p>
                  </>
                )}

                {i === 4 && (
                  <a href="#record" className="link-quiet mt-6 inline-block">
                    Open the record
                  </a>
                )}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="record" aria-labelledby="record-title" className="mx-auto max-w-[76rem] px-5 py-24 sm:px-8 lg:py-36">
        <h2 id="record-title" className="max-w-[18ch] text-balance text-h2">
          Now try to change the record.
        </h2>
        <p className="mt-4 max-w-[48ch] text-lead text-ink-2">
          Each entry stores the SHA-256 hash of the one before it, and the signed pack covers the last. Edit any line.
        </p>
        <AuditChain key={decision} decision={decision} />
      </section>
    </>
  );
}
