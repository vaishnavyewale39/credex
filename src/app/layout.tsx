import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Meterline — LLM Cost Optimizer",
  description:
    "Deterministic LLM cost analysis across model downgrades, routing, batch pricing, prompt caching, and Meterline committed capacity.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
