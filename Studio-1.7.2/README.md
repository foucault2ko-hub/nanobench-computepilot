# ComputePilot Studio 1.7.2

Cette mise à jour de l’interface pour Studio 1.7.1 ajoute une synthèse dans **Campagnes**. Elle ne modifie ni le moteur de recherche GPU, ni la passerelle, ni les bases de données.

## Consulter la démonstration

Ouvrir `dist/preview.html` dans le navigateur. Les données sont figées au 20 décembre 2026 à 16 h 01, heure de Paris. L’extrait de jour comporte douze essais G4 dont seuls les deux premiers sont datés. L’essai nº 12 est donc le dernier résultat et le nº 2 le dernier point daté. Le départ prévu ne compte pas comme un essai terminé.

La série de 503 compte les erreurs d’indisponibilité consécutives à la fin du journal sélectionné. Une attribution ou un autre résultat interrompt la série. Le nombre d’essais avant le plafond ne garantit aucune relance. Un tiret indique un plafond inconnu.

## Appliquer la mise à jour sous Windows avec Ubuntu WSL

1. Décompresser entièrement l’archive. La passerelle Studio 1.7.1 doit déjà être installée dans `~/projets-colab/compute-pilot-studio-v1.7` sous Ubuntu.
2. Terminer tout travail de simulation en cours dans le navigateur. Exécuter `Mettre-a-jour-1.7.2.cmd` depuis le dossier décompressé. Le script ne démarre et n’arrête aucun service.
3. Après confirmation, recharger la page [Studio local](http://127.0.0.1:8767/) et ouvrir **Campagnes**. Vérifier la mention 1.7.2.

Les fichiers à remplacer sont comparés à la version 1.7.1. Si une différence locale est détectée, le script s’arrête avant l’écriture. Conserver les modifications locales et comparer les fichiers. Le chemin de la sauvegarde est affiché en cas de mise à jour. Pour revenir en arrière, restaurer les fichiers sauvegardés aux mêmes emplacements dans le dossier Studio, puis recharger la page.

## Validation hors ligne

Depuis le dossier extrait, lancer `node --test tests/*.test.cjs` avec Node 24, puis `python3 -B -X utf8 assemble.py --preview`. Le premier contrôle vérifie les calculs, le contenu HTML de la synthèse, le planificateur et les règles de simulation. Le second reconstruit les deux pages autonomes. La page connectée nécessite la passerelle existante.
