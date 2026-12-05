import type { CultureKey, TraitKey } from "./types";
import type { Rng } from "./util";

// Tujuh "lingkar budaya" bergaya fantasi isekai/manhwa: nama bangsawan ala istana Eropa fantasi, elf hutan perak, sultan gurun api, dan seterusnya.
export interface Culture {
  key: CultureKey;
  label: string;
  blurb: string;
  particle: string;
  m: string[];
  f: string[];
  houses: string[];
  places: string[];
  realms: string[];
}

export const CULTURES: Record<CultureKey, Culture> = {
  aurelian: {
    key: "aurelian", label: "Aurelian, Istana Emas", particle: "",
    blurb: "Negeri bangsawan berkilau: aula marmer, pesta topeng, dan intrik berbungkus sutra.",
    m: ["Cassian", "Lucian", "Alaric", "Adrian", "Valerian", "Octavian", "Cornelius", "Julian", "Lysander", "Evander", "Tristan", "Leonhart", "Aurelio", "Percival"],
    f: ["Seraphina", "Evelyn", "Ophelia", "Isolde", "Rosalind", "Aurelia", "Lavinia", "Cordelia", "Beatrice", "Marguerite", "Violetta", "Genevieve", "Celeste", "Arabella"],
    houses: ["Valerius", "Montclair", "Aldenmoor", "Sauveterre", "Fontaine", "Roquefeuil", "Beaumarche", "Lysandre"],
    places: ["Hutan Whisperwood", "Gua Hollowrock", "Rawa Gloomfen", "Puncak Frostspire", "Reruntuhan Old Valcourt", "Jembatan Brokenspan"],
    realms: ["Valcourt", "Aurelion", "Montclair"],
  },
  ravenholt: {
    key: "ravenholt", label: "Ravenholt, Kadipaten Baja", particle: "von",
    blurb: "Kadipaten utara yang dingin: benteng besi, ksatria berdisiplin, dan sumpah yang tak pernah dicabut.",
    m: ["Reinhardt", "Gideon", "Konrad", "Ulrich", "Lothar", "Dietrich", "Siegfried", "Wilhelm", "Friedrich", "Matthias", "Leopold", "Gerhard", "Edmund", "Anselm"],
    f: ["Adelheid", "Liselotte", "Marlene", "Greta", "Elsbeth", "Gisela", "Clara", "Rosalinde", "Ingrid", "Katarina", "Winifred", "Sieglinde", "Odette"],
    houses: ["Falkenrath", "Eisenwald", "Reinhardt", "Rosenthal", "Schwarzmoor", "Nachtigall", "Wolfsegg", "Aschenbach"],
    places: ["Hutan Schwarzwald", "Gua Eisenfels", "Rawa Nebelmoor", "Puncak Rabenspitze", "Reruntuhan Altburg", "Lembah Dunkeltal"],
    realms: ["Falkenrath", "Eisenmark"],
  },
  silvermere: {
    key: "silvermere", label: "Silvermere, Hutan Perak", particle: "",
    blurb: "Negeri para elf di bawah pohon bercahaya bulan: umur panjang, dendam lebih panjang.",
    m: ["Thalion", "Faelan", "Eldrin", "Caelum", "Aerendyl", "Sylvain", "Elarion", "Ilvaren", "Naevys", "Vaelor", "Rhydian", "Aeris", "Lorcan"],
    f: ["Elowen", "Lirael", "Sylvara", "Aelith", "Elaria", "Mirabel", "Isilme", "Naeris", "Thessaly", "Selene", "Ilyana", "Vaelis", "Aurelith"],
    houses: ["Aelindor", "Silvanthe", "Lunaris", "Faeloren", "Mirathiel", "Starweave", "Evenstar", "Thalanor"],
    places: ["Hutan Moonveil", "Gua Crystalmere", "Rawa Mistral", "Puncak Silverspire", "Reruntuhan Aelindor Tua", "Lembah Starfall"],
    realms: ["Silvaen", "Mythrel"],
  },
  emberfall: {
    key: "emberfall", label: "Emberfall, Sultanat Bara", particle: "",
    blurb: "Sultanat gurun berapi: pasar rempah, ksatria matahari, dan kesetiaan yang dibayar dengan darah.",
    m: ["Kaelen", "Zarek", "Rashid", "Amon", "Idris", "Tariq", "Kassim", "Darius", "Zahir", "Malik", "Rakan", "Jasir", "Soren"],
    f: ["Soraya", "Amara", "Leyla", "Nadira", "Zahra", "Samira", "Yasmin", "Farida", "Anahita", "Roxana", "Shirin", "Dalia", "Mirela"],
    houses: ["Ashkandar", "Sunscar", "Zahrakel", "Emberwing", "Solhazar", "Kharimun", "Duskwind", "Cinderhal"],
    places: ["Gurun Ashmoor", "Gua Cindervein", "Oasis Mirage", "Puncak Sunscar", "Reruntuhan Old Zahra", "Lembah Emberpass"],
    realms: ["Zahrakand", "Ashkara"],
  },
  tidehaven: {
    key: "tidehaven", label: "Tidehaven, Bandar Pasang", particle: "",
    blurb: "Kota pelabuhan kanal dan mutiara: saudagar, pelaut, dan hutang yang selalu berbunga.",
    m: ["Marius", "Corin", "Perrin", "Caspian", "Ronan", "Finnian", "Marlowe", "Tiberius", "Aldous", "Cormac", "Lorne", "Dashiell"],
    f: ["Marina", "Thalassa", "Nerissa", "Coralie", "Naiara", "Maris", "Perla", "Ondine", "Merula", "Calypso", "Nerida", "Lorelai"],
    houses: ["Deepcurrent", "Tidecaller", "Corallin", "Pearlmoor", "Saltmire", "Nerellis", "Wavecrest", "Brinehart"],
    places: ["Teluk Saltmire", "Gua Kelpwhisper", "Rawa Brinefen", "Tebing Stormcrest", "Bangkai Kapal Old Tide", "Jembatan Lantern Quay"],
    realms: ["Perlamoor", "Thalassine"],
  },
  thornwood: {
    key: "thornwood", label: "Thornwood, Menara Duri", particle: "",
    blurb: "Negeri penyihir di balik pagar duri: menara akademi, kutukan halus, dan rahasia yang dijual per bisikan.",
    m: ["Alistair", "Emrys", "Silas", "Corvin", "Lucius", "Ambrose", "Thaddeus", "Mortimer", "Rowan", "Hadrian", "Aldwyn", "Evander"],
    f: ["Isabeau", "Hestia", "Ravenna", "Lenore", "Morwenna", "Vesper", "Cassandra", "Desdemona", "Ottilie", "Belinda", "Calliope", "Wilhelmina"],
    houses: ["Thornfield", "Nightshade", "Ravensong", "Hollowmere", "Belladonna", "Vesperlyn", "Grimwood", "Nocturne"],
    places: ["Hutan Thornveil", "Gua Hexmire", "Rawa Wispmoor", "Menara Runtuh Vesper", "Reruntuhan Old Academy", "Lembah Nightbloom"],
    realms: ["Thornveil", "Nocturne Reach"],
  },
  dawnbringer: {
    key: "dawnbringer", label: "Dawnbringer, Tahta Fajar", particle: "",
    blurb: "Teokrasi bercahaya: katedral putih, ksatria suci, dan dosa yang diampuni dengan harga tertentu.",
    m: ["Rafael", "Gabriel", "Uriel", "Lucien", "Auberon", "Elias", "Tobias", "Ambrosius", "Silvanus", "Cyrian", "Anselmo", "Matthias"],
    f: ["Celestine", "Seraphine", "Anastasia", "Theodora", "Evangeline", "Aurora", "Aveline", "Benedicta", "Clemence", "Lucia", "Magdalene", "Isadora"],
    houses: ["Lumenclere", "Aureole", "Solenne", "Dawnguard", "Seraphiel", "Halcyon", "Brightmoor", "Ostelline"],
    places: ["Hutan Sunhallow", "Gua Candlemere", "Rawa Ashenmist", "Puncak Haloreach", "Reruntuhan Old Cathedral", "Lembah Vesperlight"],
    realms: ["Solenne", "Lumenhaven"],
  },
};

