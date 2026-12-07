// Правила чарника. Этот файл используют и страница, и сервер,
// поэтому игрок не сможет обойти правила, подправив страницу.

export const POOL = 8;   // очков на распределение при создании
export const MIN = 1;    // стартовое значение каждой характеристики
export const MAX = 6;    // максимум при создании
// Время кампании. Возраст = YEAR − год рождения (3033 → 18 лет).
export const YEAR = 3051;
export const DOB_MAX = 3033;   // самый поздний год рождения
export const YEAR_NOTE = "Действия происходят в 3051 году. Минимальный год 3033 (18 лет).";
export const MAX_LVL = 20; // максимальный уровень; каждый новый уровень даёт 1 очко навыков

// [код, название, система, описание для игроков]
// [код, название, система, описание, население]. Система пустая — показывается только код.
export const PLANETS = [
  ["AJ-01-0001", "Плекс", "Аббра-Джонс",
    "Столица развития технологий. Столица развития общества. Планета, что объединяет всё и вся. Футуризм в своём наиболее вероятном проявлении. Солнечное сплетение СверхВселенной.",
    "ВСЕ."],
  ["AU-55-0334", "Пенелид", "Аврора",
    "«Вторая» столица СверхВселенной для маг-ориентированных граждан. Замки, дворцы, улицы с каменной плиткой.",
    "В основном — зверолюди."],
  ["DE-23-0051", "Элизиум", "Делириум",
    "Тихая меланхоличная планета, построенная в стиле модернизма. Небо здесь на удивление прекрасно. Грусть красной нитью проходит по всей территории, но люди, по-видимому, не сдаются.",
    "В основном люди."],
  ["SI-23-0512", "Ротфронт", "",
    "Ледяная планета. Работа на износ, рабские условия, и выбраться отсюда удаётся немногим. Панельные дома, вечный снег. Снаружи долго не выжить. Густой снег не позволяет видеть время суток.",
    "Реплики-наблюдатели и преступники. Есть малоимущие семьи, но они там мало выживают, и их чаще всего мешают с грязью."],
  ["GR-12-2001", "Пфир-Гаас", "Гобор",
    "Дикая планета: джунгли, поля, саванны и пустыни, между ними — деревенские поселения.",
    "Неандертальцы. Особенно выделяющихся индивидов забирают на Плекс или Пенелид."],
  ["ZR-55-0414", "Альмадэр", "",
    "Планета, населённая множеством рас. Процветающая и наполненная магией. Несмотря на преобладание магии, на ней активно развивается стимпанк.",
    "ВСЕ."],
  ["VG-21-2077", "Наттстад", "Вергиллия",
    "Планета мечты. Здесь рождаются и умирают легенды.",
    "В основном люди и самые простые из зверолюдей."],
  ["AU-69-0420", "Фория", "Аврора",
    "Пляжи, курорты, моря и океаны. Свежие морепродукты и отличная погода. Идеальный выбор для отпуска.",
    ""],
  ["XX-00-0000", "Другая", "",
    "Своя планета. Опиши её сам: мастер решит, как она впишется в мир.", ""],
];
// Коды планет, которые поменялись: старые листы переводятся на новые сами.
const PLANET_RENAMED = { "AU-03-5534": "AU-55-0334", "DE-08-0051": "DE-23-0051", "VG-23-0512": "SI-23-0512", "GR-00-2001": "GR-12-2001" };
export const OTHER = "XX-00-0000";
// Подсказка для игрока, который придумывает свою планету.
export const OTHER_NOTE = "Любая планета, которую ты придумаешь, находится в пределах СверхВселенной — не на Фронтире.";

// Вера пассивная: +1 к одной характеристике.
export const FAITHS = [
  { id: "none",  name: "Без веры", perk: "Трезвый взгляд",    attr: "int", text: "Ни богов, ни чудес — только голова на плечах." },
  { id: "varos", name: "Варос",    perk: "Благодать",         attr: "psy", text: "Бог чистоты и духовности. Магия и сила духа." },
  { id: "giros", name: "Гирос",    perk: "Дух прогресса",     attr: "phy", text: "Бог прогресса и технологий. Металл, мощь, выносливость." },
  { id: "epos",  name: "Эпос",     perk: "Путеводная память", attr: "mot", text: "Бог памяти и истории. Время, путь, точность движений." },
];

