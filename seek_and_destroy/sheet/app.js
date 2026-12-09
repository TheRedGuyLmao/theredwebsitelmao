import * as R from "./rules.js";

const $ = s => document.querySelector(s);
const app = $("#app");
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pl = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return f[a > 10 && a < 20 ? 2 : b === 1 ? 0 : b > 1 && b < 5 ? 1 : 2]; };

let API, ME, S, mode = "", step = 0, dirty = false, editing = "", list = [], delArm = false, saveT;
let open = {}; // какие списки инвентаря сейчас открыты для правки
let peek = false; // мастер смотрит на лист глазами игрока

function toast(t, bad) {
  const e = $("#toast");
  e.textContent = t; e.className = "toast on" + (bad ? " bad" : "");
  clearTimeout(toast.t); toast.t = setTimeout(() => e.className = "toast", bad ? 4000 : 1800);
}

/* ---------- связь с сервером ---------- */
async function call(method, url, data) {
  const r = await fetch(url, { method, credentials: "same-origin", headers: data ? { "content-type": "application/json" } : {}, body: data ? JSON.stringify(data) : undefined });
  let j = null; try { j = await r.json(); } catch {}
  if (!r.ok) { const e = new Error(j?.error || "Ошибка " + r.status); e.status = r.status; e.data = j; throw e; }
  return j;
}
const q = (u, p = "sheet") => `api/admin/${p}?u=` + encodeURIComponent(u);
const net = {
  demo: false,
  login: (login, password) => call("POST", "api/login", { login, password }),
  logout: () => call("POST", "api/logout"),
  addUser: (login, password) => call("POST", "api/admin/users", { login, password }),
  setPass: (u, password) => call("PUT", q(u, "users"), { password }),
  me: () => call("GET", "api/me"),
  sheet: () => call("GET", "api/sheet"),
  save: s => call("PUT", "api/sheet", s),
  reopenChar: () => call("POST", "api/sheet/reopen"),
  resetChar: () => call("POST", "api/sheet/reset"),
  list: () => call("GET", "api/admin/sheets"),
  load: e => call("GET", q(e)),
  put: (e, s) => call("PUT", q(e), s),
  del: e => call("DELETE", q(e)),
  config: () => call("GET", "api/config"),
  putConfig: c => call("PUT", "api/config", c),
  prevConfig: () => call("GET", "api/config/prev"),
  rolls: () => call("GET", "api/rolls"),
  roll: b => call("POST", "api/rolls", b),
  clearRolls: () => call("DELETE", "api/rolls"),
  rev: u => call("GET", u ? "api/admin/rev?u=" + encodeURIComponent(u) : "api/sheet/rev"),
};

/* ---------- демо без сервера: всё в этом браузере ---------- */
function seed() {
  const b = Object.assign(R.blank(), {
    created: true, name: "Брам Окто-Велль", sex: "Мужской", dob: "3021-03-14", planet: "GR-00-2001", race: "Кротолюд", prof: "Техник", h: "148", w: "61",
    look: "Низкий и плотный, шерсть с проседью, на носу треснувшие защитные очки. Пахнет машинным маслом.",
    attr: { int: 4, psy: 2, phy: 3, mot: 3 }, faith: "giros", sig: "an", rk: { an: 2, logic: 1, end: 1 }, sp: 2, cr: 240,
    inv: ["КПК ИАБ (стёртая прошивка)", "Набор отвёрток и паяльник", "Обрез «Пфир-12», 6 патронов", "Фляга грибного самогона"],
    imp: [{ n: "Кибер-глаз с ночным зрением", c: "6" }, { n: "Когти-манипуляторы", c: "4" }],
    ideals: "Любую машину можно починить. Любого человека — не всегда.",
    traits: "Ворчит, но первым лезет помогать. Разговаривает с механизмами вслух.",
    bonds: "Младшая сестра осталась на Пфир-Гаасе, отправляет ей половину заработка.",
    flaws: "Боится открытого неба. Не может пройти мимо сломанной вещи.",
    bio: "Вырос в подземной деревне на Пфир-Гаасе, где чинил всё — от насосов до тракторов старосты.",
    gm: "Должен 300 кредитов перевозчику с Гобора.",
  });
  return { role: "player", users: ["брам", "игрок"], s: { "брам": b } };
}
// Демо ведёт себя как сервер: сохранение с устаревшей версией листа не принимается.
function demoStale(old, inc) {
  if (old && (Number(inc?.rev) || 0) !== R.normalize(old).rev) { const e = new Error("Лист успел измениться — загружена свежая версия"); e.status = 409; e.data = { sheet: R.normalize(old) }; throw e; }
}
function demo() {
  const K = "iab-demo-v1";
  let db; try { db = JSON.parse(localStorage.getItem(K)); } catch {}
  if (!db || !db.s || !db.users) db = seed();
  db.rolls ||= [];
  // Карту демо правит страница карты — её данные берём из хранилища, чтобы не перезаписать.
  const w = () => { try { const cur = JSON.parse(localStorage.getItem(K) || "{}"); db.map = cur.map; db.mapHist = cur.mapHist; localStorage.setItem(K, JSON.stringify(db)); } catch {} };
  const me = () => db.role === "admin" ? "theredguylmao" : "игрок";
  // Листы перечитываем из хранилища, как сервер: правка в другой вкладке демо видна здесь.
  const rd = () => { try { const c = JSON.parse(localStorage.getItem(K)); if (c?.s && c.users) { db.s = c.s; db.users = c.users; } } catch {} };
  const later = v => new Promise(r => setTimeout(() => r(JSON.parse(JSON.stringify(v))), 50));
  return {
    demo: true,
    setRole(r) { db.role = r; w(); },
    reset() { db = seed(); w(); },
    me: () => later({ login: me(), admin: db.role === "admin", name: db.role === "admin" ? "TheRedGuyLmao" : me() }),
    addUser: async (l, p) => { l = String(l).trim().toLowerCase(); if (l.length < 2) throw new Error("Логин: минимум 2 символа"); if (String(p).length < 4) throw new Error("Пароль: минимум 4 символа"); if (db.users.includes(l) || l === "theredguylmao") throw new Error("Такой игрок уже есть"); db.users.push(l); w(); return later({ login: l }); },
    setPass: async (l, p) => { if (String(p).length < 4) throw new Error("Пароль: минимум 4 символа"); return later({ ok: true }); },
    sheet: () => (rd(), later(R.forPlayer(db.s[me()] || R.blank()))),
    save: async s => { rd(); demoStale(db.s[me()], s); const n = R.playerUpdate(db.s[me()], s); n.rev = Date.now(); db.s[me()] = n; w(); return later(R.forPlayer(n)); },
    reopenChar: async () => { db.s[me()] = R.playerReopen(db.s[me()]); w(); return later(R.forPlayer(db.s[me()])); },
    resetChar: async () => { db.s[me()] = R.playerReset(db.s[me()]); w(); return later(R.forPlayer(db.s[me()])); },
    list: () => later(db.users.map(l => ({ ...R.summary(l, R.normalize(db.s[l] || R.blank())), fresh: !db.s[l] }))),
    load: async e => (rd(), later(R.normalize(db.s[e] || R.blank()))),
    put: async (e, s) => { rd(); demoStale(db.s[e], s); db.s[e] = R.adminUpdate(db.s[e], s); db.s[e].rev = Date.now(); w(); return later(db.s[e]); },
    rev: async u => { rd(); return later({ rev: R.normalize(db.s[u || me()] || R.blank()).rev }); },
    del: async e => { delete db.s[e]; db.users = db.users.filter(x => x !== e); w(); return later({ ok: true }); },
    config: () => later(R.normalizeConfig(db.cfg)),
    putConfig: async c => { c = R.normalizeConfig(c); const e = R.configErrors(c); if (e.length) throw new Error(e[0]); if (db.cfg) db.cfgPrev = db.cfg; db.cfg = c; R.setConfig(c); w(); return later(c); },
    prevConfig: async () => { if (!db.cfgPrev) throw new Error("Прошлого сохранения нет"); return later(R.normalizeConfig(db.cfgPrev)); },
    rolls: () => later(db.rolls.map(r => R.rollView(r, me(), db.role === "admin"))),
    roll: async b => {
      const A = db.role === "admin", s = A ? (b?.as && db.s[b.as] ? R.normalize(db.s[b.as]) : null) : R.normalize(db.s[me()] || R.blank());
      db.rolls.unshift(R.makeRoll(s, b, { login: me(), admin: A })); db.rolls.splice(R.ROLL_KEEP); w();
      return later(db.rolls.map(r => R.rollView(r, me(), A)));
    },
    clearRolls: async () => { db.rolls = []; w(); return later([]); },
  };
}

async function detect() {
  try {
    const r = await fetch("api/me", { credentials: "same-origin" });
    if ((r.headers.get("content-type") || "").includes("json")) {
      const j = await r.json();
      if (r.ok && j?.login) return { api: net, me: j };
      if (r.status === 401) return { api: net, me: null }; // сервер есть, но вход не выполнен
      if (r.status >= 400) return { err: j?.error || "Ошибка " + r.status };
    }
  } catch {}
  const d = demo();
  return { api: d, me: await d.me() };
}

/* ---------- куски интерфейса ---------- */
const FL = {
  name: ["Полное Федеральное имя"], sex: ["Пол"], dob: ["Дата рождения", "ГГГГ-ММ-ДД, например 3030-01-21"],
  pname: ["Название планеты"], pcode: ["Код планеты", "СИСТЕМА-НН-НННН, например KR-07-1234. Можно оставить XX-00-0000"], pdesc: ["О планете", "Климат, природа, кто там живёт и чем она знаменита", 1],
  race: ["Раса"], rtr: ["Особенности расы", "Чем выделяется твоя раса. Например, человек: руки, ноги, голова, кожа — ничего особенного", 1], prof: ["Профессия"], h: ["Рост, см"], w: ["Вес, кг"],
  look: ["Внешность", "Лицо, одежда, особые приметы, как он звучит и пахнет", 1],
  ideals: ["Идеалы", "Во что персонаж верит и за что готов бороться", 1],
  traits: ["Свойства личности", "Привычки, манеры, как он ведёт себя с людьми", 1],
  bonds: ["Узы", "Люди, места и вещи, которые для него важны", 1],
  flaws: ["Изъяны", "Слабости, пороки, страхи", 1],
  bio: ["Биография", "Откуда он и что с ним было до этого дня", 1],
  notes: ["Заметки игрока", "", 1],
  gm: ["Заметки мастера", "Игрок их не видит", 1],
};
const WIDE = ["look", "pdesc", "rtr", "bio", "notes", "gm"];
const ptypeLine = () => { const t = S.pcode.length >= 5 ? R.planetType(S.pcode) : ""; return t ? `${S.pcode.slice(3, 5)} — ${t}` : S.pcode.length >= 5 ? "Такого числа нет в списке — уточни у мастера" : ""; };
const ageLine = () => { const n = R.age(S.dob); return n === null ? "" : `Возраст: ${R.ageText(n)}`; };
function fld(k, cls = "") {
  const [l, h, ta] = FL[k], v = esc(S[k]);
  const info = k === "dob" ? ` <span class="info" data-tip="${esc(R.YEAR_NOTE)}" tabindex="0" aria-label="${esc(R.YEAR_NOTE)}">i</span>`
    : k === "pcode" ? ` <span class="info" data-codes="1" tabindex="0" aria-label="Что значат цифры в коде планеты">i</span>` : "";
  const after = k === "dob" ? `<small class="age" id="age">${ageLine()}</small>`
    : k === "pcode" ? `<small class="age" id="ptype">${esc(ptypeLine())}</small>` : "";
  return `<label class="${cls}">${l}${info}${h ? `<small>${h}</small>` : ""}${ta ? `<textarea data-k="${k}">${v}</textarea>` : `<input data-k="${k}" value="${v}"${k === "h" || k === "w" ? ' inputmode="numeric"' : ""}${k === "dob" ? ` inputmode="numeric" placeholder="ГГГГ-ММ-ДД" maxlength="10"${S.dob && R.basicsErrors(S).some(x => x.startsWith("Дата")) ? ' class="bad"' : ""}` : ""}${k === "pcode" ? ` placeholder="XX-00-0000" maxlength="10" autocapitalize="characters" spellcheck="false"${S.pcode && !R.pcodeOk(S.pcode) ? ' class="bad"' : ""}` : ""}>`}${after}</label>`;
}
const num = (k, l) => `<label>${l}<input data-k="${k}" data-n="1" inputmode="numeric" value="${esc(S[k])}"></label>`;
const opt = (v, t, cur) => `<option value="${esc(v)}"${cur === v ? " selected" : ""}>${esc(t)}</option>`;
const planetSel = () => `<label>Планета происхождения<select data-k="planet">${R.PLANETS.map(([c, n]) => opt(c, `${n} · ${c}`, S.planet)).join("")}</select></label>`;
// Карточка под выбором планеты: описание выбранной или своя планета игрока.
function planetInfo() {
  const p = R.PLANETS.find(x => x[0] === S.planet) || R.PLANETS[0];
  const own = S.planet === R.OTHER, done = own && S.pname.trim() && S.pdesc.trim();
  return `<div class="pinfo wide"><div class="toolbar" style="margin:0 0 6px">
      <h3>${own ? esc(S.pname.trim() || "Своя планета") : esc(p[1])}<small>${own ? `${esc(R.planetCode(S))} · система на выбор мастера` : `${p[2] ? `система ${esc(p[2])} · ` : ""}${esc(p[0])}`}</small></h3>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${own ? `<button data-act="pdlg"${done ? "" : ' class="pri"'}>${done ? "Изменить описание" : "Описать планету"}</button>` : ""}<button data-act="atlas">Все планеты</button></div></div>
    <p>${own ? (done ? esc(S.pdesc) : `<span style="color:var(--acc)">Планета ещё не описана.</span>`) : esc(p[3])}</p>
    ${!own && p[4] ? `<p class="pop"><b>Население:</b> ${esc(p[4])}</p>` : ""}
    ${own ? `<p class="hint" style="margin:6px 0 0">${esc(R.OTHER_NOTE)}</p>` : ""}</div>`;
}
// Окно поверх страницы. Поля в нём меняют S так же, как поля на странице.
function dialog(html, foot = `<span></span><button class="pri" data-act="dclose">Готово</button>`) {
  const d = $("#dlg");
  d.innerHTML = `<div class="panel">${html}<div class="nav">${foot}</div></div>`;
  requestAnimationFrame(() => grow(d));
  if (!d.open) d.showModal();
}
const planetDlg = () => dialog(`<h2 class="stepH">Своя планета</h2><p class="hint">${esc(R.OTHER_NOTE)}</p><div class="f">${fld("pname")}${fld("pcode")}${fld("pdesc", "wide")}</div>`);
const atlasDlg = () => dialog(`<h2 class="stepH">Планеты</h2><p class="hint">Обитаемые миры, о которых знает каждый. Можно выбрать и свою планету — тогда опишешь её сам.</p>
  <div class="atlas">${R.PLANETS.map(([c, n, sys, t, pop]) => `<div class="box${S.planet === c ? " on" : ""}"><h3>${esc(n)}<span>${c === R.OTHER ? "придумываешь сам" : `${sys ? `${esc(sys)} · ` : ""}${esc(c)}`}</span></h3><p>${esc(t)}</p>${pop ? `<p class="pop"><b>Население:</b> ${esc(pop)}</p>` : ""}
    <button data-act="pick" data-c="${esc(c)}" style="margin-top:10px"${S.planet === c ? " disabled" : ""}>${S.planet === c ? "Выбрана" : "Выбрать"}</button></div>`).join("")}</div>`);
