document.addEventListener("click", (e) => {
  let b = e.target.closest("button[data-act]");
  if (b) act(b.dataset.act, b.dataset.k);
});
d.addEventListener("click", (e) => {
  if (e.target === d) {
    let r = d.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      close();
  }
});
$("search").oninput = recent;
$("prompt").oninput = resize;
$("prompt").onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    send();
  }
};
document.onkeydown = (e) => {
  if (e.key === "Escape" && !d.open) hidePanels();
};
window.addEventListener("pagehide", () => {
  stopSession();
  save();
});
// Une ouverture, même après une session active, reste sans effet sur le compteur.
panel();
render();
setInterval(() => {
  tick();
  if (stream) {
    samples.push(gpu().speed * (1 + 0.012 * Math.sin(samples.length * 1.52)));
    perf();
  }
}, 250);

if (storageWarning) toast(storageWarning);
if (cpPreview) {
  cpSelected = "day";
  cpShow("campaigns");
}
