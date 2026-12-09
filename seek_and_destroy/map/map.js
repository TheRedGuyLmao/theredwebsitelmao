// Интерактивная карта СверхВселенной.
// Смотрят все игроки; мастер включает «Правку»: двигает и создаёт системы и планеты
// и расставляет игроков по планетам. (Сводки живут на отдельной странице /seek_and_destroy/news/.)
import * as M from "./maprules.js";
import { planetType, ICONS, iconOf, icoSvg, icoName, picOf } from "../sheet/rules.js";

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const initials = n => String(n || "?").trim().split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();

// Звёзды на фоне: всегда одни и те же (псевдослучайные от номера).
const STARS = Array.from({ length: 1500 }, (_, i) => { // ~столько же на единицу площади, как раньше, но на всей области
  const r = k => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  return `<circle cx="${((r(1) * 2.4 - 0.7) * M.W).toFixed(0)}" cy="${((r(2) * 2.4 - 0.7) * M.H).toFixed(0)}" r="${(0.6 + r(3) * 1.6).toFixed(1)}" opacity="${(0.25 + r(4) * 0.6).toFixed(2)}"/>`;
}).join("");

// Редактор картинки (как у портрета в чарнике): тянуть — подвинуть, ползунок или колёсико — масштаб.
// Возвращает картинку W×H или null, если нажали «Отмена».
function cropDlg(img, W, H, title = "Картинка объекта", png = false) {
  return new Promise(done => {
    const ov = document.createElement("div"); ov.className = "mcrop" + (png ? " sq" : "");
    ov.innerHTML = `<div class="panel" role="dialog" aria-label="${title}"><h3>${title}</h3><p class="hint">Тяни картинку, чтобы подвинуть. Ползунок или колёсико мыши — увеличить и уменьшить.</p>
      <canvas width="${W}" height="${H}"></canvas><label>Масштаб<input type="range" min="1" max="5" step="0.01" value="1"></label>
      <div class="nav"><button data-c="no">Отмена</button><button class="pri" data-c="ok">Готово</button></div></div>`;
    document.body.append(ov);
    const cv = ov.querySelector("canvas"), g = cv.getContext("2d"), range = ov.querySelector("input");
    const base = Math.max(W / img.width, H / img.height); let zoom = 1, x = (W - img.width * base) / 2, y = (H - img.height * base) / 2;
    const draw = () => { const s = base * zoom, w = img.width * s, h = img.height * s; x = Math.min(0, Math.max(W - w, x)); y = Math.min(0, Math.max(H - h, y)); if (png) g.clearRect(0, 0, W, H); else { g.fillStyle = "#000"; g.fillRect(0, 0, W, H); } g.drawImage(img, x, y, w, h); };
    const zoomTo = z => { const s0 = base * zoom, cx = (W / 2 - x) / s0, cy = (H / 2 - y) / s0; zoom = Math.min(5, Math.max(1, z)); const s1 = base * zoom; x = W / 2 - cx * s1; y = H / 2 - cy * s1; range.value = zoom; draw(); };
    range.addEventListener("input", () => zoomTo(+range.value));
    cv.addEventListener("wheel", e => { e.preventDefault(); zoomTo(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08)); }, { passive: false });
    cv.addEventListener("pointerdown", e => {
      cv.setPointerCapture(e.pointerId); const k = W / cv.clientWidth; let px = e.clientX, py = e.clientY;
      const mv = ev => { x += (ev.clientX - px) * k; y += (ev.clientY - py) * k; px = ev.clientX; py = ev.clientY; draw(); };
      const up = () => { cv.removeEventListener("pointermove", mv); cv.removeEventListener("pointerup", up); cv.removeEventListener("pointercancel", up); };
      cv.addEventListener("pointermove", mv); cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    });
    const close = v => { ov.remove(); removeEventListener("keydown", esc); done(v); };
    const esc = e => { if (e.key === "Escape") close(null); };
    addEventListener("keydown", esc);
    ov.addEventListener("click", e => { const b = e.target.closest("[data-c]"); if (b) close(b.dataset.c === "ok" ? (draw(), png ? cv.toDataURL("image/png") : cv.toDataURL("image/jpeg", .82)) : null); });
    draw();
  });
}

