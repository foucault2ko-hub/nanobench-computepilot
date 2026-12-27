export const profiles = {
  a: {
    name: "NVIDIA A100",
    mode: "80 Gio · Full GPU",
    vram: 53.18,
    cap: 80,
    speed: 71.28,
    ttft: 0.111,
    price: 13.1,
    first: 0.593,
    full: 1.12,
  },
  l: {
    name: "NVIDIA L4",
    mode: "24 Go · Hybride",
    vram: 18.72,
    cap: 22.49,
    speed: 13.14,
    ttft: 1.144,
    price: 2.73,
    first: 3.713,
    full: 6.982,
  },
};
const defaults = {
  profile: "a",
  budget: 32,
  context: 2048,
  idle: 15,
  startOnSend: false,
  initial: 200,
  ceiling: 10,
  history: [],
  spent: 0,
};
const amount = (x, d, max = 200, min = 0) =>
  Number.isFinite(x) && x >= min && x <= max ? x : d;
function conversation(c) {
  if (
    !c ||
    !Number.isSafeInteger(c.id) ||
    c.id < 1 ||
    typeof c.title !== "string" ||
    !Array.isArray(c.messages) ||
    !c.messages.length ||
    c.messages.length % 2
  )
    return null;
  const messages = [];
  for (const [i, m] of c.messages.entries()) {
    if (
      !m ||
      m.role !== (i % 2 ? "assistant" : "user") ||
      typeof m.text !== "string" ||
      m.text.length > 200000
    )
      return null;
    const item = { role: m.role, text: m.text };
    if (i % 2)
      Object.assign(item, {
        gpu: typeof m.gpu === "string" ? m.gpu.slice(0, 64) : "A100",
        rate: amount(m.rate, 0, 1e6),
        time: amount(m.time, 0, 1e7),
        cost: amount(m.cost, 0),
        ttft: amount(m.ttft, 0, 1e5),
        ex: m.ex === true,
        interrupted: m.interrupted === true || m.streaming === true,
        budget: amount(m.budget, 32, 256),
        context: amount(m.context, 2048, 32768),
      });
    messages.push(item);
  }
  return { id: c.id, title: c.title.slice(0, 80), messages };
}
export function normalize(raw) {
  const s = structuredClone(defaults);
  if (!raw || typeof raw !== "object") return s;
  for (const [k, allowed] of Object.entries({
    profile: ["a", "l"],
    context: [2048, 4096, 8192, 16384, 32768],
    budget: [0, 32, 48, 64, 128, 256],
    idle: [1, 5, 10, 15, 30, 60],
  }))
    if (allowed.includes(raw[k])) s[k] = raw[k];
  // L’ancien réglage auto activait aussi la simulation à l’ouverture.
  s.startOnSend = raw.startOnSend === true;
  s.spent = amount(raw.spent, 0);
  s.initial = Math.max(s.spent, amount(raw.initial, s.initial));
  s.ceiling = amount(raw.ceiling, s.ceiling, 200, 0.01);
  const seen = new Set();
  if (Array.isArray(raw.history))
    for (const item of raw.history) {
      const c = conversation(item);
      if (c && !seen.has(c.id)) {
        seen.add(c.id);
        s.history.push(c);
      }
    }
  return s;
}
