import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DataForge DA — Clean & Prepare CSV Data",
  description:
    "Upload a messy CSV file, fix missing values, duplicates, and formatting in plain English, and download a fresh dataset ready for analysis.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#1a2332] font-sans text-[#f1faee] antialiased selection:bg-[#2d8b8b]/30 selection:text-[#f1faee]">
        {children}
      </body>
    </html>
  );
}
