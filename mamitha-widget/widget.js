// Mamitha Baiju's 2026 box office: a cinema seat map of 100 seats fills up on the way to the goal.
const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([key, s]) => [key, s.default]));
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const LEFT = { textAlign: "leading", maxWidth: "infinity", frameAlign: "leading" };
const P = (light, dark) => ({ light, dark });
// Bright yellow and black, with gold. ON: colors on the ground. HALL: colors on the block of the seat map. In dark mode the two swap, so yellow always stands beside black.
// strong: seats, bars, amounts. live: the bar of a day that still counts.
const YELLOW = "#FFD20A", BLACK = "#141310", GROUND = P(YELLOW, BLACK), BLOCK = P(BLACK, YELLOW);
const ON = { ink: P(BLACK, "#FFFFFF"), gray: P("#141310D9", "#EBC566"), strong: P(BLACK, YELLOW), live: P("#A06C00", "#B98A14"), empty: P("#14131030", "#FFD20A38") };
const HALL = { ink: P("#FFFFFF", BLACK), gray: P("#EBC566", "#141310D9"), strong: P(YELLOW, BLACK), empty: P("#FFD20A38", "#14131030") };
const DAY = 86400000, WAIT = DAY / 2, OLD = 2 * WAIT + 3600000;

const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));

const text = v => (typeof v === "string" ? v.trim() : "");
const num = v => (typeof v === "number" && isFinite(v) && v >= 0 ? v : NaN);
const dayFrom = v => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(text(v)); return m ? dayAt(+m[1], +m[2], +m[3]) : NaN; };
const cr = (ctx, n, digits = 2) => "₹" + n.toLocaleString(ctx.locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }) + " Cr";
const t = (s, font, weight = "regular", o = {}) => Text(String(s), { font, weight, color: ON.ink, lineLimit: 1, ...o });
const second = (s, font = 13, o = {}) => t(s, font, "regular", { color: ON.gray, ...o });

// All that the families show, worked out from the films and the days.
const facts = ctx => {
  const s = ctx.state, goal = settingsOf(ctx).goal, total = Math.round(s.films.reduce((n, f) => n + f.gross, 0) * 100) / 100;
  const days = [...s.days].sort((a, b) => a.day - b.day), last = days[days.length - 1], film = s.films.find(f => f.name === s.latest);
  const left = Math.round((goal - total) * 100) / 100, full = left <= 0;
  return { goal, total, days, last, film, full, left: Math.abs(left), any: s.films.length > 0, old: s.at > 0 && ctx.now - s.at >= OLD, goalText: goal.toLocaleString(ctx.locale) };
};
const lastLine = (ctx, k) => (k.last ? "Day " + k.last.n + (k.last.live ? " so far " : " ") + cr(ctx, k.last.gross) : "No daily figures yet");
const age = (ctx, font = 13) => HStack({ spacing: 4, ...LEFT }, second("Updated", font), Text({ date: ctx.state.at, style: "relative", font, color: ON.gray, lineLimit: 1, ...LEFT }));

// The hall: a screen on top and 2 blocks of seats with an aisle. Each seat is 1% of the goal.
const hall = (k, cols, seat, aisle, screen = true, c = HALL) => {
  const rows = 100 / cols, half = aisle ? cols / 2 : cols, sold = Math.min(k.total / k.goal * 100, 100), w = cols * seat + aisle;
  const strength = i => (sold >= i + 1 ? 1 : sold > i ? Math.max(sold - i, 0.35) : 0);
  const block = from => Dots({ data: Array.from({ length: rows * half }, (_, i) => strength(Math.floor(i / half) * cols + from + i % half)), columns: half, gap: 0.24, shape: "rounded", color: c.strong, empty: c.empty, width: half * seat, height: rows * seat, accentable: true });
  return VStack({ spacing: 6, width: w, label: "Seat map that fills up on the way to the goal" },
    screen ? Path({ d: [["M", 0, 1], ["Q", 0.5, -0.6, 1, 1], ["L", 0.96, 1], ["Q", 0.5, 0, 0.04, 1], ["Z"]], fill: c.gray, width: w * 0.86, height: 9 }) : null,
    HStack({ spacing: aisle }, block(0), aisle ? block(half) : null));
};

