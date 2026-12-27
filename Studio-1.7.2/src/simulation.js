function reply(q) {
  const t = clean(q),
    match = records.find((r) => clean(r[1]) === t);
  if (match) return match[2];
  if (/a100|l4|blackwell|\bg4\b|gpu|vram|credit/.test(t)) {
    if (/blackwell|g4/.test(t))
      return "Le compte était éligible à la G4 lors du diagnostic. La campagne nocturne du 20 décembre a renvoyé 12 erreurs HTTP 503. Aucune Blackwell n’a été mesurée. Ouvre « Disponibilité GPU » pour consulter les horaires.";
    return "**A100 ou L4 ?**\n\nSur les essais V3.4, l’A100 a atteint 71,28 tokens/s contre 13,14 pour la L4 hybride, soit environ 5,43 fois son débit.\n\nÀ pleine charge, un million de tokens décodés revient à environ 51,05 crédits sur A100 et 57,72 sur L4. La préparation de la VM est exclue.\n\nPour une session courte, compare aussi le temps de préparation. Sur A100, la compilation seule a duré plus de 15 minutes.";
  }
  if (/sql/.test(t))
    return "Exemple SQL de regroupement des débits par GPU.\n\n```sql\nSELECT gpu, AVG(tok_s) AS debit_moyen\nFROM mesures\nGROUP BY gpu;\n```\n\nCet exemple suppose une table mesures avec les colonnes gpu et tok_s.";
  if (/c\+\+/.test(t))
    return "Voici la version C++ de notre exemple de liste inversée.\n\n```cpp\n#include <vector>\nstd::vector<int> inverse(const std::vector<int>& v) {\n    return {v.rbegin(), v.rend()};\n}\n```";
  if (/python|liste|code/.test(t))
    return "Exemple Python du benchmark V3.4\n\n" + records[1][2];
  if (/parallel|thread|hpc|matrice/.test(t))
    return "Une multiplication matrice-vecteur lit beaucoup de données pour peu d’opérations. Quand les cœurs saturent la bande passante mémoire, chaque thread supplémentaire doit attendre son tour. La synchronisation peut alors ralentir le calcul.\n\nDans nos essais sur L4, le débit de décodage plafonnait à **12,81 tokens/s** à 6 comme à 8 threads. Un profilage permettrait d’en identifier la cause.";
  if (/moe|expert|mistral|nano/.test(t))
    return "**Mixture of Experts**\n\nUn routeur choisit, pour chaque token, une petite partie des experts du réseau. Nano contient environ 95 milliards de paramètres, dont 7 milliards actifs par token.\n\nLes autres experts doivent rester accessibles. Les 54,04 Gio de poids du modèle tiennent sur notre A100. Sur la L4, une partie des experts reste en mémoire système.";
  if (/raisonnement|budget|latence/.test(t))
    return "Le budget limite le nombre de tokens utilisés avant le début de la réponse visible. Sur L4, avec 32 tokens, la latence médiane de réponse complète est passée de **14,73 s à 6,98 s** sur dix questions. Ce petit échantillon ne permet pas de choisir le meilleur budget pour tous les usages.";
  if (/^(salut|bonjour|hello|coucou|yo)\b/.test(t))
    return "Bonjour Foucault ! Je suis le simulateur local de ComputePilot. Je peux te montrer les résultats A100 et L4, expliquer le calcul parallèle ou rejouer un exemple de code. Utilise le bouton + pour retrouver les dix questions de test.";
  return "Je fonctionne en **simulation locale**. Cette question ne figure pas dans mes exemples.\n\nEssaie « Compare les GPU », « Explique le MoE » ou utilise le bouton + pour rejouer une des dix questions de référence. Une réponse libre nécessitera un moteur d’inférence connecté.";
}
