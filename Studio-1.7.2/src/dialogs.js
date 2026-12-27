const d = $("dialog");
function close() {
  d.close();
  page = "";
}
function modal(key, title, html, wide = false) {
  page = key;
  hidePanels();
  d.className = wide ? "wide" : "";
  d.innerHTML =
    '<div class="row heading"><h2 id="modalTitle">' +
    esc(title) +
    "</h2>" +
    cmd("close", "Fermer", "close") +
    "</div>" +
    html;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}
function option(a, k, t, desc, active = false) {
  return (
    '<button class="choice ' +
    (active ? "active" : "") +
    '" data-act="' +
    a +
    '" data-k="' +
    k +
    '"><span>' +
    esc(t) +
    "<small>" +
    esc(desc) +
    "</small></span><i>" +
    ico(active ? "check" : "chev", 16) +
    "</i></button>"
  );
}
function table(h, rows) {
  return (
    '<div class="tbl"><table><thead><tr>' +
    h.map((a) => "<th>" + esc(a) + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (r) =>
          "<tr>" + r.map((a) => "<td>" + esc(a) + "</td>").join("") + "</tr>",
      )
      .join("") +
    "</tbody></table></div>"
  );
}
function settings() {
  modal(
    "settings",
    "Paramètres",
    `<p>Les réglages et conversations restent dans ce navigateur. Aucune connexion externe.</p>
 <label class="field"><span>Démarrer à l’envoi<small>Autoriser un message à démarrer le simulateur. L’ouverture de Studio ne lance rien.</small></span><input id="startOnSend" type="checkbox" ${S.startOnSend ? "checked" : ""}></label>
 <label class="field">Arrêt après inactivité<select id="mins">${[1, 5, 10, 15, 30, 60].map((v) => '<option value="' + v + '" ' + (S.idle === v ? "selected" : "") + ">" + v + " min</option>").join("")}</select></label>
 <label class="field">Plafond simulé par session (cr)<input id="budget" type="number" step=".01" min=".01" max="200" value="${S.ceiling}"></label>
 <label class="field">Solde initial simulé (cr)<input id="balance" type="number" step=".01" min="0" max="200" value="${S.initial}"></label>
 <small>Un plafond inférieur au coût engagé arrête la simulation sans remboursement.</small><p id="error" role="alert" class="danger"></p>
 <div class="actions">${cmd("reset", "Rétablir le solde fictif", "", "", "secondary")}${cmd("apply", "Enregistrer", "", "", "primary")}</div>
 <div class="line"></div><div class="row">${cmd("exportAll", "Exporter les chats", "download", "", "secondary")}${cmd("clear", "Effacer les chats", "", "", "secondary danger")}</div>`,
  );
}
function bench(tab = "compare") {
  let tabs = [
    ["compare", "Comparatif"],
    ["a", "A100"],
    ["l", "L4"],
  ]
    .map(([k, t]) => cmd("bench", t, "", k, k === tab ? "chosen" : "tab"))
    .join("");
  let html =
    tab === "compare"
      ? table(
          ["Médianes", "L4 hybride", "A100 GPU"],
          [
            ["Décodage", "13,14 tok/s", "71,28 tok/s"],
            ["Premier token", "1,144 s", "0,111 s"],
            ["Premier texte", "3,713 s", "0,593 s"],
            ["Réponse complète", "6,982 s", "1,120 s"],
            ["VRAM", "18,72 Gio", "53,18 Gio"],
            ["Tarif observé", "2,73 cr/h", "13,10 cr/h"],
            ["Million de tokens¹", "57,72 cr", "51,05 cr"],
          ],
        ) +
        "<p>¹ Estimation en décodage continu, hors préparation et traitement des entrées. Le débit médian observé sur A100 est 5,43 fois celui de la L4.</p>"
      : tab === "a"
        ? table(
            ["Sujet", "tok/s", "1er token", "Visible", "Total", "Tokens"],
            records.map((r) => [
              r[0],
              fmt(r[3]),
              fmt(r[4] * 1000, 0) + " ms",
              fmt(r[5], 3) + " s",
              fmt(r[6], 3) + " s",
              r[7],
            ]),
          ) +
          "<h3>Réponses enregistrées</h3>" +
          records
            .map(
              (r, i) =>
                "<details><summary>" +
                esc(r[1]) +
                '</summary><div class="msg">' +
                rich(r[2]) +
                "</div>" +
                cmd("ex", "Ouvrir dans le chat", "chat", i, "secondary") +
                "</details>",
            )
            .join("")
        : table(
            ["Raisonnement", "tok/s", "1er texte", "Durée", "Note indicative"],
            [
              [32, "13,14", "3,71 s", "6,98 s", "20/20"],
              [48, "12,99", "4,91 s", "8,37 s", "19/20"],
              [64, "12,92", "6,19 s", "9,73 s", "19/20"],
              [128, "13,07", "8,92 s", "14,56 s", "20/20"],
              [256, "13,05", "8,94 s", "14,66 s", "20/20"],
              ["Illimité", "13,01", "8,93 s", "14,73 s", "20/20"],
            ],
          );
  modal(
    "bench",
    "Benchmarks · Mistral Nano",
    '<div class="tabs">' +
      tabs +
      "</div>" +
      html +
      "<p>Campagnes V3.4 · 10 questions · contexte de 2 048 tokens. Comparaison à 32 tokens de raisonnement. Neuf entrées A100 avaient des accents corrompus. Les questions affichées ont été corrigées, les mesures restent celles de l’essai original.</p>" +
      cmd("csv", "Exporter les mesures A100", "download", "", "secondary"),
    true,
  );
}
function download(name, data, type = "application/json") {
  let url = URL.createObjectURL(new Blob([data], { type })),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function exportCSV() {
  let a = [
    [
      "Sujet",
      "Debit_tok_s",
      "TTFT_s",
      "Visible_s",
      "Duree_s",
      "Tokens_generes",
      "Tokens_reponse",
      "Encodage_original",
    ],
    ...records.map((r) => [
      r[0],
      ...r.slice(3).map((n) => String(n).replace(".", ",")),
      r[0] === "HPC" ? "intact" : "altéré",
    ]),
  ];
  download(
    "A100-mesures.csv",
    "\ufeff" + a.map((r) => r.join(";")).join("\r\n"),
    "text/csv;charset=utf-8",
  );
}
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Réponse copiée");
  } catch {
    modal(
      "copy",
      "Copier la réponse",
      '<textarea id="copytext" readonly>' +
        esc(text) +
        "</textarea><p>Copie le texte sélectionné avec Ctrl + C ou ⌘ + C.</p>",
    );
    $("copytext").select();
  }
}
let edit;
function act(a, k) {
  if (Object.hasOwn(cpPages, a)) return cpShow(a);
  if (a === "plan") return cpPlan();
  if (a === "chatHome") return cpLeave();
  if (["new", "open", "ex", "insert"].includes(a) && cpPage) cpLeave();
  if (
    [
      "settings",
      "gpu",
      "profile",
      "reason",
      "context",
      "edit",
      "sample",
    ].includes(a) &&
    stream
  ) {
    toast("Termine ou interromps la réponse en cours.");
    return;
  }
  switch (a) {
    case "close":
      close();
      break;
    case "nav":
      drawer(true);
      break;
    case "right":
      drawer(false);
      break;
    case "new":
      switchTo(null);
      $("prompt").focus();
      break;
    case "search":
      $("search").hidden = !$("search").hidden;
      $("search").value = "";
      $("search").focus();
      recent();
      break;
    case "hint":
      insert(
        [
          records[1][1],
          "Compare les performances de l’A100 et de la L4 pour Mistral Nano.",
          "Comment fonctionne un modèle MoE et où sont stockés ses experts ?",
        ][+k],
      );
      break;
    case "ex":
      close();
      example(+k);
      break;
    case "open":
      switchTo(S.history.find((c) => c.id == k));
      break;
    case "edit":
      edit = S.history.find((c) => c.id == k);
      modal(
        a,
        "Conversation",
        '<input id="rename" maxlength="80" style="width:100%" value="' +
          esc(edit.title) +
          '"><div class="actions">' +
          cmd("del", "Supprimer", "", "", "secondary danger") +
          cmd("one", "Exporter", "download", "", "secondary") +
          cmd("rename", "Enregistrer", "", "", "primary") +
          "</div>",
      );
      break;
    case "one":
      download("chat-" + edit.id + ".json", JSON.stringify(edit, null, 2));
      break;
    case "rename":
      edit.title = $("rename").value.trim() || edit.title;
      save();
      recent();
      close();
      break;
    case "del":
    case "clear":
      modal(
        a,
        "Confirmer la suppression",
        "<p>" +
          (a === "del"
            ? "Supprimer cette conversation ?"
            : "Supprimer tout l’historique de ce navigateur ? Les exemples intégrés resteront disponibles.") +
          '</p><div class="actions">' +
          cmd("close", "Annuler", "", "", "secondary") +
          cmd("remove", "Supprimer", "", a, "primary") +
          "</div>",
      );
      break;
    case "remove":
      S.history = k === "del" ? S.history.filter((c) => c !== edit) : [];
      if (cur === edit || k === "clear") switchTo(null);
      save();
      recent();
      close();
      break;
    case "send":
      send();
      break;
    case "copy":
      copyText(cur.messages[k].text);
      break;
    case "again":
      if (!stream) send(cur.messages[+k - 1].text, true);
      break;
    case "sample":
      modal(
        a,
        "Insérer une question de test",
        "<p>Retrouve les dix questions du benchmark V3.4. Sélectionne une question pour la modifier avant envoi.</p>" +
          records.map((r, i) => option("insert", i, r[0], r[1])).join(""),
      );
      break;
    case "insert":
      close();
      insert(records[k][1]);
      break;
    case "power":
      toggle();
      break;
    case "gpu":
      modal(
        a,
        "Accélérateur simulé",
        "<p>Changer de carte arrête la simulation et conserve les coûts fictifs déjà comptés.</p>" +
          Object.entries(profiles)
            .map(([id, g]) =>
              option(
                "profile",
                id,
                g.name,
                g.mode +
                  " · " +
                  fmt(g.price) +
                  " cr/h · " +
                  fmt(g.speed) +
                  " tok/s",
                id === S.profile,
              ),
            )
            .join("") +
          "<p>La Blackwell n’a pas encore de mesures de référence.</p>" +
          cmd(
            "avail",
            "Consulter la disponibilité",
            "activity",
            "",
            "secondary",
          ),
      );
      break;
    case "profile":
    case "budget":
    case "setcontext":
      close();
      configure(a === "setcontext" ? "context" : a, k);
      break;
    case "reason":
      modal(
        a,
        "Budget de raisonnement",
        "<p>Ce réglage fait varier le délai simulé avant le texte visible. La qualité des exemples reste identique.</p>" +
          [32, 48, 64, 128, 256, 0]
            .map((n) =>
              option(
                "budget",
                n,
                n ? n + " tokens" : "Illimité",
                n === 32
                  ? "Référence V3.4"
                  : n
                    ? "Délai calculé sur ce plafond"
                    : "Simulation avec 160 tokens",
                n === S.budget,
              ),
            )
            .join(""),
      );
      break;
    case "context":
      modal(
        a,
        "Fenêtre de contexte",
        "<p>Estimation locale de 4 caractères par token. Cette limite inclut la conversation et la réponse.</p>" +
          [2048, 4096, 8192, 16384, 32768]
            .map((n) =>
              option(
                "setcontext",
                n,
                fmt(n, 0) + " tokens",
                n === 2048 ? "Référence V3.4" : "Simulation uniquement",
                n === S.context,
              ),
            )
            .join(""),
      );
      break;
    case "settings":
      settings();
      break;
    case "apply":
      if (
        !$("budget").value ||
        !$("balance").value ||
        !$("budget").checkValidity() ||
        !$("balance").checkValidity() ||
        +$("balance").value < S.spent + nowCost()
      ) {
        $("error").textContent =
          "Vérifie les montants. Le solde initial doit couvrir les coûts cumulés.";
        break;
      }
      const accrued = nowCost();
      if (
        active() &&
        (+$("budget").value <= accrued ||
          +$("balance").value <= S.spent + accrued)
      ) {
        stopSession();
        if (+$("balance").value < S.spent) {
          $("error").textContent =
            "Le solde initial doit couvrir les dépenses acquises.";
          return;
        }
      }
      S.idle = +$("mins").value;
      S.ceiling = +$("budget").value;
      S.initial = +$("balance").value;
      S.startOnSend = $("startOnSend").checked;
      save();
      close();
      panel();
      toast("Paramètres enregistrés");
      break;
    case "reset":
      stopSession();
      S.spent = 0;
      S.initial = defaults.initial;
      stopped = contextCost = 0;
      save();
      close();
      panel();
      toast("Solde fictif réinitialisé · simulation arrêtée");
      break;
    case "exportAll":
      download("ComputePilot-chats.json", JSON.stringify(S.history, null, 2));
      break;
    case "bench":
      bench(k || "compare");
      break;
    case "csv":
      exportCSV();
      break;
    case "model":
      modal(
        a,
        "Mistral Nano",
        "<p>NemoChonk Nano 95B-A7B Preview · BF16 / MXFP4</p>" +
          row("Paramètres", "95 milliards") +
          row("Actifs par token", "7 milliards") +
          row("Poids GGUF", "54,04 Gio") +
          row("Moteur des essais", "llama.cpp") +
          row("Exécution actuelle", "Simulation locale") +
          '<div class="actions">' +
          cmd("bench", "Mesures V3.4", "bars", "", "primary") +
          "</div>",
      );
      break;
    case "credits":
      modal(
        a,
        "Crédits simulés",
        "<p>Ce budget fictif est enregistré dans ton navigateur. La simulation ne réserve aucun GPU et ne consomme aucun crédit Colab. Tu peux rétablir les 200 crédits fictifs dans les paramètres.</p>" +
          row("Coût d’une session", "Durée (h) × tarif") +
          row("Tarif", fmt(gpu().price) + " cr/h") +
          row("Plafond par session", fmt(S.ceiling) + " cr") +
          row("Coût total simulé", fmt(S.spent + nowCost(), 4) + " cr") +
          "<p>Le compteur tourne aussi pendant les temps morts. À la fermeture de la page, la simulation s’arrête. Le coût affiché sous une réponse concerne uniquement sa génération.</p>",
      );
      break;
    case "about":
      modal(
        a,
        "ComputePilot · v1.7.2",
        "<p>Le volet Campagnes lit uniquement les journaux ComputePilot locaux. Chat de démonstration. Les réponses proviennent des essais de Mistral Nano et de scénarios écrits pour le projet. Aucun modèle ne tourne sur cette machine.</p><p>Les performances au repos reprennent les références V3.4. Pendant la génération, le débit et les délais sont simulés. Le compteur et les crédits sont fictifs. L’arrêt du GPU est sans effet sur tes sessions Colab.</p><p>" +
          (persistent
            ? "Historique stocké dans ce navigateur. Utilise le même fichier et le même navigateur pour le retrouver."
            : "Le stockage persistant est indisponible. Exporte tes conversations avant de fermer.") +
          "</p>" +
          cmd("bench", "Voir les benchmarks", "bars", "", "primary"),
      );
      break;
  }
}
