import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/grenze-gotisch";
import "@fontsource/im-fell-english/400.css";
import "@fontsource/im-fell-english/400-italic.css";
import "@fontsource/alegreya-sans/400.css";
import "@fontsource/alegreya-sans/500.css";
import "@fontsource/alegreya-sans/700.css";
import { SpriteDefs } from "@/components/sprite-defs";
import "./globals.css";

export const metadata: Metadata = {
  title: "Regnant | Kronik Takhta dan Dinasti",
  description:
    "Game strategi kerajaan: NPC, faksi, dinasti dan hubungan, perebutan kekuasaan, monster, tentara bayaran, guild petualang, diplomasi, dan perang dengan logika jika-maka.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body className="antialiased">
        <SpriteDefs />
        {children}
      </body>
    </html>
  );
}
