// Карта СверхВселенной. Этот файл используют и страница, и сервер.
// Карта хранится целиком одним объектом: системы, планеты (и станции), где стоят игроки, сводки.
import { PLANETS, OTHER, ICON_IDS } from "../sheet/rules.js";

export const W = 3200, H = 2800;          // размер карты в условных единицах
export const VERSION = 2;                   // карта старого формата заменяется новой стартовой
const CX = W / 2, CY = H / 2;               // центр — Аббра-Джонс

// Цвета для систем (мастер может выбрать любой из них).
export const COLORS = ["#3fb6b0", "#7a8cff", "#b07aff", "#ff8a5c", "#e6c34a", "#5fd38a", "#ff6b9a", "#6ec6ff", "#c9c9c9"];
// Чем бывает объект на карте.
export const KINDS = { planet: "Планета", station: "Станция", moon: "Луна", anomaly: "Аномалия", ship: "Корабль" };

const str = (v, n) => String(v ?? "").slice(0, n);
const num = (v, lo, hi, d) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
// Цвет — любой HEX вида #1a2b3c.
export const hexOk = v => /^#[0-9a-f]{6}$/i.test(String(v ?? ""));
const pic = v => { v = String(v ?? ""); return v.startsWith("data:image/") && v.length <= 200000 ? v : ""; };
// Вещь в трюме корабля — как в чарнике: название, описание, фото, значок.
const holdItem = x => ({ n: str(x?.n, 300), d: str(x?.d, 600), p: (v => v.startsWith("data:image/") && v.length <= 220000 ? v : "")(String(x?.p ?? "")), t: ICON_IDS.includes(x?.t) ? x.t : "" });
const holdList = v => (Array.isArray(v) ? v : []).slice(0, 60).map(holdItem);
export const uid = p => p + "-" + Math.random().toString(36).slice(2, 9);

// Стартовая карта: 7 систем внутри белой границы СверхВселенной, известные планеты из чарника,
// станции на орбитах (Commerce у Плекса, Dépôt у Элизиума, Chrome у Наттстада) и три станции на границе треугольником.
export function seedMap() {
  const ring = [["AU", "Аврора"], ["DE", "Делириум"], ["VG", "Вергиллия"], ["GR", "Гобор"], ["SI", "Система SI"], ["ZR", "Система ZR"]];
  const systems = [{ id: "AJ", name: "Аббра-Джонс", x: CX, y: CY, r: 210, color: COLORS[0], desc: "Центральная система СверхВселенной." }];
  ring.forEach(([id, name], i) => {
    const a = (i / ring.length) * Math.PI * 2 - Math.PI / 2;
    systems.push({ id, name, x: Math.round(CX + Math.cos(a) * 640), y: Math.round(CY + Math.sin(a) * 600), r: 170, color: COLORS[(i + 1) % COLORS.length], desc: "" });
  });
  const planets = [], count = {};
  for (const [code, name, , desc, pop] of PLANETS) {
    if (code === OTHER) continue;
    const s = systems.find(x => x.id === code.slice(0, 2)) || systems[0];
    const k = count[s.id] = (count[s.id] || 0) + 1;
    const a = k * 2.4, d = s.id === "AJ" ? 0 : 70;  // планеты системы раскладываются вокруг её центра
    planets.push({ id: "p-" + code, kind: "planet", code, name, sys: s.id, x: Math.round(s.x + Math.cos(a) * d * (k > 1 ? 1.4 : 1)), y: Math.round(s.y + Math.sin(a) * d * (k > 1 ? 1.4 : 1)), desc, pop, img: "" });
  }
  // Станции на орбитах планет.
  const orbit = (id, code, name, planetCode, where, dx, dy) => {
    const p = planets.find(q => q.code === planetCode);
    planets.push({ id, kind: "station", code, name, sys: p?.sys || "", x: (p?.x ?? CX) + dx, y: (p?.y ?? CY) + dy, desc: `Космическая станция на орбите ${where}.`, pop: "", img: "" });
  };
  orbit("st-aj51", "AJ-51", "«Commerce»", "AJ-01-0001", "Плекса", 95, -60);
  orbit("st-de38", "DE-38", "«Dépôt»", "DE-23-0051", "Элизиума", 70, -45);
  orbit("st-vg77", "VG-77", "«Chrome»", "VG-21-2077", "Наттстада", 70, -45);
  // Три станции на границе СверхВселенной — вершины треугольника.
  const border = { r: 1080 };
  [["st-oo01", "OO-01", "«Carré»"], ["st-oo02", "OO-02", "«Cercle»"], ["st-oo03", "OO-03", "«Triangle»"]].forEach(([id, code, name], i) => {
    const a = -Math.PI / 2 + i * Math.PI * 2 / 3;
    planets.push({ id, kind: "station", code, name, sys: "", x: Math.round(CX + Math.cos(a) * border.r), y: Math.round(CY + Math.sin(a) * border.r), desc: "Станция на границе СверхВселенной.", pop: "", img: "" });
  });
  return { v: VERSION, border, systems, planets, at: {}, links: [], news: [] };
}

