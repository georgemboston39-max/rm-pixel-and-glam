import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "RM Pixel & Glam | Perfumes, Skincare & Beauty",
  description:
    "Shop authentic box perfumes, can perfumes, facial products, hair growth essentials, deodorants, shower gels, and pomades.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${jakarta.className} antialiased bg-[#FAF8F5] text-stone-900`}>
        {children}
      </body>
    </html>
  );
}