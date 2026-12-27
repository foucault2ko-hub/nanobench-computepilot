"use strict";
const $ = (id) => document.getElementById(id),
  all = (s, p = document) => [...p.querySelectorAll(s)];
const paths = {
  matrix:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  panel: "M5 4H19Q21 4 21 6V18Q21 20 19 20H5Q3 20 3 18V6Q3 4 5 4ZM9 4V20",
  plus: "M12 5V19M5 12H19",
  bars: "M4 20V10M10 20V4M16 20V14M22 20V8",
  activity: "M2 12H7L10 3L14 21L17 12H22",
  search: "M20 20L16 16M18 10.5A7.5 7.5 0 1 1 3 10.5A7.5 7.5 0 0 1 18 10.5",
  gear: "M10 2H14L15 5L17 6L20 5L22 9L20 11V13L22 15L20 19L17 18L15 19L14 22H10L9 19L7 18L4 19L2 15L4 13V11L2 9L4 5L7 6L9 5ZM15.5 12A3.5 3.5 0 1 0 8.5 12A3.5 3.5 0 0 0 15.5 12",
  more: "M5 12h.2M12 12h.2M19 12h.2",
  down: "M6 9L12 15L18 9",
  chev: "M9 5l7 7-7 7",
  flask: "M8 3H16M10 3V10L4 19Q3 21 6 21H18Q21 21 20 19L14 10V3M8 14H16",
  sliders:
    "M3 7H7M11 7H21M3 17H13M17 17H21M11 7A2 2 0 1 1 7 7A2 2 0 0 1 11 7M17 17A2 2 0 1 1 13 17A2 2 0 0 1 17 17",
  code: "M7 6L1.5 12L7 18M17 6L22.5 12L17 18M14 4L10 20",
  chip: "M5 5H19V19H5ZM9 9H15V15H9ZM9 2V5M15 2V5M2 9H5M2 15H5M9 19V22M15 19V22M19 9H22M19 15H22",
  layers: "M2 7L12 2L22 7L12 12ZM2 12L12 17L22 12M2 17L12 22L22 17",
  brain:
    "M12 5C11 1 5 2 6 7C3 7 2 10 4 12C1 15 4 19 6 18C7 22 12 22 12 18ZM12 5C13 1 19 2 18 7C21 7 22 10 20 12C23 15 20 19 18 18C17 22 12 22 12 18M6 7L8 9M6 18Q6 15 9 15M18 7L16 9M18 18Q18 15 15 15M12 12L15 10",
  expand: "M9 4H4V9M15 4H20V9M9 20H4V15M15 20H20V15",
  clock: "M21 12A9 9 0 1 1 3 12A9 9 0 0 1 21 12M12 7V12L15 14",
  timer:
    "M20 14A8 8 0 1 1 4 14A8 8 0 0 1 20 14M12 14L15 11M10 2H14M12 2V6M18 8L20 6",
  close: "M6 6L18 18M18 6L6 18",
  arrow: "M6 18L18 6M6 6H18V18",
  info: "M21 12A9 9 0 1 1 3 12A9 9 0 0 1 21 12M12 11V16M12 8h.1",
  up: "M12 20V4M5 11L12 4L19 11",
  stop: "M6 6H18V18H6Z",
  play: "M6 4V20L20 12Z",
  chat: "M21 14Q21 18 17 18H9L4 21V18Q3 17 3 15V8Q3 4 7 4H17Q21 4 21 8Z",
  check: "M4 12L9 17L20 6",
  copy: "M9 9H20V21H9ZM15 6V3H4V15H6",
  back: "M19 12H5M12 5L5 12L12 19",
  download: "M12 3V15M6 9L12 15L18 9M4 16V20H20V16",
  folder: "M2 6Q2 4 4 4H9L11 7H20Q22 7 22 9V18Q22 20 20 20H4Q2 20 2 18Z",
};
const ico = (k, n = 18) =>
  '<svg aria-hidden="true" width="' +
  n +
  '" height="' +
  n +
  '" viewBox="0 0 24 24" fill="' +
  (["stop", "play"].includes(k) ? "currentColor" : "none") +
  '" stroke="currentColor" stroke-width="' +
  (k === "more" ? 3.4 : 1.7) +
  '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  paths[k] +
  '"/></svg>';
const logo =
  '<svg width="23" height="19" viewBox="0 0 28 20" aria-hidden="true"><path fill="#ffce55" d="M2 0h5v4H2zm20 0h5v4h-5z"/><path fill="#ffa433" d="M2 4h10v4H2zm15 0h10v4H17z"/><path fill="#ff802d" d="M2 8h25v4H2z"/><path fill="#ff5626" d="M2 12h5v4H2zm10 0h5v4h-5zm10 0h5v4h-5z"/><path fill="#f3411f" d="M2 16h5v4H2zm20 0h5v4h-5z"/></svg>';
all("[data-i]").forEach((x) =>
  x.insertAdjacentHTML(
    "afterbegin",
    ico(
      x.dataset.i,
      x.closest("#cards")
        ? 22
        : x.classList.contains("g-icon")
          ? 24
          : [
                "flask",
                "clock",
                "info",
                "timer",
                "search",
                "brain",
                "expand",
                "chev",
              ].includes(x.dataset.i)
            ? 16
            : x.dataset.i === "down"
              ? 13
              : 18,
    ),
  ),
);
document.querySelector(".mistral").innerHTML = logo;
const fmt = (x, n = 2) =>
    Number(x).toLocaleString("fr-FR", {
      minimumFractionDigits: n,
      maximumFractionDigits: n,
    }),
  esc = (v) =>
    String(v).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
const clean = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
const clock = (t) =>
  [Math.floor(t / 3600), Math.floor(t / 60) % 60, Math.floor(t % 60)]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
let persistent = true,
  S = normalize(null),
  cur = null,
  start = null,
  last = 0,
  stopped = 0,
  stream = null,
  samples = [],
  page = "",
  timer,
  toastTimer,
  contextCost = 0;
const storeKey = "compute.pilot.v151";
let storageWarning = "";
try {
  const raw =
    localStorage.getItem(storeKey) ?? localStorage.getItem("compute.pilot.v15");
  if (raw) S = normalize(JSON.parse(raw));
} catch {
  persistent = false;
  storageWarning = "Stockage illisible. Valeurs par défaut rétablies.";
}
const gpu = () => profiles[S.profile],
  active = () => start !== null;
function save() {
  try {
    localStorage.setItem(storeKey, JSON.stringify(S));
    persistent = true;
  } catch {
    if (persistent)
      toast("Sauvegarde locale indisponible. Exporte la conversation.");
    persistent = false;
  }
}
function toast(t) {
  clearTimeout(toastTimer);
  $("toast").textContent = t;
  $("toast").hidden = false;
  toastTimer = setTimeout(() => ($("toast").hidden = true), 3500);
}