export const CULTURE_KEYS = Object.keys(CULTURES) as CultureKey[];
export const houseMasc = (h: string) => h;
export const normalizeHouse = (_c: CultureKey, token: string) => token;
export const givenOf = (name: string) => name.split(" ")[0];
export const randomHouse = (rng: Rng, c: CultureKey) => rng.pick(CULTURES[c].houses);

export function fullName(c: CultureKey, given: string, house: string, _gender?: "L" | "P"): string {
  const p = CULTURES[c].particle;
  return p ? `${given} ${p} ${house}` : `${given} ${house}`;
}

export function pickGiven(rng: Rng, c: CultureKey, gender: "L" | "P", taken?: Set<string>): string {
  const pool = gender === "L" ? CULTURES[c].m : CULTURES[c].f;
  for (let i = 0; i < 14; i++) {
    const g = rng.pick(pool);
    if (!taken || !taken.has(g)) return g;
  }
  return rng.pick(pool);
}

const EPITHETS: Record<TraitKey, string[]> = {
  setia: ["Sang Perisai Setia", "Penjaga Sumpah"],
  ambisius: ["Mahkota yang Lapar", "Si Pendaki Takhta"],
  serakah: ["Sang Penimbun Emas", "Dompet Tak Berdasar"],
  bijak: ["Sang Pemikir Tenang", "Mata Tinta"],
  kejam: ["Pisau Berdarah Dingin", "Bayangan Es"],
  pemberani: ["Pedang Tak Gentar", "Singa Fajar"],
  licik: ["Rubah Berekor Sembilan", "Si Rubah Berbisa"],
  saleh: ["Doa yang Berjalan", "Sang Lilin Suci"],
  pemalas: ["Singa yang Mengantuk", "Si Angin Siang"],
  karismatik: ["Bintang Perjamuan", "Lidah Madu"],
};
export const epithetFor = (traits: TraitKey[], rng: Rng) => (traits.length ? rng.pick(EPITHETS[rng.pick(traits)]) : "");

const MA = ["Ashen", "Crimson", "Iron", "Black", "Hollow", "Ember", "Silent", "Pale", "Rusted", "Storm", "Night", "Gilded", "Frost", "Thorn"];
const MB = ["Wolves", "Thorns", "Lilies", "Banners", "Crows", "Vanguard", "Hounds", "Lanterns", "Crowns", "Wardens", "Sparrows", "Fangs", "Blades", "Shields"];
export const mercName = (rng: Rng) => `Kompi ${rng.pick(MA)} ${rng.pick(MB)}`;

export function adventurerName(rng: Rng, c: CultureKey): string {
  const cu = rng.chance(0.5) ? c : rng.pick(CULTURE_KEYS);
  const female = rng.chance(0.45);
  return `${rng.pick(female ? CULTURES[cu].f : CULTURES[cu].m)} ${rng.pick(CULTURES[cu].houses)}`;
}

export function rollRoyal(rng: Rng, c: CultureKey) {
  const gender: "L" | "P" = rng.chance(0.5) ? "L" : "P";
  return { kingdom: rng.pick(CULTURES[c].realms), gender, ruler: fullName(c, pickGiven(rng, c, gender), randomHouse(rng, c), gender) };
}