export const ATTRS = [
  { id: "int", name: "Интеллект",  short: "ИНТ", text: "логика, знания, медицина",
    // [id, название, описание, кому подходит]
    skills: [["logic", "Логика", "Рассуждай, складывай факты в выводы. Твой мир — большой паззл.",
              "Подходит для тех, кто хочет разобрать вопрос с логической точки зрения."],
             ["an", "Анализ", "Разбирай пошагово, как что-то устроено и что здесь произошло.",
              "Подходит тем, кто любит разбирать и собирать обратно, детективам."],
             ["med", "Медицина", "Лечи союзников и вреди врагам. Ты знаешь, где сонная артерия.",
              "Подходит филантропам, психопатам, тем, кто не хочет бросать в беде."],
             ["enc", "Энциклопедия", "Знания об истории, мирах, расах, о чём угодно — полезном и не очень.",
              "Подходит заучкам, библиотекарям, тем, кто хочет вывернуть факт в свою пользу."]] },
  { id: "psy", name: "Психика",    short: "ПСИ", text: "воля, магия, влияние на людей",
    skills: [["auth", "Авторитет", "Подавляй и властвуй. Заяви о себе. Смешай оппонента с грязью.",
              "Подходит большим шишкам, полицейским, тем, кому уважение дороже жизни."],
             ["mag", "Магия", "Твори заклинания и чувствуй чужую магию.",
              "Подходит тем, кому не хватало больше огненных шаров в космосе."],
             ["will", "Сила воли", "Терпи. Ты справишься.",
              "Подходит тем, кто готов идти несмотря ни на что."],
             ["inl", "Внутренняя империя", "Интуиция и чутьё. Сны наяву.",
              "Подходит параноикам, мечтателям, охотникам за паранормальным."]] },
  { id: "phy", name: "Физиология", short: "ФИЗ", text: "сила, стойкость, тело",
    skills: [["str", "Сила", "Ломай, бей, круши. Общайся с миром с помощью кулаков.",
              "Подходит сорвиголовам, дикарям, боксёрам."],
             ["end", "Стойкость", "Крепче тело — крепче дух.",
              "Подходит спортсменам, атлетам, губкам для урона."],
             ["pain", "Болевой порог", "Разве это боль? Придумайте что-нибудь пожёстче.",
              "Подходит непобедимым бойцам, тем, кто всё никак не сдохнет, мазохистам."],
             ["elc", "Электрохимия", "Отправляйся на планету тусовок. Ты любишь наркотики, и это взаимно.",
              "Подходит тем, кто ищет кайфа. В любом проявлении."]] },
  { id: "mot", name: "Моторика",   short: "МОТ", text: "ловкость, восприятие, реакция",
    skills: [["per", "Восприятие", "Используй все 5 чувств. Смотри, слушай, нюхай, трогай и пробуй.",
              "Подходит искателям сокровищ и любителям полазить туда, куда не стоит."],
             ["hand", "Ловкость рук", "Взлом, чёткие движения, тонкая работа, карманные кражи.",
              "Подходит ворам и изобретателям."],
             ["sth", "Скрытность", "Пропадай из виду, смешивайся с толпой. Тебя здесь никогда не было.",
              "Подходит космическим ниндзя, шпионам, тем, кто в открытую будет слаб."],
             ["equi", "Эквилибристика", "Проворность и изгибчивость. Если акробатика, то грациозно.",
              "Подходит гимнастам, худышкам, тем, кто может замедлять время."]] },
];

export const SKILLS = ATTRS.flatMap(a => a.skills.map(([id, name, text, fit]) => ({ id, name, text, fit, attr: a.id })));

// Классы. mods — постоянные прибавки к навыкам (id навыка: число),
// wpn/inv — что выдаётся при регистрации, cr — прибавка к стартовым кредитам.
// imp/spl — сколько имплантов/заклинаний на выбор игрок может бесплатно попросить у мастера,
// any — сколько штук «заклинание ИЛИ имплант» (на выбор игрока). Больше — покупать за кредиты. Добавляет мастер.
// Значки-заглушки для вещей без фото и арта. Подбираются по названию (первое совпадение в тексте),
// оружие — всегда пистолет, импланты — микросхема, заклинания — искра. Вручную можно выбрать любой.
export const ICONS = [
  ["wpn",  "Оружие",     ["обрез", "пистолет", "револьвер", "винтовк", "ружь", "дробовик", "нож", "клинок", "меч", "топор", "лук", "арбалет", "рогатк", "smg", "автомат", "кастет", "дубин"]],
  ["dev",  "Устройство", ["кпк", "телефон", "радио", "анализатор", "планшет", "сканер", "компьютер", "терминал", "прицел", "бинокль", "труба", "камер", "чип", "диск", "щепк"]],
  ["tool", "Инструмент", ["инструмент", "отвёрт", "отверт", "паяльник", "ключ", "лом", "отмычк", "материал", "верёвк", "веревк", "фонар"]],
  ["food", "Еда и питьё", ["фляг", "бутыл", "самогон", "зелье", "вода", "пиво", "вино", "паёк", "паек", "еда", "консерв", "хлеб", "мясо", "напит"]],
  ["ammo", "Патроны",    ["патрон", "магазин", "стрел", "шар", "заряд", "обойм", "гильз", "картечь", "дробь"]],
  ["wear", "Одежда",     ["шляп", "шлем", "куртк", "плащ", "броня", "бронежилет", "одежд", "костюм", "ботинк", "сапог", "перчатк", "маск", "очки", "капюшон"]],
  ["cons", "Расходник",  ["стимулятор", "шприц", "морфин", "аптечк", "первой помощи", "медикамент", "таблет", "бинт", "инъекц", "антидот"]],
  ["chip", "Имплант",    []],
  ["spell", "Заклинание", []],
  ["dot",  "Прочее",     []],
];
export const ICON_IDS = ICONS.map(i => i[0]);
export function iconOf(x, list) {
  if (x?.t) return x.t;
  if (list === "wpn") return "wpn";
  if (list === "imp") return "chip";
  if (list === "spl") return "spell";
  const n = String(x?.n || "").toLowerCase();
  let best = "dot", at = Infinity;
  for (const [id, , words] of ICONS) for (const w of words) { const i = n.indexOf(w); if (i >= 0 && i < at) { at = i; best = id; } }
  return best;
}