const faithSel = () => `<label>Вера<select data-k="faith">${opt("", "Не выбрана", S.faith)}${R.FAITHS.map(f => opt(f.id, `${f.name} — ${f.perk}`, S.faith)).join("")}</select></label>`;
const clsSel = () => `<label>Класс<select data-k="cls">${opt("", "Не выбран", S.cls)}${R.CLASSES.map(c => opt(c.id, c.name, S.cls)).join("")}</select></label>`;
const sigSel = () => `<label>Коронный навык<select data-k="sig">${opt("", "Не выбран", S.sig)}${R.SKILLS.map(x => opt(x.id, x.name, S.sig)).join("")}</select></label>`;
const short = k => R.ATTRS.find(a => a.id === k).short;
function photo(can) {
  return `<label class="photo${can ? " can" : ""}">${S.photo ? `<img src="${esc(S.photo)}" alt="Портрет">` : `<span>${can ? "Нажмите, чтобы загрузить портрет" : "Без портрета"}</span>`}${can ? `<input type="file" accept="image/*" data-photo="1" aria-label="Портрет">` : ""}</label>`;
}

function attrGrid(m) {
  return `<div class="attrs">${R.ATTRS.map(a => {
    const base = S.attr[a.id], e = R.eff(S, a.id);
    const head = `<header><div><h3>${a.name}</h3><small>${e > base ? `${base} + 1 от веры` : a.short}</small></div>${m === "admin"
      ? `<div class="step"><button data-act="aattr" data-k="${a.id}" data-d="-1" aria-label="${a.name} меньше">−</button><span class="num">${base}</span><button data-act="aattr" data-k="${a.id}" data-d="1" aria-label="${a.name} больше">+</button></div>`
      : `<span class="num">${e}</span>`}</header>`;
    return `<div class="at">${head}${a.skills.map(([id, n]) => {
      const r = S.rk[id] || 0, c = R.cap(S, id), sig = S.sig === id;
      let ctl = "";
      const die = (m === "player" || m === "admin") && S.created ? `<button class="skd" data-act="skroll" data-id="${id}" title="Бросить d12 + ${n}" aria-label="Бросить d12 + ${n}">🎲</button>` : "";
      if (m === "player" && S.sp > 0) ctl = `<button data-act="up" data-id="${id}"${r >= c ? " disabled" : ""} aria-label="Прокачать: ${n}" style="width:38px;padding:0;font-size:18px">+</button>`;
      if (m === "admin") ctl = `<div class="step"><button data-act="ark" data-id="${id}" data-d="-1" aria-label="${n} меньше">−</button><span class="num">${r}</span><button data-act="ark" data-id="${id}" data-d="1" aria-label="${n} больше">+</button></div>`;
      const md = R.mod(S, id), cl = md ? `класс ${md > 0 ? "+" : "−"}${Math.abs(md)}` : "";
      const note = m === "pick" ? [sig ? "коронный +1" : "", cl].filter(Boolean).join(" · ") : [sig ? "коронный +1" : "", `вложено ${r} из ${c}`, cl].filter(Boolean).join(" · ");
      const tot = m === "pick" ? R.skill(S, id) : `${R.skill(S, id)}<small title="Потолок навыка">/${R.ceil(S, id)}</small>`;
      const inner = `${sig || m === "pick" ? `<span class="star" aria-hidden="true">★</span>` : ""}<span class="sn">${n}${note ? `<small>${note}</small>` : ""}</span>${ctl}<span class="tot">${tot}</span>${die}`;
      return m === "pick"
        ? `<button class="sk${sig ? " sig" : ""}" data-act="sig" data-id="${id}" data-skill="${id}" aria-pressed="${sig}" style="width:100%;border:0;border-top:1px solid var(--line);border-radius:0;text-align:left;min-height:48px;background:${sig ? "var(--teal2)" : "none"}">${inner}</button>`
        : `<div class="sk${sig ? " sig" : ""}" data-skill="${id}" tabindex="0">${inner}</div>`;
    }).join("")}</div>`;
  }).join("")}</div>`;
}

function idCard(m) {
  const A = m === "admin", f = R.faithOf(S), h = R.humanity(S), cn = R.connection(S);
  const fact = (l, v) => `<div><dt>${l}</dt><dd>${esc(v || "—")}</dd></div>`;
  const top = A
    ? `<div class="f">${fld("name", "wide")}${fld("sex")}${fld("dob")}${planetSel()}${S.planet === R.OTHER ? fld("pname") + fld("pcode") + fld("pdesc", "wide") : ""}${fld("race")}${fld("rtr", "wide")}${clsSel()}${packSel()}${fld("h")}${fld("w")}${faithSel()}${sigSel()}${num("sp", "Очки навыков")}</div>`
    : `<h2 class="nm">${esc(S.name || "Без имени")}</h2><p class="sub">${esc([S.race, R.profName(S), S.sex].filter(Boolean).join(" · ") || "—")}</p>
       <dl class="facts">${fact("Дата рождения", S.dob && (R.age(S.dob) !== null ? `${S.dob} · ${R.ageText(R.age(S.dob))}` : S.dob))}${fact("Планета", `${R.planetName(S)} · ${R.planetCode(S)}`)}${fact("Рост", S.h && S.h + " см")}${fact("Вес", S.w && S.w + " кг")}${fact("Вера", f ? `${f.name}: ${f.perk}, +1 ${short(f.attr)}` : "")}</dl>`;
  return `<section class="panel idc">${photo(m !== "view")}<div>${top}</div>
    <div class="strip">
      <div class="big"><small>Федеральный номер</small><span id="fid">${esc(R.fid(S))}</span></div>
      <div class="meters">${meter("hum", "Человечность", h, R.humanityMax(S), "Стойкость")}${meter("con", "Равновесие", cn, R.connectionMax(S), "Сила воли")}</div>
      <div class="big${S.sp ? " acc" : ""}"><small>Очки навыков</small>${S.sp}${A ? ` <button data-act="givesp" style="min-height:34px;padding:0 10px;font-size:14px">+1 очко</button>` : ""}</div>
    </div>${walletRow(m)}${balanceBox()}</section>`;
}

// Кошелёк: другие валюты (видны, когда их выдал мастер), всё в пересчёте на кредиты и конвертер.
const fmt = v => (Math.round(v * 100) / 100).toLocaleString("ru-RU");
function walletRow(m) {
  const A = m === "admin", ed = m !== "view", w = S.wal || {};

  const chip = (id, body) => { const c = R.curOf(id); return `<div class="wcur"><span class="sign">${c.sign}</span><small>${c.name}</small>${body}${A ? `<button class="x" data-act="wdel" data-c="${id}" aria-label="Забрать валюту «${c.name}»">✕</button>` : ""}</div>`; };
  // Кредиты есть у всех — первое окошко, без ✕.
  const crChip = `<div class="wcur"><span class="sign">¤</span><small>Кредиты</small><b>${fmt(S.cr)}</b></div>`;
  const chips = ["rl", "mn", "eu"].filter(id => id in w).map(id => chip(id, `<b>${id === "mn" ? R.coinsText(R.copper(w.mn)) : fmt(w[id])}</b>`));
  const add = A ? R.CURRENCIES.filter(c => c.id !== "cr" && !(c.id in w)) : [];
  const log = (S.mlog || []).slice(-30).reverse();
  return `<div class="wallet">${crChip}${chips.join("")}
    ${ed ? `<button class="sm pri" data-act="money">Изменить</button>` : ""}
    ${add.length ? `<select class="wadd" data-wadd="1" aria-label="Выдать валюту"><option value="">+ Выдать валюту</option>${add.map(c => `<option value="${c.id}">${c.sign} ${c.name}</option>`).join("")}</select>` : ""}
    ${chips.length ? `<div class="wtot"><small>Всё в кредитах</small><b id="wtot">≈ ${fmt(R.walletCredits(S))} ¤</b></div>` : ""}
    ${A ? `<label class="chk wxch" title="Обменять валюту можно не везде — включи, когда игрок там, где есть обменник"><input type="checkbox" data-xch="1"${S.xch ? " checked" : ""}> Обмен у игрока</label>` : ""}
    ${A || S.xch ? `<button class="sm" data-act="conv" data-ed="${ed ? 1 : ""}" data-a="${A ? 1 : ""}">⇄ ${ed ? "Обмен валют" : "Конвертер валют"}</button>` : ""}
    ${log.length ? `<details class="mlog"><summary>История денег (${S.mlog.length})</summary>${log.map(x => `<div><time>${new Date(x.t).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</time><b class="${x.v.startsWith("−") ? "down" : "up"}">${esc(x.v)}</b><span>${esc(x.why || "—")}</span></div>`).join("")}</details>` : ""}</div>`;
}
// Деньги: добавить, отнять или установить сумму в любой валюте — с причиной («Купил штаны»). Всё пишется в историю.
let mny = { cur: "cr", op: "add", n: "", unit: "cu", why: "" };
const mlogAdd = (v, why) => { S.mlog = [...(S.mlog || []), { t: Date.now(), v, why }].slice(-100); };
function mnyCalc(A) {
  const has2 = id => id === "cr" || id in (S.wal || {}), u = mny.cur === "mn" ? R.COINS.find(c => c[0] === mny.unit)[3] : 1;
  const n = Math.floor(+String(mny.n).replace(",", ".") || 0) * u, before = has2(mny.cur) ? balOf(mny.cur) : 0;
  const after = mny.op === "add" ? before + n : mny.op === "sub" ? before - n : n;
  let err = "";
  if (!has2(mny.cur) && !A) err = "Этой валюты у тебя нет — её выдаёт мастер";
  else if (mny.op !== "set" && n <= 0) err = "Впиши сумму больше нуля";
  else if (n < 0) err = "Сумма не может быть меньше нуля";
  else if (after < 0) err = `Не хватает: на счету ${balText(mny.cur, before)}`;
  return { n, before, after, err };
}
function moneyOut(A) {
  const c = mnyCalc(A);
  return `<div class="cvacc"><div><small>Было</small>${balText(mny.cur, c.before)}</div><div><small>Станет</small><b>${balText(mny.cur, c.after)}</b></div></div>${c.err && mny.n !== "" ? `<p class="cverr">${esc(c.err)}</p>` : ""}`;
}
function moneyRefresh(A) { const o = $("#mnyout"); if (o) o.innerHTML = moneyOut(A); const b = $("#mnydo"); if (b) b.disabled = !!mnyCalc(A).err; }
function moneyDlg(A) {
  const curs = R.CURRENCIES.filter(c => A || c.id === "cr" || c.id in (S.wal || {}));
  if (!curs.some(c => c.id === mny.cur)) mny.cur = "cr";
  const ops = [["add", "Добавить"], ["sub", "Отнять"], ["set", "Установить"]];
  dialog(`<h2 class="stepH">Деньги</h2><p class="hint">Добавь, отними или поставь точную сумму. Причина попадёт в историю — например, «Купил штаны».</p>
    <div class="mops" role="radiogroup">${ops.map(([k, l]) => `<button data-act="mnyop" data-op="${k}" class="${mny.op === k ? "pri" : ""}" role="radio" aria-checked="${mny.op === k}">${l}</button>`).join("")}</div>
    <div class="f cvf"><label>Валюта<select data-mny="cur">${curs.map(c => opt(c.id, `${c.sign} ${c.name}`, mny.cur)).join("")}</select></label>
      <label>Сумма<input data-mny="n" inputmode="numeric" value="${esc(mny.n)}" placeholder="0"></label>
      ${mny.cur === "mn" ? `<label>Монеты<select data-mny="unit">${R.COINS.map(([k, name]) => opt(k, name, mny.unit)).join("")}</select></label>` : "<span></span>"}
      <label class="wide">Причина<input data-mny="why" value="${esc(mny.why)}" maxlength="200" placeholder="Например: купил штаны"></label></div>
    <div id="mnyout">${moneyOut(A)}</div>`,
    `<button data-act="dclose">Отмена</button><button class="pri" data-act="mnydo" data-a="${A ? 1 : ""}" id="mnydo"${mnyCalc(A).err ? " disabled" : ""}>Готово</button>`);
}
// Конвертер и обмен: «из» какой валюты, сколько, «в» какую. В листе с правом правки — кнопка «Обменять»:
// сумма снимается со счёта игрока, результат (округлённый вниз до целых) добавляется к другой валюте.
// Монеты Альмадэра при обмене считаются в медных и раскладываются заново (размен сам).
const UNITS = [["cr", "¤ Кредиты", "cr", 1], ["rl", "✤ Реалы", "rl", 1], ["eu", "€$ Евродоллары", "eu", 1], ["au", "✾ Золотые", "mn", 625], ["ag", "✾ Серебряные", "mn", 25], ["cu", "✾ Медные", "mn", 1]];
let cv = { u: "cr", n: 100, to: "rl", ed: false, A: false };
const has = id => id === "cr" || id in (S?.wal || {});
const balOf = id => id === "cr" ? S.cr : id === "mn" ? R.copper(S.wal.mn) : S.wal[id];
const balText = (id, v) => id === "mn" ? R.coinsText(v) : `${fmt(v)} ${R.curOf(id).sign}`;
function setBal(id, v) {
  if (id === "cr") S.cr = v; else if (id === "mn") S.wal.mn = R.splitCoins(v); else S.wal[id] = v;
}
// Что получится: { from, base (в единицах счёта: у монет — медные), got (целые единицы цели), err }
function cvCalc() {
  const u = UNITS.find(x => x[0] === cv.u), from = u[2], base = cv.n * u[3];
  const exact = R.fromCredits(cv.to, R.toCredits(from, base)), got = Math.floor(exact + 1e-9);
  let err = "";
  if (!cv.ed) err = "-";
  else if (from === cv.to) err = "Выбери две разные валюты";
  else if (!(cv.n > 0)) err = "Впиши сумму больше нуля";
  else if (!has(from)) err = `У игрока нет валюты «${R.curOf(from).name}»`;
  else if (!has(cv.to) && !cv.A) err = `Валюту «${R.curOf(cv.to).name}» выдаёт мастер`;
  else if (base > balOf(from)) err = `Не хватает: на счету ${balText(from, balOf(from))}`;
  else if (got <= 0) err = "Слишком мало — после обмена выйдет 0";
  return { from, base, exact, got, err };
}
function convOut() {
  const c = cvCalc(), cr = R.toCredits(c.from, c.base), to = R.curOf(cv.to);
  const res = `<div class="cvres"><small>Получится</small><b>${cv.to === "mn" ? R.coinsText(c.got) : `${fmt(c.exact)} ${to.sign}`}</b>
    ${cv.to !== "mn" && c.exact !== c.got ? `<small>На счёт попадёт целое: ${fmt(c.got)} ${to.sign}</small>` : ""}</div>`;
  const acc = cv.ed && c.from !== cv.to && (has(c.from) || has(cv.to)) ? `<div class="cvacc">
    ${has(c.from) ? `<div><small>${R.curOf(c.from).name}</small>${balText(c.from, balOf(c.from))} → <b>${balText(c.from, balOf(c.from) - c.base)}</b></div>` : ""}
    <div><small>${to.name}</small>${has(cv.to) ? balText(cv.to, balOf(cv.to)) : "нет"} → <b>${balText(cv.to, (has(cv.to) ? balOf(cv.to) : 0) + c.got)}</b></div></div>` : "";
  const err = c.err && c.err !== "-" ? `<p class="cverr">${esc(c.err)}</p>` : "";
  const all = R.CURRENCIES.map(x => { const v = R.fromCredits(x.id, cr);
    return `<div class="cvrow"><span class="sign">${x.sign}</span><span>${x.name}</span><b>${x.id === "mn" ? `${R.coinsText(v)}${v >= 25 ? `<small>${fmt(v)} мед.</small>` : ""}` : fmt(v)}</b></div>`; }).join("");
  return res + acc + err + `<details class="cvall"><summary>Эта сумма во всех валютах</summary>${all}</details>`;
}
function cvRefresh() {
  const o = $("#cvout"); if (!o) return;
  const open = o.querySelector("details")?.open; o.innerHTML = convOut(); if (open) o.querySelector("details").open = true;
  const b = $("#cvdo"); if (b) b.disabled = !!cvCalc().err;
}
function convDlg(ed, A) {
  cv.ed = ed; cv.A = A;
  const tos = R.CURRENCIES.filter(c => !ed || A || has(c.id));
  if (!tos.some(c => c.id === cv.to)) cv.to = tos.find(c => c.id !== UNITS.find(x => x[0] === cv.u)[2])?.id || "cr";
  dialog(`<h2 class="stepH">${ed ? "Обмен валют" : "Конвертер валют"}</h2><p class="hint">1 ¤ = 0,5 ✤ = 20 медных ✾ = 10 €$. 25 медных = 1 серебряная, 25 серебряных = 1 золотая.${ed ? " «Обменять» снимет сумму с одной валюты и добавит результат к другой." : ""}</p>
    <div class="f cvf"><label>Из<select data-cv="u">${UNITS.map(u => opt(u[0], u[1], cv.u)).join("")}</select></label><label>Сумма<input data-cv="n" inputmode="decimal" value="${esc(cv.n)}"></label>
      <label>В<select data-cv="to">${tos.map(c => opt(c.id, `${c.sign} ${c.name}`, cv.to)).join("")}</select></label></div>
    <div class="conv" id="cvout">${convOut()}</div>`,
    ed ? `<button data-act="dclose">Закрыть</button><button class="pri" data-act="cvdo" id="cvdo"${cvCalc().err ? " disabled" : ""}>Обменять</button>` : undefined);
}

