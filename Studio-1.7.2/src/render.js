function art() {
  const c = $("wave"),
    w = c.clientWidth,
    h = c.clientHeight;
  if (!w || !h) return;
  const scale = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
  c.width = w * scale;
  c.height = h * scale;
  const a = c.getContext("2d");
  a.scale(scale, scale);
  a.translate(w / 2, h * 0.49);
  const u = Math.min(h / 2.95, w / 5.5),
    T = 2 * Math.PI;
  for (let x = -38; x <= 38; x++)
    for (let y = -13; y <= 13; y++) {
      let dist = Math.hypot((x * 13) / (u * 3.4), (y * 13) / (h * 0.55));
      a.fillStyle =
        "rgba(173,148,255," + 0.34 * Math.max(0, 1 - dist * dist) + ")";
      a.fillRect(x * 13, y * 13, 1.1, 1.1);
    }
  a.scale(u, u);
  // A swept tube whose radius, elevation and section vary with the polar angle.
  const curves = [];
  for (let i = 0; i < 122; i++) {
    let v = (i * T) / 122,
      line = [],
      pv;
    for (let j = 0; j <= 432; j++) {
      let t = (j * T) / 432,
        phi = v + 2 * t + 0.45 * Math.sin(3 * t),
        r = 0.366 + 0.122 * Math.sin(3 * t - 0.6),
        R = 1 + 0.22 * Math.cos(3 * t + 0.4) + r * Math.cos(phi),
        x = R * Math.cos(t),
        y = R * Math.sin(t),
        z = 0.53 * Math.sin(2 * t + 0.5) + r * Math.sin(phi);
      let px = (x * 0.98 - y * 0.2) * 1.21,
        py = (x * 0.2 + y * 0.98) * 0.69 - z * 0.73,
        pz = y * 0.73 + z * 0.69;
      let p = [px, py, pz];
      if (pv) curves.push([pv, p, (pz + pv[2]) * 0.5, i]);
      pv = p;
    }
  }
  curves.sort((a, b) => a[2] - b[2]);
  const colors = Array.from(
    { length: 64 },
    (_, i) =>
      "hsla(" +
      (249 + i * 0.31) +
      ",96%," +
      (40 + i * 0.79) +
      "%," +
      (0.33 + i * 0.009) +
      ")",
  );
  a.lineWidth = 0.85 / u;
  a.lineCap = "round";
  for (const [p, q, z, i] of curves) {
    let k = Math.min(
      63,
      Math.max(
        0,
        Math.floor(
          25 +
            z * 17 +
            10 * Math.sin((i * T) / 122 + q[1] * 2) +
            7 * Math.cos(q[0] * 2 - 2 * q[1]),
        ),
      ),
    );
    a.strokeStyle = colors[k];
    a.beginPath();
    a.moveTo(p[0], p[1]);
    a.lineTo(q[0], q[1]);
    a.stroke();
  }
}
let frame;
new ResizeObserver(() => {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(art);
}).observe($("wave"));
function rich(t) {
  return markup(t, esc);
}
const examples = [
  ["Calcul parallèle et threads", 6],
  ["Inverser une liste en Python", 1],
  ["Intérêts composés", 5],
  ["Somme des entiers pairs", 0],
];
const cmd = (act, t, icon = "", key = "", cls = "iconbtn") =>
  '<button class="' +
  cls +
  '" data-act="' +
  act +
  '" data-k="' +
  esc(key) +
  '" title="' +
  esc(t) +
  '" aria-label="' +
  esc(t) +
  '">' +
  (icon ? ico(icon, 16) : "") +
  (cls === "iconbtn" ? "" : esc(t)) +
  "</button>";
function recent() {
  const q = clean($("search").value),
    hist = S.history.filter((c) =>
      clean(c.title + " " + c.messages.map((m) => m.text).join(" ")).includes(
        q,
      ),
    );
  const item = (act, title, key, chosen) =>
    '<button data-act="' +
    act +
    '" data-k="' +
    esc(key) +
    '" class="hist ' +
    (chosen ? "selected" : "") +
    '" title="' +
    esc(title) +
    '">' +
    ico("chat", 16) +
    "<span>" +
    esc(title) +
    "</span></button>";
  $("recent").innerHTML =
    hist
      .map(
        (c) =>
          '<div class="histwrap">' +
          item("open", c.title, c.id, c === cur) +
          cmd("edit", "Options", "more", c.id) +
          "</div>",
      )
      .join("") +
    (hist.length ? '<div class="cap">Exemples</div>' : "") +
    examples
      .filter(([t]) => clean(t).includes(q))
      .map(([t, id]) => item("ex", t, id, cur?.ex === id))
      .join("");
  if (!$("recent").innerHTML)
    $("recent").innerHTML = "<small>Aucun résultat</small>";
}
function render(follow = true) {
  let list = cur?.messages || [];
  $("thread").hidden = !list.length;
  $("welcome").hidden = !!list.length;
  $("thread").innerHTML = list
    .map((m, i) =>
      m.role === "user"
        ? '<div class="msg user">' + esc(m.text) + "</div>"
        : '<div class="msg"><div class="who">' +
          logo +
          "Mistral Nano <small>· " +
          (m.ex ? "Exemple A100" : "Simulation") +
          '</small></div><div id="body' +
          i +
          '">' +
          (m.streaming
            ? '<span class="pulse">Génération…</span>'
            : rich(m.text)) +
          "</div>" +
          (m.streaming
            ? ""
            : '<div class="detail">' +
              cmd("copy", "Copier", "copy", i) +
              (i === list.length - 1
                ? cmd("again", "Régénérer", "back", i)
                : "") +
              esc(m.gpu || "A100") +
              " · " +
              fmt(m.rate) +
              " tok/s · " +
              fmt(m.time) +
              " s" +
              (m.interrupted
                ? " · interrompu"
                : m.ex
                  ? ""
                  : " · ≈ " + fmt(m.cost, 4) + " cr") +
              "</div>") +
          "</div>",
    )
    .join("");
  $("send").innerHTML = ico(stream ? "stop" : "up", 21);
  $("send").title = stream ? "Interrompre" : "Envoyer";
  $("prompt").disabled = !!stream;
  if (follow) $("view").scrollTop = $("view").scrollHeight;
  recent();
}
