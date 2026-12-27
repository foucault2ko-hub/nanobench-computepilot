let sampleOwner = null;
const row = (k, v) =>
  '<div class="metric"><span>' + k + "</span><strong>" + v + "</strong></div>";
function spark(data) {
  if (!data.length) return "";
  let lo = Math.min(...data),
    hi = Math.max(...data);
  if (hi - lo < 0.1) {
    lo -= 0.1;
    hi += 0.1;
  }
  let pts = data.map((v, i) => [
    (i * 236) / (data.length - 1 || 1) + 2,
    51 - ((v - lo) * 42) / (hi - lo),
  ]);
  let line = "M" + pts[0].join(" ");
  pts.slice(1).forEach(([x, y], i) => {
    let [x0, y0] = pts[i],
      d = (x - x0) / 3;
    line += " C" + [x0 + d, y0, x - d, y, x, y].join(" ");
  });
  return (
    '<div class="spark"><svg role="img" aria-label="Débits de ' +
    fmt(Math.min(...data)) +
    " à " +
    fmt(Math.max(...data)) +
    ' tokens par seconde" viewBox="0 0 240 64" preserveAspectRatio="none"><defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="#aa89ff" stop-opacity=".38"/><stop offset="1" stop-color="#9576ff" stop-opacity=".01"/></linearGradient></defs>' +
    [9, 30, 51]
      .map(
        (y) =>
          '<path stroke="#363541" stroke-dasharray="3 4" d="M0 ' +
          y +
          'h240"/>',
      )
      .join("") +
    '<path d="' +
    line +
    'V64H2Z" fill="url(#area)"/><path d="' +
    line +
    '" fill="none" stroke="#b19afa" stroke-width="2"/>' +
    pts
      .map(
        ([x, y], i) =>
          '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="' +
          (i === pts.length - 1 ? 2.8 : 1.9) +
          '" fill="#c6b8ff"><title>' +
          fmt(data[i]) +
          " t/s</title></circle>",
      )
      .join("") +
    '</svg><div class="legend"><span>' +
    fmt(Math.min(...data)) +
    " min.</span><span>" +
    fmt(Math.max(...data)) +
    " max.</span></div></div>"
  );
}
function perf() {
  let g = gpu(),
    isA = S.profile === "a",
    ref = !samples.length || !cur || cur !== sampleOwner,
    d = ref ? (isA ? records.map((r) => r[3]) : []) : samples.slice(-14),
    rate = ref ? g.speed : d.at(-1),
    lat = ref ? g.ttft : (cur.messages.at(-1).ttft ?? g.ttft);
  $("perfTitle").textContent = ref ? "Référence V3.4" : "Simulation";
  $("perf").innerHTML =
    '<div class="row"><span class="label">Décodage</span><small>' +
    (ref ? (isA ? "10 essais · V3.4" : "Médiane V3.4") : "Simulation") +
    '</small></div><div class="big">' +
    fmt(rate) +
    ' <span class="unit">tok/s</span></div>' +
    spark(d) +
    row("Premier token", fmt(lat * 1000, 0) + " ms") +
    row(
      "Mémoire GPU",
      fmt(g.vram) + " / " + fmt(g.cap, g.cap === 80 ? 0 : 2) + " Gio",
    ) +
    '<div class="track"><div style="width:' +
    (100 * g.vram) / g.cap +
    '%"></div></div>';
}