// Шкала: значение / максимум (100 + 10 за каждое очко навыка).
function meter(id, label, v, max, from) {
  const p = Math.round(v / max * 100);
  return `<div class="hum${id === "con" ? " con" : ""}${p < 50 ? " low" : ""}" data-tip="Максимум: 100 + ${R.PER_POINT} за каждое очко навыка «${from}»"><small>${label} <b id="${id}v">${v}</b> / <span id="${id}m">${max}</span></small><div class="meter"><i id="${id}b" style="width:${p}%"></i></div></div>`;
}
// Плашка состояния: импланты съели человечность / магия — связь с миром.
function balanceBox() {
  const st = R.balanceOf(S);
  return `<div id="balance">${st.map(x => `<div class="state ${x.level}"><b>${esc(x.name)}</b><span>${esc(x.text)}</span></div>`).join("")}</div>`;
}
function lvlBand(m) {
  const A = m === "admin";
  return `<section class="lvl"><div><small>Уровень</small><b class="num">${S.lvl}</b></div>
    <div class="lbar" aria-hidden="true">${Array.from({ length: R.MAX_LVL }, (_, i) => `<i class="${i < S.lvl ? "on" : ""}"></i>`).join("")}</div>
    ${A ? `<div class="step"><button data-act="lvl" data-d="-1"${S.lvl <= 1 ? " disabled" : ""} aria-label="Понизить уровень">−</button><button class="pri" data-act="lvl" data-d="1"${S.lvl >= R.MAX_LVL ? " disabled" : ""} style="width:auto;padding:0 14px;font-size:15px">Повысить уровень</button></div>`
      : `<p>${S.lvl >= R.MAX_LVL ? "Максимальный уровень." : "Каждый новый уровень даёт 1 очко навыков."}</p>`}</section>`;
}

// Значки-заглушки — общие с картой (rules.js).
const icoName = R.icoName, ico = R.icoSvg;

