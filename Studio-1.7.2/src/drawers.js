let opener = null,
  opened = null;
function hidePanels() {
  if (!opened) return;
  document.querySelector("main").inert = false;
  for (const aside of [$("nav"), $("stats")]) {
    aside.inert = false;
    aside.removeAttribute("aria-modal");
    aside.removeAttribute("role");
  }
  $("layout").classList.remove("showNav", "showStats");
  $("veil").hidden = true;
  opened = null;
  opener?.setAttribute("aria-expanded", "false");
  opener?.focus();
  opener = null;
}
function drawer(left) {
  let compact = matchMedia(
    left ? "(max-width:805px)" : "(max-width:1040px)",
  ).matches;
  if (!compact) {
    $("layout").classList.toggle(left ? "fold" : "hideStats");
    return;
  }
  if (opened) {
    hidePanels();
    return;
  }
  opener = left ? $("menu") : document.querySelector("header .right");
  opener.setAttribute("aria-expanded", "true");
  opened = left ? $("nav") : $("stats");
  $("layout").classList.add(left ? "showNav" : "showStats");
  $("veil").hidden = false;
  document.querySelector("main").inert = true;
  $(left ? "stats" : "nav").inert = true;
  opened.setAttribute("role", "dialog");
  opened.setAttribute("aria-modal", "true");
  opened.querySelector(left ? "[data-act=nav]" : "#closepanel").focus();
}
document.addEventListener("keydown", (e) => {
  if (!opened || e.key !== "Tab") return;
  const items = all("button,input,select,textarea", opened).filter(
    (x) => !x.disabled && x.getClientRects().length,
  );
  if (e.shiftKey && document.activeElement === items[0]) {
    e.preventDefault();
    items.at(-1).focus();
  } else if (!e.shiftKey && document.activeElement === items.at(-1)) {
    e.preventDefault();
    items[0].focus();
  }
});
$("veil").onclick = hidePanels;
window.addEventListener("resize", hidePanels);
