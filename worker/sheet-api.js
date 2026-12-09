// Серверная часть чарника. Её вызывает worker/index.js для адресов /seek_and_destroy/sheet/api/...
//
// Вход — по логину и паролю. Игроков создаёт мастер в своей панели.
// Мастер входит под логином TheRedGuyLmao (регистр не важен) с паролем из секрета GM_PASSWORD (задаётся в панели Cloudflare).
// Пароли игроков хранятся только как хэш (PBKDF2), сам пароль сервер не помнит.
//
// Хранилище KV (привязка SHEETS):
//   u:<логин>  учётная запись игрока { salt, hash, v }  (v растёт при смене пароля — старые входы сгорают)
//   s:<логин>  лист персонажа
//   f:<логин>  счётчик неудачных попыток входа (живёт 15 минут)
import { normalize, playerUpdate, playerReopen, playerReset, adminUpdate, forPlayer, summary, blank, makeRoll, rollView, ROLL_KEEP, setConfig, getConfig, normalizeConfig, configErrors } from "../seek_and_destroy/sheet/rules.js";
import { normalizeMap, seedMap, setHold } from "../seek_and_destroy/map/maprules.js";

export const GM = "theredguylmao";      // логин мастера (всегда в нижнем регистре)
export const GM_NAME = "TheRedGuyLmao";  // как имя мастера показывается на странице
const COOKIE = "iab";
const COOKIE_PATH = "/seek_and_destroy/sheet/";
const DAYS = 30;          // сколько дней держится вход
const MAX_FAILS = 10;     // после стольких неверных паролей логин блокируется на 15 минут

const J = (d, status = 200, headers = {}) => new Response(JSON.stringify(d), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
});
const ERR = (msg, status = 400) => J({ error: msg }, status);

const te = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = s => { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };

// Логин: 2–32 символа, буквы (любой алфавит), цифры, точка, дефис, подчёркивание. Регистр не важен.
export const cleanLogin = v => String(v ?? "").trim().toLowerCase();
const loginOk = l => /^[\p{L}\p{N}._-]{2,32}$/u.test(l);
const passOk = p => typeof p === "string" && p.length >= 4 && p.length <= 200;

async function pbkdf2(pass, salt) {
  const key = await crypto.subtle.importKey("raw", te.encode(pass), "PBKDF2", false, ["deriveBits"]);
  return b64u(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 }, key, 256));
}
async function sha(s) { return b64u(await crypto.subtle.digest("SHA-256", te.encode(s))); }
// Сравнение без утечки по времени: сравниваем хэши, а не сами строки.
async function same(a, b) {
  const [x, y] = await Promise.all([sha("cmp:" + a), sha("cmp:" + b)]);
  let d = 0; for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0;
}