// Меню выбора значка: всплывает под кнопкой, все варианты сразу.
function closeIcoMenu() { document.querySelector(".icomenu")?.remove(); }
function icoMenu(btn) {
  closeIcoMenu();
  const k = btn.dataset.l, i = btn.dataset.i, it = S[k][+i], auto = R.iconOf({ ...it, t: "" }, k);
  const opt = (t, label, id) => `<button data-act="icset" data-l="${k}" data-i="${i}" data-t="${t}" class="${(it.t || "") === t ? "on" : ""}">${ico(id)}<span>${label}</span></button>`;
  const m = document.createElement("div");
  m.className = "icomenu"; m.setAttribute("role", "menu");
  m.innerHTML = opt("", `Сам (${icoName(auto).toLowerCase()})`, auto) + R.ICONS.map(([id, name]) => opt(id, name, id)).join("");
  (btn.closest("dialog") || document.body).append(m);
  const r = btn.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
  m.style.left = Math.max(8, Math.min(document.documentElement.clientWidth - w - 8, r.left)) + "px";
  m.style.top = (r.bottom + h + 8 < innerHeight ? r.bottom + 6 : Math.max(8, r.top - h - 6)) + "px";
  m.querySelector(".on")?.focus();
}
document.addEventListener("pointerdown", e => { if (!e.target.closest(".icomenu, .ibtn")) closeIcoMenu(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") closeIcoMenu(); });
addEventListener("scroll", closeIcoMenu, { passive: true });

// Списки «фото + название + описание»: оружие, предметы, импланты и заклинания (у двух последних ещё цена).
// Чем платят за импланты и заклинания: [подсказка у поля цены, подпись в списке].
const COST = { imp: ["Цена в человечности", "человечности"], spl: ["Цена в равновесии", "равновесия"] };
const DESC = { wpn: ["Название", "Урон, патроны, особенности"], inv: ["Предмет", "Что это, особенности"], imp: ["Имплант", "Что делает, где установлен"], spl: ["Заклинание", "Эффект, цена, ограничения"] };
function listEdit(k, add) {
  const inp = (i, f, v, ph, extra = "") => `<input data-l="${k}" data-i="${i}" data-f="${f}" value="${esc(v)}" placeholder="${ph}" aria-label="${ph}"${extra}>`;
  const x = i => `<button class="x" data-act="del" data-l="${k}" data-i="${i}" aria-label="Удалить">✕</button>`;
  const pb = (i, p, it) => { const a = !p && R.picOf(it); return `<label class="pbtn${a ? " art" : ""}" title="${p ? "Сменить фото" : a ? "Стоит арт — можно поставить своё фото" : "Добавить фото"}">${p ? `<img src="${esc(p)}" alt="">` : a ? `<img src="${esc(a.src)}" alt="">` : "📷"}<input type="file" accept="image/*" data-lp="${k}" data-i="${i}" aria-label="Фото"></label>`; };
  const ib = (i, it) => { const id = R.iconOf(it, k); return `<button class="ibtn${it.t ? " set" : ""}" data-act="icyc" data-l="${k}" data-i="${i}" title="Значок: ${icoName(id)}${it.t ? "" : " (сам)"} — нажми, чтобы выбрать" aria-label="Значок: ${icoName(id)}">${ico(id)}</button>`; };
  const rows = S[k].map((it, i) => `<div class="row ${COST[k] ? "imp" : "wpn"}">${pb(i, it.p, it)}${ib(i, it)}${inp(i, "n", it.n, DESC[k][0])}${COST[k] ? inp(i, "c", it.c, "0", ` inputmode="numeric" title="${COST[k][0]}"`) : ""}${inp(i, "d", it.d, DESC[k][1])}${x(i)}</div>`);
  return `<div>${rows.join("")}<button class="add" data-act="addl" data-l="${k}">${add}</button></div>`;
}
// Список с кнопкой «Изменить»: сначала просто читается, править — по кнопке.
// Навести на строку — всплывает фото крупнее и описание.
function listBox(k, title, add, can, note = "") {
  const items = S[k].map((x, i) => [x, i]).filter(([x]) => x.n || x.d).map(([x, i]) => `<li data-item="${k}:${i}" tabindex="0">${(pc => pc ? `<img class="thumb${pc.art ? " art" : ""}" src="${esc(pc.src)}" alt="">` : `<span class="ico" title="${icoName(R.iconOf(x, k))}">${ico(R.iconOf(x, k))}</span>`)(R.picOf(x))}<div><b>${esc(x.n || "Без названия")}${COST[k] && x.c ? ` <em>−${esc(x.c)} ${COST[k][1]}</em>` : ""}</b>${x.d ? `<span>${esc(x.d)}</span>` : ""}</div></li>`);
  return `<div class="box"><h3>${title}${can ? `<button class="sm${open[k] ? " pri" : ""}" data-act="invt" data-l="${k}">${open[k] ? "Готово" : "Изменить"}</button>` : ""}</h3>${note}
    ${open[k] && can ? listEdit(k, add) : items.length ? `<ul class="ilist">${items.join("")}</ul>` : `<p class="none">Пусто</p>`}</div>`;
}
const textBox = k => `<div class="box${WIDE.includes(k) ? " wide" : ""}"><h3>${FL[k][0]}</h3>${S[k] ? `<p>${esc(S[k])}</p>` : `<p class="none">—</p>`}</div>`;

function sheetBody(m) {
  const A = m === "admin", P = m === "player", V = m === "view";
  const hint = P ? (S.sp ? `У тебя ${S.sp} ${pl(S.sp, ["очко", "очка", "очков"])} навыков: жми «+» у навыка. Справа — значение навыка и его потолок.` : "Очки навыков выдаёт мастер. Справа — значение навыка и его потолок. Характеристики заморожены.")
    : A ? "Мастер меняет всё: характеристики (заголовки) и вложенные очки навыков (строки). Число справа — значение навыка и его потолок." : "Навык = характеристика + вложенные очки + бонус класса. Справа — значение и потолок.";
  const pers = ["ideals", "traits", "bonds", "flaws", "look", "rtr", "bio"];
  const ownPlanet = !A && S.planet === R.OTHER ? `<div class="box wide"><h3>${esc(R.planetName(S))}<span>родная планета</span></h3><p>${esc(S.pdesc || "—")}</p></div>` : "";
  const invView = `<div class="two">${listBox("wpn", "Оружие", "+ Добавить оружие", !V)}${listBox("inv", "Предметы", "+ Добавить предмет", !V)}</div>`;
  const bar = P ? `<div class="pbar"><button data-act="reopenask">Изменить персонажа</button><button class="warn" data-act="resetask">Начать заново</button></div>` : "";
  return bar + lvlBand(m) + idCard(m)
    + `<h2>Инвентарь</h2>${P ? `<p class="hint">Нажми «Изменить», чтобы добавить или убрать вещи, потом «Сохранить» внизу.</p>` : ""}${invView}`
    + `<h2>Характеристики и навыки</h2><p class="hint">${hint}</p>${attrGrid(A ? "admin" : P ? "player" : "view")}`
    + `<div class="two" style="margin-top:36px">${listBox("imp", "Киберимпланты", "+ Добавить имплант", A, freeNote("imp", R.classOf(S)))}${listBox("spl", "Заклинания", "+ Добавить заклинание", A, freeNote("spl", R.classOf(S)))}</div>`
    + `<h2>Личность</h2><div class="two">${ownPlanet}${V ? pers.map(textBox).join("") : [...pers, "notes", ...(A ? ["gm"] : [])].map(k => fld(k, WIDE.includes(k) ? "wide" : "")).join("")}</div>`;
}

/* ---------- мастер создания ---------- */
const STEPS = ["Кто ты", "Внешность", "Характеристики", "Вера", "Коронный навык", "Класс", "Магазин", "Характер", "История", "Проверка"];
const sname = id => R.SKILLS.find(x => x.id === id).name;
const modsText = c => Object.entries(c.mods).map(([id, v]) => `<span class="${v > 0 ? "up" : "down"}">${v > 0 ? "+" : "−"}${Math.abs(v)} ${esc(sname(id))}</span>`).join("");
const picksText = c => [c.imp ? `${c.imp} ${pl(c.imp, ["имплант", "импланта", "имплантов"])} на выбор` : "", c.spl ? `${c.spl} ${pl(c.spl, ["заклинание", "заклинания", "заклинаний"])} на выбор` : "",
  c.any ? `${c.any} ${pl(c.any, ["заклинание или имплант", "заклинания или импланта", "заклинаний или имплантов"])} на выбор` : ""].filter(Boolean).join(", ");
const startText = c => [...c.wpn.map(x => x.n), ...c.inv, ...(c.cr ? [`+${c.cr} кредитов`] : []), ...(c.packs ? [`набор на выбор: ${c.packs.map(p => p.name).join(" / ")}`] : [])].join(", ");
// Окно выбора набора снаряжения (у Стрелка: пистолет и SMG или лук и рогатка).
function packDlg() {
  const c = R.classOf(S); if (!c?.packs) return;
  dialog(`<h2 class="stepH">Набор снаряжения</h2><p class="hint">${esc(c.name)} выбирает, с чем начать. Сменить набор можно до регистрации.</p>
    <div class="faiths">${c.packs.map(p => `<button class="fc${S.pack === p.id ? " on" : ""}" data-act="pack" data-p="${p.id}" aria-pressed="${S.pack === p.id}"><b>${esc(p.name)}</b>
      <em>Оружие</em><span>${esc(p.wpn.map(x => x.n).join(", "))}</span><em style="margin-top:8px">Предметы</em><span>${esc(p.inv.join(", "))}</span></button>`).join("")}</div>`,
    `<button data-act="dclose">Отмена</button><span></span>`);
}
const packSel = () => { const c = R.classOf(S); return c?.packs ? `<label>Набор снаряжения<select data-k="pack">${opt("", "Не выбран", S.pack)}${c.packs.map(p => opt(p.id, p.name, S.pack)).join("")}</select></label>` : ""; };
// Что класс даёт бесплатно на выбор — игрок просит мастера, мастер добавляет.
// Подсказка о бесплатных имплантах/заклинаниях класса пропадает, когда они уже выданы.
const given = k => S[k].filter(x => x.n.trim() || x.d.trim()).length;
const freeLeft = (k, c) => c?.[k] ? given(k) < c[k] : c?.any ? given("imp") + given("spl") < c.any : false;
const freeNote = (k, c) => !freeLeft(k, c) ? "" : c?.[k] ? `<p class="hint" style="margin:0 0 8px">Класс ${esc(c.name)}: ${c[k]} ${k === "imp" ? pl(c[k], ["имплант", "импланта", "имплантов"]) : pl(c[k], ["заклинание", "заклинания", "заклинаний"])} на выбор бесплатно, добавляет мастер. Больше — за кредиты.</p>`
  : c?.any ? `<p class="hint" style="margin:0 0 8px">Класс ${esc(c.name)}: ${picksText(c)} бесплатно — одно из двух, добавляет мастер. Больше — за кредиты.</p>` : "";
const STEP = [
  () => `<h2 class="stepH">Кто ты?</h2><p class="hint">Основное из досье. После регистрации эти данные меняет только мастер.</p>
    <div class="f">${fld("name", "wide")}${fld("sex")}${fld("dob")}${planetSel()}${planetInfo()}${fld("race")}${fld("h")}${fld("w")}${fld("rtr", "wide")}</div>`,
  () => `<h2 class="stepH">Как ты выглядишь?</h2><p class="hint">Портрет и описание можно поменять и после регистрации.</p>
    <div class="idc">${photo(true)}<div class="f">${fld("look", "wide")}</div></div>`,
  () => {
    const left = R.POOL - R.spent(S);
    return `<h2 class="stepH">Распредели очки</h2><p class="hint">Каждая характеристика начинается с ${R.MIN}. У тебя ${R.POOL} очков, в одну характеристику можно вложить до ${R.MAX}. После регистрации характеристики заморожены навсегда.</p>
    <div class="pool${left ? "" : " zero"}"><b>${left}</b><span>${left ? pl(left, ["очко осталось", "очка осталось", "очков осталось"]) : "все очки распределены"}</span></div>
    <div class="alloc">${R.ATTRS.map(a => {
      const v = S.attr[a.id];
      return `<div class="arow"><div><h3>${a.name}<small>${a.text}. Навыки: ${a.skills.map(s => s[1]).join(", ")}</small></h3>
        <div class="pips">${Array.from({ length: R.MAX }, (_, i) => `<i class="${i < v ? "on" : ""}"></i>`).join("")}</div></div>
        <div class="step"><button data-act="attr" data-k="${a.id}" data-d="-1"${v <= R.MIN ? " disabled" : ""} aria-label="${a.name} меньше">−</button><span class="num">${v}</span><button data-act="attr" data-k="${a.id}" data-d="1"${v >= R.MAX || !left ? " disabled" : ""} aria-label="${a.name} больше">+</button></div></div>`;
    }).join("")}</div>`;
  },
  () => `<h2 class="stepH">Во что ты веришь?</h2><p class="hint">Вера даёт постоянный пассивный бонус +1 к одной характеристике. Выбрать можно любую, но после регистрации сменить её сможет только мастер.</p>
    <div class="faiths">${R.FAITHS.map(f => `<button class="fc${S.faith === f.id ? " on" : ""}" data-act="faith" data-f="${f.id}" aria-pressed="${S.faith === f.id}"><b>${f.name}</b><em>${f.perk}: +1 ${short(f.attr)}</em><span>${f.text}</span></button>`).join("")}</div>`,
  () => `<h2 class="stepH">Коронный навык</h2><p class="hint">Твоя специальность. Он сразу получает +1 к значению, и его предел прокачки на 1 выше, чем у остальных. Числа справа — значения навыков с учётом характеристик и веры (бонусы класса добавятся на следующем шаге).</p>${attrGrid("pick")}`,
  () => {
    const c = R.classOf(S);
    return `<h2 class="stepH">Кто ты по жизни?</h2><p class="hint">Класс даёт постоянные прибавки и штрафы к навыкам и стартовое снаряжение. После регистрации сменить его сможет только мастер.</p>
    <div class="clist" role="radiogroup" aria-label="Класс">${R.CLASSES.map(k => `<button class="crow${S.cls === k.id ? " on" : ""}" data-act="cls" data-c="${k.id}" role="radio" aria-checked="${S.cls === k.id}">
      <i class="dot" aria-hidden="true"></i>
      <span class="cn"><b>${esc(k.name)}</b><span>${esc(k.text)}</span></span>
      <span class="mods">${modsText(k)}</span>
      <small>${esc(startText(k) || "Без стартовых вещей")}${picksText(k) ? `<em>${picksText(k)}</em>` : ""}</small></button>`).join("")}</div>
    ${c?.packs ? `<div class="pinfo" style="margin:18px 0 0"><div class="toolbar" style="margin:0"><h3>${S.pack ? `Набор: ${esc(c.packs.find(p => p.id === S.pack).name)}` : `<span style="color:var(--acc)">Набор снаряжения не выбран</span>`}</h3>
      <button data-act="packdlg"${S.pack ? "" : ' class="pri"'}>${S.pack ? "Сменить набор" : "Выбрать набор"}</button></div></div>` : ""}
    ${c && (c.imp || c.spl || c.any) ? `<div class="banner" style="margin:18px 0 0">${esc(c.name)}: ${picksText(c)}. Это бесплатно — после регистрации скажи мастеру, что хочешь, и он добавит. Больше можно купить за кредиты.</div>` : ""}`;
  },
  () => shopStep(),
  () => `<h2 class="stepH">Какой ты?</h2><p class="hint">Пара честных строк в каждом поле — мастеру этого хватит, чтобы зацепить персонажа за сюжет.</p>
    <div class="two">${fld("ideals")}${fld("traits")}${fld("bonds")}${fld("flaws")}</div>`,
  () => `<h2 class="stepH">Твоя история</h2><p class="hint">Откуда ты и что с тобой было до этого дня.</p><div class="f">${fld("bio", "wide")}</div>`,
  () => {
    const e = R.creationErrors(S);
    return `<h2 class="stepH">Проверка</h2>${e.length
      ? `<p class="hint">Чтобы зарегистрироваться, осталось заполнить. Нажми на строку — откроется нужный шаг.</p><div class="errs">${e.map(x => `<p><button class="lnk" data-act="go" data-i="${errStep(x)}">${esc(x)}</button> <small>→ ${STEPS[errStep(x)]}</small></p>`).join("")}</div>`
      : `<p class="hint">Всё готово. После регистрации характеристики, вера, класс и коронный навык будут заморожены, а данные досье будет менять только мастер. Стартовое снаряжение класса появится в инвентаре.</p>`}
      ${(g => g.length ? `<div class="pinfo" style="margin:14px 0 0"><h3>Покупки в магазине<small>${R.shopSpent(S)} из ${R.SHOP_BUDGET} ¤ · появятся в листе после регистрации, остаток ${R.SHOP_BUDGET - R.shopSpent(S)} ¤ — на счёт</small></h3><p>${esc(g.map(x => x.n).join(", "))}</p></div>` : "")(R.shopGoods(S))}`;
  },
];
// На каком шаге чинить ошибку из «Проверки».
const errStep = x => /Магазин/.test(x) ? 6 : /имя|Дата|планет/i.test(x) ? 0 : /очков характеристик|: от /.test(x) ? 2 : /вера/.test(x) ? 3 : /коронный/.test(x) ? 4 : /класс|набор/i.test(x) ? 5 : 0;

// Магазин: бюджет, предметы своего класса (чужие не видны) и общие разделы.
function shopCard(it, left) {
  const q = S.shop[it.id] || 0, pc = R.picOf(it), id = R.iconOf(it, it.to);
  const pay = it.to === "imp" ? "человечности" : it.to === "spl" ? "равновесия" : "";
  const buy = it.max > 1
    ? `<div class="step"><button data-act="shop" data-id="${it.id}" data-d="-1"${q ? "" : " disabled"} aria-label="Меньше">−</button><span class="num">${q}</span><button data-act="shop" data-id="${it.id}" data-d="1"${q >= it.max || it.price > left ? " disabled" : ""} aria-label="Больше">+</button></div>`
    : `<button data-act="shop" data-id="${it.id}" data-d="${q ? -1 : 1}"${q ? "" : ' class="pri"'}${!q && it.price > left ? " disabled" : ""}>${q ? "Убрать" : "Купить"}</button>`;
  return `<div class="sitem${q ? " on" : ""}"><div class="spic${pc?.art ? " art" : ""}">${pc ? `<img src="${esc(pc.src)}" alt="">` : ico(id)}</div>
    <div class="sbody"><b>${esc(it.n)}</b><span>${esc(it.d)}</span>${it.c ? `<em>−${esc(it.c)} ${pay}</em>` : ""}</div>
    <div class="sbuy"><span class="price">${it.price} ¤${it.max > 1 ? `<small>за шт.</small>` : ""}</span>${buy}</div></div>`;
}
function shopStep() {
  const spent = R.shopSpent(S), left = R.SHOP_BUDGET - spent, c = R.classOf(S);
  const cls = c && !R.CLASS_SHOP(c.id, S.pack).length ? "" : c ? `<section class="sclass"><h3 style="margin-bottom:10px">Предметы класса «${esc(c.name)}»</h3>
      <div class="sgrid">${R.CLASS_SHOP(c.id, S.pack).map(x => shopCard(x, left)).join("")}</div></section>`
    : `<div class="banner">Выбери класс — здесь появятся предметы твоего класса. <button class="lnk" data-act="go" data-i="5">К выбору класса</button></div>`;
  return `<h2 class="stepH">Магазин</h2><p class="hint">На снаряжение у тебя ${R.SHOP_BUDGET} ¤. Всё купленное появится в листе после регистрации, а что не потратишь — ляжет на счёт.</p>
    <div class="sbudget"><div><small>Осталось</small><b>${left} ¤</b><span>из ${R.SHOP_BUDGET} ¤ · потрачено ${spent} ¤</span></div><div class="meter"><i style="width:${Math.min(100, Math.round(spent / R.SHOP_BUDGET * 100))}%"></i></div></div>
    ${cls}
    ${R.SHOP_CATS.map(([cat, name]) => `<h3 class="scat">${esc(name)}</h3><div class="sgrid">${R.SHOP.filter(x => x.cat === cat).map(x => shopCard(x, left)).join("")}</div>`).join("")}`;
}
function wizView() {
  const last = step === STEPS.length - 1;
  return `<div class="panel"><div class="steps">${STEPS.map((t, i) => `<button data-act="go" data-i="${i}" class="${i === step ? "cur" : i < step ? "done" : ""}"${i === step ? ' aria-current="step"' : ""}>${t}</button>`).join("")}</div>
    ${STEP[step]()}
    <div class="nav"><button data-act="go" data-i="${step - 1}"${step ? "" : " disabled"}>Назад</button>${last
      ? `<button class="pri" data-act="register"${R.creationErrors(S).length ? " disabled" : ""}>Зарегистрировать персонажа</button>`
      : `<button class="pri" data-act="go" data-i="${step + 1}">Дальше</button>`}</div></div>`
    + (last ? `<div style="margin-top:22px">${sheetBody("view")}</div>` : "");
}

/* ---------- главный экран для нового игрока ---------- */
function welcomeView() {
  const started = S.name.trim() || R.spent(S) || S.faith || S.cls;
  return `<section class="panel welcome">
    <h2>Новый Авантюрист</h2>
    <h3>Добро пожаловать в Интергалактическое Авантюристское Бюро!</h3>
    <p>ИАБ - крупнейшая организация по исполнению заказов по всей СверхВселенной!</p>
    <p>Сами ли вы решили зарегистрироваться или были приглашены командованием, вы присоединяетесь к организации элитных бойцов, техников, магов и инженеров, известных своими выдающимися способностями и навыками. Когда-то и вы можете стать одним из них!</p>
    <p>Эта страница предназначена для передачи основной информации о вас в Бюро. Вся информация будет храниться на наших серверах и будет обновляться в соответствии с вашими достижениями. Просим отнестись с большой серьёзностью к заполнению документа, ведь потом эта информация будет использована для вашей оценки как профессионального авантюриста, а затем и наёмника!</p>
    <button class="pri big-btn" data-act="startwiz">${started ? "Продолжить заполнение" : "Начать заполнение"}</button>
    <p class="fine">ИАБ - государственная организация. Если ваше поведение будет считано неподобающим, информация о ваших действиях с прилагаемым досье будет передана в соответствующие органы.</p>
  </section>`;
}

/* ---------- список игроков ---------- */
// Простой пароль для игрока: без похожих символов (0/o, 1/l).
const newPass = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), x => "abcdefghjkmnpqrstuvwxyz23456789"[x % 31]).join("");
function listView() {
  return `<div class="panel"><div class="toolbar"><h2 style="margin:0">Игроки</h2><span class="hint" style="margin:0;flex:1">${list.length} ${pl(list.length, ["игрок", "игрока", "игроков"])}</span><button data-act="cfg">⚙ Настройки</button></div>
  <form class="newpl" data-form="adduser"><h3>Новый игрок</h3>
    <label>Логин<input name="login" autocomplete="off" placeholder="например, vasya" required></label>
    <label>Пароль<input name="password" autocomplete="off" value="${newPass()}" required></label>
    <button class="pri" type="submit">Создать</button></form>
  ${list.length ? `<div class="players">${list.map(p => `<button class="pl" data-act="open" data-e="${esc(p.login)}"><b>${esc(p.name || "Без имени")}</b>
    <span>${esc([p.race, p.prof].filter(Boolean).join(" · ") || "—")}</span><span>логин: ${esc(p.login)}</span>
    ${p.fresh ? `<span class="tag acc">Ещё не заходил</span>` : p.created ? `<span class="tag">Уровень ${esc(p.lvl)}</span>` : `<span class="tag acc">Создаёт персонажа</span>`}${p.sp ? ` <span class="tag">Очков навыков: ${esc(p.sp)}</span>` : ""}</button>`).join("")}</div>`
    : `<div class="empty">Игроков пока нет. Создайте игрока выше и передайте ему логин, пароль и ссылку на эту страницу.</div>`}</div>`;
}
// Окно с данными для входа — их нужно передать игроку.
const credDlg = (l, p, title) => dialog(`<h2 class="stepH">${title}</h2><p class="hint">Передайте игроку ссылку, логин и пароль. Пароль больше нигде не будет показан.</p>
  <div class="creds"><div><small>Ссылка</small><b>${esc(location.origin + location.pathname)}</b></div><div><small>Логин</small><b>${esc(l)}</b></div><div><small>Пароль</small><b>${esc(p)}</b></div></div>
  <button data-act="copycred" data-t="${esc(`Чарник ИАБ: ${location.origin + location.pathname}\nЛогин: ${l}\nПароль: ${p}`)}" style="margin-top:12px">Скопировать всё</button>`);
function loginView(err = "") {
  return `<form class="panel login" data-form="login"><h2 class="stepH">Вход</h2><p class="hint">Логин и пароль выдаёт мастер.</p>
    ${err ? `<div class="errs"><p>${esc(err)}</p></div>` : ""}
    <label>Логин<input name="login" autocomplete="username" required></label>
    <label>Пароль<input name="password" type="password" autocomplete="current-password" required></label>
    <button class="pri" type="submit">Войти</button></form>`;
}

/* ---------- отрисовка ---------- */
const saveBar = () => dirty && (mode === "sheet" || mode === "edit")
  ? `<div class="save"><span>Есть несохранённые изменения</span><div style="display:flex;gap:8px"><button data-act="revert">Отменить</button><button class="pri" data-act="savesheet">Сохранить</button></div></div>` : "";
const banner = () => API.demo ? `<div class="banner" style="margin-top:28px">Это демо: всё хранится только в этом браузере. На сайте вместо переключателя «Игрок / Мастер» будет вход по логину и паролю, и каждый игрок увидит только свой лист.</div>` : "";
function render() {
  const y = scrollY;
  let body = "";
  if (mode === "list") body = listView();
  else if (mode === "wiz") body = wizView();
  else if (mode === "welcome") body = welcomeView();
  else if (mode === "cfg") body = cfgView();
  else if (mode === "edit") body = `<div class="panel toolbar" style="margin-bottom:14px"><button data-act="back">← Все игроки</button><span style="overflow-wrap:anywhere">логин: ${esc(editing)}</span><div style="display:flex;gap:8px;flex-wrap:wrap"><button data-act="peek"${peek ? ' class="pri"' : ""}>${peek ? "← Вернуться к правке" : "Глазами игрока"}</button>${peek ? "" : `<button data-act="pass">Сменить пароль</button><button class="warn" data-act="delask">Удалить игрока</button>`}</div></div>` + (peek ? peekView() : sheetBody("admin"));
  else body = sheetBody("player");
  app.innerHTML = body + banner() + saveBar();
  grow(app);
  if (diceOn) diceSync(); // «Бросает» и навыки в кубике зависят от открытого листа
  scrollTo(0, y);
}
// Лист так, как его видит игрок: без заметок мастера, всё закрыто от нажатий.
function peekView() {
  const keep = S, keepOpen = open;
  S = R.forPlayer(S); open = {};
  const html = `<div class="banner">Так лист видит игрок${dirty ? " (с вашими несохранёнными правками)" : ""}. Здесь ничего нельзя изменить.${keep.created ? "" : " Игрок ещё не закончил создание персонажа."}</div><div inert class="peek">${sheetBody("player")}</div>`;
  S = keep; open = keepOpen;
  return html;
}
function header() {
  // Карта и сводки — отдельные страницы (/seek_and_destroy/map/ и /news/), вход у них общий с чарником.
  const mapBtn = `<a class="hbtn" href="../map/">Карта</a><a class="hbtn" href="../news/">Сводки</a>`;
  $("#who").innerHTML = mapBtn + (API.demo
    ? `<span>Демо:</span><button data-act="role" data-r="player" class="${ME.admin ? "" : "on"}">Игрок</button><button data-act="role" data-r="admin" class="${ME.admin ? "on" : ""}">Мастер</button><button data-act="reset">Сбросить</button>`
    : ME ? `<span>${esc(ME.admin ? `${ME.name || ME.login} [мастер]` : `${ME.login} · игрок`)}</span><button data-act="logout">Выйти</button>` : "");
  rolls = []; rollsFirst = true; diceSync(); pollRolls(true);
}
async function home() {
  open = {}; peek = false; dirty = false; delArm = false; editing = "";
  try { R.setConfig(await API.config()); } catch {} // планеты, коды и магазин из панели мастера
  if (ME.admin) { mode = "list"; list = await API.list(); }
  else { S = await API.sheet(); savedJSON = JSON.stringify(S); mode = S.created ? "sheet" : "welcome"; step = 0; }
  render();
}
// Черновик создания персонажа. Бесплатный Cloudflare KV даёт всего 1000 записей в сутки,
// поэтому сохраняем только при переходе между шагами, при уходе со страницы
// и раз в 30 секунд работы, и только если что-то изменилось.
let savedJSON = "";
// Сохранения черновика идут строго по очереди: каждое берёт версию листа из ответа предыдущего.
let draftP = Promise.resolve();
const draft = () => draftP = draftP.then(() => {
  if (mode !== "wiz" || !S) return;
  const j = JSON.stringify(S);
  if (j === savedJSON) return;
  savedJSON = j;
  return API.save(S).then(r => { const same = JSON.stringify(S) === j; S.rev = r.rev; if (same) savedJSON = JSON.stringify(S); })
    .catch(err => { if (gotStale(err)) return; savedJSON = ""; toast(err.message, 1); });
});
const draftSoon = () => { if (!saveT) saveT = setTimeout(() => { saveT = 0; draft(); }, 30000); };
addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") draft(); });
addEventListener("pagehide", draft);
function markDirty() {
  if (dirty) return;
  dirty = true;
  if (!$(".save")) app.insertAdjacentHTML("beforeend", saveBar());
}

/* ---------- события ---------- */
// Текстовые поля растут под весь текст — ничего не надо прокручивать внутри поля.
function growOne(t) { t.style.height = "auto"; t.style.height = t.scrollHeight + 2 + "px"; }
function grow(root) { root.querySelectorAll("textarea").forEach(growOne); }
addEventListener("resize", () => grow(document));

document.addEventListener("input", e => {
  const t = e.target;
  if (t.dataset.cf !== undefined && CFG) {
    let v = t.value;
    if (t.dataset.up) { v = v.toUpperCase(); if (t.value !== v) t.value = v; }
    if (t.dataset.num) v = parseInt(v) || 0;
    cfSet(t.dataset.cf, v);
    if (t.dataset.re) render(); else cfgTouch();
    return;
  }
  if (t.dataset.cfcls) { cfgCls = t.value; return render(); }
  if (e.target.dataset.dice) {
    const k = e.target.dataset.dice;
    if (k === "as") { das = e.target.value; dskill = ""; diceSync(); } else if (k === "skill") dskill = e.target.value; else if (k === "n") { dset.n = +e.target.value; dsave(); diceSync(); } else dmod = e.target.value;
    return;
  }
  if (t.tagName === "TEXTAREA") growOne(t);
  if (t.dataset.mny) {
    mny[t.dataset.mny] = t.value; const A = !!$("#mnydo")?.dataset.a;
    if (t.dataset.mny === "cur") return moneyDlg(A);
    return moneyRefresh(A);
  }
  if (t.dataset.cv) { cv[t.dataset.cv] = t.dataset.cv === "n" ? (parseFloat(t.value.replace(",", ".")) || 0) : t.value; cvRefresh(); return; }
  if (t.dataset.xch) { S.xch = t.checked; markDirty(); toast(S.xch ? "Игрок сможет менять валюту. Нажмите «Сохранить»." : "Кнопка обмена у игрока скрыта. Нажмите «Сохранить»."); return; }
  if (t.dataset.wadd) { if (t.value) { S.wal[t.value] = t.value === "mn" ? { au: 0, ag: 0, cu: 0 } : 0; markDirty(); render(); toast("Впиши сумму и нажми «Сохранить». С нулём валюта не сохранится."); } return; }
  if (t.dataset.k === "dob") {
    // Только цифры, тире ставятся сами: 20510121 → 2051-01-21
    const d = t.value.replace(/\D/g, "").slice(0, 8);
    t.value = d.length > 6 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}` : d.length > 4 ? `${d.slice(0, 4)}-${d.slice(4)}` : d;
    const y = +t.value.slice(0, 4);
    t.classList.toggle("bad", t.value.length === 10 && (!R.dobOk(t.value) || y > R.DOB_MAX));
    const ag = $("#age"); if (ag) { S.dob = t.value; ag.textContent = ageLine(); }
  }
  if (t.dataset.k === "pcode") {
    // Две латинские буквы, потом цифры; тире ставятся сами: kr071234 → KR-07-1234
    let L = "", D = "";
    for (const ch of t.value.toUpperCase().replace(/[^A-Z0-9]/g, "")) { if (L.length < 2) { if (/[A-Z]/.test(ch)) L += ch; } else if (/\d/.test(ch) && D.length < 6) D += ch; }
    t.value = L + (D ? "-" + D.slice(0, 2) : "") + (D.length > 2 ? "-" + D.slice(2) : "");
    t.classList.toggle("bad", t.value.length === 10 && !R.pcodeOk(t.value));
    const pt = $("#ptype"); if (pt) { S.pcode = t.value; pt.textContent = ptypeLine(); }
  }
  if (t.dataset.k === "h" || t.dataset.k === "w") t.value = t.value.replace(/\D/g, "").slice(0, 4);
  if (t.dataset.k) S[t.dataset.k] = t.dataset.n ? (parseInt(t.value) || 0) : t.value;
  else if (t.dataset.l) { const i = +t.dataset.i; if (t.dataset.f) S[t.dataset.l][i][t.dataset.f] = t.value; else S[t.dataset.l][i] = t.value; }
  else if (t.dataset.w) { const [id, k] = t.dataset.w.split("."), v = parseInt(t.value) || 0; if (k) S.wal[id][k] = Math.max(0, v); else S.wal[id] = v; }
  else return;
  if (mode === "wiz") draftSoon(); else markDirty();
  if (t.dataset.k === "planet" && mode === "wiz") { render(); if (S.planet === R.OTHER) planetDlg(); return; }
  if (t.tagName === "SELECT" && mode === "edit") return render();
  const f = $("#fid"); if (f) f.textContent = R.fid(S);
  for (const [id, v, max] of [["hum", R.humanity(S), R.humanityMax(S)], ["con", R.connection(S), R.connectionMax(S)]]) {
    const el = $(`#${id}v`); if (!el) continue;
    const p = Math.round(v / max * 100);
    el.textContent = v; $(`#${id}m`).textContent = max; $(`#${id}b`).style.width = p + "%"; el.closest(".hum").classList.toggle("low", p < 50);
  }
  const bal = $("#balance"); if (bal) bal.outerHTML = balanceBox();
  const wt = $("#wtot"); if (wt) wt.textContent = `≈ ${fmt(R.walletCredits(S))} ¤`;
});