// Валюты. rate — сколько единиц валюты дают за 1 кредит (у монет — в медных).
// 1 ¤ = 0,5 ✤ = 20 медных = 10 €$. В Альмадэре (монеты) 25 медных = 1 серебряная, 25 серебряных = 1 золотая.
export const CURRENCIES = [
  { id: "cr", name: "Кредиты", sign: "¤", where: "общая", rate: 1 },
  { id: "rl", name: "Реалы", sign: "✤", where: "Элизиум", rate: 0.5 },
  { id: "mn", name: "Монеты", sign: "✾", where: "Альмадэр", rate: 20 },
  { id: "eu", name: "Евродоллары", sign: "€$", where: "Наттстад", rate: 10 },
];
export const COINS = [["au", "золотые", "зол.", 625], ["ag", "серебряные", "сер.", 25], ["cu", "медные", "мед.", 1]];
export const curOf = id => CURRENCIES.find(c => c.id === id);
// Монеты кошелька — всё в медных.
export const copper = m => COINS.reduce((a, [k, , , v]) => a + (m?.[k] || 0) * v, 0);
// Медные → «2 зол. 3 сер. 10 мед.» (дробные медные отбрасываются).
export function coinsText(cu) {
  let left = Math.floor(Math.abs(cu)); const out = [];
  for (const [, , short, v] of COINS) { const n = Math.floor(left / v); left -= n * v; if (n) out.push(`${n} ${short}`); }
  return (cu < 0 ? "−" : "") + (out.join(" ") || "0 мед.");
}
// Медные → золотые, серебряные и медные (размен по-крупному).
export function splitCoins(cu) {
  cu = Math.max(0, Math.floor(cu)); const au = Math.floor(cu / 625); cu -= au * 625; const ag = Math.floor(cu / 25);
  return { au, ag, cu: cu - ag * 25 };
}
// Сумма в кредитах: id валюты и количество (у монет — медные).
export const toCredits = (id, n) => n / (curOf(id)?.rate || 1);
export const fromCredits = (id, cr) => cr * (curOf(id)?.rate || 1);
// Весь кошелёк в кредитах.
export const walletCredits = s => s.cr + Object.entries(s.wal || {}).reduce((a, [id, v]) => a + toCredits(id, id === "mn" ? copper(v) : v), 0);

