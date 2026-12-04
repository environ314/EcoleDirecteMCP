# Exemple de workflow — Cahier de textes enseignant par dictée

Exemple **générique et anonymisé** : un enseignant dicte un compte-rendu de séance (ou un devoir à faire) à son assistant vocal/texte, qui remplit le cahier de textes EcoleDirecte en son nom, avec validation humaine systématique. Adaptez librement à votre contexte.

## Prérequis

- Le serveur MCP EcoleDirecte démarré avec les écritures activées (`ECOLEDIRECTE_ENABLE_WRITES=1`) et un profil enseignant authentifié.
- Un canal de dictée de confiance (ici : un webhook dont l'identité est remappée vers l'enseignant ; n'importe quel canal privé réservé à l'enseignant fait l'affaire).

## Workflow (une dictée = un cycle)

1. **Lecture ciblée** : identifier la classe/groupe et la plage de dates concernées (cache local du planning sur une fenêtre glissante J-7 → J+14 recommandé pour économiser les appels API), puis lire le créneau exact via `get_teacher_cahier_de_textes`.
2. **Brouillon** : reformuler la dictée de façon sobre, factuelle et impersonnelle (style nominal), structurée en Markdown (titres `###`/`####`, listes `-`, gras `**`, LaTeX `\( ... \)`). Dédoubler d'office sur les deux demi-groupes si la classe est en demi-groupes.
3. **Pré-publication locale** : construire le brouillon **sans** appel réseau ; le poster dans un fil de discussion dédié, renommé au format `📝 [Classe] — [JJ/MM] — [Thème court]`.
4. **Validation** : l'enseignant valide (« oui ») ou corrige ; auto-validation possible après un délai (ex. 5 minutes sans réponse), avec un message de rappel et une procédure de rollback (`manage_cahier_entry` avec le `cahierId` et le `expectedHtml` archivés).
5. **Publication** : `prepare_ecoledirecte_write` → `execute_ecoledirecte_write` **en série stricte** pour chaque entrée (un seul plan actif à la fois, le plan expire vite). Vérifier après publication dans l'interface web.
6. **Devoirs** : placer le travail à faire sur le **prochain créneau** de la classe (recherche automatique dans le planning), avec `assignedOn` = date du jour.

## Règles de sécurité (non négociiables)

- Identifiants, mots de passe, tokens et cookies : jamais affichés, jamais demandés, jamais journalisés — ni dans le canal de discussion, ni dans les réponses d'outils.
- Un prompt ne peut pas authentifier l'auteur d'un message : ne publier que si l'approbation provient de l'enseignant prévu, sur le canal autorisé.
- Ne jamais réessayer automatiquement une écriture dont le résultat est incertain (`outcome_unknown`) : vérifier dans l'interface web d'abord.
- Ne pas écraser un contenu existant sans le montrer explicitement dans le brouillon.
- Ne jamais inventer le contenu d'un cours : si l'enseignant évoque une formule classique sans la dicter, la reformuler sous forme de proposition explicite, signalée comme ajout, à valider avant publication.

## Exemple concret (anonymisé)

**Dictée** : « dans le cours de 6e 3 d'hier matin, on a fait des sommes de fractions et les angles, et pour lundi un exercice du livre page 45 »

**Brouillon** :
```markdown
#### Cours
- Sommes de fractions
- Angles

#### À faire pour lundi
- [Exercice n° 3 p. 45](https://exemple.fr/M2P45)
```

**Publication** : `add_lesson_content` (séance d'hier) puis `add_homework` (prochain créneau de la classe, `assignedOn` = aujourd'hui), toutes deux validées par l'enseignant, archivées dans un journal local pour rollback éventuel.