import { SPRITE_SVG } from "@/components/sprite-data";

// Sprite SVG disuntikkan sekali per halaman; komponen <Icon> memakainya lewat <use>.
export function SpriteDefs() {
  return <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: SPRITE_SVG }} />;
}