/* ---------- редактор портрета: увеличить, уменьшить, подвинуть ---------- */
// Портрет — 320×400 (4:5); фото вещи, оружия, импланта или заклинания — квадрат 240×240.
let crop = null; // { img, W, H, base, zoom, x, y, target } — x, y: левый верхний угол картинки в рамке
function cropDraw() {
  const c = $("#crop"); if (!c || !crop) return;
  const { W, H } = crop, s = crop.base * crop.zoom, w = crop.img.width * s, h = crop.img.height * s;
  crop.x = Math.min(0, Math.max(W - w, crop.x)); crop.y = Math.min(0, Math.max(H - h, crop.y)); // рамка всегда заполнена
  const g = c.getContext("2d"); if (crop.target) g.clearRect(0, 0, W, H); else { g.fillStyle = "#000"; g.fillRect(0, 0, W, H); }
  g.drawImage(crop.img, crop.x, crop.y, w, h);
}
function cropZoom(z) {
  // Масштаб вокруг центра рамки, чтобы картинка не «уезжала».
  const { W, H } = crop, s0 = crop.base * crop.zoom, cx = (W / 2 - crop.x) / s0, cy = (H / 2 - crop.y) / s0;
  crop.zoom = Math.min(5, Math.max(1, z));
  const s1 = crop.base * crop.zoom; crop.x = W / 2 - cx * s1; crop.y = H / 2 - cy * s1;
  const r = $("#cropz"); if (r) r.value = crop.zoom;
  cropDraw();
}
// target: null — портрет; { k, i } — фото строки списка k.
function cropOpen(img, target = null) {
  const W = target ? 240 : 320, H = target ? 240 : 400, base = Math.max(W / img.width, H / img.height);
  crop = { img, W, H, base, zoom: 1, x: (W - img.width * base) / 2, y: (H - img.height * base) / 2, target };
  const had = target && S[target.k][target.i]?.p;
  dialog(`<h2 class="stepH">${target ? "Фото" : "Портрет"}</h2><p class="hint">Тяни картинку, чтобы подвинуть. Ползунок или колёсико мыши — увеличить и уменьшить.</p>
    <div class="cropbox"><canvas id="crop" class="${target ? "sq" : ""}" width="${W}" height="${H}" aria-label="Тяни, чтобы подвинуть"></canvas></div>
    <label class="cropz">Масштаб<input id="cropz" type="range" min="1" max="5" step="0.01" value="1"></label>`,
    `<button data-act="dclose">Отмена</button><div style="display:flex;gap:8px">${had ? `<button class="warn" data-act="photorm">Убрать фото</button>` : ""}<button class="pri" data-act="cropok">Готово</button></div>`);
  cropDraw();
}
document.addEventListener("input", e => { if (e.target.id === "cropz" && crop) cropZoom(+e.target.value); });
document.addEventListener("wheel", e => { if (e.target.id !== "crop" || !crop) return; e.preventDefault(); cropZoom(crop.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08)); }, { passive: false });
document.addEventListener("pointerdown", e => {
  if (e.target.id !== "crop" || !crop) return;
  const c = e.target, k = crop.W / c.clientWidth; let px = e.clientX, py = e.clientY;
  c.setPointerCapture(e.pointerId);
  const move = ev => { crop.x += (ev.clientX - px) * k; crop.y += (ev.clientY - py) * k; px = ev.clientX; py = ev.clientY; cropDraw(); };
  const up = () => { c.removeEventListener("pointermove", move); c.removeEventListener("pointerup", up); c.removeEventListener("pointercancel", up); };
  c.addEventListener("pointermove", move); c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
});

document.addEventListener("change", e => {
  const t = e.target;
  if (!t.dataset.photo && !t.dataset.lp) return;
  const file = t.files[0]; if (!file) return;
  t.value = ""; // чтобы ту же картинку можно было выбрать снова
  const target = t.dataset.lp ? { k: t.dataset.lp, i: +t.dataset.i } : null;
  const im = new Image(), u = URL.createObjectURL(file);
  im.onload = () => { URL.revokeObjectURL(u); cropOpen(im, target); };
  im.onerror = () => toast("Не удалось открыть картинку", 1);
  im.src = u;
});

