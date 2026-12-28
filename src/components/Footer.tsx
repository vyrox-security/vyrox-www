/* =============================================================
   Footer: one quiet row of brand, release and links. The last
   ask lives in Pilot, just above, so this only has to say where
   to find us.
   ============================================================= */

import Image from "next/image";

const LINKS = [
  { label: "Docs", href: "https://docs.vyrox.dev" },
  { label: "GitHub", href: "https://github.com/vyrox-security" },
  { label: "Security", href: "https://vyrox.dev/.well-known/security.txt" },
  { label: "hello@vyrox.dev", href: "mailto:hello@vyrox.dev" },
];

/** Brand, release and links in one row; stacks on narrow screens. */
export default function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-[76rem] flex-col gap-6 px-5 py-8 sm:px-8 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2.5">
          <Image src="/vyrox-mark.png" alt="" width={581} height={569} className="size-5 object-contain" />
          <p className="text-ui text-ink-3">© 2026 Vyrox Security. Release v0.1.0.</p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {LINKS.map((l) => (
              <li key={l.label}>
                <a
                  href={l.href}
                  className="rounded-control text-ui text-ink-3 underline-offset-4 transition-colors duration-150 ease-out hover:text-ink hover:underline"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
