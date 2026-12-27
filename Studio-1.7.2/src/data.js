const records=[
  [
    "mathématiques",
    "Calcule la somme des entiers pairs de 2 à 40 inclus. Justifie en une phrase.",
    "La somme vaut **420**, car il s’agit de 20 termes en progression arithmétique de raison 2, donc \\(S=\\frac{20(2+40)}{2}=420\\).",
    71.323,
    0.1105,
    0.5933,
    1.1665,
    76,
    41
  ],
  [
    "programmation",
    "Écris une fonction Python qui inverse une liste sans modifier l’original. Donne un exemple court.",
    "```python\ndef inverse_liste(liste):\n    return liste[::-1]\n\n# Exemple\noriginal = [1, 2, 3, 4]\nresultat = inverse_liste(original)\n\nprint(resultat)  # [4, 3, 2, 1]\nprint(original)  # [1, 2, 3, 4]\n```\n\nLa fonction crée une nouvelle liste inversée sans modifier l’originale.",
    71.62,
    0.1086,
    0.5923,
    1.8864,
    128,
    93
  ],
  [
    "histoire",
    "Explique en deux phrases le rôle de l’imprimerie dans la Renaissance européenne.",
    "L’imprimerie a facilité la diffusion rapide et à grande échelle des textes, favorisant la circulation des idées humanistes, scientifiques et religieuses. Elle a ainsi contribué à l’essor de la culture, de l’éducation et de la Réforme protestante au XVIᵉ siècle.",
    71.439,
    0.1083,
    0.5916,
    1.3726,
    91,
    55
  ],
  [
    "traduction",
    "Traduis uniquement en anglais naturel cette phrase : Le train avait déjà quitté la gare quand nous sommes arrivés.",
    "The train had already left the station when we arrived.",
    70.819,
    0.1116,
    0.5944,
    0.7516,
    46,
    11
  ],
  [
    "logique",
    "Alice arrive avant Bilal. Chloé arrive après Bilal. Donne leur ordre d’arrivée et explique en une phrase.",
    "L’ordre d’arrivée est **Alice, Bilal, puis Chloé**, car Alice arrive avant Bilal et Chloé arrive après Bilal.",
    71.244,
    0.1141,
    0.5963,
    1.045,
    67,
    32
  ],
  [
    "finance",
    "Un placement fictif de 1000 euros rapporte 3 % par an pendant deux ans, intérêts composés. Quel montant final hors frais ? Réponse brève.",
    "1 060,90 € (1000 × 1,03²).",
    70.449,
    0.1199,
    0.6079,
    0.8343,
    51,
    16
  ],
  [
    "HPC",
    "Pourquoi doubler le nombre de threads peut-il ralentir une multiplication matrice-vecteur ? Donne deux causes en trois phrases.",
    "Doubler les threads peut augmenter les coûts de synchronisation, de partage des données et de communication entre cœurs.  \nDe plus, la mémoire cache et les bandes passantes mémoire peuvent devenir des goulots d’étranglement, rendant chaque thread moins efficace.",
    71.445,
    0.1093,
    0.592,
    1.3596,
    90,
    55
  ],
  [
    "rédaction",
    "Rédige un courriel de deux phrases pour remercier une collègue de son aide sur un projet.",
    "Je te remercie sincèrement pour ton aide précieuse sur le projet. Ton soutien a grandement facilité notre travail et je te suis très reconnaissant(e).",
    70.763,
    0.1079,
    0.5918,
    1.0309,
    66,
    31
  ],
  [
    "physique",
    "Une voiture roule à vitesse constante de 72 km/h. Quelle distance parcourt-elle en 15 secondes ? Montre la conversion.",
    "Conversion de la vitesse :\n\n\\[\n72\\ \\text{km/h} = 72 \\times \\frac{1000\\ \\text{m}}{3600\\ \\text{s}} = 20\\ \\text{m/s}\n\\]\n\nDistance parcourue en 15 secondes :\n\n\\[\nd = v \\times t = 20 \\times 15 = \\boxed{300\\ \\text{m}}\n\\]\n\nLa voiture parcourt donc **300 mètres**, soit **0,3 km**.",
    71.726,
    0.1109,
    0.5928,
    1.9559,
    133,
    98
  ],
  [
    "conversation",
    "Propose deux activités calmes pour un dimanche pluvieux à la maison avec un ami. Réponds en deux phrases.",
    "Préparez un goûter et regardez un film ou une série confortablement installés. Vous pouvez aussi jouer à un jeu de société ou faire un puzzle ensemble.",
    71.051,
    0.1119,
    0.5972,
    1.0735,
    69,
    34
  ]
];
