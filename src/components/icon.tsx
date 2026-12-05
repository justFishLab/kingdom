import {
  Anvil, Axe, Baby, Banknote, Beer, BookOpen, BowArrow, Brain, BrickWall, Calculator, Castle, ChartLine, Check, ChevronRight, Church,
  Cog, Compass, Coins, Cross, Crown, DoorOpen, Dices, Eye, FastForward, Flag, Flame, FlaskConical, Footprints, Gavel, Gem, Gift, Globe,
  Handshake, Hammer, Heart, Hourglass, House, Landmark, Leaf, Link as LinkIcon, Lock, Map as MapIcon, MapPin, Medal, Megaphone, Menu, Minus, Plus,
  Network, Pickaxe, Play, Puzzle, Scale, ScrollText, Search, Shield, Skull, SkipForward, Snowflake, Sparkles, Sprout, Star, Store,
  Sun, Sword, Swords, Tent, Triangle, TriangleAlert, Trophy, Users, Wallet, WandSparkles, Wheat, X, Circle,
  type LucideIcon,
} from "lucide-react";
import { Bell, Coffee, Feather, Flower2, GraduationCap, Lamp, Library, Notebook, Radar, School, Telescope, Theater } from "lucide-react";
import { SPRITE_NAMES } from "@/components/sprite-data";

const SPRITES = new Set(SPRITE_NAMES);

const LUCIDE: Record<string, LucideIcon> = {
  crown: Crown, sword: Sword, swords: Swords, shield: Shield, castle: Castle, wheat: Wheat, coins: Coins, gem: Gem, axe: Axe,
  pickaxe: Pickaxe, hammer: Hammer, tent: Tent, church: Church, landmark: Landmark, flame: Flame, skull: Skull, eye: Eye,
  scroll: ScrollText, book: BookOpen, brain: Brain, globe: Globe, users: Users, scale: Scale, anvil: Anvil, wand: WandSparkles,
  bow: BowArrow, alert: TriangleAlert, check: Check, x: X, hourglass: Hourglass, trophy: Trophy, dice: Dices, pin: MapPin,
  chart: ChartLine, baby: Baby, gavel: Gavel, chain: LinkIcon, door: DoorOpen, flask: FlaskConical, compass: Compass,
  calculator: Calculator, heart: Heart, star: Star, sparkles: Sparkles, flag: Flag, menu: Menu, network: Network, cog: Cog,
  beer: Beer, handshake: Handshake, play: Play, fast: FastForward, skip: SkipForward, medal: Medal, cross: Cross,
  footprints: Footprints, wallet: Wallet, bricks: BrickWall, puzzle: Puzzle, megaphone: Megaphone, triangle: Triangle, gift: Gift,
  search: Search, plus: Plus, minus: Minus, chevron: ChevronRight, lock: Lock, map: MapIcon, banknote: Banknote,
  "season-0": Sprout, "season-1": Sun, "season-2": Leaf, "season-3": Snowflake,
  "b-pasar": Store, "b-rumah": House, "b-barak": Tent, "b-tembok": BrickWall, "b-kuil": Church, "b-guild": Beer, "b-intel": Eye,
  "b-monumen": Landmark,
  "o-bendahara": Wallet, "o-panglima": Medal, "o-intel": Eye, "o-imam": BookOpen, "o-duta": ScrollText,
  "adv-pendekar": Sword, "adv-pendeta": Cross, "adv-pencuri": Footprints,
};

Object.assign(LUCIDE, {
  bell: Bell, flower: Flower2, grad: GraduationCap, feather: Feather, coffee: Coffee, telescope: Telescope, theater: Theater, radar: Radar, school: School,
  library: Library, lamp: Lamp, notebook: Notebook,
  "b-sekolah": GraduationCap, "b-obat": Cross, "b-perpus": Library,
  "d-kepala": Bell, "d-dayang": Flower2, "d-tabib": Cross, "d-guru": GraduationCap, "d-pengawal": Shield, "d-dapur": Coffee, "d-kurir": Feather,
  "m-selidiki": Search, "m-awasi": Telescope, "m-rumah": Lock, "m-surat": Feather, "m-desas": Megaphone, "m-curi": Coins, "m-lindungi": Shield,
});

const DOTS: Record<string, string> = { "dot-red": "#ef4444", "dot-gold": "#f0b43a", "dot-blue": "#38bdf8" };

export function Icon({ name, size = 16, className = "", title }: { name: string; size?: number; className?: string; title?: string }) {
  const cls = `inline-block shrink-0 align-[-0.2em] ${className}`;
  if (DOTS[name]) {
    return <span className={cls} title={title} style={{ width: size * 0.6, height: size * 0.6, borderRadius: 999, background: DOTS[name], margin: size * 0.2, boxShadow: `0 0 6px ${DOTS[name]}` }} />;
  }
  if (SPRITES.has(name)) {
    return (
      <svg width={size} height={size} className={cls} aria-hidden={title ? undefined : true} role={title ? "img" : undefined}>
        {title && <title>{title}</title>}
        <use href={`#s-${name}`} />
      </svg>
    );
  }
  const L = LUCIDE[name] ?? Circle;
  return <L size={size} strokeWidth={1.8} className={cls} aria-hidden />;
}

export type EmblemTone = "gold" | "red" | "blue" | "green" | "purple";
export function Emblem({ name, size = 40, tone = "gold", className = "" }: { name: string; size?: number; tone?: EmblemTone; className?: string }) {
  return (
    <span className={`emblem emblem-${tone} ${className}`} style={{ width: size, height: size }}>
      <Icon name={name} size={Math.round(size * 0.62)} />
    </span>
  );
}
