function switchTo(c) {
  if (stream) finish(true);
  cur = c;
  samples = [];
  sampleOwner = null;
  perf();
  hidePanels();
  $("prompt").value = "";
  resize();
  render();
}
function example(i) {
  let r = records[i];
  switchTo({
    ex: i,
    title: r[0],
    messages: [
      { role: "user", text: r[1] },
      { ex: true, role: "assistant", text: r[2], rate: r[3], time: r[6] },
    ],
  });
}
function resize() {
  let x = $("prompt");
  x.style.height = "auto";
  x.style.height = Math.min(135, x.scrollHeight) + "px";
}
function insert(t) {
  $("prompt").value = t;
  resize();
  $("prompt").focus();
}
function send(q = $("prompt").value.trim(), again = false) {
  if (stream) return finish(true);
  if (!q) {
    $("prompt").focus();
    return;
  }
  tick();
  let prior = cur?.messages || [],
    chars = prior
      .slice(0, again ? -2 : undefined)
      .reduce((s, m) => s + m.text.length, 0);
  let parts = reply(q).match(/[\s\S]{1,4}/gu) || [],
    reason = S.budget || 160;
  if (Math.ceil((chars + q.length) / 4) + parts.length + reason > S.context) {
    toast("Contexte estimé dépassé. Agrandis-le ou ouvre un nouveau chat.");
    return;
  }
  if (!active() && limit() <= 0) {
    toast("Solde simulé épuisé. Rétablis le solde dans les paramètres.");
    return;
  }
  if (!active() && (!S.startOnSend || !runSession())) {
    toast("Clique sur Démarrer dans le panneau GPU simulé, puis renvoie ton message.");
    drawerIfNeeded();
    return;
  }
  if (!cur || cur.ex !== undefined) {
    cur = {
      title: q.slice(0, 52),
      id: Date.now(),
      messages: prior.map((m) => ({ ...m })),
    };
  }
  if (again) cur.messages.splice(-2);
  S.history = [cur, ...S.history.filter((c) => c.id !== cur.id)];
  const g = gpu(),
    rate = g.speed,
    ttft = g.ttft * Math.max(1, (chars + q.length) / 500),
    delay = (ttft + (reason + 2) / rate) * 1000;
  const m = {
    role: "assistant",
    text: "",
    rate,
    ttft,
    gpu: g.name,
    streaming: true,
    budget: S.budget,
    context: S.context,
  };
  cur.messages.push({ role: "user", text: q }, m);
  last = Date.now();
  samples = [];
  sampleOwner = cur;
  stream = { m, parts, index: 0, t0: performance.now(), delay };
  $("prompt").value = "";
  resize();
  render();
  perf();
  timer = setInterval(() => {
    if (!stream) return;
    let dt = performance.now() - stream.t0,
      step = Math.max(0, Math.floor(((dt - delay) * rate) / 1000) + 1);
    if (step > stream.index) {
      let el = $("body" + (cur.messages.length - 1));
      const v = $("view"),
        follow = v.scrollHeight - v.scrollTop - v.clientHeight < 110;
      if (!stream.index) el.replaceChildren();
      const delta = parts.slice(stream.index, step).join("");
      stream.index = step;
      m.text += delta;
      el.append(delta);
      if (follow) v.scrollTop = v.scrollHeight;
      if (step >= parts.length) finish(false);
    }
  }, 32);
}
function drawerIfNeeded() {
  if (getComputedStyle($("stats")).display === "none") drawer(false);
}
function finish(cancel) {
  if (!stream) return;
  clearInterval(timer);
  let { m, t0 } = stream;
  m.time = (performance.now() - t0) / 1000;
  m.cost = Math.min((m.time * gpu().price) / 3600, nowCost());
  m.interrupted = cancel;
  m.streaming = false;
  if (!m.text) m.text = "Génération interrompue.";
  if (!cancel) samples.push(m.rate);
  const view = $("view"),
    follow = view.scrollHeight - view.scrollTop - view.clientHeight < 110;
  stream = null;
  last = Date.now();
  save();
  render(follow);
  perf();
  if (!d.open && !opened) $("prompt").focus({ preventScroll: true });
}
