import type { Metadata } from "next";
import { GameApp } from "@/components/shell";

export const metadata: Metadata = { title: "Regnant | Memerintah" };

export default function PlayPage() {
  return <GameApp />;
}
