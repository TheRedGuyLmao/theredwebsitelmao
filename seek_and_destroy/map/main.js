// Страница карты. Вход — тот же, что у чарника (кука отправляется сама, это тот же сайт),
// сервер — ../sheet/api/map. Без сервера включается демо на данных из демо чарника.
import * as MR from "./maprules.js";
import { mountMap } from "./map.js";
import { setConfig } from "../sheet/rules.js";

const API = "../sheet/api/";
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function toast(t, bad) { const e = $("#toast"); e.textContent = t; e.className = "toast on" + (bad ? " bad" : ""); clearTimeout(toast.t); toast.t = setTimeout(() => e.className = "toast", bad ? 4000 : 1800); }
async function call(method, path, data) {
  const r = await fetch(API + path, { method, credentials: "same-origin", headers: data ? { "content-type": "application/json" } : {}, body: data ? JSON.stringify(data) : undefined });
  let j = null; try { j = await r.json(); } catch {}
  if (!r.ok) { const e = new Error(j?.error || "Ошибка " + r.status); e.status = r.status; e.json = !!j; throw e; }
  return j;
}
const net = {
  load: since => call("GET", "map" + (since ? "?since=" + encodeURIComponent(since) : "")),
  save: m => call("PUT", "map", m),
  history: () => call("GET", "map/history"),
  version: rev => call("GET", "map/version?rev=" + encodeURIComponent(rev)),
  hold: (id, inv) => call("PUT", "map/hold?id=" + encodeURIComponent(id), { inv }),
};

// Демо: та же «база», что у демо чарника (localStorage iab-demo-v1), роль — оттуда же.
const K = "iab-demo-v1";
const db = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch { return {}; } };
const put = d => localStorage.setItem(K, JSON.stringify(d));
const later = v => new Promise(r => setTimeout(() => r(JSON.parse(JSON.stringify(v))), 40));
const demo = {
  load: since => {
    const d = db(), me = d.role === "admin" ? "theredguylmao" : "игрок";
    if (since && d.map?.rev === since) return later({ same: true });
    const map = MR.normalizeMap(d.map || MR.seedMap()), people = {};
    for (const l of Object.keys(map.at)) people[l] = { name: d.s?.[l]?.name || l, photo: d.s?.[l]?.photo || "" };
    const roster = d.role === "admin" ? (d.users || []).map(l => ({ login: l, name: d.s?.[l]?.name || "" })) : undefined;
    return later({ map, people, roster, me });
  },
  save: async m => {
    const d = db(); d.map = MR.normalizeMap(m); d.map.rev = String(Date.now());
    d.mapHist = [{ rev: d.map.rev, t: Date.now(), n: d.map.planets.length, s: d.map.systems.length, map: d.map }, ...(d.mapHist || [])].slice(0, 20);
    put(d); return later({ map: d.map });
  },
  history: () => later((db().mapHist || []).map(({ map, ...x }) => x)),
  hold: async (id, inv) => {
    const d = db(), admin = d.role === "admin";
    d.map = MR.setHold(d.map || MR.seedMap(), id, inv, admin ? "theredguylmao" : "игрок", admin); d.map.rev = String(Date.now());
    put(d); return later({ map: d.map });
  },
  version: async rev => { const h = (db().mapHist || []).find(x => x.rev === rev); if (!h) throw new Error("Такой версии нет"); return later({ map: h.map }); },
};

(async () => {
  let api = net, admin = false, who = "";
  try {
    const me = await call("GET", "me");
    admin = !!me.admin; who = admin ? `${me.name || me.login} [мастер]` : me.login;
    try { setConfig(await call("GET", "config")); } catch {} // коды типов планет из панели мастера
  } catch (e) {
    if (e.status === 401 && e.json) { // сервер есть, но вход не выполнен
      $("#app").innerHTML = `<div class="panel"><h3>Карта открыта только авантюристам ИАБ</h3><p class="hint" style="margin:8px 0 14px">Войди в «Личное дело» — и возвращайся сюда.</p><a class="pri" style="display:inline-grid;place-items:center;min-height:44px;padding:0 18px;border-radius:10px;text-decoration:none" href="../sheet/">Войти</a></div>`;
      return;
    }
    if (e.json) { $("#app").innerHTML = `<div class="panel">Ошибка: ${esc(e.message)}</div>`; return; }
    api = demo; admin = db().role === "admin"; // сервера нет — демо
    setConfig(db().cfg);
  }
  if (who) $("#who").insertAdjacentHTML("beforeend", `<span>${esc(who)}</span>`);
  $("#app").innerHTML = (api === demo ? `<div class="banner">Демо: карта хранится только в этом браузере. Роль (игрок или мастер) переключается в демо «Личного дела» — сейчас: ${admin ? "мастер" : "игрок"}.</div>` : "") + `<div id="mapbox"></div>`;
  const inst = mountMap($("#mapbox"), { admin, toast, ...api });
  addEventListener("beforeunload", e => { if (inst.dirty()) { e.preventDefault(); e.returnValue = ""; } }); // карта не сохранена
})();