// Значки-заглушки (простые линии 24×24, цвет берут от текста). Общие для чарника и карты.
export const ICON_SVG = {
  wpn: '<path d="M3 8h15l1-2h2v5h-6l-2 2v2h-3l-1 4H6l1.5-6H3z"/><path d="M10 13h3"/>',
  dev: '<rect x="6" y="2.5" width="12" height="19" rx="2"/><rect x="8.5" y="5.5" width="7" height="10" rx="1"/><path d="M11 18.5h2"/>',
  tool: '<path d="M14.5 6.5a4 4 0 0 0-5.6 4.9L3 17.3 6.7 21l5.9-5.9a4 4 0 0 0 4.9-5.6l-2.6 2.6-2.4-2.4z"/>',
  food: '<path d="M10 2h4v4l2 3v11.5a1.5 1.5 0 0 1-1.5 1.5h-5A1.5 1.5 0 0 1 8 20.5V9l2-3z"/><path d="M8 13h8"/>',
  ammo: '<path d="M8 3h8l-1.5 18h-5z"/><path d="M9 8h6M9.4 12h5.2M9.8 16h4.4"/>',
  wear: '<path d="M8.5 3 3 6l2 4.5 2.5-1.2V21h9V9.3l2.5 1.2L21 6l-5.5-3c-.6 1.6-1.9 2.6-3.5 2.6S9.1 4.6 8.5 3z"/>',
  cons: '<path d="M17 3l4 4M19 5l-8.5 8.5M14 6l4 4M6.5 13.5l4 4L7 21H3v-4z"/><path d="M9 11l2 2"/>',
  chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  spell: '<path d="M12 2.5l2.2 6.3 6.3 2.2-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-2.2z"/><path d="M19 17l.8 2.2L22 20l-2.2.8L19 23l-.8-2.2L16 20l2.2-.8z"/>',
  dot: '<circle cx="12" cy="12" r="3.2" fill="currentColor"/>',
};
export const icoName = id => ICONS.find(i => i[0] === id)?.[1] || "";
export const icoSvg = id => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON_SVG[id] || ICON_SVG.dot}</svg>`;

// Арты стартовых вещей (картинки в sheet/img/gear/, 400×200). Показываются у вещи с таким названием,
// если ей не поставили своё фото, — в том числе у уже созданных персонажей.
export const GEAR_ART = {
  "Пистолет Hugger-45": "img/gear/hugger-45.png",
  "SMG «Сатарога»": "img/gear/sataroga.png",
  "Пистолет Лексингтон": "img/gear/lexington.png",
};
// Картинка вещи: своё фото, иначе арт. art = true — это широкий арт (2:1), а не квадратное фото.
export const picOf = x => x?.p ? { src: x.p, art: false } : GEAR_ART[x?.n] ? { src: GEAR_ART[x.n], art: true } : null;

// Старые названия стартовых вещей классов: при повторной регистрации они меняются на нынешние.
const OLD_GEAR = {
  gun: ["Пистолет Hugger-22", "Патроны 9 мм (30 шт.)", "Длинный магазин с патронами 9 мм, 30 патр. (3 шт.)", "Пистолет Hugger-9", "Магазин с патронами 9 мм (3 шт.)"],
  det: ["Патроны .358 магнум (15 шт.)"],
};

export const CLASSES = [
  { id: "adv", name: "Авантюрист", text: "Самый скучный вариант, когда не хочется выбирать.",
    mods: { equi: 1, will: 1, auth: -1 }, wpn: [], inv: ["Телефон"], cr: 200, imp: 0, spl: 0, any: 1 },
  { id: "gun", name: "Стрелок", text: "Эксперт в оружии, глаз-алмаз, запах пороха завораживает.",
    mods: { per: 1, auth: 1, med: -1 }, wpn: [], inv: [], imp: 0, spl: 0, any: 1,
    // Набор снаряжения на выбор (packs): первый — по умолчанию для старых листов.
    packs: [
      { id: "fire", name: "Пистолет и SMG",
        wpn: [{ n: "Пистолет Hugger-45", d: "Калибр .45 ACP. Магазин: 10/10 патр." }, { n: "SMG «Сатарога»", d: "Магазин: 30/30 патр." }],
        inv: ["Магазин с патронами .45 ACP (3 шт.)", "Магазин для SMG 9 мм (3 шт.)", "Снайперский прицел (бинокль)"] },
      { id: "bow", name: "Лук и рогатка",
        wpn: [{ n: "Надёжный лук", d: "" }, { n: "Рогатка", d: "" }],
        inv: ["Карбоновые стрелы (30 шт.)", "Металлические шары (30 шт.)", "Подзорная труба"] },
    ] },
  { id: "tech", name: "Техник", text: "Золотые руки, умник, собирай крутые прибамбасы.",
    mods: { hand: 1, an: 1, end: -1 }, wpn: [], inv: ["Пояс с инструментами", "Самодельное радио", "Лёгкие материалы"], imp: 2, spl: 0 },
  { id: "mage", name: "Маг", text: "На одной волне с маной, используй фантазию в свою пользу.",
    mods: { mag: 1, will: 1, str: -1 }, wpn: [], inv: ["Большая шляпа колдуна", "Зелье лечения", "Пергамент и карандаш"], imp: 0, spl: 3 },
  { id: "det", name: "Детектив", text: "Логический склад ума, находи связь там, где другие слепы.",
    mods: { logic: 1, inl: 1, elc: 1, enc: -2 }, wpn: [{ n: "Карманный револьвер", d: "Барабан: 5/5 патр." }], inv: ["Журнал заметок", "Патроны .358 магнум (10 шт.)"], imp: 1, spl: 0 },
  { id: "bers", name: "Берсерк", text: "Да кому нужны роскошества будущего? Твоих кулаков достаточно!",
    mods: { str: 1, pain: 1, sth: -1 }, wpn: [{ n: "Кулаки", d: "Что тебе ещё нужно для счастья?" }], inv: ["Боевой стимулятор (3 шт.)"], imp: 0, spl: 0, any: 1 },
  { id: "rogue", name: "Плут", text: "Скрытность — твоё второе имя. Пропадай перед глазами у врагов. Кради, что неровно лежит.",
    mods: { sth: 1, hand: 1, pain: -1 }, wpn: [], inv: ["Воровские инструменты", "Антикварная монета", "Оценочный инструмент"], imp: 0, spl: 2 },
  { id: "medic", name: "Медик", text: "Клятва Гиппократа.",
    mods: { med: 2, elc: -1 }, wpn: [], inv: ["Набор первой помощи (5 использований)", "Медицинский анализатор", "Шприц с морфином"], imp: 0, spl: 0, any: 1 },
  { id: "chum", name: "Чумба", text: "Плоть слаба, чипуйся!",
    mods: { end: 1, equi: 1, mag: -1 }, wpn: [{ n: "Пистолет Лексингтон", d: "Магазин: 21/21 патр." }], inv: ["Магазин для Лексингтона, 21 патр. (3 шт.)"], imp: 3, spl: 0 },
];

const TEXT = ["name", "sex", "dob", "planet", "pname", "pdesc", "pcode", "race", "prof", "h", "w", "look", "photo",
  "ideals", "traits", "bonds", "flaws", "bio", "why", "notes", "gm"];
// Что игрок может менять сам после регистрации (плюс инвентарь и кредиты):
const AFTER = ["look", "photo", "ideals", "traits", "bonds", "flaws", "bio", "why", "notes"];

export const blank = () => ({
  created: false, lvl: 1,
  name: "", sex: "", dob: "", planet: "AJ-01-0001", pname: "", pdesc: "", pcode: "", race: "", prof: "", cls: "", pack: "", kit: "", h: "", w: "",
  look: "", photo: "",
  attr: { int: 1, psy: 1, phy: 1, mot: 1 }, faith: "", sig: "",
  ideals: "", traits: "", bonds: "", flaws: "", bio: "", why: "",
  rk: {}, sp: 0, cr: 500, wal: {}, xch: true, // xch — видна ли игроку кнопка «Обмен валют» (выключает мастер)
  inv: [], wpn: [], imp: [], spl: [],
  notes: "", gm: "",
});

const int = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

// Приводит любые присланные данные к правильной форме.
export function normalize(o) {
  o = o && typeof o === "object" ? o : {};
  const s = blank();
  for (const k of TEXT) s[k] = String(o[k] ?? s[k]).slice(0, k === "photo" ? 300000 : 6000);
  if (s.photo && !s.photo.startsWith("data:image/")) s.photo = "";
  if (PLANET_RENAMED[s.planet]) s.planet = PLANET_RENAMED[s.planet];
  if (!PLANETS.some(p => p[0] === s.planet)) s.planet = PLANETS[0][0];
  s.created = o.created === true;
  s.lvl = int(o.lvl, 1, MAX_LVL, 1);
  s.sp = int(o.sp, 0, 999, 0);
  s.cr = int(o.cr, -999999999, 999999999, 500);
  // Другие валюты — только те, что выдал мастер (есть ключ — валюта видна у игрока).
  const w = o.wal && typeof o.wal === "object" ? o.wal : {};
  s.xch = o.xch !== false; // игрок сам не меняет: playerUpdate берёт прежнее значение
  // Валюта, которой у игрока по нулям, пропадает (кроме кредитов).
  for (const id of ["rl", "eu"]) if (w[id] != null) { const v = int(w[id], -999999999, 999999999, 0); if (v) s.wal[id] = v; }
  if (w.mn && typeof w.mn === "object") { const m = { au: int(w.mn.au, 0, 999999999, 0), ag: int(w.mn.ag, 0, 999999999, 0), cu: int(w.mn.cu, 0, 999999999, 0) }; if (m.au || m.ag || m.cu) s.wal.mn = m; }
  for (const a of ATTRS) s.attr[a.id] = int(o.attr?.[a.id], 1, 10, 1);
  s.faith = FAITHS.some(f => f.id === o.faith) ? o.faith : "";
  s.cls = CLASSES.some(c => c.id === o.cls) ? o.cls : "";
  // pack — выбранный набор снаряжения класса; kit — какой класс и набор уже выданы («gun:bow»).
  s.pack = classOf(s)?.packs?.some(p => p.id === o.pack) ? o.pack : "";
  s.kit = CLASSES.some(c => c.id === String(o.kit ?? "").split(":")[0]) ? String(o.kit) : "";
  s.sig = SKILLS.some(x => x.id === o.sig) ? o.sig : "";
  for (const x of SKILLS) { const r = int(o.rk?.[x.id], 0, 20, 0); if (r) s.rk[x.id] = r; }
  const list = v => Array.isArray(v) ? v.slice(0, 200) : [];
  // Маленькое фото у вещи/оружия/импланта/заклинания: только картинка, не больше ~90 КБ.
  const pic = v => { v = String(v ?? ""); return v.startsWith("data:image/") && v.length <= 220000 ? v : ""; }; // ~160 КБ: PNG с прозрачностью весит больше JPEG
  // t — значок, выбранный вручную (пусто — подбирается сам по названию).
  const thing = x => typeof x === "string" ? { n: x.slice(0, 300), d: "", p: "", t: "" } // старые листы: предмет был просто строкой
    : { n: String(x?.n ?? "").slice(0, 300), d: String(x?.d ?? "").slice(0, 600), p: pic(x?.p), t: ICON_IDS.includes(x?.t) ? x.t : "" };
  s.inv = list(o.inv).map(thing);
  s.wpn = list(o.wpn).map(thing);
  // Заклинания раньше были просто строками — старые листы переводим в {название, описание}.
  s.spl = list(o.spl).map(x => ({ ...thing(x), c: String(x?.c ?? "").slice(0, 6) }));
  s.imp = list(o.imp).map(x => ({ ...thing(x), c: String(x?.c ?? "").slice(0, 6) }));
  return s;
}

export const spent = s => ATTRS.reduce((a, x) => a + s.attr[x.id] - MIN, 0);
export const faithOf = s => FAITHS.find(f => f.id === s.faith);
export const attrOf = id => SKILLS.find(x => x.id === id)?.attr;
export const classOf = s => CLASSES.find(c => c.id === s.cls);
// Снаряжение класса с выбранным набором. Без набора (старые листы) — первый набор.
export function gearOf(clsId, packId) {
  const c = CLASSES.find(k => k.id === clsId);
  if (!c) return { wpn: [], inv: [], cr: 0 };
  const p = c.packs ? c.packs.find(x => x.id === packId) || c.packs[0] : null;
  return { wpn: [...c.wpn, ...(p?.wpn || [])], inv: [...c.inv, ...(p?.inv || [])], cr: c.cr || 0 };
}
// Профессия в листе — это класс (у старых листов мог остаться свободный текст).
export const profName = s => classOf(s)?.name || s.prof;
// Прибавка класса к навыку (может быть отрицательной).
export const mod = (s, id) => classOf(s)?.mods[id] || 0;
export const eff = (s, k) => s.attr[k] + (faithOf(s)?.attr === k ? 1 : 0);
export const cap = (s, id) => s.attr[attrOf(id)] + (s.sig === id ? 1 : 0);
// Коронный навык даёт +1 к значению (и его предел прокачки тоже на 1 выше — см. cap).
export const sigBonus = (s, id) => s.sig === id ? 1 : 0;
export const skill = (s, id) => Math.max(0, eff(s, attrOf(id)) + (s.rk[id] || 0) + mod(s, id) + sigBonus(s, id));
// Потолок навыка: значение, когда в него вложено максимум очков.
export const ceil = (s, id) => Math.max(0, eff(s, attrOf(id)) + cap(s, id) + mod(s, id) + sigBonus(s, id));
// Человечность: максимум 100 + 10 за каждое очко Стойкости, импланты её отнимают.
// Равновесие: максимум 100 + 10 за каждое очко Силы воли, заклинания его отнимают.
// Цену каждого импланта/заклинания назначает мастер.
export const PER_POINT = 10;
export const humanityMax = s => 100 + PER_POINT * skill(s, "end");
export const connectionMax = s => 100 + PER_POINT * skill(s, "will");
export const humanity = s => Math.max(0, humanityMax(s) - s.imp.reduce((a, i) => a + (parseInt(i.c) || 0), 0));
export const connection = s => Math.max(0, connectionMax(s) - s.spl.reduce((a, i) => a + (parseInt(i.c) || 0), 0));

// Баланс имплантов и магии. Шкала ниже WARN_AT — предупреждение, на нуле — состояние.
// Отыгрывает игрок, решает мастер. Тексты можно менять.
export const WARN_AT = 25;
export const STATES = {
  psycho: { name: "Кровожадный псих", text: "Металла в тебе больше, чем человека. Тебя тянет к насилию, и сдерживаться всё труднее." },
  monk:   { name: "Отрешённый монах", text: "Магия унесла тебя слишком далеко. Мир кажется сном, люди — тенями, их заботы — пустыми." },
  both:   { name: "Суицид", text: "Ни тело, ни разум не выдерживают металла и магии разом. Что будет дальше — решает мастер." },
};
// Что сейчас происходит с персонажем: [{ level: "warn" | "break", name, text }].
export function balanceOf(s) {
  const h = humanity(s), c = connection(s), out = [];
  if (h <= 0 && c <= 0) return [{ level: "break", ...STATES.both }];
  if (h <= 0) out.push({ level: "break", ...STATES.psycho });
  else if (h < WARN_AT) out.push({ level: "warn", name: "Человечность на исходе", text: `Осталось ${h}. Ещё немного металла — и ${STATES.psycho.name.toLowerCase()}.` });
  if (c <= 0) out.push({ level: "break", ...STATES.monk });
  else if (c < WARN_AT) out.push({ level: "warn", name: "Равновесие на исходе", text: `Осталось ${c}. Ещё немного магии — и ${STATES.monk.name.toLowerCase()}.` });
  return out;
}
// Код своей планеты: СИСТЕМА-НН-НННН, например KR-07-1234. Пустой — значит XX-00-0000.
// Число посередине кода планеты — её тип. Систему (буквы) игрок может выдумать сам.
export const PLANET_TYPES = [
  ["01", "Планета-Столица Системы"],
  ["21", "Технологическая Планета"],
  ["55", "Планета переполнена Магией"],
  ["23", "Планета слабо подходящая для туризма"],
  ["69", "Планета отлично подходящая для туризма"],
  ["12", "Дикая Планета, нет развитой цивилизации"],
  ["99", "ОСОБО ОПАСНАЯ ПЛАНЕТА, ПОСЕЩЕНИЕ ОБЫЧНЫМИ ГРАЖДАНАМИ ВОСПРЕЩЕНО"],
  ["00", "[ВЫРЕЗАНО]"],
];
export const planetType = code => PLANET_TYPES.find(t => t[0] === String(code || "").slice(3, 5))?.[1] || "";
export const pcodeOk = v => /^[A-Z]{2}-\d{2}-\d{4}$/.test(v);
export const planetCode = s => s.planet === OTHER ? (pcodeOk(s.pcode) ? s.pcode : OTHER) : s.planet;
export const planetName = s => s.planet === OTHER ? (s.pname.trim() || "Другая") : PLANETS.find(p => p[0] === s.planet)?.[1] || "";
export function fid(s) {
  let h = 7;
  for (const ch of s.name) h = (h * 31 + ch.charCodeAt(0)) % 99991;
  return planetCode(s) + "/" + String(h % 10000).padStart(4, "0");
}

// Дата рождения строго ГГГГ-ММ-ДД и должна существовать (никаких 31 февраля).
export function dobOk(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || "");
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}
// Возраст по дате рождения (или null, если дата неполная).
export const age = dob => dobOk(dob) ? YEAR - +dob.slice(0, 4) : null;
export const ageText = n => n === null ? "" : `${n} ${n % 100 > 10 && n % 100 < 20 ? "лет" : n % 10 === 1 ? "год" : n % 10 > 1 && n % 10 < 5 ? "года" : "лет"}`;
// Ошибки первого шага (досье) — без них дальше не пустит.
export function basicsErrors(s) {
  const e = [];
  if (!s.name.trim()) e.push("Не указано имя");
  if (!dobOk(s.dob)) e.push(`Дата рождения: нужен формат ГГГГ-ММ-ДД, например ${DOB_MAX - 3}-01-21`);
  else if (+s.dob.slice(0, 4) > DOB_MAX) e.push(`Дата рождения: персонажу должно быть не меньше 18 лет — год не позже ${DOB_MAX} (сейчас ${YEAR} год)`);
  if (s.planet === OTHER && (!s.pname.trim() || !s.pdesc.trim())) e.push("Своя планета: нужно название и описание");
  if (s.planet === OTHER && s.pcode) {
    if (!pcodeOk(s.pcode)) e.push("Код планеты: нужен формат СИСТЕМА-НН-НННН, например KR-07-1234");
    else if (PLANETS.some(p => p[0] === s.pcode && p[0] !== OTHER)) e.push("Код планеты: такой код уже занят известной планетой");
  }
  return e;
}

export function creationErrors(s) {
  const e = basicsErrors(s);
  for (const a of ATTRS) if (s.attr[a.id] < MIN || s.attr[a.id] > MAX) e.push(`${a.name}: от ${MIN} до ${MAX}`);
  if (spent(s) !== POOL) e.push(`Распределено ${spent(s)} из ${POOL} очков характеристик`);
  if (!faithOf(s)) e.push("Не выбрана вера");
  if (!classOf(s)) e.push("Не выбран класс");
  else if (classOf(s).packs && !s.pack) e.push("Не выбран набор снаряжения");
  if (!s.sig) e.push("Не выбран коронный навык");
  return e;
}

// Изменения от игрока. Бросает Error с понятным текстом, если что-то нельзя.
export function playerUpdate(oldS, inc) {
  const old = normalize(oldS || blank());
  inc = normalize(inc);
  const n = normalize(old);
  if (!old.created) {
    for (const k of ["name", "sex", "dob", "planet", "pname", "pdesc", "pcode", "race", "prof", "h", "w", ...AFTER]) n[k] = inc[k];
    n.inv = inc.inv; n.wpn = inc.wpn;
    n.attr = inc.attr; n.faith = inc.faith; n.sig = inc.sig; n.cls = inc.cls; n.pack = classOf(n)?.packs?.some(p => p.id === inc.pack) ? inc.pack : "";
    const c = classOf(n); // импланты и заклинания игрок сам не добавляет — это делает мастер
    for (const a of ATTRS) if (n.attr[a.id] > MAX) throw new Error(`${a.name} не может быть больше ${MAX}`);
    if (spent(n) > POOL) throw new Error(`Можно распределить только ${POOL} очков`);
    if (inc.created) {
      const e = creationErrors(n);
      if (e.length) throw new Error(e.join(". "));
      n.created = true;
      // Стартовое снаряжение класса. Если после «Изменить персонажа» класс сменился —
      // забираем снаряжение прежнего класса (по одной штуке каждого предмета), чтобы его нельзя было копить.
      const kit = c.id + (n.pack ? ":" + n.pack : "");
      const [pc, pp] = old.kit.split(":"), prev = old.kit ? gearOf(pc, pp) : null, now = gearOf(c.id, n.pack);
      const take = (list, name) => { const i = list.findIndex(y => y.n === name); if (i >= 0) list.splice(i, 1); };
      // Вещи, которые раньше выдавал класс под другим названием (например, Hugger-22) — меняем на нынешние.
      for (const id of [pc, c.id]) for (const x of OLD_GEAR[id] || []) { take(n.wpn, x); take(n.inv, x); }
      if (prev && old.kit !== kit) {
        for (const x of prev.wpn) take(n.wpn, x.n);
        for (const x of prev.inv) take(n.inv, x);
        n.cr -= prev.cr; // и стартовые кредиты прежнего класса
      }
      if (old.kit !== kit) n.cr += now.cr;
      // То, что уже лежит в инвентаре, второй раз не выдаём.
      n.wpn = [...now.wpn.filter(x => !n.wpn.some(y => y.n === x.n)).map(x => ({ ...x, p: "" })), ...n.wpn];
      n.inv = [...now.inv.filter(x => !n.inv.some(y => y.n === x)).map(x => ({ n: x, d: "", p: "" })), ...n.inv];
      n.kit = kit;
    }
    return n;
  }
  for (const k of AFTER) n[k] = inc[k];
  n.inv = inc.inv; n.wpn = inc.wpn; n.cr = inc.cr;
  // Суммы в валютах игрок меняет сам, но новую валюту добавить не может — это делает мастер.
  // (обнулил — валюта пропадает: в присланном листе её уже нет)
  n.wal = {}; for (const id of Object.keys(old.wal)) if (id in inc.wal) n.wal[id] = inc.wal[id];
  let cost = 0;
  for (const x of SKILLS) {
    const a = old.rk[x.id] || 0, b = inc.rk[x.id] || 0;
    if (b < a) throw new Error("Навыки нельзя понижать");
    if (b > cap(old, x.id) && b > a) throw new Error(`${x.name}: достигнут предел ${cap(old, x.id)}`);
    cost += b - a;
  }
  if (cost > old.sp) throw new Error("Не хватает очков навыков");
  n.rk = inc.rk; n.sp = old.sp - cost;
  return n;
}

// Мастер может менять всё.
export const adminUpdate = (oldS, inc) => normalize(inc);

// То, что видит игрок: без заметок мастера.
// «Изменить персонажа»: лист возвращается в создание со всеми данными.
export const playerReopen = old => ({ ...normalize(old || blank()), created: false });
// «Начать заново»: чистый лист. Остаются только заметки мастера — их игрок не видит.
export const playerReset = old => ({ ...blank(), gm: normalize(old || blank()).gm });

export const forPlayer = s => { const c = normalize(s); delete c.gm; return c; };

export const summary = (login, s) => ({
  login, name: s.name, lvl: s.lvl, created: s.created, race: s.race, prof: profName(s), sp: s.sp, photo: s.photo ? 1 : 0,
});
