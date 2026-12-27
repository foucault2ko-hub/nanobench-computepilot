let highWater = 0;
function elapsed() {
  return active()
    ? (highWater = Math.max(
        highWater,
        ((stream ? Date.now() : Math.min(Date.now(), last + S.idle * 60000)) -
          start) /
          1000,
      ))
    : stopped;
}
function limit() {
  return Math.min(S.ceiling, Math.max(0, S.initial - S.spent));
}
function nowCost() {
  return active() ? Math.min(limit(), (elapsed() * gpu().price) / 3600) : 0;
}
function tick() {
  if (
    active() &&
    (nowCost() >= limit() || (Date.now() - last >= S.idle * 60000 && !stream))
  ) {
    let why =
      nowCost() >= limit()
        ? "Plafond simulé atteint"
        : "Arrêt automatique après inactivité";
    stopSession();
    toast(why);
    return;
  }
  $("clock").innerHTML = ico("clock", 15) + clock(elapsed());
  const remaining = Math.max(0, S.initial - S.spent - nowCost());
  $("bal").textContent = fmt(remaining);
  $("simBase").textContent = "/ " + fmt(S.initial,Number.isInteger(S.initial)?0:2);
  $("fill").style.width =
    (S.initial > 0 ? 100 * remaining / S.initial : 0) + "%";
  $("costs").innerHTML =
    row("Tarif de référence", fmt(gpu().price) + " cr/h") +
    row("Coût simulé", fmt(nowCost() + contextCost, 3) + " cr");
}
function panel() {
  const on = active();
  $("state").textContent = on ? "Active" : "Arrêtée";
  $("state").className = on ? "" : "off";
  $("gpuName").textContent = gpu().name;
  $("gpuMode").textContent = gpu().mode;
  $("power").innerHTML =
    ico(on ? "stop" : "play", 14) + (on ? "Arrêter" : "Démarrer");
  $("power").className = on ? "" : "start";
  $("rval").textContent = S.budget ? S.budget + " tokens" : "Illimité";
  $("cval").textContent = fmt(S.context, 0);
  $("idle").textContent = "Arrêt après " + S.idle + " min";
  tick();
  perf();
}
function runSession() {
  if (limit() <= 0) {
    toast("Solde simulé épuisé. Réinitialise-le dans les paramètres.");
    return false;
  }
  highWater = 0;
  start = last = Date.now();
  stopped = contextCost = 0;
  samples = [];
  panel();
  return true;
}
function stopSession() {
  if (!active()) return;
  if (stream) finish(true);
  stopped = elapsed();
  contextCost = nowCost();
  S.spent = Math.min(S.initial, S.spent + contextCost);
  start = null;
  samples = [];
  save();
  panel();
}
function toggle() {
  if (active()) {
    stopSession();
    toast("Session simulée arrêtée");
  } else if (runSession()) toast("Session simulée démarrée");
}
function configure(field, k) {
  if (stream) {
    toast("Termine la réponse avant de changer de configuration.");
    return;
  }
  if (field === "profile" && k !== S.profile) {
    stopSession();
    S.profile = k;
    contextCost = stopped = 0;
    samples = [];
  } else if (field !== "profile") S[field] = Number(k);
  save();
  panel();
}
