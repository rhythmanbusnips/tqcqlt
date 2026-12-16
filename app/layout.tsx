// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "REPAIRNET — fix it, don't bin it",
  description:
    "A safety-first repair diagnostic agent. Describe the fault, add a photo, and get one step at a time — with real safety gates.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f4f0e7",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
