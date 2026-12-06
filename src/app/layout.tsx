import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";
import { RosecodeProvider } from "@/components/RosecodeProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rosécode — Cosmetic Ingredient Intelligence",
  description:
    "Educational skincare & haircare ingredient intelligence platform powered by deterministic formulation rules and Gemini Vision.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <RosecodeProvider>
          <AppShell>{children}</AppShell>
        </RosecodeProvider>
      </body>
    </html>
  );
}
