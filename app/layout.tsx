import type { Metadata, Viewport } from "next";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import { Nav } from "./ui/nav";

export const metadata: Metadata = {
  title: "CampusFlow",
  description: "Sell to students on campus and track every naira: orders, stock and profit in one place.",
};

// Mirrors --color-bg in globals.css (viewport metadata cannot read CSS variables).
export const viewport: Viewport = { themeColor: "#011b33" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col">
        <Nav />
        <div className="flex-1">{children}</div>
      </body>
    </html>
  );
}
