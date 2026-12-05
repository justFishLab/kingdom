import type { FaceGene } from "./faces";

export const STATE_VERSION = 4;

export type ResKey = "emas" | "pangan" | "kayu" | "batu" | "besi" | "mana";
export type Resources = Record<ResKey, number>;
export type FactionKey = "bangsawan" | "militer" | "gereja" | "saudagar" | "rakyat" | "penyihir";
export type BuildingKey =
  | "ladang" | "hutan" | "tambangBatu" | "tambangBesi" | "pasar" | "rumah" | "barak" | "istal"
  | "bengkel" | "tembok" | "kuil" | "menara" | "guildHall" | "intel" | "istana" | "monumen"
  | "sekolah" | "balaiObat" | "perpustakaan";
export type UnitKey = "milisi" | "tombak" | "pemanah" | "kavaleri" | "ksatria" | "penyihir" | "pengepung";
export type UnitClass = "infanteri" | "tombak" | "pemanah" | "kavaleri" | "sihir" | "siege";
export type OfficeKey = "bendahara" | "panglima" | "intel" | "imam" | "duta";
export type TraitKey =
  | "setia" | "ambisius" | "serakah" | "bijak" | "kejam" | "pemberani" | "licik" | "saleh" | "pemalas" | "karismatik";
export type Skill = "admin" | "martial" | "intrigue" | "charisma";
export type Personality = "pemain" | "agresif" | "pedagang" | "religius" | "licik" | "defensif";
export type RelStatus = "damai" | "perang" | "aliansi" | "dagang";
export type MonsterKey = "goblin" | "serigala" | "troll" | "orc" | "kerangka" | "golem" | "naga";
export type AdvClass = "pendekar" | "pemanah" | "penyihir" | "pendeta" | "pencuri";
export type QuestKind = "buru" | "ekspedisi" | "kawal" | "herbal" | "selidik" | "selamatkan";
export type LogCat =
  | "ekonomi" | "npc" | "faksi" | "militer" | "monster" | "guild" | "diplomasi" | "perang"
  | "bangun" | "aturan" | "peristiwa" | "kekuasaan" | "keluarga" | "intel" | "rumah";
export type Comp = Partial<Record<UnitKey, number>>;
export type Kin = "penguasa" | "pasangan" | "selir" | "anak" | "saudara" | "sepupu" | "keluarga" | "abdi";
export type CultureKey = "aurelian" | "ravenholt" | "silvermere" | "emberfall" | "tidehaven" | "thornwood" | "dawnbringer";
export type ConsortRank = "permaisuri" | "selir";
export type SuccessionLaw = "sulung" | "pilihan" | "terkuat";
export type TieKind = "sahabat" | "saingan" | "pelindung";
export type PlotStage = "merekrut" | "merencanakan" | "siap" | "bergerak";
export type DeptKey = "kepala" | "dayang" | "tabib" | "guru" | "pengawal" | "dapur" | "kurir";
export type MissionKind = "selidiki" | "awasi" | "rumah" | "surat" | "desas" | "curi" | "lindungi";
export type GuildKind = "petualang" | "pedagang";

export interface Guild {
  id: number;
  kingdomId: number;
  kind: GuildKind;
  name: string;
  leaderId: number;
  level: number;
  rep: number;
  merchants: number;
  members: number[];
  focus: QuestKind | "apapun";
  income: number;
  founded: number;
  questsDone: number;
}

export type Emotion = "netral" | "senang" | "marah" | "sedih" | "malu" | "tersipu" | "curiga" | "terkejut" | "takut" | "tenang";
export type Tempo = "pelan" | "tenang" | "hangat" | "tegang" | "dingin" | "cepat";
export type SceneSetting = "tahta" | "taman" | "kamar" | "koridor" | "perjamuan" | "sekolah" | "penjara" | "aula" | "rahasia" | "tabib";
export type CrownKind = "raja" | "ratu" | "tiara" | "kuntum" | "lingkar";

export interface Policies {
  penjatahan: boolean;
  wajibMiliter: boolean;
  daruratMiliter: boolean;
  perdaganganBebas: boolean;
}

export interface Faction {
  key: FactionKey;
  influence: number;
  loyalty: number;
  unrest: number;
  demandCd: number;
  reasons: string[];
}

export interface Plot {
  kind: "kudeta" | "racun" | "intrik";
  progress: number;
  supporters: number[];
  revealed: boolean;
  since: number;
  stage: PlotStage;
}