export function mountMap(root, ctx) {
  // ctx: { load(), save(map), admin, toast(text, bad) }
  let data = null, view = { x: 0, y: 0, w: M.W, h: M.H }, sel = null, edit = false, dirty = false;
  // Отмена: снимки карты до каждой правки. saved — карта, как она сохранена на сервере.
  let undo = [], base = "", saved = "", lastPush = 0, hist = null;
  let holdEdit = null; // id корабля, трюм которого сейчас правит игрок с борта
  const $ = s => root.querySelector(s);

  root.innerHTML = `<div class="mapwrap">
    <div class="mapbar"><div class="mtools" id="mtools"></div>
      <div class="mzoom"><button data-m="zin" aria-label="Приблизить">+</button><button data-m="zout" aria-label="Отдалить">−</button><button data-m="fit">Вся карта</button></div></div>
    <div class="mapstage"><svg id="msvg" role="img" aria-label="Карта СверхВселенной"></svg><aside class="mapcard" id="mcard" hidden></aside></div>
    </div>`;
  const svg = $("#msvg");

  /* ---------- данные ---------- */
  const sysOf = id => data.map.systems.find(s => s.id === id);
  const plOf = id => data.map.planets.find(p => p.id === id);
  const whoAt = pid => Object.entries(data.map.at).filter(([, p]) => p === pid).map(([l]) => l);
  const person = l => data.people[l] || { name: (data.roster || []).find(r => r.login === l)?.name || l, photo: "" };
  // Каждая правка кладёт прежнее состояние в стопку отмены (набор текста в одном поле — одним шагом).
  // Корабль с маршрутом стоит на линии «откуда → куда» (чуть отступив от самих объектов), t — доля пути.
  const route = p => { if (p.kind !== "ship" || !p.from || !p.to) return null; const a = plOf(p.from), b = plOf(p.to); return a && b && a !== b ? { a, b } : null; };
  function seg(p) {
    const r = route(p); if (!r) return null;
    const dx = r.b.x - r.a.x, dy = r.b.y - r.a.y, L = Math.hypot(dx, dy) || 1, o = Math.min(34, L / 3), ux = dx / L, uy = dy / L;
    return { x0: r.a.x + ux * o, y0: r.a.y + uy * o, x1: r.b.x - ux * o, y1: r.b.y - uy * o, ang: Math.atan2(dy, dx) * 180 / Math.PI, ...r };
  }
  const xy = p => { const s = seg(p); return s ? { x: s.x0 + (s.x1 - s.x0) * (p.t || 0), y: s.y0 + (s.y1 - s.y0) * (p.t || 0) } : p; };
  const pinShip = p => { const q = xy(p); p.x = Math.round(q.x); p.y = Math.round(q.y); };
  const artSrc = pc => pc.art ? "../sheet/" + pc.src : pc.src; // арты вещей лежат у чарника
  const links = p => data.map.links.filter(l => l.a === p.id || l.b === p.id).map(l => plOf(l.a === p.id ? l.b : l.a)).filter(Boolean);
  const touch = () => {
    const now = JSON.stringify(data.map);
    if (now === base) return;
    if (Date.now() - lastPush > 800) { undo.push(base); if (undo.length > 60) undo.shift(); }
    lastPush = Date.now(); base = now; dirty = base !== saved; tools();
  };
  const settle = () => { base = saved = JSON.stringify(data.map); undo = []; dirty = false; };

  /* ---------- вид: перемещение и масштаб ---------- */
  // Высота вида подстраивается под пропорции окна — вокруг центра, чтобы карта не уезжала вбок.
  function fitAspect() { const r = svg.getBoundingClientRect(); if (r.width && r.height) { const cy = view.y + view.h / 2; view.h = view.w * r.height / r.width; view.y = cy - view.h / 2; } }
  function apply() { fitAspect(); svg.setAttribute("viewBox", `${view.x} ${view.y} ${view.w} ${view.h}`); }
  function zoomAt(f, cx, cy) {
    const w = Math.min(M.W * 1.6, Math.max(180, view.w * f)), k = w / view.w;
    view.x = cx - (cx - view.x) * k; view.y = cy - (cy - view.y) * k; view.w = w; view.h *= k; apply();
  }
  function toMap(ev) { const r = svg.getBoundingClientRect(); return { x: view.x + (ev.clientX - r.left) / r.width * view.w, y: view.y + (ev.clientY - r.top) / r.height * view.h }; }
  // «Вся карта»: в центре Аббра-Джонс, СверхВселенная целиком (с надписью «ФРОНТИР») вписана в окно.
  let fitted = false;
  function fit() {
    const r = svg.getBoundingClientRect(), R = (data?.map.border.r ?? 1080) + 150, cx = M.W / 2, cy = M.H / 2;
    const a = r.width && r.height ? r.height / r.width : 1;
    const w = a >= 1 ? 2 * R : 2 * R / a; // окно выше, чем шире — по ширине, иначе по высоте
    view = { x: cx - w / 2, y: cy - (w * a) / 2, w, h: w * a };
    fitted = !!(r.width && r.height); apply();
  }

  /* ---------- отрисовка ---------- */
  // Вокруг чего вращается объект. Выбранная цель — всегда; «сама»: станции и луны кружат
  // вокруг ближайшей планеты, если стоят рядом (ближе ORBIT_MAX); планеты сами орбит не рисуют.
  const ORBIT_MAX = 200;
  function orbitOf(p) {
    if (p.orbit === "none") return null;
    if (p.orbit) return plOf(p.orbit) || null;
    if (p.kind !== "station" && p.kind !== "moon") return null;
    const d = q => Math.hypot(q.x - p.x, q.y - p.y);
    const near = data.map.planets.filter(q => q !== p && (q.kind === "planet" || (p.kind === "station" && q.kind === "moon"))).sort((a, b) => d(a) - d(b))[0];
    return near && d(near) <= ORBIT_MAX ? near : null;
  }
  // «ФРОНТИР» по кругу снаружи границы СверхВселенной: слово повторяется вдоль всего кольца.
  function frontier(r) {
    const R = r + 46, cx = M.W / 2, cy = M.H / 2, n = Math.max(4, Math.floor(2 * Math.PI * R / 330));
    return `<path id="mfront" fill="none" d="M ${cx - R} ${cy} a ${R} ${R} 0 1 1 ${2 * R} 0 a ${R} ${R} 0 1 1 ${-2 * R} 0"/>
      <text class="frontier"><textPath href="#mfront" textLength="${(2 * Math.PI * R).toFixed(0)}" lengthAdjust="spacing">${Array(n).fill("ФРОНТИР").join(" · ")} ·</textPath></text>`;
  }
  function draw() {
    const m = data.map, here = new Set(Object.values(m.at)), mine = m.at[data.me];
    const orbit = p => { const t = orbitOf(p); if (!t) return ""; const a = xy(t), b = xy(p); return `<circle class="orbit" cx="${a.x}" cy="${a.y}" r="${Math.hypot(a.x - b.x, a.y - b.y).toFixed(0)}"/>`; };
    svg.innerHTML = `<defs><filter id="mglow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="7"/></filter></defs>
      <g class="stars">${STARS}</g>
      <circle class="border" cx="${M.W / 2}" cy="${M.H / 2}" r="${m.border.r}"/>
      <text class="borderlbl" x="${M.W / 2}" y="${M.H / 2 - m.border.r + 86}">Граница СверхВселенной</text>
      ${frontier(m.border.r)}
      ${m.systems.map(s => `<g class="sys${sel === s.id ? " sel" : ""}" data-sys="${esc(s.id)}" style="--c:${s.color}">
        <circle cx="${s.x}" cy="${s.y}" r="${s.r}"/><text x="${s.x}" y="${s.y - s.r - 14}">${esc(s.name || s.id)}</text></g>`).join("")}
      ${m.planets.map(orbit).join("")}
      <g class="routes">${m.planets.map(p => { const r = route(p); return r ? `<line x1="${r.a.x}" y1="${r.a.y}" x2="${r.b.x}" y2="${r.b.y}"/>` : ""; }).join("")}</g>
      <g class="links">${m.links.map(l => { const a = plOf(l.a), b = plOf(l.b); if (!a || !b) return ""; const p = xy(a), q = xy(b); return `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}"/>`; }).join("")}</g>
      ${m.planets.map(p => { const c = p.color || (p.kind === "station" ? "#d9e4e8" : p.kind === "moon" ? "#b9c3c7" : p.kind === "ship" ? "#ffcf6e" : sysOf(p.sys)?.color || "#9aa"), at = xy(p); return `<g class="pl ${p.kind}${sel === p.id ? " sel" : ""}${here.has(p.id) ? " occ" : ""}${mine === p.id ? " mine" : ""}" data-pl="${esc(p.id)}" transform="translate(${at.x} ${at.y})" style="--c:${c}">
        ${here.has(p.id) ? `<circle class="here" r="26" filter="url(#mglow)"/><circle class="ring" r="20"/>` : ""}
        ${p.kind === "ship" ? `<path class="body" d="M17 0 L-10 -11 L-4 0 L-10 11 Z" transform="rotate(${(seg(p)?.ang ?? -90).toFixed(1)})"/>`
          : p.kind === "station" ? `<rect class="body" x="-8" y="-8" width="16" height="16" transform="rotate(45)"/>`
          : p.kind === "moon" ? `<circle class="body" r="7"/>`
          : p.kind === "anomaly" ? `<circle class="body" r="11"/><circle class="aura" r="18"/>`
          : `<circle class="body" r="${p.code === "AJ-01-0001" ? 17 : 12}"/>`}
        <text class="nm" y="${p.kind === "planet" ? 34 : 26}">${esc(p.name || "Без названия")}</text><text class="cd" y="${p.kind === "planet" ? 48 : 40}">${esc(p.code)}</text></g>`; }).join("")}`;
    apply();
  }


  function tools() {
    $("#mtools").innerHTML = ctx.admin ? `<button data-m="edit" class="${edit ? "pri" : ""}">${edit ? "Правка: вкл" : "Правка карты"}</button>
      ${edit ? `<button data-m="addsys">+ Система</button><button data-m="addpl">+ Объект</button><button data-m="addship">+ Корабль</button>
        <label class="mborder">Граница<input type="range" min="300" max="1400" step="10" value="${data.map.border.r}" data-mb="1" aria-label="Размер границы СверхВселенной"></label>` : ""}
      ${undo.length ? `<button data-m="undo" title="Отменить последнюю правку">↶ Отменить</button>` : ""}
      ${dirty ? `<button data-m="revert">Отменить всё</button><button data-m="save" class="pri">Сохранить карту</button>` : ""}
      <button data-m="hist">История</button>` : `<span class="hint" style="margin:0">Нажми на планету, чтобы узнать о ней больше.</span>`;
  }

  // Выбор цвета: палитра браузера + поле HEX. key — какое поле меняется (data-color="sys" / "pl").
  const colorField = (key, value, extra = "") => `<div class="mcolor"><input type="color" data-color="${key}" value="${esc(value)}" aria-label="Цвет">
    <input data-hex="${key}" value="${esc(value)}" maxlength="7" spellcheck="false" aria-label="HEX-код цвета">${extra}</div>`;

  /* ---------- карточка справа ---------- */
  function card() {
    const box = $("#mcard"), p = sel && plOf(sel), s = !p && sel && sysOf(sel);
    if (hist) {
      box.hidden = false;
      const when = t => new Date(t).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
      box.innerHTML = `<button class="x mclose" data-m="close" aria-label="Закрыть">✕</button><h3>История карты</h3>
        <p class="hint">Последних сохранений: ${hist.length} (хранятся 20). «Вернуть» загружает версию в правку — игроки увидят её, когда ты нажмёшь «Сохранить карту».</p>
        ${hist.length ? `<div class="mhist">${hist.map((h, i) => `<div class="row"><span><b>${when(h.t)}</b>${i === 0 ? " · сейчас у игроков" : ""}<small>${h.s} систем, ${h.n} объектов</small></span>
          ${i === 0 ? "" : `<button data-m="restore" data-rev="${esc(h.rev)}">Вернуть</button>`}</div>`).join("")}</div>` : `<p class="hint">Сохранений пока нет.</p>`}`;
      return;
    }
    if (!p && !s) { box.hidden = true; return; }
    box.hidden = false;
    if (s) { box.innerHTML = sysCard(s); return; }
    const who = whoAt(p.id), sys = sysOf(p.sys), type = p.kind === "planet" && p.code.length >= 5 ? planetType(p.code) : "";
    const icons = who.map(l => { const pr = person(l); return `<div class="who${l === data.me ? " me" : ""}"><span class="pic">${pr.photo ? `<img src="${esc(pr.photo)}" alt="">` : esc(initials(pr.name))}</span><small>${esc(pr.name)}${l === data.me ? " · ты" : ""}</small></div>`; }).join("");
    if (!(ctx.admin && edit)) {
      box.innerHTML = `<button class="x mclose" data-m="close" aria-label="Закрыть">✕</button>
        ${p.img ? `<img class="mimg" src="${esc(p.img)}" alt="">` : ""}
        <h3>${esc(p.name || "Без названия")}</h3><p class="msub">${esc(M.KINDS[p.kind])} · ${esc(p.code || "без кода")}${sys ? ` · система ${esc(sys.name)}` : ""}</p>
        ${type ? `<p class="mtype">${esc(type)}</p>` : ""}${p.desc ? `<p>${esc(p.desc)}</p>` : ""}
        ${p.pop && p.kind !== "ship" ? `<p class="pop"><b>Население:</b> ${esc(p.pop)}</p>` : ""}
        ${p.kind === "ship" ? shipView(p) : ""}
        ${links(p).length ? `<h4>Переходы</h4><p class="hint" style="margin:0 0 4px">Можно пройти без транспорта:</p><ul class="msys">${links(p).map(q => `<li>→ <button class="lnk" data-m="goto" data-id="${esc(q.id)}">${esc(q.name || "Без названия")}</button> <small>${esc(q.code)}</small></li>`).join("")}</ul>` : ""}
        ${who.length ? `<h4>${p.kind === "ship" ? "На борту" : "Здесь сейчас"}</h4><div class="whos">${icons}</div>` : ""}`;
      return;
    }
    // Мастер правит планету.
    const f = (k, l, v, ta) => `<label>${l}${ta ? `<textarea data-mf="${k}">${esc(v)}</textarea>` : `<input data-mf="${k}" value="${esc(v)}">`}</label>`;
    box.innerHTML = `<button class="x mclose" data-m="close" aria-label="Закрыть">✕</button><h3>Правка: ${esc(p.name || "без названия")}</h3>
      <div class="mform">${f("name", "Название", p.name)}${f("code", "Код", p.code)}
      <label>Что это<select data-mf="kind">${Object.entries(M.KINDS).map(([k, v]) => `<option value="${k}"${p.kind === k ? " selected" : ""}>${v}</option>`).join("")}</select></label>
      ${p.kind === "ship" ? "" : `<label>Орбита<select data-mf="orbit"><option value=""${p.orbit ? "" : " selected"}>Сама${p.kind === "station" || p.kind === "moon" ? " (ближайшая планета)" : " (без орбиты)"}</option>
        <option value="none"${p.orbit === "none" ? " selected" : ""}>Без орбиты</option>
        ${data.map.planets.filter(q => q.id !== p.id).map(q => `<option value="${esc(q.id)}"${p.orbit === q.id ? " selected" : ""}>Вокруг: ${esc(q.name || "Без названия")}</option>`).join("")}</select></label>`}
      <label>Система<select data-mf="sys"><option value="">— вне систем —</option>${data.map.systems.map(x => `<option value="${esc(x.id)}"${p.sys === x.id ? " selected" : ""}>${esc(x.name || x.id)}</option>`).join("")}</select></label>
      ${(() => { const light = p.kind === "station" ? "#d9e4e8" : p.kind === "moon" ? "#b9c3c7" : p.kind === "ship" ? "#ffcf6e" : "", def = light || sysOf(p.sys)?.color || "#99aaaa";
        return `<label>Цвет${p.color ? "" : `<small>Сейчас — ${light ? "светлый по умолчанию" : "цвет системы"}</small>`}</label>${colorField("pl", p.color || def, p.color ? `<button data-m="pcolorreset">${light ? "По умолчанию" : "Как у системы"}</button>` : "")}`; })()}
      ${f("desc", "Описание", p.desc, 1)}${p.kind === "ship" ? "" : f("pop", "Население", p.pop, 1)}
      <label class="mpic">Картинка<small>Тяни и приближай в редакторе после выбора файла</small>${p.img ? `<img src="${esc(p.img)}" alt="">` : ""}<input type="file" accept="image/*" data-mimg="1"></label>
      ${p.img ? `<button data-m="delimg">Убрать картинку</button>` : ""}
      ${p.kind === "ship" ? shipEdit(p) : ""}
      <h4>Переходы</h4><p class="hint" style="margin:0">Переход — путь без транспорта, на карте это линия.</p>
      ${links(p).map(q => `<div class="row"><span>→ ${esc(q.name || "Без названия")} <small>${esc(q.code)}</small></span><button class="x" data-m="unlink" data-id="${esc(q.id)}" aria-label="Убрать переход">✕</button></div>`).join("")}
      <label>Добавить переход<select data-mlink="1"><option value="">— выбрать объект —</option>${data.map.planets.filter(q => q.id !== p.id && !links(p).includes(q)).map(q => `<option value="${esc(q.id)}">${esc(q.name || "Без названия")} · ${esc(q.code)}</option>`).join("")}</select></label>
      <h4>${p.kind === "ship" ? "Кто на борту" : "Кто здесь"}</h4><div class="mwho">${(data.roster || []).map(r => `<label class="chk"><input type="checkbox" data-mwho="${esc(r.login)}"${data.map.at[r.login] === p.id ? " checked" : ""}> ${esc(r.name || r.login)} <small>${esc(r.login)}</small></label>`).join("") || `<p class="hint">Игроков пока нет.</p>`}</div>
      <p class="hint">Тяни планету на карте, чтобы подвинуть. Не забудь «Сохранить карту».</p>
      <button class="warn" data-m="delpl">Удалить ${{ station: "станцию", ship: "корабль", moon: "луну", anomaly: "аномалию" }[p.kind] || "планету"}</button></div>`;
  }
  // Корабль глазами игрока: маршрут, сколько пройдено, трюм.
  const nm = q => esc(q?.name || "Без названия");
  const crew = p => !ctx.admin && data.map.at[data.me] === p.id; // игрок на борту этого корабля
  function shipView(p) {
    const r = route(p), pct = Math.round((p.t || 0) * 100), inv = (p.inv || []).filter(x => x.n || x.d);
    const state = !r ? "" : pct <= 0 ? `Стоит у ${nm(r.a)}, готов к вылету` : pct >= 100 ? `Прибыл: ${nm(r.b)}` : `В пути: пройдено ${pct}%`;
    return `${r ? `<h4>Маршрут</h4><p class="mroute"><button class="lnk" data-m="goto" data-id="${esc(r.a.id)}">${nm(r.a)}</button> → <button class="lnk" data-m="goto" data-id="${esc(r.b.id)}">${nm(r.b)}</button></p>
      <div class="mprog" aria-label="Пройдено ${pct}%"><i style="width:${pct}%"></i></div><p class="hint" style="margin:4px 0 0">${state}</p>` : ""}
      <h4 class="mhold">Трюм${crew(p) ? `<span>${holdEdit === p.id ? `<button data-m="holdno">Отмена</button><button class="pri" data-m="holdsave">Сохранить</button>` : `<button data-m="holdedit">Изменить</button>`}</span>` : ""}</h4>
      ${holdEdit === p.id ? `<p class="hint" style="margin:0 0 6px">Ты на борту — можешь класть вещи в трюм и забирать их. Не забудь «Сохранить».</p>${holdRows(p.inv ||= [])}`
      : inv.length ? `<ul class="minv">${inv.map(x => { const pc = picOf(x), id = iconOf(x, "inv");
        return `<li>${pc ? `<img class="thumb${pc.art ? " art" : ""}" src="${esc(artSrc(pc))}" alt="">` : `<span class="ico" title="${esc(icoName(id))}">${icoSvg(id)}</span>`}<div><b>${esc(x.n || "Без названия")}</b>${x.d ? `<span>${esc(x.d)}</span>` : ""}</div></li>`; }).join("")}</ul>` : `<p class="hint">Пусто</p>`}`;
  }
  function shipEdit(p) {
    const ends = data.map.planets.filter(q => q.kind !== "ship" && q.id !== p.id);
    const sel2 = (k, l) => `<label>${l}<select data-mf="${k}"><option value="">— не выбрано —</option>${ends.map(q => `<option value="${esc(q.id)}"${p[k] === q.id ? " selected" : ""}>${nm(q)} · ${esc(q.code)}</option>`).join("")}</select></label>`;
    const r = route(p), pct = Math.round((p.t || 0) * 100), inv = p.inv ||= [];
    return `<h4>Маршрут</h4><p class="hint" style="margin:0">Пунктир на карте — путь корабля. Ползунком или мышью двигай корабль от отправления к прибытию.</p>
      ${sel2("from", "Откуда")}${sel2("to", "Куда")}
      ${r ? `<label>Положение · <span id="mtpct">${pct}%</span><input type="range" min="0" max="100" step="1" value="${pct}" data-mt="1" aria-label="Сколько пройдено"></label>
        <div class="mends"><span>${nm(r.a)}</span><span>${nm(r.b)}</span></div><button data-m="noroute">Убрать маршрут</button>` : ""}
      <h4>Трюм</h4>${holdRows(inv)}`;
  }
  // Строки правки трюма — у мастера в правке карты и у экипажа по кнопке «Изменить».
  function holdRows(inv) {
    return `${inv.map((x, i) => { const pc = picOf(x), id = iconOf(x, "inv");
        return `<div class="mitem"><label class="pbtn" title="Фото">${pc ? `<img src="${esc(artSrc(pc))}" alt="">` : "📷"}<input type="file" accept="image/*" data-ip="${i}" aria-label="Фото"></label>
          <select data-ii="${i}" data-if="t" aria-label="Значок" title="Значок, если нет фото"><option value="">Сам: ${esc(icoName(iconOf({ ...x, t: "" }, "inv")))}</option>${ICONS.map(([k, n]) => `<option value="${k}"${x.t === k ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>
          <input data-ii="${i}" data-if="n" value="${esc(x.n)}" placeholder="Предмет" aria-label="Предмет">
          <input data-ii="${i}" data-if="d" value="${esc(x.d)}" placeholder="Что это, особенности" aria-label="Описание">
          <button class="x" data-m="idel" data-i="${i}" aria-label="Убрать предмет">✕</button></div>`; }).join("")}
      <button data-m="iadd">+ Добавить в трюм</button>`;
  }
  function sysCard(s) {
    const n = data.map.planets.filter(p => p.sys === s.id).length;
    const objs = data.map.planets.filter(p => p.sys === s.id);
    if (!(ctx.admin && edit)) return `<button class="x mclose" data-m="close" aria-label="Закрыть">✕</button><h3>${esc(s.name || s.id)}</h3><p class="msub">Система · ${esc(s.id)} · ${n} ${n === 1 ? "объект" : n > 1 && n < 5 ? "объекта" : "объектов"}</p>
      ${s.desc ? `<p>${esc(s.desc)}</p>` : ""}${objs.length ? `<h4>В системе</h4><ul class="msys">${objs.map(p => `<li><button class="lnk" data-m="goto" data-id="${esc(p.id)}">${esc(p.name || "Без названия")}</button> <small>${esc(M.KINDS[p.kind])} · ${esc(p.code)}</small></li>`).join("")}</ul>` : ""}`;
    return `<button class="x mclose" data-m="close" aria-label="Закрыть">✕</button><h3>Правка системы</h3><div class="mform">
      <label>Название<input data-sf="name" value="${esc(s.name)}"></label>
      <label>Буквы кода<small>2–4 латинские буквы или цифры, например KR. Коды объектов системы не меняются сами.</small><input data-sid="1" value="${esc(s.id)}" maxlength="4"></label>
      <label>Описание<textarea data-sf="desc">${esc(s.desc)}</textarea></label>
      <label>Размер<input type="range" min="80" max="420" step="5" value="${s.r}" data-sf="r"></label>
      <label>Цвет</label>${colorField("sys", s.color)}
      <div class="swatch">${M.COLORS.map(c => `<button data-m="color" data-c="${c}" style="background:${c}" aria-label="Цвет"${s.color === c ? ' class="on"' : ""}></button>`).join("")}</div>
      <button data-m="addpl">+ Объект в этой системе</button>
      <p class="hint">Тяни круг системы на карте — двигаются и её планеты.</p>
      <button class="warn" data-m="delsys"${n ? ' disabled title="Сначала убери из системы планеты"' : ""}>Удалить систему</button></div>`;
  }
  const refresh = () => { draw(); card(); };

  /* ---------- мышь и пальцы ---------- */
  const ptrs = new Map(); let drag = null, pinch = null, moved = false;
  svg.addEventListener("pointerdown", e => {
    svg.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, e); moved = false;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), w: view.w }; drag = null; return; }
    touched = true;
    const pl = e.target.closest("[data-pl]"), sy = e.target.closest("[data-sys]"), p0 = toMap(e);
    if (ctx.admin && edit && pl) { const p = plOf(pl.dataset.pl), q = xy(p); drag = { kind: "pl", p, dx: q.x - p0.x, dy: q.y - p0.y }; }
    else if (ctx.admin && edit && sy && !pl) { const s = sysOf(sy.dataset.sys); drag = { kind: "sys", s, sx: s.x, sy: s.y, x0: p0.x, y0: p0.y, kids: data.map.planets.filter(p => p.sys === s.id).map(p => [p, p.x, p.y]) }; }
    else drag = { kind: "pan", cx: e.clientX, cy: e.clientY, vx: view.x, vy: view.y };
    drag.target = pl?.dataset.pl || (sy && !pl ? sy.dataset.sys : null);
  });
  svg.addEventListener("pointermove", e => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, e);
    if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), c = toMap({ clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 }); zoomAt((pinch.w * pinch.d / d) / view.w, c.x, c.y); moved = true; return; }
    if (!drag) return;
    const r = svg.getBoundingClientRect();
    if (drag.kind === "pan") {
      if (Math.abs(e.clientX - drag.cx) + Math.abs(e.clientY - drag.cy) > 4) moved = true;
      view.x = drag.vx - (e.clientX - drag.cx) / r.width * view.w; view.y = drag.vy - (e.clientY - drag.cy) / r.height * view.h; apply(); return;
    }
    const p = toMap(e); moved = true;
    if (drag.kind === "pl" && seg(drag.p)) { // корабль с маршрутом едет только по своей линии
      const s = seg(drag.p), vx = s.x1 - s.x0, vy = s.y1 - s.y0, L2 = vx * vx + vy * vy || 1;
      drag.p.t = Math.round(Math.min(1, Math.max(0, ((p.x + drag.dx - s.x0) * vx + (p.y + drag.dy - s.y0) * vy) / L2)) * 100) / 100; pinShip(drag.p);
    }
    else if (drag.kind === "pl") { drag.p.x = Math.round(p.x + drag.dx); drag.p.y = Math.round(p.y + drag.dy); }
    else { const dx = p.x - drag.x0, dy = p.y - drag.y0; drag.s.x = Math.round(drag.sx + dx); drag.s.y = Math.round(drag.sy + dy); for (const [q, x, y] of drag.kids) { q.x = Math.round(x + dx); q.y = Math.round(y + dy); } }
    draw();
  });
  const up = e => {
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (!drag) return;
    const d = drag; drag = null;
    if (moved && d.kind !== "pan") { touch(); refresh(); return; }
    if (!moved) { if (holdEdit && d.target !== holdEdit) { data.map = JSON.parse(saved); settle(); holdEdit = null; } sel = d.target; hist = null; refresh(); }
  };
  svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", up);
  svg.addEventListener("wheel", e => { e.preventDefault(); touched = true; const p = toMap(e); zoomAt(e.deltaY < 0 ? 1 / 1.15 : 1.15, p.x, p.y); }, { passive: false });
  // Пока карту не трогали, при первом настоящем размере окна (или если его ещё не было) вписываем её заново.
  let touched = false;
  const ro = new ResizeObserver(() => { if (!touched || !fitted) fit(); else apply(); }); ro.observe(svg);

  /* ---------- кнопки и поля ---------- */
  root.addEventListener("click", async e => {
    const b = e.target.closest("[data-m]"); if (!b || b.disabled) return;
    const a = b.dataset.m, m = data.map;
    const c = { x: view.x + view.w / 2, y: view.y + view.h / 2 };
    try {
      switch (a) {
        case "zin": touched = true; zoomAt(1 / 1.3, c.x, c.y); break;
        case "zout": touched = true; zoomAt(1.3, c.x, c.y); break;
        case "fit": touched = false; fit(); break;
        case "close": if (holdEdit) { data.map = JSON.parse(saved); settle(); holdEdit = null; } sel = null; hist = null; refresh(); break;
        case "undo": if (undo.length) { data.map = JSON.parse(undo.pop()); base = JSON.stringify(data.map); dirty = base !== saved; lastPush = 0; if (sel && !plOf(sel) && !sysOf(sel)) sel = null; tools(); refresh(); } break;
        case "revert": data.map = JSON.parse(saved); settle(); sel = null; tools(); refresh(); ctx.toast("Несохранённые правки отменены"); break;
        case "hist": hist = await ctx.history(); sel = null; card(); break;
        case "restore": {
          const r = await ctx.version(b.dataset.rev);
          undo.push(base); data.map = { ...r.map, rev: data.map.rev }; base = JSON.stringify(data.map); dirty = base !== saved;
          hist = null; sel = null; if (!edit) edit = true; tools(); refresh();
          ctx.toast("Версия загружена. Нажми «Сохранить карту», чтобы игроки её увидели"); break;
        }
        case "goto": if (holdEdit) { data.map = JSON.parse(saved); settle(); holdEdit = null; } sel = b.dataset.id; refresh(); break;
        case "unlink": data.map.links = data.map.links.filter(l => !((l.a === sel && l.b === b.dataset.id) || (l.b === sel && l.a === b.dataset.id))); touch(); refresh(); break;
        case "edit": edit = !edit; tools(); refresh(); break;
        case "addsys": {
          let id = "", n = 1; do id = "N" + n++; while (sysOf(id));
          m.systems.push({ id, name: "Новая система", x: Math.round(c.x), y: Math.round(c.y), r: 160, color: M.COLORS[m.systems.length % M.COLORS.length] });
          sel = id; touch(); refresh(); break;
        }
        case "addpl": {
          const s = sysOf(sel) || sysOf(plOf(sel)?.sys);
          const id = M.uid("p"), at = s ? { x: s.x + 40, y: s.y + 40 } : c;
          m.planets.push({ id, kind: "planet", code: s ? `${s.id}-00-0000` : "", name: "Новая планета", sys: s?.id || "", x: Math.round(at.x), y: Math.round(at.y), desc: "", pop: "", img: "" });
          sel = id; touch(); refresh(); break;
        }
        case "delpl": {
          if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Точно удалить? Нажми ещё раз"; return; }
          m.planets = m.planets.filter(p => p.id !== sel); for (const [l, p] of Object.entries(m.at)) if (p === sel) delete m.at[l];
          sel = null; touch(); refresh(); break;
        }
        case "addship": {
          const id = M.uid("p");
          m.planets.push({ id, kind: "ship", code: "", name: "Новый корабль", sys: "", x: Math.round(c.x), y: Math.round(c.y), desc: "", pop: "", img: "", from: "", to: "", t: 0, inv: [] });
          sel = id; touch(); refresh(); break;
        }
        case "holdedit": holdEdit = sel; card(); break;
        case "holdno": data.map = JSON.parse(saved); settle(); holdEdit = null; refresh(); break;
        case "holdsave": {
          const r = await ctx.hold(sel, plOf(sel).inv); data.map = r.map; settle(); holdEdit = null; refresh(); ctx.toast("Трюм сохранён"); break;
        }
        case "noroute": { const p = plOf(sel); pinShip(p); p.from = p.to = ""; p.t = 0; touch(); refresh(); break; }
        case "iadd": (plOf(sel).inv ||= []).push({ n: "", d: "", p: "", t: "" }); plOf(sel).hrev = Date.now(); touch(); card(); root.querySelector(".mitem:last-of-type input[data-if=n]")?.focus(); break;
        case "idel": plOf(sel).inv.splice(+b.dataset.i, 1); plOf(sel).hrev = Date.now(); touch(); card(); break;
        case "delsys": m.systems = m.systems.filter(s => s.id !== sel); sel = null; touch(); refresh(); break;
        case "color": sysOf(sel).color = b.dataset.c; touch(); refresh(); break;
        case "pcolorreset": plOf(sel).color = ""; touch(); refresh(); break;
        case "delimg": plOf(sel).img = ""; touch(); card(); break;
        case "save": { const r = await ctx.save(m); data.map = r.map; settle(); if (hist) hist = await ctx.history(); tools(); refresh(); ctx.toast("Карта сохранена"); break; }
      }
    } catch (err) { ctx.toast(err.message || "Ошибка", 1); }
  });
  root.addEventListener("input", e => {
    const t = e.target, p = sel && plOf(sel), s = sel && sysOf(sel);
    if (t.dataset.mf && p) {
      if (t.dataset.mf === "from" || t.dataset.mf === "to") { p[t.dataset.mf] = t.value; if (p.from && p.from === p.to) p[t.dataset.mf === "from" ? "to" : "from"] = ""; if (route(p)) pinShip(p); }
      else p[t.dataset.mf] = t.value;
      if (p.kind === "ship") { p.inv ||= []; p.t ||= 0; p.from ||= ""; p.to ||= ""; }
      touch(); draw(); if (t.tagName === "SELECT") card();
    }
    else if (t.dataset.mt && p) { p.t = +t.value / 100; pinShip(p); const l = root.querySelector("#mtpct"); if (l) l.textContent = t.value + "%"; touch(); draw(); }
    else if (t.dataset.ii && p) { p.inv[+t.dataset.ii][t.dataset.if] = t.value; p.hrev = Date.now(); touch(); if (t.tagName === "SELECT") card(); }
    else if (t.dataset.color || t.dataset.hex) {
      const key = t.dataset.color || t.dataset.hex, obj = key === "sys" ? s : p; if (!obj) return;
      let v = t.value.trim(); if (t.dataset.hex && v && v[0] !== "#") v = "#" + v;
      if (!M.hexOk(v)) { t.classList.toggle("bad", !!t.dataset.hex); return; }
      t.classList.remove("bad"); obj.color = v.toLowerCase();
      // держим палитру и HEX-поле в согласии
      const twin = root.querySelector(t.dataset.color ? `[data-hex="${key}"]` : `[data-color="${key}"]`); if (twin && twin !== document.activeElement) twin.value = obj.color;
      touch(); draw();
    }
    else if (t.dataset.sf && s) { s[t.dataset.sf] = t.dataset.sf === "r" ? +t.value : t.value; touch(); draw(); }
    else if (t.dataset.mb) { data.map.border.r = +t.value; touch(); draw(); }
    else if (t.dataset.sid && s) {
      const v = t.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4); t.value = v;
      if (v.length >= 2 && !sysOf(v)) { for (const q of data.map.planets) if (q.sys === s.id) q.sys = v; s.id = v; sel = v; touch(); draw(); }
    }
    else if (t.dataset.mlink && p) { if (t.value) { data.map.links.push({ a: p.id, b: t.value }); touch(); refresh(); } }
    else if (t.dataset.mwho && p) { if (t.checked) data.map.at[t.dataset.mwho] = p.id; else delete data.map.at[t.dataset.mwho]; touch(); draw(); }
  });
  root.addEventListener("change", e => {
    const t = e.target; if (!t.dataset.mimg && !t.dataset.ip) return;
    const file = t.files[0], p = plOf(sel); if (!file || !p) return;
    t.value = ""; // ту же картинку можно выбрать снова
    const im = new Image(), u = URL.createObjectURL(file), i = t.dataset.ip;
    im.onload = async () => {
      URL.revokeObjectURL(u);
      if (i != null) { const pic = await cropDlg(im, 240, 240, "Фото предмета", true); if (pic && p.inv?.[+i]) { p.inv[+i].p = pic; p.hrev = Date.now(); touch(); card(); } return; }
      const pic = await cropDlg(im, 480, 300); if (pic) { p.img = pic; touch(); card(); }
    };
    im.onerror = () => ctx.toast("Не удалось открыть картинку", 1);
    im.src = u;
  });

  /* ---------- запуск ---------- */
  (async () => {
    try { data = await ctx.load(); } catch (err) { root.innerHTML = `<div class="panel">Не удалось загрузить карту: ${esc(err.message)}</div>`; return; }
    data.people ||= {};
    settle(); fit(); tools(); refresh();
  })();
  // Изменения мастера доходят до игроков сами: каждые 10 секунд открытая карта спрашивает сервер,
  // не появилась ли новая версия, и скачивает её только если появилась.
  // (Пока карту правят, она не перезагружается, чтобы не стереть несохранённое.)
  // Без мыши и клавиатуры 10 минут — карта перестаёт спрашивать сервер (бережём лимит чтений KV).
  let lastAct = Date.now();
  for (const ev of ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"]) addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true });
  const timer = setInterval(async () => {
    if (!data || edit || dirty || holdEdit || document.hidden || Date.now() - lastAct > 600000) return;
    try {
      const fresh = await ctx.load(data.map.rev);
      if (fresh.same) return;
      fresh.people ||= {}; data = fresh; settle();
      if (sel && !plOf(sel) && !sysOf(sel)) sel = null;
      tools(); refresh();
    } catch {}
  }, 10000);
  return { destroy() { ro.disconnect(); clearInterval(timer); }, dirty: () => dirty };
}
