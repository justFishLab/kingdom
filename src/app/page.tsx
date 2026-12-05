import Image from "next/image";
import { NewGameForm, ResumeCard } from "@/components/client";
import { Emblem, Icon } from "@/components/icon";
import { Portrait } from "@/components/portrait";
import { rollFace } from "@/game/faces";
import { CULTURES, CULTURE_KEYS } from "@/game/names";
import { makeRng } from "@/game/util";
import type { FactionKey } from "@/game/types";

export const dynamic = "force-dynamic";

const FEATURES = [
  { icon: "crown", title: "Perebutan Kekuasaan", text: "Setiap NPC punya loyalitas, ambisi, keserakahan, dan sifat. Mereka bisa berkomplot: kudeta, racun, intrik. Bongkar, tangkap, eksekusi, atau suap." },
  { icon: "f-bangsawan", title: "Faksi dan Anggota Kerajaan", text: "Enam faksi dengan kepentingan berbeda. Pengaruh dan loyalitas mereka dihitung dari aturan jika-maka yang transparan." },
  { icon: "hammer", title: "Pembangunan dan Ekonomi", text: "16 jenis bangunan, musim memengaruhi panen, pajak, korupsi, dagang, dan pasar dengan rumus nyata." },
  { icon: "m-naga", title: "Monster dan Ancaman", text: "Dari goblin sampai naga: sarang tumbuh, mengamuk, menjarah. Basmi dengan pasukan atau guild petualang." },
  { icon: "u-ksatria", title: "Tentara Reguler", text: "Tujuh jenis pasukan dengan sistem batu-gunting-kertas. Moral, panglima, dan benteng menentukan pertempuran." },
  { icon: "res-emas", title: "Tentara Bayaran", text: "Kompi sewaan murah di awal tapi mahal di akhir. Gaji telat? Mereka membelot ke musuh yang lebih kaya." },
  { icon: "u-pemanah", title: "Guild Petualang", text: "Rekrut petualang, susun regu, ambil misi. Peluang sukses dihitung dengan kurva logistik." },
  { icon: "globe", title: "Diplomasi dan Perang", text: "Lima kerajaan AI dengan kepribadian berbeda: dagang, aliansi, ultimatum, mata-mata, perang, dan penaklukan ibu kota." },
];

const FACS: FactionKey[] = ["bangsawan", "militer", "gereja", "saudagar", "penyihir", "rakyat", "bangsawan"];
const FACES = CULTURE_KEYS.map((c, i) => {
  const rng = makeRng({ seed: 900 + i * 17 });
  const g: "L" | "P" = i % 2 ? "P" : "L";
  return { c, g, age: [31, 27, 24, 36, 29, 41, 26][i], face: rollFace(rng, c, g), faction: FACS[i] };
});

export default function Home() {
  return (
    <main>
      <section className="relative isolate overflow-hidden">
        <Image src="/images/kingdom.jpg" alt="Kastil megah di tebing menghadap lembah dan kota berbenteng saat matahari terbenam" fill priority sizes="100vw" className="-z-10 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/75 via-black/60 to-[#0a0806]" />
        <div className="mx-auto max-w-6xl px-5 pt-6">
          <div className="flex items-center gap-3">
            <Icon name="crest" size={40} />
            <span className="h-title text-sm uppercase tracking-[0.3em] text-amber-200/90">Regnant</span>
          </div>
        </div>
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 md:grid-cols-[1.2fr_1fr] md:py-20">
          <div>
            <div className="h-title mb-3 inline-block rounded-full border border-amber-500/50 bg-black/45 px-3 py-1 text-[11px] uppercase tracking-[0.25em] text-amber-300">Game strategi kerajaan</div>
            <h1 className="h-title gold-text text-5xl font-bold leading-[1.05] md:text-7xl" style={{ filter: "drop-shadow(0 4px 12px rgba(0,0,0,.7))" }}>Regnant</h1>
            <p className="lead mt-5 max-w-xl text-lg text-amber-50/90 md:text-xl">
              Pimpin kerajaan di tengah intrik istana, faksi yang saling menjatuhkan, monster yang menjarah, tentara bayaran yang bisa berkhianat, dan lima kerajaan lawan yang berambisi. Setiap keputusan mengikuti logika jika-maka dan rumus matematika yang bisa Anda periksa.
            </p>
            <ul className="mt-6 grid max-w-xl gap-2 text-sm text-amber-100/85 sm:grid-cols-2">
              {[["crown", "Komplot, suksesi, dan perebutan takhta"], ["scale", "Enam faksi dengan tuntutan sendiri"], ["network", "Aturan otomatis JIKA-MAKA buatan Anda"], ["calculator", "Rumus transparan dan simulator perang"]].map(([ic, t]) => (
                <li key={t} className="flex items-center gap-2.5"><Emblem name={ic} size={30} /> {t}</li>
              ))}
            </ul>
            <ResumeCard />
          </div>
          <div className="panel self-start bg-black/60 p-5 md:p-6">
            <h2 className="h-title mb-4 text-xl font-bold text-amber-200">Bentuk Kerajaan Anda</h2>
            <NewGameForm />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pt-14">
        <h2 className="h-title gold-text text-center text-3xl font-bold md:text-4xl">Penghuni Tujuh Negeri</h2>
        <div className="divider-orn mx-auto my-4 max-w-md" />
        <p className="lead mx-auto mb-6 max-w-2xl text-center text-lg text-amber-100/75">Setiap tokoh punya wajah sendiri, diwariskan dan menua bersama dinasti. Tujuh budaya, tujuh watak, dan nama-nama yang tidak akan Anda temui di negeri lain.</p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
          {FACES.map((f) => (
            <div key={f.c} className="flex flex-col items-center text-center">
              <Portrait face={f.face} gender={f.g} age={f.age} culture={f.c} faction={f.faction} size={120} crown={f.c === "aurelian" ? "raja" : f.c === "silvermere" ? "ratu" : null} title={CULTURES[f.c].label} />
              <div className="h-title mt-2 text-sm text-amber-200">{CULTURES[f.c].label.split(",")[0]}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14">
        <h2 className="h-title gold-text text-center text-3xl font-bold md:text-4xl">Setiap jalan punya jalurnya sendiri</h2>
        <div className="divider-orn mx-auto my-4 max-w-md" />
        <p className="lead mx-auto mb-8 max-w-2xl text-center text-lg text-amber-100/75">Tiap sistem punya halaman khusus dengan logika, rumus, dan tombol aksinya sendiri.</p>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <article key={f.title} className="panel group overflow-hidden">
              <div className="relative h-40">
                <div className="absolute inset-0 bg-[url('/textures/leather.jpg')] bg-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#140e08] via-[#140e08]/60 to-[#3b2817]/40" />
                <div className="absolute inset-0 flex items-center justify-center"><Emblem name={f.icon} size={72} /></div>
              </div>
              <div className="p-4">
                <h3 className="h-title text-base font-bold text-amber-200">{f.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-amber-100/70">{f.text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
      <footer className="border-t border-amber-800/30 py-6 text-center text-xs text-amber-100/40">Regnant. Permainan strategi kerajaan berbasis giliran bulanan. Ilustrasi wajah dasar: Lorelei oleh Lisa Wischofsky (CC0 1.0) lewat DiceBear; pakaian, mahkota, dan shading dibuat khusus untuk game ini.</footer>
    </main>
  );
}
