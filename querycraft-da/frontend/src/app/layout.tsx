import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "QueryCraft DA — Plain-English to SQL & BI Studio",
  description:
    "Upload CSV, Excel, or JSON files as live SQL tables, ask questions in plain English, run SQL queries with JOINs and window functions, and chart results instantly.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#11131a] font-sans text-[#f3f4f6] antialiased selection:bg-[#f59e0b]/30">
        {children}
      </body>
    </html>
  );
}