document.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]");
  if (!b || b.disabled) return;
  const a = b.dataset.act, d = +b.dataset.d || 0;
  try {
    switch (a) {
      case "cfg": case "cftab": case "cfadd": case "cfdel": case "cfmv": case "cfundo": case "cfdef": case "cfprev": case "cfsave": await cfgAct(a, b); break;
      case "dice": diceOn = !diceOn; diceNew = 0; rollFresh = ""; diceSync(); break;
      case "dmode": dset.mode = b.dataset.v; dsave(); diceSync(); break;
      case "dadv": dset.adv = b.dataset.v; dsave(); diceSync(); break;
      case "ddie": dset.die = +b.dataset.v; dsave(); diceSync(); break;
      case "droll": await doRoll(); break;
      case "skroll": srPend = { id: b.dataset.id, as: mode === "edit" ? editing : undefined, adv: "", mode: dset.mode }; srDlg(); break;
      case "sradv": srPend.adv = b.dataset.v; srDlg(); break;
      case "srmode": srPend.mode = b.dataset.v; srDlg(); break;
      case "srgo": { const p = srPend; $("#dlg").close(); await doRoll(p.id, p.as, p); break; }
      case "dclear": if (confirm("Очистить журнал бросков у всех?")) { rolls = await API.clearRolls(); diceSync(); toast("Журнал очищен"); } break;
      case "role": API.setRole(b.dataset.r); ME = await API.me(); header(); await home(); scrollTo(0, 0); break;
      case "reset": API.reset(); ME = await API.me(); header(); await home(); toast("Демо сброшено"); break;
      case "go": {
        // По шагам можно ходить свободно; что не заполнено — покажет «Проверка», и без этого не зарегистрироваться.
        const i = +b.dataset.i; if (i < 0 || i >= STEPS.length) return;
        step = i; render(); scrollTo(0, 0); draft(); break; }
      case "attr": { const k = b.dataset.k, v = S.attr[k] + d; if (v < R.MIN || v > R.MAX || (d > 0 && R.spent(S) >= R.POOL)) return; S.attr[k] = v; render(); draftSoon(); break; }
      case "pdlg": planetDlg(); break;
      case "atlas": atlasDlg(); break;
      case "pick": S.planet = b.dataset.c; draftSoon(); if (S.planet === R.OTHER) planetDlg(); else $("#dlg").close(); break;
      case "dclose": crop = null; $("#dlg").close(); break;
      case "cropok": case "photorm": {
        const t = crop?.target, pic = a === "photorm" ? "" : (cropDraw(), (t ? $("#crop").toDataURL("image/png") : $("#crop").toDataURL("image/jpeg", .85)));
        if (t) S[t.k][t.i].p = pic; else S.photo = pic;
        crop = null;
        if (mode === "wiz") draftSoon(); else dirty = true;
        $("#dlg").close(); break;
      }
      case "faith": S.faith = b.dataset.f; render(); draftSoon(); break;
      case "shop": {
        const it = R.shopFor(S).find(x => x.id === b.dataset.id); if (!it) break;
        const q = S.shop[it.id] || 0, nq = Math.min(it.max, Math.max(0, q + d));
        if (nq > q && R.shopSpent(S) + it.price > R.SHOP_BUDGET) return toast("Не хватает бюджета", 1);
        if (nq) S.shop[it.id] = nq; else delete S.shop[it.id];
        const y = scrollY; render(); scrollTo(0, y); draftSoon(); break;
      }
      case "cls": {
        const was = S.cls; S.cls = b.dataset.c; if (was !== S.cls) S.pack = "";
        render(); draftSoon(); if (R.classOf(S)?.packs && !S.pack) packDlg(); break;
      }
      case "packdlg": packDlg(); break;
      case "pack": S.pack = b.dataset.p; draftSoon(); $("#dlg").close(); break;
      case "startwiz": mode = "wiz"; step = 0; render(); scrollTo(0, 0); break;
      case "reopenask":
        dialog(`<h2 class="stepH">Изменить персонажа?</h2><p>Персонаж вернётся в создание со всеми текущими данными. Можно поменять что угодно: досье, характеристики, веру, класс, коронный навык.</p>
          <p class="hint">Пока ты не зарегистрируешь его снова, лист будет в режиме создания. Уровень, очки, инвентарь и импланты останутся.</p>`,
          `<button data-act="dclose">Отмена</button><button class="pri" data-act="charreopen">Изменить</button>`);
        break;
      case "resetask":
        dialog(`<h2 class="stepH">Начать заново?</h2><p>Персонаж будет стёрт полностью: досье, характеристики, класс, уровень, инвентарь, импланты и заклинания. Ты начнёшь с чистого листа.</p>
          <p style="color:var(--acc);font-weight:600">Отменить это нельзя.</p>`,
          `<button data-act="dclose">Отмена</button><button class="warn" data-act="charreset">Стереть и начать заново</button>`);
        break;
      case "charreopen": case "charreset": {
        const fresh = a === "charreset";
        S = fresh ? await API.resetChar() : await API.reopenChar();
        savedJSON = JSON.stringify(S); dirty = false; open = {};
        mode = fresh ? "welcome" : "wiz"; step = 0;
        $("#dlg").close(); render(); scrollTo(0, 0);
        toast(fresh ? "Персонаж стёрт" : "Персонаж открыт для изменений");
        break;
      }
      case "sig": S.sig = b.dataset.id; render(); draftSoon(); break;
      case "register": clearTimeout(saveT); saveT = 0; await draftP; S = await API.save({ ...S, created: true }); mode = "sheet"; render(); scrollTo(0, 0); toast("Персонаж зарегистрирован в Бюро"); break;
      case "up": {
        const x = R.SKILLS.find(k => k.id === b.dataset.id), now = R.skill(S, x.id);
        dialog(`<h2 class="stepH">Прокачать «${esc(x.name)}»?</h2><p class="hint">${esc(x.text)}${x.fit ? `<br><i>${esc(x.fit)}</i>` : ""}</p>
          <p style="font:800 34px 'Exo 2',sans-serif;margin:6px 0">${now} → <span style="color:var(--acc)">${now + 1}</span> <small style="font:500 15px Inter,sans-serif;color:var(--mute)">потолок ${R.ceil(S, x.id)}</small></p>
          <p>Потратится 1 очко навыков, останется ${S.sp - 1}. Отменить прокачку сможет только мастер.</p>`,
          `<button data-act="dclose">Отмена</button><button class="pri" data-act="upok" data-id="${x.id}">Прокачать</button>`);
        break;
      }
      case "upok": {
        $("#dlg").close();
        const next = JSON.parse(JSON.stringify(S)); next.rk[b.dataset.id] = (next.rk[b.dataset.id] || 0) + 1;
        S = await API.save(next); dirty = false; render(); toast("Навык прокачан"); break;
      }
      case "peek": peek = !peek; delArm = false; render(); scrollTo(0, 0); break;
      case "invt": {
        const closing = open[b.dataset.l];
        open[b.dataset.l] = !closing;
        // «Готово» сразу сохраняет — иначе правки пропадали при обновлении страницы.
        if (closing && dirty && (mode === "edit" || mode === "sheet")) {
          S = mode === "edit" ? await API.put(editing, S) : await API.save(S); dirty = false; toast("Сохранено");
        }
        render(); break;
      }
      case "lvl": {
        const v = S.lvl + d; if (v < 1 || v > R.MAX_LVL) return;
        S.lvl = v; S.sp = Math.max(0, S.sp + d); dirty = true; render();
        toast(d > 0 ? `Уровень ${v}: выдано 1 очко навыков. Нажмите «Сохранить».` : `Уровень ${v}: одно очко навыков снято`); break;
      }
      case "wdel": delete S.wal[b.dataset.c]; dirty = true; render(); toast("Валюта убрана. Нажмите «Сохранить»."); break;
      case "conv": convDlg(!!b.dataset.ed, !!b.dataset.a); break;
      case "money": mny = { cur: "cr", op: "add", n: "", unit: "cu", why: "" }; moneyDlg(mode === "edit"); break;
      case "mnyop": mny.op = b.dataset.op; moneyDlg(!!$("#mnydo")?.dataset.a); break;
      case "mnydo": {
        const A = !!b.dataset.a, c = mnyCalc(A); if (c.err) break;
        if (mny.cur !== "cr" && !(mny.cur in S.wal)) S.wal[mny.cur] = mny.cur === "mn" ? { au: 0, ag: 0, cu: 0 } : 0;
        setBal(mny.cur, c.after);
        if (mny.cur !== "cr" && !balOf(mny.cur)) delete S.wal[mny.cur];
        const d2 = c.after - c.before, sign = R.curOf(mny.cur).sign, txt = v => mny.cur === "mn" ? R.coinsText(v) : `${fmt(v)} ${sign}`;
        mlogAdd(mny.op === "set" ? `= ${txt(c.after)}` : `${d2 < 0 ? "−" : "+"}${txt(Math.abs(d2))}`, mny.why.trim());
        $("#dlg").close(); if (mode === "wiz") draftSoon(); else dirty = true; render();
        toast(`${mny.op === "set" ? "Установлено" : d2 < 0 ? "Отнято" : "Добавлено"}. Нажми «Сохранить».`); break;
      }
      case "cvdo": {
        const c = cvCalc(); if (c.err) break;
        const to = R.curOf(cv.to), gave = UNITS.find(x => x[0] === cv.u);
        setBal(c.from, balOf(c.from) - c.base);
        if (!has(cv.to)) S.wal[cv.to] = cv.to === "mn" ? { au: 0, ag: 0, cu: 0 } : 0;
        setBal(cv.to, balOf(cv.to) + c.got);
        if (c.from !== "cr" && !balOf(c.from)) delete S.wal[c.from]; // потратил всё — валюта пропадает
        mlogAdd(`−${c.from === "mn" ? R.coinsText(c.base) : `${fmt(c.base)} ${R.curOf(c.from).sign}`} → +${cv.to === "mn" ? R.coinsText(c.got) : `${fmt(c.got)} ${to.sign}`}`, "Обмен валют");
        dirty = true; $("#dlg").close(); render();
        toast(`Обмен: ${fmt(cv.n)} ${gave[1].split(" ")[0]} → ${cv.to === "mn" ? R.coinsText(c.got) : `${fmt(c.got)} ${to.sign}`}. Нажми «Сохранить».`); break;
      }
      case "givesp": S.sp += 1; dirty = true; render(); toast("Выдано 1 очко навыков. Нажмите «Сохранить»."); break;
      case "aattr": S.attr[b.dataset.k] = Math.min(10, Math.max(1, S.attr[b.dataset.k] + d)); dirty = true; render(); break;
      case "ark": S.rk[b.dataset.id] = Math.max(0, (S.rk[b.dataset.id] || 0) + d); dirty = true; render(); break;
      case "addl": {
        const k = b.dataset.l; S[k].push(COST[k] ? { n: "", c: "", d: "", p: "", t: "" } : { n: "", d: "", p: "", t: "" }); dirty = true; render();
        const ins = document.querySelectorAll(`input[data-l="${k}"]`); ins[ins.length - (COST[k] ? 3 : 2)]?.focus();
        break;
      }
      case "del": S[b.dataset.l].splice(+b.dataset.i, 1); dirty = true; render(); break;
      case "icyc": icoMenu(b); break;
      case "icset": {
        const it = S[b.dataset.l]?.[+b.dataset.i]; if (!it) return;
        it.t = b.dataset.t; closeIcoMenu();
        if (mode === "wiz") draftSoon(); else dirty = true;
        render(); toast(it.t ? `Значок: ${icoName(it.t)}` : `Значок подбирается сам: ${icoName(R.iconOf(it, b.dataset.l))}`); break;
      }
      case "savesheet": S = mode === "edit" ? await API.put(editing, S) : await API.save(S); dirty = false; render(); toast("Сохранено"); break;
      case "revert": dirty = false; S = mode === "edit" ? await API.load(editing) : await API.sheet(); render(); break;
      case "open": { das = null; dskill = "";
        const who = b.dataset.e;
        try { S = await API.load(who); }
        catch (err) { list = list.filter(p => p.login !== who); render(); throw err; } // игрок уже удалён — убираем его из списка
        open = {}; peek = false; editing = who; mode = "edit"; dirty = false; delArm = false; render(); scrollTo(0, 0); break;
      }
      case "back":
        if (dirty && !b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Не сохранено! Ещё раз — выйти"; return; }
        await home(); scrollTo(0, 0); break;
      case "delask":
        if (!delArm) { delArm = true; b.textContent = "Удалить игрока и его лист? Нажмите ещё раз"; return; }
        { const gone = editing; await API.del(gone); await home(); list = list.filter(p => p.login !== gone); render(); toast("Игрок удалён"); } break;
      case "pass": { const p = newPass(); await API.setPass(editing, p); credDlg(editing, p, "Новый пароль"); break; }
      case "copycred": await navigator.clipboard.writeText(b.dataset.t); toast("Скопировано"); break;
      case "logout": await API.logout(); ME = null; S = null; header(); app.innerHTML = loginView(); break;
    }
  } catch (err) { if (!gotStale(err)) toast(err.message || "Ошибка", 1); }
});

document.addEventListener("submit", async e => {
  const f = e.target.closest("[data-form]"); if (!f) return;
  e.preventDefault();
  const v = Object.fromEntries(new FormData(f));
  try {
    if (f.dataset.form === "login") {
      ME = await API.login(v.login, v.password); header(); await home(); scrollTo(0, 0);
    } else if (f.dataset.form === "adduser") {
      const r = await API.addUser(v.login, v.password);
      list = await API.list();
      if (!list.some(p => p.login === r.login)) list.push({ ...R.summary(r.login, R.blank()), fresh: true });
      render(); credDlg(r.login, v.password, "Игрок создан");
    }
  } catch (err) {
    if (f.dataset.form === "login") {
      // Пароль подошёл, но браузер не сохранил вход (например, сайт открыт не по https) — не делаем вид, что вошли.
      const saved = ME && err.message === "Нужно войти";
      ME = null; header();
      app.innerHTML = loginView(saved ? "Пароль верный, но браузер не сохранил вход. Откройте страницу по адресу, начинающемуся с https://, и войдите ещё раз." : err.message);
    } else toast(err.message, 1);
  }
});

// Подсказка с описанием навыка при наведении (и при фокусе — для клавиатуры и телефона).
const tip = document.createElement("div"); tip.className = "tip"; tip.setAttribute("role", "tooltip"); document.body.append(tip);
function showTip(el) {
  // Внутри открытого окна (dialog) подсказка должна жить в нём же, иначе окно её перекроет.
  const host = el.closest("dialog") || document.body; if (tip.parentNode !== host) host.append(tip);
  const x = el.dataset.skill && R.SKILLS.find(k => k.id === el.dataset.skill);
  // Навык: название и характеристика, описание, кому подходит.
  if (x) tip.innerHTML = `<b>${esc(x.name)}</b><small>${esc(R.ATTRS.find(a => a.id === x.attr).name)}</small><p>${esc(x.text)}</p>${x.fit ? `<em>${esc(x.fit)}</em>` : ""}`;
  // Вещь, оружие, имплант или заклинание: фото крупнее и описание.
  else if (el.dataset.item) {
    const [k, i] = el.dataset.item.split(":"), it = S?.[k]?.[+i];
    if (!it) return;
    const pc = R.picOf(it);
    tip.innerHTML = `${pc ? `<img class="big${pc.art ? " art" : ""}" src="${esc(pc.src)}" alt="">` : ""}<b>${esc(it.n || "Без названия")}</b>${COST[k] && it.c ? `<small>−${esc(it.c)} ${COST[k][1]}</small>` : ""}${it.d ? `<p>${esc(it.d)}</p>` : ""}`;
  }
  // Код планеты: что значит число посередине.
  else if (el.dataset.codes) tip.innerHTML = `<b>Код планеты</b><p>СИСТЕМА-<u>НН</u>-НННН. Буквы системы можно выдумать самому, главное — две цифры посередине:</p><ul class="codes">${R.PLANET_TYPES.map(([n, t]) => `<li><span>${n}</span>${esc(t)}</li>`).join("")}</ul>`;
  else tip.textContent = el.dataset.tip;
  tip.classList.toggle("rich", !!(x || el.dataset.codes || el.dataset.item)); tip.classList.add("on");
  const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.max(8, Math.min(document.documentElement.clientWidth - w - 8, r.left + r.width / 2 - w / 2)) + "px";
  tip.style.top = (r.top - h - 8 > 0 ? r.top - h - 8 : r.bottom + 8) + "px";
}
const hideTip = () => tip.classList.remove("on");
document.addEventListener("mouseover", e => { const el = e.target.closest("[data-tip],[data-skill],[data-codes],[data-item]"); el ? showTip(el) : hideTip(); });
document.addEventListener("focusin", e => { const el = e.target.closest("[data-tip],[data-skill],[data-codes],[data-item]"); el ? showTip(el) : hideTip(); });
addEventListener("scroll", hideTip, { passive: true });

