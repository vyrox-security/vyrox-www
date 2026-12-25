/* =============================================================
   Site header: the frosted nav bar that stays pinned while you
   read. It is one of only two places on the site that blur what
   sits behind them (the other is the hero panes). Blur costs a
   repaint on every scroll frame, so I only pay for it where the
   glass is the point. Section links show on wide screens; on a
   phone the bar keeps just the brand and the access button.
   ============================================================= */

import Image from "next/image";

const NAV = [
  { href: "#how", label: "How it works" },
  { href: "#who", label: "Who it's for" },
  { href: "#trust", label: "Trust" },
  { href: "#pricing", label: "Pricing" },
  { href: "https://docs.vyrox.dev", label: "Docs" },
];

/** Sticky glass nav: brand, section links, GitHub, and the access CTA. */
export default function Header() {
  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-5">
      <div className="glass mx-auto flex h-14 max-w-[72rem] items-center justify-between gap-4 rounded-pane pl-4 pr-2 sm:pl-5">
        <a href="#" className="flex items-center gap-2.5 rounded-control" aria-label="Vyrox Security home">
          <Image
            src="/vyrox-mark.png"
            alt=""
            width={581}
            height={569}
            priority
            className="size-6 object-contain"
          />
          <span className="whitespace-nowrap text-lead font-bold tracking-[-0.01em]">
            Vyrox <span className="font-normal text-ink-2">Security</span>
          </span>
        </a>

        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV.map((n) => (
              <li key={n.href}>
                <a
                  href={n.href}
                  className="rounded-control px-3 py-2 text-ui font-bold text-ink-2 transition-colors duration-150 ease-out hover:text-ink"
                >
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-1 sm:gap-2">
          <a
            href="https://github.com/vyrox-security"
            aria-label="Vyrox Security on GitHub"
            className="hidden size-11 place-items-center rounded-control text-ink-2 transition-colors duration-150 ease-out hover:text-ink sm:grid"
          >
            <svg viewBox="0 0 16 16" width="20" height="20" fill="currentColor" aria-hidden="true">
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.65 7.65 0 0 1 2-.27c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
            </svg>
          </a>
          <a href="#access" className="btn btn-primary min-h-10 px-4 text-ui">
            Request access
          </a>
        </div>
      </div>
    </header>
  );
}