export interface Tie {
  a: number;
  b: number;
  kind: TieKind;
  v: number;
}

export interface Npc {
  id: number;
  kingdomId: number;
  name: string;
  epithet: string;
  culture: CultureKey;
  face: FaceGene;
  gender: "L" | "P";
  age: number;
  kin: Kin;
  faction: FactionKey;
  office: OfficeKey | null;
  traits: TraitKey[];
  admin: number;
  martial: number;
  intrigue: number;
  charisma: number;
  loyalty: number;
  ambition: number;
  greed: number;
  honor: number;
  wealth: number;
  kasih: number;
  percaya: number;
  gentar: number;
  jealousy: number;
  clout: number;
  cd: Record<string, number>;
  consort: ConsortRank | null;
  consortSince: number;
  nights: number;
  hamilSampai: number | null;
  hamilDengan: number | null;
  born: "sah" | "selir";
  pot: Record<Skill, number>;
  eduFocus: Skill | null;
  eduMonths: number;
  status: "aktif" | "dipenjara" | "diasingkan" | "tewas";
  alive: boolean;
  plot: Plot | null;
  parentId: number | null;
  coParentId: number | null;
  spouseId: number | null;
  deathCause?: string;
  note?: string;
}

export interface Servant {
  id: number;
  kingdomId: number;
  name: string;
  culture: CultureKey;
  face: FaceGene;
  gender: "L" | "P";
  age: number;
  dept: DeptKey;
  skill: number;
  loyalty: number;
  traitor: boolean;
}

export interface Agent {
  id: number;
  kingdomId: number;
  name: string;
  culture: CultureKey;
  face: FaceGene;
  gender: "L" | "P";
  age: number;
  skill: number;
  loyalty: number;
  cover: string;
  status: "siaga" | "misi" | "tertangkap" | "gugur";
  missionId: number | null;
  missions: number;
  until: number;
}

export interface Mission {
  id: number;
  agentId: number;
  kind: MissionKind;
  targetId: number;
  left: number;
  total: number;
  started: number;
}

export interface ReportLine {
  text: string;
  conf: number;
  real: boolean;
}

export interface IntelReport {
  id: number;
  turn: number;
  kind: MissionKind | "gosip" | "gagal" | "briefing";
  title: string;
  source: string;
  agentId: number | null;
  reliability: number;
  lines: ReportLine[];
  read: boolean;
  urgent: boolean;
  sceneId: number | null;
}

export interface SceneBeat {
  k: "narasi" | "ucap" | "batin" | "aksi" | "jeda";
  who: number;
  emo: Emotion;
  tempo: Tempo;
  text: string;
  fade?: boolean;
}

export interface SceneCast {
  id: number;
  name: string;
  epithet: string;
  gender: "L" | "P";
  age: number;
  culture: CultureKey;
  faction?: FactionKey;
  role: string;
  face: FaceGene;
  crown: CrownKind | null;
}

export interface CoreRow {
  label: string;
  value: string;
  note?: string;
  tone?: "good" | "bad" | "neutral";
}

export interface Scene {
  id: number;
  turn: number;
  kingdomId: number;
  kind: string;
  setting: SceneSetting;
  title: string;
  place: string;
  mood: "hangat" | "tegang" | "gelap" | "khidmat" | "lembut";
  cast: SceneCast[];
  beats: SceneBeat[];
  core: CoreRow[];
  outcome: string;
  intimate?: boolean;
}

export interface Monster {
  id: number;
  kingdomId: number;
  kind: MonsterKey;
  name: string;
  basePower: number;
  power: number;
  status: "bersarang" | "mengamuk" | "tewas";
  location: string;
  age: number;
  spawned: number;
  diedTurn: number;
}

export interface Merc {
  id: number;
  name: string;
  kind: UnitKey;
  size: number;
  quality: number;
  wage: number;
  hireCost: number;
  loyalty: number;
  greed: number;
  employerId: number | null;
  contractLeft: number;
  unpaid: number;
  listedTurn: number;
}

export interface Adventurer {
  id: number;
  kingdomId: number;
  guildId: number | null;
  name: string;
  cls: AdvClass;
  level: number;
  xp: number;
  power: number;
  status: "siaga" | "misi" | "tewas";
  questId: number | null;
  kills: number;
}

