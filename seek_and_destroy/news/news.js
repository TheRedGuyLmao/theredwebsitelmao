// Сводки ИАБ. Читают все (даже без входа). Мастер, вошедший в чарник, видит форму публикации и может удалять посты.
// Сервер — тот же, что у чарника: ../sheet/api/news (кука входа отправляется сама, это тот же сайт).
const API = "../sheet/api/";
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let list = [], admin = false, demo = false, delArm = "";

function toast(t, bad) { const e = $("#toast"); e.textContent = t; e.className = "toast on" + (bad ? " bad" : ""); clearTimeout(toast.t); toast.t = setTimeout(() => e.className = "toast", bad ? 4000 : 1800); }
async function call(method, path, data) {
  const r = await fetch(API + path, { method, credentials: "same-origin", headers: data ? { "content-type": "application/json" } : {}, body: data ? JSON.stringify(data) : undefined });
  let j = null; try { j = await r.json(); } catch {}
  if (!r.ok) throw new Error(j?.error || "Ошибка " + r.status);
  return j;
}

// Без сервера (файл открыт с диска или локально) — демо: всё в этом браузере, публиковать можно.
const DEMO_KEY = "iab-news-demo";
const net = {
  list: () => call("GET", "news"),
  post: text => call("POST", "news", { text }),
  del: id => call("DELETE", "news?id=" + encodeURIComponent(id)),
};
const local = {
  list: async () => JSON.parse(localStorage.getItem(DEMO_KEY) || "[]"),
  post: async text => { const l = await local.list(); l.unshift({ id: "n" + Date.now().toString(36), n: (l[0]?.n || 0) + 1, text }); localStorage.setItem(DEMO_KEY, JSON.stringify(l)); return l; },
  del: async id => { const l = (await local.list()).filter(x => x.id !== id); localStorage.setItem(DEMO_KEY, JSON.stringify(l)); return l; },
};
let api = net;

function render() {
  const form = admin ? `<form class="panel" data-form="post"><h2 style="margin:0">Новая сводка</h2>
      <p class="hint">Коротко, как в новостной ленте: «Что-то произошло на такой-то планете». Публикуется сразу, игроки увидят её здесь.</p>
      <textarea name="text" maxlength="500" required placeholder="Текст сводки"></textarea><button class="pri">Опубликовать</button></form>` : "";
  const posts = list.length ? list.map(x => `<article class="panel post"><div class="no">Сводка №${esc(x.n)}</div><p>${esc(x.text)}</p>
      ${admin ? `<button class="del" data-del="${esc(x.id)}" aria-label="Удалить сводку">${delArm === x.id ? "?" : "✕"}</button>` : ""}</article>`).join("")
    : `<div class="empty">Сводок пока нет.</div>`;
  $("#app").innerHTML = (demo ? `<div class="banner">Демо: сводки хранятся только в этом браузере.</div>` : "") + form + posts;
}

document.addEventListener("submit", async e => {
  const f = e.target.closest("[data-form=post]"); if (!f) return; e.preventDefault();
  const text = f.text.value.trim(); if (!text) return;
  try { list = await api.post(text); render(); toast("Сводка опубликована"); } catch (err) { toast(err.message, 1); }
});
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-del]"); if (!b) return;
  if (delArm !== b.dataset.del) { delArm = b.dataset.del; render(); toast("Нажми ещё раз, чтобы удалить"); return; }
  try { list = await api.del(b.dataset.del); delArm = ""; render(); toast("Сводка удалена"); } catch (err) { toast(err.message, 1); }
});

(async () => {
  try { list = await net.list(); }
  catch { api = local; demo = admin = true; list = await local.list(); render(); return; }
  try { const me = await call("GET", "me"); admin = !!me.admin; } catch { admin = false; } // не вошёл — просто читает
  render();
  // Новые сводки появляются сами: лента перечитывается каждые 20 секунд (одно чтение).
  let lastAct = Date.now(); // 10 минут без действий — лента перестаёт перечитываться
  for (const ev of ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"]) addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true });
  setInterval(async () => {
    if (document.hidden || $("textarea:focus") || Date.now() - lastAct > 600000) return;
    try { const fresh = await api.list(); if (JSON.stringify(fresh) !== JSON.stringify(list)) { list = fresh; render(); } } catch {}
  }, 20000);
})();
