import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Dr PRABHU LIFE Multispeciality Hospital, Manikonda — Pharmacy",
  description: "Pharmacy billing and inventory for Dr PRABHU LIFE Multispeciality Hospital, Manikonda",
};

// Matches the white mobile top bar.
export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-canvas text-slate-900">
        {/* The app shell (sidebar, inventory) lives in (app)/layout; login pages in (auth)/layout. */}
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