// The last 7 days of the latest film. Before day 7 the days to come are flat marks on the floor.
const bars = (ctx, k, w, h) => {
  const seen = k.days.slice(-7), first = seen.length ? seen[0].day : NaN, top = Math.max(...seen.map(d => d.gross), 0.01), room = h - 40;
  const cols = Array.from({ length: 7 }, (_, i) => seen[i] ?? { day: (seen.length ? seen[seen.length - 1].day - seen.length + 1 : first) + i });
  return HStack({ align: "bottom", spacing: 0, width: w, height: h }, cols.map(d => VStack({ spacing: 4, width: w / 7, height: h, frameAlign: "bottom" },
    d.gross >= 0 ? t(d.gross.toFixed(2), 13, d === k.last ? "semibold" : "regular", { monospacedDigit: true }) : null,
    RoundedRectangle({ radius: d.gross >= 0 ? 5 : 2, width: 30, height: d.gross >= 0 ? Math.max(room * d.gross / top, 5) : 4, fill: d.gross >= 0 ? (d.live ? ON.live : ON.strong) : ON.empty }),
    second(sayDay(d.day, ctx.locale, { weekday: "short" }), 13))));
};

const wrapLink = (ctx, props, ...kids) => (/^https:\/\//.test(ctx.state.url) ? Link(ctx.state.url, VStack(props, kids)) : VStack(props, kids));
// turn: the button beside the title, in the family that has room for only 1 of the 2 views.
const latest = (ctx, k, w, h, turn = null) => VStack({ align: "leading", spacing: 8, width: w, height: h, frameAlign: "topLeading" },
  HStack({ align: "top", spacing: 8, height: 44 }, wrapLink(ctx, { align: "leading", spacing: 6, ...LEFT },
    HStack({ spacing: 8 }, t(ctx.state.latest || "Latest film", 17, "semibold", { minScale: 0.8, ...LEFT }), k.film ? t(cr(ctx, k.film.gross), 17, "semibold", { color: ON.strong, fixedSize: true }) : null),
    HStack({ spacing: 8 }, k.old ? age(ctx, 15) : second(lastLine(ctx, k), 15, { minScale: 0.8, ...LEFT }), second(ctx.state.scope || "Gross", 15, { fixedSize: true }))), turn),
  k.days.length ? wrapLink(ctx, {}, bars(ctx, k, w, h - 52)) : null);

const topLine = (ctx, k) => HStack({ align: "bottom", spacing: 8 },
  VStack({ align: "leading", spacing: 2, ...LEFT }, second("Mamitha Baiju 2026", 15, { color: HALL.gray }), t(cr(ctx, k.total), 34, "bold", { color: HALL.strong, minScale: 0.8, contentTransition: "numericText", accentable: true })),
  VStack({ align: "trailing", spacing: 2, padding: { bottom: 5 } }, second(k.full ? "past " + k.goalText : "to " + k.goalText, 15, { color: HALL.gray }), t(cr(ctx, k.left), 20, "semibold", { color: HALL.ink, fixedSize: true, contentTransition: "numericText" })));

// Her films, the largest first. room: the place of the turn button at the end of the title line.
const films = (ctx, h = 32, room = 0, small = false, band = 32, ink = ON.ink) => List({ id: "films", spacing: 0 },
  Header({ height: band, padding: { trailing: room } }, t(small ? "Films" : "Her 2026 films", small ? 13 : 17, "semibold", { color: ink, minScale: 0.8, ...LEFT })),
  [...ctx.state.films].sort((a, b) => b.gross - a.gross).map(f => small
    ? VStack({ align: "leading", spacing: 4, height: h, ...LEFT, padding: { top: 12 } }, t(f.name, 15, "semibold", { lineLimit: 2, minScale: 0.8, ...LEFT }), Spacer({ minLength: 0 }), t(cr(ctx, f.gross), 20, "bold", { color: ON.strong, ...LEFT }))
    : HStack({ spacing: 8, height: h, ...LEFT }, t(f.name, 15, "regular", LEFT), t(cr(ctx, f.gross), 15, "semibold", { color: ON.strong, width: 92, frameAlign: "trailing", textAlign: "trailing", monospacedDigit: true }))));
const turned = ctx => ctx.state.view?.[ctx.family] === true;
const turnButton = (ctx, color = ON.strong) => Button({ action: "turn" }, Icon(turned(ctx) ? "arrow-bend-up-left" : "film-slate", { label: turned(ctx) ? "Back to the total" : "Show all her films", font: 17, color, width: 32, height: 32, frameAlign: "trailing" }));

widget = {
  layout: 2,
  settings: { goal: { title: "Goal", type: "number", min: 100, max: 5000, step: 100, default: 1000 } },
  initialState: { at: 0, latest: "", scope: "", url: "", films: [], days: [], view: {} },
  refreshMinutes: 60,
  async load(ctx) {
    const d = storage.get("data", null) || {}, at = Date.parse(text(d.at)), s = ctx.state, list = v => (Array.isArray(v) ? v : []);
    s.at = isNaN(at) ? 0 : at;
    s.latest = text(d.latest); s.scope = text(d.scope); s.url = text(d.url);
    s.films = list(d.films).filter(f => f && text(f.name) && num(f.gross) >= 0).slice(0, 8).map(f => ({ name: text(f.name), gross: f.gross }));
    s.days = list(d.days).filter(x => x && num(x.gross) >= 0 && num(x.day) >= 1 && !isNaN(dayFrom(x.date))).slice(-60).map(x => ({ n: x.day, day: dayFrom(x.date), gross: x.gross, live: x.live === true }));
  },
  actions: { turn(ctx) { ctx.state.view = { ...ctx.state.view, [ctx.family]: !turned(ctx) }; } },
  leftOut: { large: ["turn"], extraLarge: ["turn"] },   // extraLarge and the wide iPad size (which goes by large) show both views at once
  timeline(ctx) { return ctx.state.at ? [{ at: ctx.state.at + OLD, state: {} }] : []; },
  render(ctx) {
    const k = facts(ctx), f = ctx.family, W = ctx.width - 40, H = ctx.height - 40;
    const root = { padding: 20, align: "leading", ...FULL, frameAlign: "topLeading" }, TIGHT = { horizontal: 20, top: 10, bottom: 20 };
    // The ground, with the block of the hall (w x h from the top left) under the words. ink: of the page buttons.
    const stage = (w, h, words, ink = ON.ink) => ZStack({ align: "topLeading", containerBackground: { linear: [GROUND, GROUND] }, tint: ON.strong, color: ink, fullBleed: true, padding: 0, ...FULL, frameAlign: "topLeading" },
      Rectangle({ fill: BLOCK, width: w, height: h }), words);
    const small = f === "small", label = small ? 13 : 15, head = HStack({ spacing: 0, height: 32 }, second("Mamitha 2026", label, { color: small ? HALL.gray : ON.gray, minScale: 0.8, ...LEFT }), k.any ? turnButton(ctx, small ? HALL.strong : ON.strong) : null);
    if ((f === "small" || f === "medium") && k.any && turned(ctx)) return stage(ctx.width, 52, ZStack({ ...root, align: "topTrailing", padding: { horizontal: 20, bottom: 16 } },
      films(ctx, f === "small" ? ctx.height - 80 : (ctx.height - 68) / 3, 36, small, 52, HALL.ink), VStack({ height: 52 }, turnButton(ctx, HALL.strong))), HALL.ink);
    if (f === "small") return stage(ctx.width, 52, VStack({ ...root, spacing: 0, padding: { ...TIGHT, bottom: 17 } }, head, Spacer({ minLength: 14 }),
      t(k.any ? cr(ctx, k.total, 0) : "Soon", 28, "bold", { color: ON.strong, minScale: 0.7, contentTransition: "numericText", accentable: true, ...LEFT }),
      t(!k.any ? "No figures yet" : cr(ctx, k.left, 0) + (k.full ? " past goal" : " to go"), 13, "semibold", { minScale: 0.8, ...LEFT }),
      VStack({ padding: { top: 2, bottom: 2 } }, hall(k, 25, W / 25, 0, false, ON)),
      k.old ? age(ctx) : second(k.film ? "Latest " + cr(ctx, k.film.gross) : "First update soon", 13, { minScale: 0.8, ...LEFT })));
    if (f === "medium") return stage(142, ctx.height, HStack({ ...root, spacing: 0, padding: { ...TIGHT, leading: 16 } },
      VStack({ width: 126, height: H + 10, padding: { top: 10 }, frameAlign: "leading" }, hall(k, 10, 10, 10)), Spacer({ minLength: 14 }),
      VStack({ align: "leading", spacing: 0, width: ctx.width - 176, maxHeight: "infinity" }, head,
        t(k.any ? cr(ctx, k.total) : "Soon", 28, "bold", { color: ON.strong, minScale: 0.7, contentTransition: "numericText", accentable: true, ...LEFT }),
        t(!k.any ? "No figures yet" : cr(ctx, k.left) + (k.full ? " past " : " to ") + k.goalText, 15, "semibold", { minScale: 0.8, ...LEFT }),
        Spacer({ minLength: 2 }),
        k.any ? wrapLink(ctx, { align: "leading", spacing: 4, ...LEFT }, t((ctx.state.latest || "Latest film") + (k.film ? " " + cr(ctx, k.film.gross) : ""), 13, "semibold", { minScale: 0.7, ...LEFT }),
          k.old ? age(ctx) : second(lastLine(ctx, k), 13, { minScale: 0.8, ...LEFT })) : second("First update soon", 13, LEFT))));
    // Large and up
    const wide = f === "extraWide", w = wide ? (W - 32) / 2 : W;
    if (!k.any) return stage(ctx.width, ctx.height - 52, VStack({ ...root, spacing: 16 }, second("Mamitha Baiju 2026", 15, { color: HALL.gray }), t("No figures yet", 34, "bold", { color: HALL.strong, minScale: 0.7 }),
      hall(k, wide ? 20 : 10, wide ? 28 : Math.min((W - 16) / 10, (H - 160) / 10), 16), Spacer({ minLength: 0 }), second("First update soon", 15)));
    if (wide) return stage(ctx.width / 2, ctx.height, HStack({ ...root, spacing: 32 },
      VStack({ align: "leading", spacing: 0, width: w, height: H }, topLine(ctx, k), Spacer({ minLength: 8 }),
        HStack({ align: "bottom", spacing: 20 }, hall(k, 10, (H - 95) / 10, 20), second("1 seat is ₹" + k.goal / 100 + " Cr", 15, { color: HALL.gray, lineLimit: 2, textAlign: "leading", width: 72, frameAlign: "leading" }))),
      VStack({ align: "leading", spacing: 8, width: w, height: H }, latest(ctx, k, w, H - 200), films(ctx))));
    const seat = (W - 16) / 20, top = VStack({ align: "leading", spacing: 12 }, topLine(ctx, k), hall(k, 20, seat, 16)), topH = 61 + 12 + 15 + seat * 5, block = 20 + topH + 12;
    const rest = H - topH - 24;
    if (f === "large") return stage(ctx.width, block, VStack({ ...root, spacing: 24 }, top, turned(ctx)
      ? ZStack({ align: "topTrailing", width: W, height: rest }, films(ctx, (rest - 32) / 3, 40), turnButton(ctx)) : latest(ctx, k, W, rest, turnButton(ctx))));
    return stage(ctx.width, block, VStack({ ...root, spacing: 0 }, top, Spacer({ minLength: 24 }), latest(ctx, k, W, rest - 14 - 192), VStack({ height: 206, padding: { top: 14 } }, films(ctx))));
  },
  lockScreen: {
    circular: ctx => { const k = facts(ctx); return Gauge({ value: Math.min(k.total, k.goal), max: k.goal, valueLabel: k.any ? String(Math.floor(k.total)) : "–", label: "Crore", style: "circularCapacity" }); },
    rectangular: ctx => { const k = facts(ctx); return VStack({ align: "leading", spacing: 3, ...LEFT },
      Text(k.any ? "Mamitha " + cr(ctx, k.total, 0) : "Mamitha 2026", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }),
      Text(!k.any ? "No figures yet" : cr(ctx, k.left) + (k.full ? " past" : " to go"), { font: 15, lineLimit: 1, minScale: 0.6 }),
      Progress({ value: Math.min(k.total, k.goal), total: k.goal })); },
    inline: ctx => { const k = facts(ctx); return Text(!k.any ? "Mamitha: no figures" : "Mamitha " + cr(ctx, k.left, 0) + (k.full ? " past" : " to go"), { lineLimit: 1 }); },
  },
  extraWide: ctx => widget.render(ctx),
};