// Ключ подписи входа выводится из пароля мастера: сменил GM_PASSWORD — все входы сгорели.
async function signKey(env) {
  const raw = await crypto.subtle.digest("SHA-256", te.encode("iab-session:" + env.GM_PASSWORD));
  return crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
async function makeToken(env, u, v) {
  const body = b64u(te.encode(JSON.stringify({ u, v, exp: Math.floor(Date.now() / 1000) + DAYS * 86400 })));
  const sig = b64u(await crypto.subtle.sign("HMAC", await signKey(env), te.encode(body)));
  return body + "." + sig;
}
async function readToken(env, tok) {
  try {
    const [body, sig] = String(tok).split(".");
    if (!body || !sig) return null;
    if (!await crypto.subtle.verify("HMAC", await signKey(env), unb64u(sig), te.encode(body))) return null;
    const p = JSON.parse(new TextDecoder().decode(unb64u(body)));
    return p.exp > Date.now() / 1000 ? p : null;
  } catch { return null; }
}
const cookieOf = request => (request.headers.get("cookie") || "").split(/;\s*/).find(c => c.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1);
const setCookie = (val, maxAge) => `${COOKIE}=${val}; Path=${COOKIE_PATH}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;

const userKey = l => "u:" + l, sheetKey = l => "s:" + l, failKey = l => "f:" + l;
const getUser = (env, l) => env.SHEETS.get(userKey(l), "json");
const read = async (env, l) => { const v = await env.SHEETS.get(sheetKey(l), "json"); return v ? normalize(v) : null; };
// Каждая запись листа получает новую версию rev. Сохранение со старой версией (лист успели поменять
// мастер или сам игрок в другой вкладке) не принимается: 409 и свежий лист — страница подтянет его сама.
const write = (env, l, s) => { s.rev = Math.max(Date.now(), (s.rev || 0) + 1); return env.SHEETS.put(sheetKey(l), JSON.stringify(s)); };
const stale = (old, inc) => old && inc && typeof inc === "object" && (Number(inc.rev) || 0) !== old.rev;
async function hashUser(pass, v) { const salt = crypto.getRandomValues(new Uint8Array(16)); return { salt: b64u(salt), hash: await pbkdf2(pass, salt), v }; }
const gmVersion = env => sha("gm:" + env.GM_PASSWORD);

// Кто сейчас вошёл: { login, admin } или null.
async function whoIs(request, env) {
  if (env.DEV_LOGIN) { const l = cleanLogin(env.DEV_LOGIN); return { login: l, admin: l === GM, name: l === GM ? GM_NAME : l }; } // только для локальной проверки!
  const p = await readToken(env, cookieOf(request));
  if (!p) return null;
  if (p.u === GM) return p.v === await gmVersion(env) ? { login: GM, admin: true, name: GM_NAME } : null;
  const u = await getUser(env, p.u);
  return u && u.v === p.v ? { login: p.u, admin: false, name: p.u } : null;
}

async function login(env, body) {
  const l = cleanLogin(body?.login), pass = String(body?.password ?? "");
  if (!l || !pass) return ERR("Введите логин и пароль");
  const fails = Number(await env.SHEETS.get(failKey(l))) || 0;
  if (fails >= MAX_FAILS) return ERR("Слишком много неверных попыток. Подождите 15 минут.", 429);
  let v = null, known = true;
  if (l === GM) { if (await same(pass, env.GM_PASSWORD)) v = await gmVersion(env); }
  else {
    const u = await getUser(env, l);
    if (u && await same(await pbkdf2(pass, unb64u(u.salt)), u.hash)) v = u.v;
    // Нет такого логина: считаем хэш впустую (чтобы по времени ответа нельзя было угадать логин)
    // и НЕ пишем счётчик в KV — иначе перебором выдуманных логинов можно сжечь лимит записей за сутки.
    if (!u) { known = false; await pbkdf2(pass, new Uint8Array(16)); }
  }
  if (v === null && !known) return ERR("Неверный логин или пароль", 401);
  if (v === null) {
    await env.SHEETS.put(failKey(l), String(fails + 1), { expirationTtl: 900 });
    return ERR("Неверный логин или пароль", 401);
  }
  if (fails) await env.SHEETS.delete(failKey(l));
  return J({ login: l, admin: l === GM, name: l === GM ? GM_NAME : l }, 200, { "set-cookie": setCookie(await makeToken(env, l, v), DAYS * 86400) });
}

// path — часть адреса после /api/, например "me" или "admin/sheets".
export async function handleApi(request, env, path) {
  if (!env.SHEETS) return ERR("Не подключено хранилище SHEETS (KV)", 500);
  if (!env.GM_PASSWORD && !env.DEV_LOGIN) return ERR("Не задан пароль мастера GM_PASSWORD", 500);
  const m = request.method;
  const url = new URL(request.url);
  const body = async () => { try { return await request.json(); } catch { return null; } };

  try {
    if (path === "login" && m === "POST") return login(env, await body());
    // Сводки ИАБ читают все, даже без входа (страница /seek_and_destroy/news/). Ключ news — список, новые сверху.
    if (path === "news" && m === "GET") return J((await env.SHEETS.get("news", "json")) || []);
    if (path === "logout" && m === "POST") return J({ ok: true }, 200, { "set-cookie": setCookie("", 0) });

    const me = await whoIs(request, env);
    if (!me) return ERR("Нужно войти", 401);

    if (path === "me" && m === "GET") return J(me);

    // Настройки мастера (планеты, коды типов, магазин) — ключ cfg. Читаем только там, где нужны правила,
    // чтобы частые опросы (кубик, карта) не тратили лишние чтения KV.
    // Версия листа — для живого обновления (раз в ~30 с, без настроек и без записи).
    if (path === "sheet/rev" && m === "GET") { if (me.admin) return ERR("У мастера нет своего листа", 403); return J({ rev: (await read(env, me.login))?.rev || 0 }); }
    if (path === "admin/rev" && m === "GET") { if (!me.admin) return ERR("Только для мастера", 403); return J({ rev: (await read(env, cleanLogin(url.searchParams.get("u"))))?.rev || 0 }); }
    if (path === "config" || path === "sheet" || path.startsWith("sheet/") || path.startsWith("admin/") || (path === "rolls" && m === "POST"))
      setConfig(await env.SHEETS.get("cfg", "json"));
    if (path === "config") {
      if (m === "GET") return J(getConfig());
      if (m === "PUT") {
        if (!me.admin) return ERR("Только для мастера", 403);
        const c = normalizeConfig(await body()), errs = configErrors(c);
        if (errs.length) return ERR(errs.slice(0, 3).join("; "));
        // Прошлая версия — в cfg@prev, чтобы можно было вернуть. Итого 2 записи KV на сохранение.
        const prev = await env.SHEETS.get("cfg");
        if (prev) await env.SHEETS.put("cfg@prev", prev);
        await env.SHEETS.put("cfg", JSON.stringify(c));
        return J(setConfig(c));
      }
    }
    if (path === "config/prev" && m === "GET") {
      if (!me.admin) return ERR("Только для мастера", 403);
      const v = await env.SHEETS.get("cfg@prev", "json");
      return v ? J(normalizeConfig(v)) : ERR("Прошлого сохранения нет", 404);
    }

    if (path === "sheet") {
      if (me.admin) return ERR("У мастера нет своего листа", 403);
      if (m === "GET") return J(forPlayer((await read(env, me.login)) || blank()));
      if (m === "PUT") {
        const old = await read(env, me.login), inc = await body();
        if (stale(old, inc)) return J({ error: "Лист успел измениться — загружена свежая версия", sheet: forPlayer(old) }, 409);
        const next = playerUpdate(old, inc);
        // Бесплатный KV даёт 1000 записей в сутки — не пишем, если ничего не поменялось.
        if (!old || JSON.stringify(next) !== JSON.stringify(old)) await write(env, me.login, next);
        return J(forPlayer(next));
      }
    }

    // Броски кубика. Кубик бросает сервер — подделать результат нельзя. Ключ rolls — 100 последних, новые сверху.
    // Один бросок — одна запись в KV. Каждый получает только то, что ему положено видеть (rollView).
    if (path === "rolls") {
      const view = list => list.map(r => rollView(r, me.login, me.admin));
      if (m === "GET") return J(view((await env.SHEETS.get("rolls", "json")) || []));
      if (m === "POST") {
        const b = (await body()) || {};
        // Мастер может бросить от имени игрока: b.as — логин, бонус навыка берётся из его листа.
        const s = me.admin ? (b.as ? await read(env, cleanLogin(b.as)) : null) : await read(env, me.login);
        if (me.admin && b.as && !s) return ERR("Нет такого игрока", 404);
        const r = makeRoll(s, b, me);
        const list = (await env.SHEETS.get("rolls", "json")) || [];
        list.unshift(r); list.splice(ROLL_KEEP);
        await env.SHEETS.put("rolls", JSON.stringify(list));
        return J(view(list));
      }
      if (m === "DELETE") {
        if (!me.admin) return ERR("Только для мастера", 403);
        await env.SHEETS.put("rolls", "[]");
        return J([]);
      }
    }

    // Сводки пишет и удаляет только мастер. Одна публикация — одна запись в KV.
    if (path === "news" && (m === "POST" || m === "DELETE")) {
      if (!me.admin) return ERR("Только для мастера", 403);
      const list = (await env.SHEETS.get("news", "json")) || [];
      if (m === "POST") {
        const text = String((await body())?.text ?? "").trim().slice(0, 500);
        if (!text) return ERR("Пустая сводка");
        list.unshift({ id: "n" + Date.now().toString(36), n: (list[0]?.n || 0) + 1, text });
        list.splice(200); // храним 200 последних
      } else {
        const id = url.searchParams.get("id"), i = list.findIndex(x => x.id === id);
        if (i < 0) return ERR("Нет такой сводки", 404);
        list.splice(i, 1);
      }
      await env.SHEETS.put("news", JSON.stringify(list));
      return J(list);
    }

    // Карта СверхВселенной: смотрят все, кто вошёл; правит мастер. Хранится одним ключом map.
    // map.rev — номер сохранённой версии. Ключ mapv хранит его отдельно, чтобы открытые карты
    // каждые 10 секунд дёшево спрашивали «не поменялось ли» (одно чтение вместо всей карты).
    // История: map@<rev> — сами версии, mapidx — список последних 20.
    if (path === "map/history" && m === "GET") {
      if (!me.admin) return ERR("Только для мастера", 403);
      return J((await env.SHEETS.get("mapidx", "json")) || []);
    }
    // Трюм корабля: игрок, который на борту, меняет вещи сам. 2 записи KV, в историю карты не попадает.
    if (path === "map/hold" && m === "PUT") {
      let next;
      try { next = setHold((await env.SHEETS.get("map", "json")) || seedMap(), String(url.searchParams.get("id") || ""), (await body())?.inv, me.login, me.admin); }
      catch (e) { return ERR(e.message, 403); }
      next.rev = String(Date.now());
      await env.SHEETS.put("map", JSON.stringify(next));
      await env.SHEETS.put("mapv", next.rev);
      return J({ map: next });
    }
    if (path === "map/version" && m === "GET") {
      if (!me.admin) return ERR("Только для мастера", 403);
      const v = await env.SHEETS.get("map@" + String(url.searchParams.get("rev") || ""), "json");
      return v ? J({ map: normalizeMap(v) }) : ERR("Такой версии нет", 404);
    }
    if (path === "map") {
      if (m === "GET") {
        const since = url.searchParams.get("since");
        if (since && since === await env.SHEETS.get("mapv")) return J({ same: true });
        const raw = await env.SHEETS.get("map", "json"), map = raw ? normalizeMap(raw) : seedMap();
        // Кто где стоит: имя и портрет игрока для иконки на планете.
        const people = {};
        for (const login of Object.keys(map.at)) {
          if (!await getUser(env, login)) { delete map.at[login]; continue; }
          const sh = await read(env, login);
          people[login] = { name: sh?.name || login, photo: sh?.photo || "" };
        }
        // Мастеру — ещё список всех игроков, чтобы расставлять их по планетам.
        let roster;
        if (me.admin) {
          roster = []; let cursor;
          do {
            const page = await env.SHEETS.list({ prefix: "u:", cursor });
            for (const k of page.keys) { const l = k.name.slice(2); if (await getUser(env, l)) roster.push({ login: l, name: (await read(env, l))?.name || "" }); }
            cursor = page.list_complete ? null : page.cursor;
          } while (cursor);
        }
        return J({ map, people, roster, me: me.login });
      }
      if (m === "PUT") {
        if (!me.admin) return ERR("Только для мастера", 403);
        const next = normalizeMap(await body()), cur = normalizeMap((await env.SHEETS.get("map", "json")) || seedMap());
        // Трюм, который экипаж поменял уже после того, как мастер открыл карту, не затираем.
        for (const p of next.planets) {
          const q = p.kind === "ship" && cur.planets.find(x => x.id === p.id);
          if (q && q.hrev > p.hrev) { p.inv = q.inv; p.hrev = q.hrev; }
        }
        next.rev = String(Date.now());
        const json = JSON.stringify(next);
        await env.SHEETS.put("map", json);
        await env.SHEETS.put("mapv", next.rev);
        await env.SHEETS.put("map@" + next.rev, json);
        const idx = (await env.SHEETS.get("mapidx", "json")) || [];
        idx.unshift({ rev: next.rev, t: Date.now(), n: next.planets.length, s: next.systems.length });
        for (const old of idx.splice(20)) await env.SHEETS.delete("map@" + old.rev); // храним 20 последних
        await env.SHEETS.put("mapidx", JSON.stringify(idx));
        return J({ map: next });
      }
    }

    // Игрок сам: «Изменить персонажа» и «Начать заново».
    if ((path === "sheet/reopen" || path === "sheet/reset") && m === "POST") {
      if (me.admin) return ERR("У мастера нет своего листа", 403);
      const old = await read(env, me.login);
      const next = path === "sheet/reopen" ? playerReopen(old) : playerReset(old);
      await write(env, me.login, next);
      return J(forPlayer(next));
    }

    if (path.startsWith("admin/")) {
      if (!me.admin) return ERR("Только для мастера", 403);
      const who = cleanLogin(url.searchParams.get("u"));

      // Все игроки — и те, кто ещё не заходил.
      if (path === "admin/sheets" && m === "GET") {
        const out = [];
        let cursor;
        do {
          const page = await env.SHEETS.list({ prefix: "u:", cursor });
          for (const k of page.keys) {
            // Список ключей в KV обновляется с задержкой до минуты: только что удалённый игрок
            // ещё может в нём быть. Поэтому проверяем саму запись — она обновляется сразу.
            const l = k.name.slice(2);
            if (!await getUser(env, l)) continue;
            const s = await read(env, l);
            out.push({ ...summary(l, s || blank()), fresh: !s });
          }
          cursor = page.list_complete ? null : page.cursor;
        } while (cursor);
        return J(out);
      }

      if (path === "admin/users") {
        if (m === "POST") {
          const b = await body(), l = cleanLogin(b?.login);
          if (!loginOk(l)) return ERR("Логин: 2–32 символа — буквы, цифры, точка, дефис или _");
          if (l === GM) return ERR("Этот логин занят мастером");
          if (!passOk(b?.password)) return ERR("Пароль: минимум 4 символа");
          if (await getUser(env, l)) return ERR("Такой игрок уже есть", 409);
          await env.SHEETS.put(userKey(l), JSON.stringify(await hashUser(b.password, 1)));
          return J({ login: l });
        }
        if (m === "PUT") {
          const b = await body(), u = who && await getUser(env, who);
          if (!u) return ERR("Нет такого игрока", 404);
          if (!passOk(b?.password)) return ERR("Пароль: минимум 4 символа");
          await env.SHEETS.put(userKey(who), JSON.stringify(await hashUser(b.password, (u.v || 1) + 1)));
          return J({ ok: true });
        }
      }

      if (path === "admin/sheet") {
        if (!who) return ERR("Не указан игрок");
        if (m === "GET") { if (!await getUser(env, who)) return ERR("Нет такого игрока", 404); return J((await read(env, who)) || blank()); }
        if (m === "PUT") {
          const old = await read(env, who), inc = await body();
          if (stale(old, inc)) return J({ error: "Игрок успел изменить лист — загружена свежая версия", sheet: old }, 409);
          const s = adminUpdate(old, inc);
          if (!old || JSON.stringify(s) !== JSON.stringify(old)) await write(env, who, s);
          return J(s);
        }
        if (m === "DELETE") {
          await Promise.all([env.SHEETS.delete(sheetKey(who)), env.SHEETS.delete(userKey(who)), env.SHEETS.delete(failKey(who))]);
          return J({ ok: true });
        }
      }
    }
    return ERR("Нет такого адреса", 404);
  } catch (e) {
    return ERR(e.message || "Ошибка");
  }
}