// Окно закрыли (кнопкой или Esc) — перерисовать страницу под ним.
$("#dlg").addEventListener("close", () => { if (S) render(); });

(async () => {
  const d = await detect();
  if (d.err) { app.innerHTML = `<div class="panel"><h2 style="margin-top:0">Нет доступа</h2><p>${esc(d.err)}</p></div>`; return; }
  API = d.api; ME = d.me; header();
  if (!ME) { app.innerHTML = loginView(); return; }
  try { await home(); } catch (err) { app.innerHTML = `<div class="panel"><h2 style="margin-top:0">Ошибка</h2><p>${esc(err.message)}</p></div>`; }
})();

/* ---------- кубик d12 ---------- */
// Панель справа внизу: журнал бросков (видят все вошедшие) и кнопка «Бросить».
// У навыков в листе — свой 🎲: бросок сразу с прибавкой навыка, в режиме, выбранном в панели.
let das = null; // мастер бросает от имени: null — по умолчанию (открытый игрок или сам мастер), "" — мастер, иначе логин
let rolls = [], diceOn = false, diceNew = 0, rollBusy = false, rollFresh = "", diceT = 0, dskill = "", dmod = "";
let dset = { mode: "pub", adv: "", die: 12, n: 1 };
try { Object.assign(dset, JSON.parse(localStorage.getItem("iab-dice") || "{}")); } catch {}
const dsave = () => { try { localStorage.setItem("iab-dice", JSON.stringify(dset)); } catch {} };
const sgn = n => n < 0 ? "−" : "+";
function rollRow(r) {
  const time = new Date(r.t).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  const md = R.ROLL_MODES.find(x => x[0] === r.mode), av = R.ROLL_ADV.find(x => x[0] === r.adv);
  const tags = [r.gm ? "от мастера" : "", dname(r) !== "d12" ? dname(r) : "", r.mode !== "pub" ? md?.[1] : "", r.adv ? av?.[1] : ""].filter(Boolean).map(t => `<span class="dtag">${esc(t)}</span>`).join("");
  const top = `<div class="dtop"><b>${esc(r.who)}</b>${tags}<time>${time}</time></div>`;
  const cls = `droll${r.id === rollFresh ? " new" : ""}`;
  if (r.hidden) return `<div class="${cls} hid">${top}<p>${r.mine ? `${r.skill ? esc(r.skill) + " · " : ""}результат знает только мастер` : "бросил кубик — результат скрыт"}</p></div>`;
  const ki = r.adv ? r.dice.indexOf(r.kept) : -1, cf = r.x > 0 ? " crit" : r.x < 0 ? " fail" : "";
  // Крит/провал: рядом второй кубик со знаком — сразу видно, откуда взялись лишние очки.
  const dice = r.dice.map((v, i) => `<span class="die${ki >= 0 && i !== ki ? " off" : ""}${ki < 0 || i === ki ? cf : ""}">${v}</span>`).join("")
    + (r.x ? `<span class="dsign${cf}">${r.x > 0 ? "+" : "−"}</span><span class="die xd${cf}" title="${r.x > 0 ? "Крит: добросок прибавляется" : "Провал: добросок отнимается"}">${Math.abs(r.x)}</span>` : "");
  const parts = [r.x ? `${sgn(r.x)} ${Math.abs(r.x)} ${r.x > 0 ? "крит" : "провал"}` : "", r.skill ? `${sgn(r.bonus)} ${Math.abs(r.bonus)} ${esc(r.skill)}` : "", r.mod ? `${sgn(r.mod)} ${Math.abs(r.mod)}` : ""].filter(Boolean);
  const note = r.x > 0 ? `<span class="dx up">Крит!</span>` : r.x < 0 ? `<span class="dx down">Провал!</span>` : "";
  return `<div class="${cls}">${top}<div class="dres"><span class="dice">${dice}</span><span class="dform">${note}${parts.length ? r.kept + " " + parts.join(" ") : ""}</span><span class="dtot">${r.total}</span></div></div>`;
}
// Журнал снизу вверх: старые сверху, свежий бросок внизу и светлее.
const dlogHTML = () => rolls.length ? [...rolls].reverse().map(rollRow).join("") : `<p class="none">Бросков пока не было</p>`;
const dlogDown = () => { const lg = $("#dlog"); if (lg) lg.scrollTop = lg.scrollHeight; };
const asNow = () => das ?? (mode === "edit" && S?.created ? editing : "");
function diceHTML() {
  const A = ME?.admin, modes = R.ROLL_MODES.filter(x => !A || x[0] === "pub" || x[0] === "self");
  if (!modes.some(x => x[0] === dset.mode)) dset.mode = "pub";
  const as = A ? asNow() : "", own = A ? mode === "edit" && editing === as : true; // лист этого игрока открыт — знаем значения навыков
  const sks = (!A && S?.created) || as ? R.SKILLS : [];
  const val = id => own && S ? ` ${sgn(R.skill(S, id))}${Math.abs(R.skill(S, id))}` : "";
  const players = A ? list.filter(p => p.created) : [];
  if (A && as && !players.some(p => p.login === as)) players.push({ login: as, name: S?.name });
  const hint = modes.find(x => x[0] === dset.mode)[2];
  const dn = dset.n > 1;
  return `<header><b>Кубик ${esc(dname({ die: dset.die, n: dset.n }))}</b>${A ? `<button class="sm" data-act="dclear">Очистить журнал</button>` : ""}<button class="sm" data-act="dice" aria-label="Свернуть">✕</button></header>
    <div class="dlog" id="dlog" aria-live="polite">${dlogHTML()}</div>
    <div class="dctl">
      ${A ? `<label class="das">Бросает<select data-dice="as">${opt("", "Мастер", as)}${players.map(p => opt(p.login, p.name || p.login, as)).join("")}</select></label>` : ""}
      <div class="dseg" role="radiogroup" aria-label="Кто видит результат">${modes.map(([k, l, h]) => `<button data-act="dmode" data-v="${k}" class="${dset.mode === k ? "on" : ""}" role="radio" aria-checked="${dset.mode === k}" title="${esc(h)}">${l}</button>`).join("")}</div>
      <p class="dhint">${esc(hint)}${dset.mode === "pub" ? "" : ". Что ты бросил кубик, видят все"}.</p>
      <div class="drow ddie"><select data-dice="n" aria-label="Сколько кубиков" title="Сколько кубиков">${Array.from({ length: R.DICE_MAX }, (_, i) => opt(String(i + 1), `${i + 1} ×`, String(dset.n))).join("")}</select>
        <div class="dseg" role="radiogroup" aria-label="Какой кубик">${R.DICE.map(d => `<button data-act="ddie" data-v="${d}" class="${dset.die === d ? "on" : ""}" role="radio" aria-checked="${dset.die === d}">d${d}</button>`).join("")}</div></div>
      ${dn ? `<p class="dhint">${dset.n} ${dset.n < 5 ? "кубика" : "кубиков"} — очки складываются. Преимущество и помеха — только для одного кубика.</p>`
        : `<div class="dseg" role="radiogroup" aria-label="Как бросать">${R.ROLL_ADV.map(([k, l]) => `<button data-act="dadv" data-v="${k}" class="${dset.adv === k ? "on" : ""}" role="radio" aria-checked="${dset.adv === k}">${l}</button>`).join("")}</div>`}
      <div class="drow">${sks.length ? `<select data-dice="skill" aria-label="Навык"><option value="">Без навыка</option>${sks.map(x => opt(x.id, x.name + val(x.id), dskill)).join("")}</select>` : ""}
        <input data-dice="mod" inputmode="numeric" value="${esc(dmod)}" placeholder="±0" aria-label="Модификатор" title="Модификатор, например +2 или -3">
        <button class="pri" data-act="droll"${rollBusy ? " disabled" : ""}>🎲 Бросить</button></div>
    </div>`;
}
function diceSync() {
  let fab = $("#dicefab"), box = $("#dice");
  if (!ME) { fab?.remove(); box?.remove(); clearInterval(diceT); diceT = 0; rolls = []; diceOn = false; return; }
  if (!fab) { fab = document.createElement("button"); fab.id = "dicefab"; fab.dataset.act = "dice"; document.body.append(fab); }
  if (!box) { box = document.createElement("aside"); box.id = "dice"; box.setAttribute("aria-label", "Кубик"); document.body.append(box); }
  fab.innerHTML = `🎲<span>Кубик</span>${diceNew ? `<i>${diceNew}</i>` : ""}`;
  fab.setAttribute("aria-expanded", diceOn);
  fab.hidden = diceOn; box.hidden = !diceOn;
  if (diceOn) { box.innerHTML = diceHTML(); dlogDown(); }
  if (!diceT) { diceT = setInterval(() => pollRolls(), API.demo ? 2000 : 4000); pollRolls(true); }
}
function gotRolls(list, quiet) {
  const old = new Set(rolls.map(r => r.id)), had = rolls.length || quiet === "first";
  const fresh = list.filter(r => !old.has(r.id) && !r.mine);
  rolls = list;
  if (had && fresh.length && quiet !== "first") {
    const r = fresh[0];
    toast(`🎲 ${r.who}: ${r.hidden ? "бросил кубик (результат скрыт)" : `${r.skill ? r.skill + " — " : ""}${r.total}`}`);
    if (!diceOn) diceNew += fresh.length;
  }
  const lg = $("#dlog");
  if (lg) { const low = lg.scrollHeight - lg.scrollTop - lg.clientHeight < 40; lg.innerHTML = dlogHTML(); if (low) dlogDown(); }
  if (!diceOn) diceSync();
}
let rollsFirst = true;
async function pollRolls(force) {
  if (!ME || document.hidden || rollBusy) return;
  // Бережём лимит чтений KV: панель закрыта — раз в 12 с, 10 минут без мыши и клавиатуры — не спрашиваем вовсе.
  if (!force && idle()) return;
  if (force || Date.now() - sheetT > 30000) { sheetT = Date.now(); sheetCheck(); }
  if (!force && !diceOn && ++pollN % 3) return;
  try { const l = await API.rolls(); gotRolls(l, rollsFirst ? "first" : ""); rollsFirst = false; } catch {}
}
async function doRoll(skillId, as, opt) {
  if (rollBusy) return;
  rollBusy = true;
  try {
    // Бросок от навыка (через окно подтверждения) — без модификатора из панели, тип и режим — из окна.
    const l = await API.roll({ as: ME?.admin ? (as ?? asNow()) : undefined, mode: opt?.mode ?? dset.mode, adv: opt?.adv ?? dset.adv, die: opt ? R.DIE : dset.die, n: opt ? 1 : dset.n, skill: skillId ?? dskill, mod: opt ? 0 : parseInt(String(dmod).replace("−", "-")) || 0 });
    rollFresh = l[0]?.id || ""; rolls = l; diceNew = 0;
    if (l[0]) rollPop(l[0]);
  } catch (err) { toast(err.message, 1); }
  rollBusy = false; diceSync();
}

/* ---------- Настройки мастера: планеты, коды планет, магазин ---------- */
// Правится черновик CFG; игроки увидят изменения только после «Сохранить» (1 сохранение = 2 записи KV).
let CFG = null, cfgJSON = "", cfgTab = "planets", cfgCls = "", cfgErrs = [];
const clone = v => JSON.parse(JSON.stringify(v));
const cfGet = p => p.split(".").reduce((o, k) => o?.[k], CFG);
const cfSet = (p, v) => { const ks = p.split("."), last = ks.pop(); ks.reduce((o, k) => o[k], CFG)[last] = v; };
const cfIn = (p, label, o = {}) => `<label class="${o.wide ? "wide" : ""}">${label}${o.area
  ? `<textarea data-cf="${p}" rows="2" maxlength="${o.max || 2000}" placeholder="${esc(o.ph || "")}">${esc(cfGet(p))}</textarea>`
  : `<input data-cf="${p}"${o.num ? ' data-num="1" inputmode="numeric"' : ""}${o.up ? ' data-up="1"' : ""} value="${esc(cfGet(p))}" maxlength="${o.max || 200}" placeholder="${esc(o.ph || "")}">`}</label>`;
