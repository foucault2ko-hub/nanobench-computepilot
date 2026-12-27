# NanoBench · comparaison des configurations d’inférence

## Résultats disponibles au 20 décembre 2026

Le rapport NanoBench-GPU.html s’ouvre hors ligne. Les médianes de comparaison à 32 tokens de raisonnement proviennent du tableau « comparison » du rapport Blackwell. Les taux de crédits par heure sont ceux des sessions observées. Les calculs de coût supposent un décodage continu à débit médian, avec une option de pause facturée. Ils excluent la compilation, le chargement, le traitement des entrées et les autres temps de session.

- A100.csv contient les dix questions chronométrées de resultats.json, après exclusion de la chauffe et du contrôle. Les temps sont en secondes, les débits en tokens par seconde. « generated » compte tous les tokens générés, « reason » le raisonnement et « response » le texte de réponse. Les marqueurs de structure peuvent faire différer la somme du total. Les thèmes ont été réencodés pour la lecture.
- L4.csv reprend les médianes des six budgets de ComputePilot Studio. La ligne 32 utilise les valeurs plus précises du rapport Blackwell. Les autres sont arrondies. Les deux CSV s’ouvrent avec le séparateur point-virgule et la virgule décimale.
- mesures.json alimente le rapport. profil_A100.json documente les poids, le moteur, les options du serveur et les échantillons de télémétrie associés aux dix requêtes. Le débit GPU indiqué dans le rapport correspond à la génération. Le pourcentage d’utilisation GPU ne mesure pas un pourcentage du maximum théorique de FLOPS.
- questions_UTF8.json contient les questions corrigées pour le prochain test de chat. Neuf libellés de requêtes A100 avaient des caractères altérés. Ne pas traiter les résultats historiques comme une comparaison appariée de qualité.

## Prochaine session contrôlée

Le script nano_bench.py ne réserve aucune machine, ne lance pas de serveur et ne restitue aucune ressource. Il a été testé avec des réponses synthétiques, sans nouveau passage GPU. Les seules requêtes prévues avec l’option --run s’adressent à un llama-server Nano 95B déjà chargé sur la même machine. Une session Colab existante continue de consommer ses unités au tarif en vigueur.

1. Utiliser la même révision GGUF, le même moteur, une fenêtre de 2 048 tokens, un seul flux, les mêmes tailles de lot et la même graine sur chaque configuration. Relever le modèle de CPU, la RAM, le tarif, la VRAM, les temps de préparation et les tenseurs effectivement placés sur CPU et GPU. Vérifier la marge mémoire avant tout essai. Ne pas copier le placement intégral de l’A100 sur L4.
2. À matériel fixe sur A100, comparer le placement de référence puis un placement hybride dont les experts sur CPU approchent le placement observé sur L4. Vérifier les journaux de placement, car une même consommation de VRAM ne garantit pas les mêmes tenseurs. Ensuite, sur L4, garder le placement fixe et comparer 2, 4 et 6 threads. Tester un second placement seulement si la RAM et la VRAM le permettent. Changer une seule variable par série.
3. Pour chaque profil, choisir une étiquette distincte indiquant GPU, placement et threads. Exemple une fois le serveur prêt, depuis le même environnement que ce serveur.

```bash
python nano_bench.py --profil A100-reference-6t --port 18763 --run
```

Sans --run, seul le plan s’affiche. Avec --run, le script effectue une chauffe exclue puis trois répétitions par longueur, en ordre alterné. Il conserve les réponses de mesure dans un nouveau fichier JSONL du dossier mesures-nano. Les sorties de texte ne sont pas conservées. Une erreur de longueur, de réutilisation déclarée du cache ou de troncature interrompt la série. Ne pas combiner des profils dont les empreintes des entrées divergent à longueur égale.

4. Pour 64, 512 et 1 536 tokens en entrée, comparer séparément les médianes et les étendues de prompt_ms et predicted_per_second. Les 128 tokens forcés de la route /completion évaluent le moteur. Ils n’évaluent ni le délai avant le premier texte visible ni la qualité du chat. Si les écarts sont du même ordre que la dispersion, répéter les séries en ordre inverse. Une forte baisse en passant en hybride sur une même carte appuierait l’hypothèse du placement. Pour distinguer CPU, bande passante RAM et transferts PCIe, compléter par des compteurs matériels synchronisés.
5. Pour le chat, rejouer les dix questions UTF-8 à 32 puis 128 tokens de raisonnement, trois répétitions après chauffe. Relever le premier token, le premier texte visible, la réponse entière, les tokens utiles et les erreurs. Évaluer la justesse séparément. Comptabiliser l’intégralité de la session et vérifier la libération de la machine.

Références techniques

- [Modèle Mistral](https://huggingface.co/mistralai/NemoChonk-Nano-95B-A7B-Preview)
- [Conversion GGUF utilisée](https://huggingface.co/ox-ox/NemoChonk-Nano-95B-A7B-Preview-GGUF)
- [Serveur llama.cpp](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md)
