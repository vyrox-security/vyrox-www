import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Atkinson_Hyperlegible_Mono } from "next/font/google";
import "./globals.css";

/* Type system:
   - Everything, headlines included: Atkinson Hyperlegible Next. It was drawn
     for legibility first, which is the whole job for people who read alerts
     all day, and one family keeps the page quiet.
   - Data only (hashes, IDs, routes): Atkinson Hyperlegible Mono, never labels.
   Both are variable fonts, so I leave weight unset and next/font ships the
   one variable file instead of a file per weight. */
const sans = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  subsets: ["latin"],
  display: "swap",
});

const mono = Atkinson_Hyperlegible_Mono({
  variable: "--font-atkinson-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Vyrox Security: EDR alert triage with a person approving every action",
  description:
    "Vyrox triages the EDR alerts your team already manages, contains threats only when a person approves, and writes every step to a signed, hash-chained audit trail your clients can verify.",
  openGraph: {
    title: "Vyrox Security: EDR alert triage with a person approving every action",
    description:
      "Alert triage for MSSPs and lean security teams. Rules and a model sort the alerts, a person approves every containment, and each client gets an evidence pack they can verify offline.",
    type: "website",
  },
};

// The browser chrome tint follows the canvas in each theme.
export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e6eaee" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0f14" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