// Трюм корабля меняют те, кто на борту (или мастер). Меняется только трюм, остальная карта — как была.
export function setHold(map, id, inv, login, admin) {
  const m = normalizeMap(map), p = m.planets.find(q => q.id === id);
  if (!p || p.kind !== "ship") throw new Error("Нет такого корабля");
  if (!admin && m.at[login] !== id) throw new Error("Трюм меняют только те, кто на борту");
  p.inv = holdList(inv); p.hrev = Date.now();
  return m;
}

// Приводит присланную карту к правильной форме (сервер не доверяет странице).
export function normalizeMap(o) {
  if (!o || typeof o !== "object" || o.v !== VERSION) o = seedMap(); // старый формат — начинаем с новой стартовой карты
  const systems = (Array.isArray(o.systems) ? o.systems : []).slice(0, 60).map(s => ({
    id: str(s?.id, 12) || uid("s"), name: str(s?.name, 80), x: num(s?.x, 0, W, CX), y: num(s?.y, 0, H, CY),
    r: num(s?.r, 60, 500, 170), color: hexOk(s?.color) ? s.color.toLowerCase() : COLORS[0], desc: str(s?.desc, 2000),
  }));
  const sysIds = new Set(systems.map(s => s.id));
  const planets = (Array.isArray(o.planets) ? o.planets : []).slice(0, 400).map(p => ({
    id: str(p?.id, 24) || uid("p"), kind: KINDS[p?.kind] ? p.kind : "planet", code: str(p?.code, 16), name: str(p?.name, 80),
    sys: sysIds.has(p?.sys) ? p.sys : "", x: num(p?.x, 0, W, CX), y: num(p?.y, 0, H, CY),
    desc: str(p?.desc, 2000), pop: str(p?.pop, 600), img: pic(p?.img),
    orbit: str(p?.orbit, 24), // вокруг чего вращается: "" — сам (ближайшая планета), "none" — без орбиты, иначе id объекта
    color: hexOk(p?.color) ? p.color.toLowerCase() : "", // пусто — цвет своей системы
  }));
  const pIds = new Set(planets.map(p => p.id)), at = {};
  // Корабль: маршрут (откуда → куда, t — сколько пройдено, 0…1) и свой трюм — вещи как в чарнике.
  const src = Array.isArray(o.planets) ? o.planets : [];
  planets.forEach((p, i) => {
    if (p.kind !== "ship") return;
    const q = src[i] || {}, end = v => { v = str(v, 24); return v !== p.id && pIds.has(v) && planets.find(x => x.id === v).kind !== "ship" ? v : ""; };
    p.from = end(q.from); p.to = end(q.to); if (p.from === p.to) p.to = "";
    p.t = num(q.t, 0, 1, 0);
    p.inv = holdList(q.inv);
    p.hrev = num(q.hrev, 0, 9e15, 0); // когда трюм меняли в последний раз (см. PUT map: правки экипажа не затираются)
  });
  for (const [login, pid] of Object.entries(o.at && typeof o.at === "object" ? o.at : {}).slice(0, 200))
    if (pIds.has(pid)) at[str(login, 40)] = pid;
  const news = (Array.isArray(o.news) ? o.news : []).slice(0, 100).map(n => ({ id: str(n?.id, 24) || uid("n"), text: str(n?.text, 300), t: num(n?.t, 0, 9e15, 0) })).filter(n => n.text.trim());
  // Переходы: пары объектов, между которыми можно пройти без транспорта. Без повторов и петель.
  const seen = new Set(), links = [];
  for (const l of (Array.isArray(o.links) ? o.links : []).slice(0, 500)) {
    const a = str(l?.a, 24), b = str(l?.b, 24), key = [a, b].sort().join("|");
    if (a !== b && pIds.has(a) && pIds.has(b) && !seen.has(key)) { seen.add(key); links.push({ a, b }); }
  }
  return { v: VERSION, rev: str(o.rev, 20), border: { r: num(o.border?.r, 300, 1400, 1080) }, systems, planets, at, links, news };
}
