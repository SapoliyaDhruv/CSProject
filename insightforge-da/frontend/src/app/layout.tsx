import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "InsightForge DA — Automated Insights, Segments & What-If Simulator",
  description:
    "Upload any clean CSV, Excel, or JSON dataset to discover hidden patterns, customer segments, key drivers, and run What-If simulations.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#0f172a] font-sans text-[#f8fafc] antialiased selection:bg-[#10b981]/30">
        {children}
      </body>
    </html>
  );
}