export interface Quest {
  id: number;
  kingdomId: number;
  guildId: number | null;
  location: string;
  kind: QuestKind;
  title: string;
  desc: string;
  difficulty: number;
  reward: Partial<Resources>;
  duration: number;
  status: "terbuka" | "berjalan" | "selesai" | "gagal";
  party: number[];
  left: number;
  monsterId: number | null;
  expires: number;
  result?: string;
}

export interface Relation {
  a: number;
  b: number;
  score: number;
  status: RelStatus;
  truce: number;
  bonds: number;
  warScore: number;
  warSince: number;
}

export interface Cond {
  metric: string;
  op: "<" | "<=" | ">" | ">=" | "==";
  value: number;
  expr?: string;
}

export interface RuleAction {
  type: "pajak" | "latih" | "bangun" | "beli" | "jual" | "hadiah" | "kebijakan" | "peringatan";
  arg: string;
  amount: number;
}

export interface AutoRule {
  id: number;
  name: string;
  enabled: boolean;
  logic: "dan" | "atau";
  conds: Cond[];
  action: RuleAction;
  cooldown: number;
  lastFired: number;
  fired: number;
}

export interface Kingdom {
  id: number;
  name: string;
  dynasty: string;
  culture: CultureKey;
  color: string;
  isPlayer: boolean;
  personality: Personality;
  alive: boolean;
  rulerId: number;
  heirId: number | null;
  succession: SuccessionLaw;
  lawTurn: number;
  res: Resources;
  pop: number;
  taxRate: number;
  happiness: number;
  stability: number;
  legitimacy: number;
  authority: number;
  prestige: number;
  policies: Policies;
  buildings: Record<BuildingKey, number>;
  queue: { key: BuildingKey; left: number }[];
  units: Record<UnitKey, number>;
  household: Record<DeptKey, number>;
  guardUntil: number;
  fortHp: number;
  factions: Faction[];
  rules: AutoRule[];
  debtTurns: number;
  famineTurns: number;
  unrestTurns: number;
  embargoUntil: number;
  lastAttackTurn: number;
  lastBattleTurn: number;
  guildRep: number;
  monstersKilled: number;
  battlesWon: number;
  battlesLost: number;
  history: { turn: number; emas: number; pop: number; power: number; stab: number }[];
}

export type Effect =
  | { t: "res"; key: ResKey; d: number }
  | { t: "pop"; pct: number }
  | { t: "stab"; d: number }
  | { t: "happy"; d: number }
  | { t: "legit"; d: number }
  | { t: "prestige"; d: number }
  | { t: "authority"; d: number }
  | { t: "tax"; d: number }
  | { t: "faction"; key: FactionKey; d: number }
  | { t: "unrest"; key: FactionKey; d: number }
  | { t: "army"; pct: number }
  | { t: "npcAct"; id: number; act: string }
  | { t: "bond"; id: number; kasih?: number; percaya?: number; gentar?: number }
  | { t: "rel"; other: number; d: number }
  | { t: "relStatus"; other: number; status: RelStatus }
  | { t: "peace"; target: number }
  | { t: "war"; target: number }
  | { t: "gamble"; p: number; win: Effect[]; lose: Effect[]; winMsg: string; loseMsg: string }
  | { t: "msg"; text: string };

export interface DecisionOption {
  label: string;
  hint: string;
  effects: Effect[];
}

export interface Decision {
  id: number;
  kingdomId: number;
  kind: "tuntutan" | "peristiwa" | "komplot" | "diplomasi" | "keluarga";
  title: string;
  text: string;
  options: DecisionOption[];
  expires: number;
  defaultIdx: number;
  turn: number;
}

export interface LogEntry {
  id: number;
  turn: number;
  kingdomId: number;
  cat: LogCat;
  text: string;
  sev: 0 | 1 | 2;
  why?: string;
}

export interface GameState {
  version: number;
  turn: number;
  playerId: number;
  seed: number;
  nextId: number;
  difficulty: "mudah" | "normal" | "sulit";
  kingdoms: Kingdom[];
  npcs: Npc[];
  ties: Tie[];
  servants: Servant[];
  agents: Agent[];
  missions: Mission[];
  reports: IntelReport[];
  scenes: Scene[];
  monsters: Monster[];
  mercs: Merc[];
  adventurers: Adventurer[];
  quests: Quest[];
  guilds: Guild[];
  relations: Relation[];
  decisions: Decision[];
  log: LogEntry[];
  intel: Record<string, number>;
  status: "berjalan" | "menang" | "kalah";
  endReason: string;
}

export interface ActionResult {
  ok: boolean;
  msg: string;
  scene?: number;
}
