import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import "./globals.css";
import { getSettings } from "@/lib/data";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: { default: s.store_name, template: `%s — ${s.store_name}` },
    description: s.tagline ?? undefined,
  };
}

export async function generateViewport(): Promise<Viewport> {
  const s = await getSettings();
  return { themeColor: s.background_color, viewportFit: "cover" };
}

const HEX = /^#[0-9a-fA-F]{3,8}$/;

async function ThemeStyle() {
  const s = await getSettings();
  const ink = HEX.test(s.primary_color) ? s.primary_color : "#1a1a1a";
  const paper = HEX.test(s.background_color) ? s.background_color : "#faf9f6";
  return <style>{`:root{--ink:${ink};--paper:${paper};}`}</style>;
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <head>
        <ThemeStyle />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
