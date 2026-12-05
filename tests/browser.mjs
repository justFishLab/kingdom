import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import packaged from "@sparticuz/chromium";

// Start the app separately. CHROMIUM_PATH can point at a system Chromium.
const base = process.env.TEST_URL || "http://localhost:3000";
const executablePath = process.env.CHROMIUM_PATH || await packaged.executablePath();
const localLibs = resolve("data/browser-libs");
const env = { ...process.env };
if (existsSync(localLibs)) env.LD_LIBRARY_PATH = [localLibs, env.LD_LIBRARY_PATH].filter(Boolean).join(":");
const browser = await chromium.launch({ executablePath, args: packaged.args, headless: true, env });
const errors = [];
const views = [
  ["istana", /Istana Uji Otomatis/], ["keputusan", /Meja Keputusan/], ["kota", /Kota Uji Otomatis/],
  ["adegan", /Arsip Adegan/], ["kekuasaan", /Kekuasaan & Takhta/], ["dinasti", /Dinasti dan Hubungan/],
  ["npc", /Anggota Kerajaan dan Istana/], ["faksi", /Faksi Kerajaan/], ["rumah", /Rumah Tangga Istana/],
  ["intelijen", /Dinas Intelijen/], ["pembangunan", /Pembangunan/], ["pasar", /Pasar & Perdagangan/],
  ["militer", /Tentara Kerajaan/], ["bayaran", /Tentara Bayaran/], ["guild", /Guild dan Pedagang/],
  ["monster", /Monster & Ancaman/], ["diplomasi", /Diplomasi & Perang/], ["peta", /Peta Wilayah/],
  ["aturan", /Aturan Jika–Maka/], ["matematika", /Laboratorium Matematika/], ["kronik", /Kronik Kerajaan/],
];
function observe(page) {
  page.on("pageerror", e => errors.push(`JS ${e.message}`));
  page.on("console", m => { if (m.type() === "error" && m.text().includes("passive event listener")) errors.push(m.text()); });
  page.on("response", r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
}
async function go(page, id, view, heading) {
  await page.evaluate(({id, view}) => { location.hash = `#/${id}/${view}`; }, {id, view});
  await page.getByRole("heading", { name: heading, level: 1 }).waitFor({ timeout: 20000 });
  assert.equal(await page.getByText("Halaman ini gagal ditampilkan").count(), 0, view);
}
async function saved(page, id, predicate) {
  const end = Date.now() + 15000;
  while (Date.now() < end) {
    const r = await page.request.get(`${base}/api/game/load?id=${id}`);
    const data = await r.json();
    if (data.ok && predicate(data.state)) return data.state;
    await page.waitForTimeout(300);
  }
  throw new Error("Autosave tidak mencapai kondisi yang diharapkan");
}
const player = s => s.kingdoms.find(k => k.id === s.playerId);
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }); observe(page);
  if (process.env.CAPTURE_VISUAL) await mkdir("data/visual-test", { recursive: true });
  await page.goto(base, { waitUntil: "networkidle" });
  await page.getByLabel("Nama Kerajaan").fill("Uji Otomatis");
  await page.getByLabel("Nama Penguasa").fill("Penguasa Tes");
  await page.getByRole("button", { name: "Naik Takhta" }).click();
  await page.waitForURL("**/play#/**");
  await page.getByRole("heading", { name: /Istana Uji Otomatis/ }).waitFor({ timeout: 30000 });
  const id = page.url().split("#/")[1].split("/")[0];
  let state = await saved(page, id, s => s.turn === 0);
  console.log("OK create game", id);
  for (const [view, heading] of views) {
    await go(page, id, view, heading);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, `desktop overflow ${view}`);
    if (process.env.CAPTURE_VISUAL) await page.screenshot({ path: `data/visual-test/desktop-${view}.png`, animations: "disabled" });
  }
  console.log(`OK ${views.length} desktop views`);
  await go(page, id, "pembangunan", /Pembangunan/);
  await page.getByRole("button", { name: "Bangun Ladang", exact: true }).click();
  state = await saved(page, id, s => player(s).queue.some(q => q.key === "ladang"));
  let p = player(state); const food = p.res.pangan, gold = p.res.emas;
  await go(page, id, "pasar", /Pasar & Perdagangan/);
  await page.locator("tr").filter({ hasText: "Pangan" }).getByRole("button", { name: "Beli", exact: true }).click();
  state = await saved(page, id, s => player(s).res.pangan === food + 50);
  assert.ok(player(state).res.emas < gold);
  const units = player(state).units.milisi, population = player(state).pop;
  await go(page, id, "militer", /Tentara Kerajaan/);
  const row = page.locator("tr").filter({ hasText: "Milisi" }).first();
  await row.locator('input[type="number"]').first().fill("5");
  await row.getByRole("button", { name: "Rekrut", exact: true }).click();
  state = await saved(page, id, s => player(s).units.milisi === units + 5);
  assert.equal(player(state).pop, population - 5);
  await go(page, id, "aturan", /Aturan Jika–Maka/);
  await page.getByRole("button", { name: "Tambal kas" }).click();
  await page.getByRole("button", { name: "Pasang Aturan" }).click();
  state = await saved(page, id, s => player(s).rules.some(r => r.name === "Tambal kas"));
  assert.equal(player(state).rules.length, 1);
  console.log("OK build, trade, recruit, rule, autosave");

  await page.getByRole("button", { name: "1 bulan" }).click();
  await page.getByRole("button", { name: "Lanjutkan memerintah" }).waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Lanjutkan memerintah" }).click();
  state = await saved(page, id, s => s.turn === 1);
  await page.reload();
  await page.getByRole("heading", { name: /Aturan Jika–Maka/ }).waitFor({ timeout: 30000 });
  assert.ok((await saved(page, id, s => s.turn === 1)).turn === 1);
  console.log("OK end turn, report, save, reload");

  await go(page, id, "dinasti", /Dinasti dan Hubungan/);
  await page.getByText("Interaksi", { exact: true }).first().click();
  await page.getByRole("button", { name: "Lakukan", exact: true }).locator("visible=true").first().click();
  await page.getByRole("dialog").waitFor({ timeout: 15000 });
  await page.getByRole("button", { name: "Tutup adegan" }).click();
  await saved(page, id, s => s.scenes.length > 0);
  console.log("OK NPC interaction and scene");

  await go(page, id, "intelijen", /Dinas Intelijen/);
  const beforeMissions = state.missions.length;
  await page.getByRole("button", { name: "Kirim", exact: true }).first().click();
  state = await saved(page, id, s => s.missions.length > beforeMissions);
  await page.getByRole("button", { name: "Tutup adegan" }).click();
  await go(page, id, "guild", /Guild dan Pedagang/);
  const guildCount = state.guilds.filter(g => g.kingdomId === state.playerId).length;
  await page.locator("div.rounded-lg").filter({ hasText: "Guild Pedagang" }).getByRole("button", { name: "Dirikan" }).click();
  state = await saved(page, id, s => s.guilds.filter(g => g.kingdomId === s.playerId).length === guildCount + 1);
  const prevGold = player(state).res.emas;
  await go(page, id, "diplomasi", /Diplomasi & Perang/);
  await page.getByRole("button", { name: "Hadiah 100 emas" }).first().click();
  state = await saved(page, id, s => player(s).res.emas === prevGold - 100);
  console.log("OK intelligence mission, merchant guild, diplomacy gift");

  await go(page, id, "istana", /Istana Uji Otomatis/);
  const beforeForecast = structuredClone(state);
  await page.getByRole("button", { name: "Jalankan ramalan" }).click();
  await page.getByRole("button", { name: "Ulangi ramalan" }).waitFor({ timeout: 90000 });
  await page.getByText(/60 simulasi selesai/).waitFor();
  state = await saved(page, id, s => s.turn === 1);
  assert.deepEqual(state, beforeForecast, "forecast must not mutate saved world");
  console.log("OK Monte Carlo forecast");

  await go(page, id, "kota", /Kota Uji Otomatis/);
  const city = page.locator("svg.cursor-grab"); await city.scrollIntoViewIfNeeded();
  const cityGroup = city.locator('g[transform^="translate("]').first();
  const cityBefore = await cityGroup.getAttribute("transform"); const cityBox = await city.boundingBox();
  assert.ok(cityBox); await page.mouse.move(cityBox.x + cityBox.width * .45, cityBox.y + cityBox.height * .3); await page.mouse.down();
  await page.mouse.move(cityBox.x + cityBox.width * .55, cityBox.y + cityBox.height * .4, { steps: 5 }); await page.mouse.up();
  assert.notEqual(await cityGroup.getAttribute("transform"), cityBefore, "drag kota");
  console.log("OK city drag");

  await go(page, id, "peta", /Peta Wilayah/);
  const map = page.locator("svg.cursor-grab"); await map.scrollIntoViewIfNeeded();
  const group = map.locator('g[transform^="translate("]').first();
  const initial = await group.getAttribute("transform"); const box = await map.boundingBox();
  assert.ok(box); await page.mouse.move(box.x + box.width * .4, box.y + box.height * .4); await page.mouse.down();
  await page.mouse.move(box.x + box.width * .5, box.y + box.height * .48, { steps: 5 }); await page.mouse.up();
  assert.notEqual(await group.getAttribute("transform"), initial, "drag peta");
  await page.getByRole("button", { name: "Zoom masuk" }).filter({ visible: true }).click();
  assert.match(await group.getAttribute("transform"), /scale\(1\.25\)/);
  await map.scrollIntoViewIfNeeded();
  const wheelBox = await map.boundingBox(); assert.ok(wheelBox);
  await page.mouse.move(wheelBox.x + wheelBox.width / 2, wheelBox.y + wheelBox.height / 2);
  const scrollBefore = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, -120); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.scrollY), scrollBefore, "wheel zoom must not scroll page");
  assert.notEqual(await group.getAttribute("transform"), initial);
  console.log("OK map drag, buttons and wheel zoom");

  await go(page, id, "matematika", /Laboratorium Matematika/);
  const col = page.getByText("Penyerang", { exact: true }).first().locator("..");
  const input = col.locator('input[type="number"]').first();
  await input.click(); await input.press("Control+A"); await input.pressSequentially("123");
  assert.equal(await input.inputValue(), "123");
  assert.equal(await input.evaluate(el => el === document.activeElement), true);
  console.log("OK battle simulator input and focus");

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); observe(mobile);
  await mobile.goto(`${base}/play#/${id}/istana`);
  await mobile.getByRole("heading", { name: /Istana Uji Otomatis/ }).waitFor({ timeout: 30000 });
  await mobile.getByRole("button", { name: "Menu", exact: true }).click();
  await mobile.getByRole("link", { name: "Peta Wilayah" }).click();
  await mobile.getByRole("heading", { name: /Peta Wilayah/ }).waitFor();
  await mobile.getByRole("button", { name: "Zoom masuk" }).filter({ visible: true }).click();
  assert.match(await mobile.locator("svg.cursor-grab g[transform^='translate(']").first().getAttribute("transform"), /scale\(1\.25\)/);
  for (const [view, heading] of views) {
    await go(mobile, id, view, heading);
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, `mobile overflow ${view}`);
    if (process.env.CAPTURE_VISUAL) await mobile.screenshot({ path: `data/visual-test/mobile-${view}.png`, animations: "disabled" });
  }
  console.log(`OK mobile menu, zoom, ${views.length} views without document overflow`);

  const created = await page.request.post(`${base}/api/game/new`, { data: { kingdomName: "Fallback", rulerName: "Uji" } });
  const fallbackId = (await created.json()).id;
  const fallback = await browser.newPage({ viewport: { width: 1280, height: 800 } }); observe(fallback);
  await fallback.addInitScript(() => { window.Worker = undefined; });
  await fallback.goto(`${base}/play#/${fallbackId}/istana`);
  await fallback.getByRole("heading", { name: /Istana Fallback/ }).waitFor({ timeout: 30000 });
  await fallback.getByText(/Utama · tersimpan/).waitFor();
  await fallback.getByRole("button", { name: "1 bulan" }).click();
  await fallback.getByRole("button", { name: "Lanjutkan memerintah" }).waitFor({ timeout: 30000 });
  await saved(fallback, fallbackId, s => s.turn === 1);
  console.log("OK main-thread fallback, turn report and save");
  assert.deepEqual(errors, []);
  console.log("OK no browser JS or HTTP errors");
} finally { await browser.close(); }