const cfSel = (p, label, opts, o = {}) => `<label class="${o.wide ? "wide" : ""}">${label}<select data-cf="${p}" data-re="1">${opts.map(([v, t]) => opt(v, t, String(cfGet(p) ?? ""))).join("")}</select></label>`;
const cfBtns = (p, del = true) => `<div class="cfb"><button class="sm" data-act="cfmv" data-p="${p}" data-d="-1" aria-label="Выше">↑</button><button class="sm" data-act="cfmv" data-p="${p}" data-d="1" aria-label="Ниже">↓</button>${del ? `<button class="sm warn" data-act="cfdel" data-p="${p}" aria-label="Удалить">✕</button>` : ""}</div>`;
function cfgPlanets() {
  return `<p class="hint">Эти планеты игрок выбирает в «Кто ты?». Код — в виде AJ-01-0001, две цифры посередине — тип планеты (вкладка «Коды планет»). Убранная планета пропадёт из выбора, у уже созданных персонажей она останется в листе по коду.</p>
    <div class="cflist">${CFG.planets.map((p, i) => p[0] === R.OTHER
      ? `<div class="box cfcard"><h3>Своя планета <span>«${esc(p[1])}» — игрок придумывает сам, всегда последняя</span></h3><div class="f">${cfIn(`planets.${i}.1`, "Название в списке", { max: 60 })}${cfIn(`planets.${i}.3`, "Подсказка игроку", { wide: 1, area: 1 })}</div></div>`
      : `<div class="box cfcard"><h3>${esc(p[1] || "Новая планета")} <span>${esc(p[0])}${R.planetType(p[0]) ? " · " + esc(R.planetType(p[0])) : ""}</span>${cfBtns(`planets.${i}`)}</h3>
        <div class="f">${cfIn(`planets.${i}.0`, "Код", { up: 1, max: 10, ph: "AJ-01-0001" })}${cfIn(`planets.${i}.1`, "Название", { max: 60 })}${cfIn(`planets.${i}.2`, "Система", { max: 60, ph: "можно пусто" })}
        ${cfIn(`planets.${i}.3`, "Описание для игроков", { wide: 1, area: 1 })}${cfIn(`planets.${i}.4`, "Население", { wide: 1, area: 1, max: 600 })}</div></div>`).join("")}</div>
    <button data-act="cfadd" data-l="planets">+ Добавить планету</button>`;
}
function cfgTypes() {
  return `<p class="hint">Две цифры посередине кода планеты — её тип. Список всплывает у поля «Код планеты» и подписывается под кодом на карте.</p>
    <div class="cflist">${CFG.types.map((t, i) => `<div class="cftype">${cfIn(`types.${i}.0`, "Код", { max: 2, ph: "12" })}${cfIn(`types.${i}.1`, "Что значит", { max: 200 })}${cfBtns(`types.${i}`)}</div>`).join("")}</div>
    <button data-act="cfadd" data-l="types">+ Добавить код</button>`;
}
function cfgItemCard(p, x, packs) {
  const spend = x.to === "imp" ? "Человечность" : x.to === "spl" ? "Равновесие" : "";
  return `<div class="box cfcard"><h3>${esc(x.n || "Новый предмет")} <span>${x.price} ¤</span>${cfBtns(p)}</h3>
    <div class="f">${cfIn(`${p}.n`, "Название", { max: 80 })}${cfIn(`${p}.price`, "Цена, ¤", { num: 1 })}${cfIn(`${p}.max`, "Сколько можно взять", { num: 1 })}
      ${cfSel(`${p}.to`, "Куда в листе", R.ITEM_TO)}${spend ? cfIn(`${p}.c`, `${spend}: сколько отнимает`, { num: 1 }) : ""}
      ${x.cat === "cls" ? (packs ? cfSel(`${p}.pack`, "Для набора", [["", "Для любого набора"], ...packs.map(k => [k.id, k.name])]) : "") : cfSel(`${p}.cat`, "Раздел", R.SHOP_CATS)}
      ${cfIn(`${p}.d`, "Описание", { wide: 1, area: 1, max: 400 })}
      ${x.more?.length ? `<p class="hint wide" style="margin:0">В комплекте ещё: ${esc(x.more.map(m => m.n).join(", "))}</p>` : ""}</div></div>`;
}
function cfgShop() {
  if (!cfgCls) cfgCls = R.CLASSES[0].id;
  const c = R.CLASSES.find(k => k.id === cfgCls), list = CFG.cls[cfgCls];
  return `<div class="f" style="max-width:420px">${cfIn("budget", "Бюджет магазина при создании, ¤", { num: 1 })}</div>
    <h3 class="scat">Предметы класса</h3>
    <div class="f" style="max-width:420px"><label>Класс<select data-cfcls="1">${R.CLASSES.map(k => opt(k.id, k.name, cfgCls)).join("")}</select></label></div>
    <p class="hint">Игрок видит только предметы своего класса.${list ? (list.length ? "" : " Список пуст — у игроков этого класса окна предметов класса не будет.") : " Сейчас здесь заготовки «Предмет класса №1–3» по 100 ¤. Добавь первый предмет — и заготовки пропадут."}</p>
    <div class="cflist">${(list || []).map((x, i) => cfgItemCard(`cls.${cfgCls}.${i}`, x, c.packs)).join("")}</div>
    <button data-act="cfadd" data-l="cls">+ Предмет для класса «${esc(c.name)}»</button>
    ${R.SHOP_CATS.map(([cat, name]) => `<h3 class="scat">${esc(name)}</h3><div class="cflist">${CFG.shop.map((x, i) => x.cat === cat ? cfgItemCard(`shop.${i}`, x) : "").join("")}</div>
      <button data-act="cfadd" data-l="shop" data-cat="${cat}">+ Предмет в «${esc(name)}»</button>`).join("")}`;
}
function cfgView() {
  const tabs = [["planets", "Планеты"], ["types", "Коды планет"], ["shop", "Магазин"]];
  const body = cfgTab === "planets" ? cfgPlanets() : cfgTab === "types" ? cfgTypes() : cfgShop();
  return `<div class="panel"><div class="toolbar"><button data-act="back">← Все игроки</button><h2 style="margin:0;flex:1">Настройки</h2>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="sm" data-act="cfprev">Вернуть прошлое сохранение</button><button class="sm" data-act="cfdef">Как было в коде</button></div></div>
    <div class="dseg cftabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${cfgTab === k}" class="${cfgTab === k ? "on" : ""}" data-act="cftab" data-t="${k}">${l}</button>`).join("")}</div>
    ${cfgErrs.length ? `<div class="banner bad"><b>Не сохранено:</b><ul>${cfgErrs.map(e => `<li>${esc(e)}</li>`).join("")}</ul></div>` : ""}
    ${body}</div>
    <div class="save"><span>${dirty ? "Есть несохранённые изменения — игроки их пока не видят" : "Изменения увидят игроки после сохранения"}</span><div style="display:flex;gap:8px"><button data-act="cfundo"${dirty ? "" : " disabled"}>Отменить</button><button class="pri" data-act="cfsave"${dirty ? "" : " disabled"}>Сохранить</button></div></div>`;
}
async function cfgOpen() {
  CFG = clone(R.setConfig(await API.config())); cfgJSON = JSON.stringify(CFG); cfgErrs = [];
  mode = "cfg"; dirty = false; render(); scrollTo(0, 0);
}
// Без полной перерисовки (иначе пропадёт фокус в поле): только полоска «Сохранить» внизу.
const cfgTouch = () => {
  dirty = JSON.stringify(CFG) !== cfgJSON;
  const bar = $(".save"); if (!bar) return;
  bar.querySelector("span").textContent = dirty ? "Есть несохранённые изменения — игроки их пока не видят" : "Изменения увидят игроки после сохранения";
  bar.querySelectorAll("button").forEach(x => x.disabled = !dirty);
};
async function cfgAct(a, b) {
  switch (a) {
    case "cfg": return cfgOpen();
    case "cftab": cfgTab = b.dataset.t; cfgErrs = []; return render();
    case "cfadd": {
      const l = b.dataset.l;
      if (l === "planets") CFG.planets.splice(CFG.planets.length - 1, 0, ["", "", "", "", ""]); // перед «Другой»
      else if (l === "types") CFG.types.push(["", ""]);
      else if (l === "shop") CFG.shop.push(R.cfgItem({ n: "", price: 10, cat: b.dataset.cat }, b.dataset.cat));
      else (CFG.cls[cfgCls] ||= []).push(R.cfgItem({ n: "", price: 100 }, "cls"));
      cfgTouch(); render();
      const all = [...document.querySelectorAll(".cfcard, .cftype")], last = l === "shop" ? [...document.querySelectorAll(`[data-cf^="shop."][data-cf$=".n"]`)].pop() : all.at(-1)?.querySelector("input");
      (l === "planets" ? all.at(-2)?.querySelector("input") : last)?.focus(); return;
    }
    case "cfdel": {
      const ks = b.dataset.p.split("."), i = +ks.pop(), arr = cfGet(ks.join("."));
      if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Точно?"; return; }
      arr.splice(i, 1); cfgTouch(); return render();
    }
    case "cfmv": {
      const ks = b.dataset.p.split("."), i = +ks.pop(), arr = cfGet(ks.join(".")), d = +b.dataset.d;
      // В общем магазине двигаем только среди предметов своего раздела; «Другая» планета всегда последняя.
      let j = i + d;
      if (ks[0] === "shop") { while (j >= 0 && j < arr.length && arr[j].cat !== arr[i].cat) j += d; }
      if (j < 0 || j >= arr.length || (ks[0] === "planets" && arr[j][0] === R.OTHER)) return;
      [arr[i], arr[j]] = [arr[j], arr[i]]; cfgTouch(); return render();
    }
    case "cfundo": CFG = JSON.parse(cfgJSON); cfgErrs = []; dirty = false; return render();
    case "cfdef":
      if (!confirm("Загрузить в черновик значения из кода (как было до панели)? Сохранится, только если нажать «Сохранить».")) return;
      CFG = clone(R.defaultConfig()); cfgErrs = []; cfgTouch(); return render();
    case "cfprev":
      CFG = clone(await API.prevConfig()); cfgErrs = []; cfgTouch(); render(); return toast("Загружено прошлое сохранение. Нажми «Сохранить», чтобы вернуть его.");
    case "cfsave": {
      const c = R.normalizeConfig(CFG), e = R.configErrors(c);
      if (e.length) { cfgErrs = e; render(); scrollTo(0, 0); return toast(e[0], 1); }
      CFG = clone(R.setConfig(await API.putConfig(c))); cfgJSON = JSON.stringify(CFG); cfgErrs = []; dirty = false; render();
      return toast("Настройки сохранены — игроки увидят их, когда обновят страницу");
    }
  }
}

/* ---------- лимиты KV, свежесть листа, несохранённое ---------- */
let pollN = 0, sheetT = Date.now(), lastAct = Date.now();
const idle = () => Date.now() - lastAct > 600000; // 10 минут без действий
for (const ev of ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"])
  addEventListener(ev, () => { const was = idle(); lastAct = Date.now(); if (was) pollRolls(true); }, { passive: true });
addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") pollRolls(true); });
// Сохранение не прошло, потому что лист уже изменили (мастер или игрок в другом месте): берём свежий.
function gotStale(err) {
  if (err?.status !== 409 || !err.data?.sheet) return false;
  S = err.data.sheet; savedJSON = JSON.stringify(S); dirty = false; render();
  dialog(`<h2 class="stepH">Лист успел измениться</h2><p>${ME?.admin ? "Игрок" : "Мастер"} сохранил лист раньше тебя, поэтому твоё сохранение не прошло — иначе его изменения бы потерялись. Загружена свежая версия: повтори свои правки.</p>`);
  return true;
}
// Раз в ~30 секунд: не поменял ли кто-то лист. Если поменял, а у тебя нет несохранённого — тихо подтягиваем.
async function sheetCheck() {
  const who = mode === "edit" ? editing : mode === "sheet" ? "" : null;
  if (who === null || !S || dirty || peek || $("#dlg").open) return;
  try {
    const { rev } = await API.rev(who);
    if (!rev || rev === S.rev || dirty || $("#dlg").open) return;
    S = who ? await API.load(who) : await API.sheet(); savedJSON = JSON.stringify(S); render();
    toast(who ? "Игрок обновил лист" : "Лист обновлён — мастер внёс изменения");
  } catch {}
}
// Несохранённые правки листа или настроек — браузер переспросит перед уходом со страницы.
addEventListener("beforeunload", e => { if (dirty && ["sheet", "edit", "cfg"].includes(mode)) { e.preventDefault(); e.returnValue = ""; } });

/* ---------- Бросок от навыка: окно подтверждения и кубик перед глазами ---------- */
let srPend = null;
function srDlg() {
  const p = srPend, sk = R.SKILLS.find(x => x.id === p.id), bonus = R.skill(S, p.id);
  const A = ME?.admin, modes = R.ROLL_MODES.filter(x => !A || x[0] === "pub" || x[0] === "self");
  if (!modes.some(x => x[0] === p.mode)) p.mode = "pub";
  const seg = (act, list, cur, label) => `<div class="dseg" role="radiogroup" aria-label="${label}">${list.map(([k, l, h]) => `<button data-act="${act}" data-v="${k}" class="${cur === k ? "on" : ""}" role="radio" aria-checked="${cur === k}"${h ? ` title="${esc(h)}"` : ""}>${l}</button>`).join("")}</div>`;
  const hint = R.ROLL_MODES.find(x => x[0] === p.mode)?.[2] || "";
  dialog(`<h2 class="stepH">🎲 ${esc(sk?.name || "Бросок")}</h2>
    <p class="srf">d12 ${sgn(bonus)} ${Math.abs(bonus)}${A && p.as ? ` <span class="hint">за ${esc(S.name || p.as)}</span>` : ""}</p>
    <p class="srl">Как бросать</p>${seg("sradv", R.ROLL_ADV, p.adv, "Как бросать")}
    <p class="srl">Кто видит</p>${seg("srmode", modes, p.mode, "Кто видит результат")}<p class="hint">${esc(hint)}</p>`,
    `<button data-act="dclose">Отмена</button><button class="pri" data-act="srgo">Бросить</button>`);
  $("#dlg [data-act=srgo]")?.focus();
}
// Кубик крупно на 3 секунды: свой бросок видно сразу, не заглядывая в журнал. Клик — закрыть раньше.
// Форма кубика — по числу граней (d4 треугольник, d6 квадрат, d12 пятиугольник…). Крит/провал — справа второй кубик со знаком.
const dname = r => `${(r.n || 1) > 1 ? r.n : ""}d${r.die || R.DIE}`;
function rollPop(r) {
  let el = $("#dpop");
  if (!el) { el = document.createElement("div"); el.id = "dpop"; el.setAttribute("role", "status"); el.addEventListener("click", () => el.classList.remove("on")); document.body.append(el); }
  clearTimeout(rollPop.t); clearTimeout(rollPop.r); clearInterval(rollPop.i);
  const hid = r.hidden, die = r.die || R.DIE, many = !hid && (r.n || 1) > 1;
  const kind = hid ? "" : r.x > 0 ? " crit" : r.x < 0 ? " fail" : "";
  // Преимущество/помеха: оба кубика рядом, отброшенный тускнеет после остановки (ki — какой оставили).
  const two = !hid && !!r.adv, ki = two ? r.dice.indexOf(r.kept) : -1;
  const shape = (v, i) => `<div class="pd p${die}${many ? " sm" : two ? " md" : ""}${two && i !== ki ? " drop" : ""}"><span data-v="${v}">${hid ? "?" : ""}</span><i>d${die}</i></div>`;
  const parts = hid ? [] : [r.x ? `${sgn(r.x)}${Math.abs(r.x)} ${r.x > 0 ? "крит" : "провал"}` : "", r.skill ? `${sgn(r.bonus)}${Math.abs(r.bonus)} ${esc(r.skill)}` : "", r.mod ? `${sgn(r.mod)}${Math.abs(r.mod)}` : ""].filter(Boolean);
  const other = two ? `<span class="dpo">${r.adv === "adv" ? "Преимущество — берём больший" : "Помеха — берём меньший"}</span>` : "";
  const faces = hid ? shape("?", 0) : many || two ? r.dice.map(shape).join("") : shape(r.kept, 0);
  const extra = !hid && r.x ? `<div class="dpx"><b class="dps">${r.x > 0 ? "+" : "−"}</b><div class="pd p12 xd"><span data-v="${Math.abs(r.x)}"></span><i>${r.x > 0 ? "крит" : "провал"}</i></div></div>` : "";
  el.className = "on" + kind;
  el.innerHTML = `<div class="dpc"><div class="dpf">${faces}${extra}</div>
    ${hid ? `<p class="dpt">${r.skill ? esc(r.skill) + " · " : ""}результат знает только мастер</p>`
      : `${other}<p class="dpt">${r.x > 0 ? "<b>Крит!</b> " : r.x < 0 ? "<b>Провал!</b> " : ""}${parts.length ? `${many ? dname(r) + ": " : ""}${r.kept} ${parts.join(" ")} =` : many ? dname(r) : "Итого"}</p><p class="dptot">${r.total}</p>`}</div>`;
  if (!hid) {
    const spans = [...el.querySelectorAll(".pd span")], still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Сначала выпавшее число обычным цветом, через полсекунды — цвет крита/провала, добросок и итог.
    const fin = () => { spans.forEach(sp => sp.textContent = sp.dataset.v); el.classList.add("done"); rollPop.r = setTimeout(() => el.classList.add("rev"), r.x || r.adv ? 550 : 0); };
    let k = 0;
    if (still) fin();
    else rollPop.i = setInterval(() => { if (++k > 9) { clearInterval(rollPop.i); fin(); } else spans.forEach(sp => sp.textContent = 1 + Math.floor(Math.random() * (sp.closest(".xd") ? R.DIE : die))); }, 60);
  }
  if (hid) el.classList.add("rev");
  rollPop.t = setTimeout(() => el.classList.remove("on"), r.x || r.adv ? 3800 : 3000);
}
