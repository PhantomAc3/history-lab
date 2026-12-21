# Content schema & authoring guide

History Lab reads three kinds of files at startup:

| Folder | Format | Purpose |
|---|---|---|
| `content/eras/` | `*.json` | Era decks: metadata, topics (readings, flashcards, quizzes), feed ideas (`insights`) and timeline events. |
| `content/dilemmas/` | `*.json` | Branching dilemmas for the Dilemmas section: values, scenes with choices, and a sourced “what actually happened” panel. |
| `content/notes/` | `*.md` | Optional Markdown notes that become reading cards on an existing era/topic. |

Vite bundles these files with `import.meta.glob` (see `src/content/index.ts`), so **restart the
dev server or rebuild after adding or editing files**. Every file is validated by
`src/content/validate.ts`; issues are listed on the **Data → Content pipeline** page. Invalid
entries are skipped with a message instead of breaking the app.

---

## 1. Era deck (`content/eras/<name>.json`)

### Top level

| Field | Type | Required | Notes |
|---|---|---|---|
| `schemaVersion` | `1` | yes | Anything else is rejected. |
| `id` | string | yes | Unique slug, e.g. `"ancient-river-valleys"`. Used by Markdown notes (`era:`). |
| `title` | string | yes | Full title shown on cards and page headers. |
| `shortTitle` | string | no | Shorter label for chips/filters. |
| `period` | `"ancient" \| "medieval" \| "modern" \| "regional"` | yes | Drives the library filter. Unknown values fall back to `"regional"` with a warning. |
| `range` | `{ "start": number, "end": number }` | yes | Display range; `start <= end`; **negative years are BCE**. |
| `summary` | string | yes | 1–3 sentence overview. |
| `topics` | Topic[] | yes | Below. |
| `insights` | Insight[] | no | Standalone short ideas for the Ideas feed. Omit or `[]` for none. |
| `events` | TimelineEvent[] | yes | Below (may be empty). |

### Topic

| Field | Type | Required | Notes |
|---|---|---|---|
| `id` | string | yes | Unique slug, e.g. `"mesopotamia"`. Used in routes (`#/topic/:topicId`) and note frontmatter (`topic:`). |
| `title` | string | yes | |
| `summary` | string | yes | One-line description for cards. |
| `tags` | string[] | no | Shown as `#tag` chips and searchable. |
| `readings` | Reading[] | yes (may be `[]`) | |
| `cards` | Flashcard[] | yes (may be `[]`) | |
| `quizzes` | QuizItem[] | no | Omit or `[]` for none. |

### Reading

| Field | Type | Required | Notes |
|---|---|---|---|
| `id` | string | yes | Unique within the era. Use a readability slug. |
| `title` | string | yes | |
| `body` | string | yes | Lightweight Markdown (see §4). Escape newlines as `\n` in JSON. |
| `sources` | SourceNote[] | no | Strongly encouraged — shown under each reading. |

### Flashcard

| Field | Type | Required | Notes |
|---|---|---|---|
| `id` | string | yes | **Globally unique** across all files — progress is keyed by this id. Prefix with a short era code, e.g. `c-meso-uruk`. |
| `prompt` | string | yes | The question on the front. |
| `answer` | string | yes | The core answer on the back. |
| `detail` | string | no | Extra explanation shown under the answer. |
| `sources` | SourceNote[] | no | Shown on the back and in review sessions. |

### Quiz item

Common fields:

| Field | Type | Required | Notes |
|---|---|---|---|
| `id` | string | yes | Globally unique (shares the namespace with card ids). |
| `type` | `"mcq" \| "short"` | yes | Any other value is rejected. |
| `prompt` | string | yes | |
| `explanation` | string | no | Shown after answering. |
| `cardId` | string | no | Id of a flashcard **in the same topic**. When set, a correct answer grades the card `4` (Good) and a wrong one grades it `1` (Again), unlocking the SM-2 schedule. Unknown ids produce a warning and the link is dropped. |
| `sources` | SourceNote[] | no | |

Multiple choice (`"type": "mcq"`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `options` | string[] | yes | At least 2 non-empty options. |
| `answerIndex` | number (0-based) | yes | Must point to an existing option. |

Short answer (`"type": "short"`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `acceptedAnswers` | string[] | yes | At least one. Matching ignores case, accents, punctuation and extra spaces (`Mohenjo-Daro` = `mohenjo daro`). Wrong dates are still wrong — it is **not** fuzzy matching. |

```json
{
  "id": "q-meso-3",
  "type": "short",
  "prompt": "Name the writing system pressed into clay at Uruk.",
  "acceptedAnswers": ["cuneiform"],
  "explanation": "Optional extra context shown after answering.",
  "cardId": "c-meso-cuneiform",
  "sources": [{ "label": "British Museum", "kind": "reference", "url": "https://www.britishmuseum.org/" }]
}
```

### Timeline event

| Field | Type | Required | Notes |
|---|---|---|---|
| `id` | string | yes | Unique within the era. Referenced by `causes` of later events. |
| `title` | string | yes | |
| `year` | number | yes | Sort key. Negative = BCE. |
| `dateLabel` | string | no | Overrides the formatted year in the UI when the date is fuzzy (`"c. 1780s"`, `"1831–32"`). |
| `summary` | string | yes | A few sentences. |
| `causes` | string[] | no | Ids of events **that contributed to this event** (cause → this effect). Unknown or self-referencing ids are removed with a warning. The reverse “Contributed to” list is derived automatically. |
| `certainty` | `"widely-accepted" \| "debated"` | no | Defaults to `"widely-accepted"`. Use `"debated"` whenever historians disagree — the UI shows a “historians debate this” badge. |
| `sources` | SourceNote[] | no | |

```json
{
  "id": "public-health-act-1848",
  "title": "Public Health Act",
  "year": 1848,
  "summary": "A central health board is created and local boards may manage water, sewers and streets.",
  "causes": ["sanitary-report", "cholera-1832"],
  "certainty": "widely-accepted",
  "sources": [{ "label": "UK Parliament — public health", "kind": "reference", "url": "https://www.parliament.uk/" }]
}
```

### Insight (feed idea)

Short standalone ideas shown as cards in the **Ideas feed** (`#/feed`). They are attached to a
topic inside the same era file.

| Field | Type | Required | Notes |
|---|---|---|---|
| `id` | string | yes | **Globally unique** across cards, quizzes and insights (shares the same namespace). Prefix with a short era code, e.g. `i-meso-`. |
| `topicId` | string | yes | Must be an existing topic id in the *same* era file. An unknown topic drops the insight with a warning. |
| `text` | string | yes | The idea itself — one or two sentences that stand on their own in the feed. |
| `detail` | string | no | Optional extra context revealed under the idea. |
| `source` | string | no | Short provenance label, e.g. `"Reading: Writing begins with accounting"`. |

```json
{
  "id": "i-meso-writing-accounting",
  "topicId": "mesopotamia",
  "text": "Writing was invented to count grain, not to write poetry. The first cuneiform tablets are receipts.",
  "detail": "Around 3200 BCE administrators pressed signs for rations, herds and labour into clay.",
  "source": "Reading: Writing begins with accounting"
}
```

### Source note

| Field | Type | Required | Notes |
|---|---|---|---|
| `label` | string | yes | Human label, e.g. `"British Museum — Mesopotamia collection"`. |
| `kind` | `"public-domain" \| "open-license" \| "reference" \| "own-notes"` | no | Defaults to `"reference"` (shown as a small tag). Use `public-domain` / `open-license` only when the text really is. |
| `url` | string | no | Only `http(s)://` URLs are kept. |
| `note` | string | no | What you took from the source, caveats, translation notes. |

> `reference` means “facts were checked here, the wording here is my own”. Never paste
> copyrighted text into `body`, `summary` or answers without a compatible licence.

---

## 2. Dilemma file (`content/dilemmas/<name>.json`)

Each file is one branching scenario for the **Dilemmas** section. A dilemma is a small directed
graph of scenes: each choice adds weights to a set of values and either leads to another scene or
ends the run. The end screen shows the value profile of the path taken, then the factual history
panel. Scenes and choices should be imagined; the `history` panel must be real, sourced and
clearly separated.

### Top level

| Field | Type | Required | Notes |
|---|---|---|---|
| `schemaVersion` | `1` | yes | Anything else is rejected. |
| `id` | string | yes | Unique slug among dilemma files, e.g. `"flooded-granary"`. Used in `#/dilemmas/:id`. |
| `title` | string | yes | |
| `subtitle` | string | yes | One line shown under the title. |
| `eraLabel` | string | no | Short label shown on cards, e.g. `"The Industrial Revolution"`. Defaults to `"History"`. |
| `eraId` | string | no | Optional existing era id; adds a “Study this era” link at the end. Unknown ids are dropped with a warning. |
| `estimatedMinutes` | number | no | Rough play time; rounded and clamped to 1–30. Defaults to 4. |
| `setting` | string | yes | Sets the scene and your role before the first choice. |
| `start` | string | yes | Id of the scene to open first. Must exist. |
| `values` | DilemmaValue[] | yes | At least **2**. Below. |
| `scenes` | DilemmaScene[] | yes | At least **2** valid scenes. Below. |
| `history` | object | yes | `{ heading, body, sources? }` — `heading` and `body` (Markdown, see §4) are required; `sources` is a SourceNote[]. Shown only after the last choice. |

### Value

| Field | Type | Required | Notes |
|---|---|---|---|
| `id` | string | yes | Short slug, e.g. `"fairness"`. Choices refer to this id. |
| `label` | string | yes | Shown in chips and the results, e.g. `"Fairness"`. |
| `description` | string | yes | What a high score in this value says about the chooser. Shown when it leads the profile. |

### Scene

| Field | Type | Required | Notes |
|---|---|---|---|
| `id` | string | yes | Unique inside this dilemma. |
| `title` | string | no | Optional scene heading, e.g. `"The shortfall"`. |
| `situation` | string | yes | The situation and question for this step. |
| `choices` | DilemmaChoice[] | yes | At least **2** valid choices, or the scene is skipped. |

### Choice

| Field | Type | Required | Notes |
|---|---|---|---|
| `id` | string | yes | Unique inside this dilemma (used to record the path taken for replays/history). |
| `text` | string | yes | What you do. |
| `values` | `{ [valueId]: number }` | yes (may be `{}`) | How strongly this choice expresses each value. Unknown value ids are ignored with a warning; scores are rounded. |
| `next` | string \| `null` | yes | Id of the next scene, or `null` to end the run. A missing id or a link back to the same scene becomes `null` (ending) with a warning. |
| `response` | string | no | Short consequence shown after choosing. For the final choice it appears under “How it ended for you”. |

```json
{
  "schemaVersion": 1,
  "id": "example-dilemma",
  "title": "Example dilemma",
  "subtitle": "A short one-line hook",
  "eraLabel": "The Industrial Revolution",
  "eraId": "industrial-revolution",
  "estimatedMinutes": 5,
  "setting": "You are …",
  "start": "first-scene",
  "values": [
    { "id": "fairness", "label": "Fairness", "description": "You ask who carries the cost." },
    { "id": "order", "label": "Order", "description": "You reach for rules and records." }
  ],
  "scenes": [
    {
      "id": "first-scene",
      "title": "The first scene",
      "situation": "What do you do?",
      "choices": [
        { "id": "a", "text": "Do the first thing.", "values": { "fairness": 2 }, "next": "second-scene", "response": "Something happens." },
        { "id": "b", "text": "End it quickly.", "values": { "order": 2 }, "next": null, "response": "It ends here." }
      ]
    },
    {
      "id": "second-scene",
      "title": "The second scene",
      "situation": "And now?",
      "choices": [
        { "id": "c", "text": "Choose one path.", "values": { "order": 2, "fairness": 1 }, "next": null },
        { "id": "d", "text": "Choose another.", "values": { "fairness": 3 }, "next": null }
      ]
    }
  ],
  "history": {
    "heading": "What actually happened",
    "body": "Real, sourced history. Say clearly that the scene above is imagined.",
    "sources": [
      { "label": "UK Parliament", "kind": "reference", "url": "https://www.parliament.uk/" }
    ]
  }
}
```

**Graph rules enforced by the validator:**

- At least 2 values, at least 2 valid scenes, `start` must name an existing scene.
- Every scene needs at least 2 valid choices.
- A choice whose `next` points at a missing scene, or back at its own scene, is turned into an
  ending (`null`) and reported as a warning.
- Every run from `start` must be able to reach an ending; a closed loop from `start` is rejected
  with an error and the file is skipped.
- A dilemma file has no required length; the three seeded ones use 4 scenes and 3 values each.

---

## 3. Markdown notes (`content/notes/<name>.md`)

Each note has optional `key: value` frontmatter between `---` fences, followed by a Markdown body.
The body becomes a **reading card** appended to the target topic.

| Frontmatter key | Required | Notes |
|---|---|---|
| `era` | **yes** | Must match an existing era `id`. Unknown era → note skipped with an error. |
| `topic` | no | Existing topic `id` in that era. If omitted, a new topic with id `notes` is created; if the id does not exist, a new topic is created with that id. |
| `topicTitle` | no | Title for a newly created topic (defaults to a humanised id). |
| `title` | no | Reading title (defaults to a humanised file name). |
| `source` | no | Label for one source note (defaults to “My study notes”). |
| `sourceKind` | no | `own-notes` (default), `public-domain`, `open-license`, `reference`. |
| `sourceUrl` | no | `http(s)` link for that source note. |

The reading id is generated as `note-<file name>` (without `.md`), e.g. `note-example-note`.

```markdown
---
era: industrial-revolution
topic: why-britain
title: Cotton, capital and my own reading
source: My lecture notes
sourceKind: own-notes
---

Readings in this app are short by design. See the **Data** page for the
validation log after adding a note.
```

Notes are validated in the same pass as era files: an empty body warns, a missing/unknown `era`
errors, and the note is skipped either way.

---

## 4. Markdown subset

Used by reading `body` strings, `history.body` in dilemma files and `.md` note bodies. It is
intentionally small and safe:

| Syntax | Result |
|---|---|
| `# Heading` … `#### Heading` | Heading (rendered as a styled block, not an `<h1>`). |
| blank line | New paragraph (single newlines inside a paragraph are joined with a space). |
| `- item` or `* item` | Bullet list. |
| `1. item` | Numbered list. |
| `> quoted text` | Block quote. |
| `---` | Horizontal rule. |
| `**bold**`, `*italic*`, `` `code` `` | Inline formatting. |
| `[text](https://example.org)` | Link that opens in a new tab. Only `http:`, `https:` and `mailto:` are allowed; any other scheme is rendered as plain text. |

Raw HTML is **never** interpreted — it appears as literal text. This means an imported or
downloaded note cannot inject scripts.

---

## 5. Validation rules at a glance

**Errors (entry/file skipped):**

- Not a JSON object, or `schemaVersion !== 1`.
- Missing required era fields, or `range.start > range.end`.
- Topic/reading/card/event/insight missing required fields.
- MCQ with fewer than 2 options or `answerIndex` out of range.
- Short-answer item with no `acceptedAnswers`.
- Markdown note with a missing or unknown `era`.
- Duplicate era id, or duplicate dilemma id.
- Dilemma missing an object shape, required header fields, `history.heading`/`history.body`, at
  least 2 valid values, at least 2 valid scenes, a valid `start`, or any path from `start` to an
  ending; a scene with fewer than 2 valid choices is skipped (and may drop the file below 2
  scenes).

**Warnings (entry kept, or entry skipped with a warning):**

- Duplicate topic/reading/card/quiz/event/insight ids inside an era (later duplicates skipped).
- Event `causes` pointing to an unknown event or itself (link removed).
- Quiz `cardId` pointing to a card that is not in the same topic (link removed).
- Insight `topicId` pointing at an unknown topic (insight skipped).
- Unknown `period` (falls back to `regional`).
- Unknown `kind` on a source note (falls back to `reference`).
- Dilemma `eraId` pointing at an unknown era (link dropped); dangling or self-looping choice
  links (turned into endings); unknown value ids in a choice (ignored); duplicate scene ids
  (later duplicates skipped).

**Global rule:** card ids, quiz ids and insight ids share one namespace and must be unique across
*all* era files, because the review log and feed state are keyed by id. Duplicates are reported as
errors on the Data page.

---

## 6. Authoring checklist

1. Pick a short prefix for your era (e.g. `c-rome-`, `q-rome-`, `i-rome-`) and use it on every
   card, quiz and insight id.
2. Write the reading body as plain Markdown; keep paragraphs short.
3. Add a `sources` entry to every reading and most cards. If you cannot source a claim, soften
   it or leave it out.
4. For timelines, give every event a stable `id` **before** referencing it in `causes`.
5. Mark contested causal claims `"certainty": "debated"` and explain the disagreement in `summary`.
6. Add at least one MCQ or short-answer item per topic, linking `cardId` where it maps to a card.
7. Add three to six `insights` per era, each a single standalone takeaway with an optional
   `source` pointing back to the reading it came from.
8. For dilemmas, sketch the scene graph on paper first (which choices end immediately, which
   branch), keep `history.body` strictly factual and sourced, and state in it that the scene is
   imagined.
9. Restart `npm run dev` (or rebuild), open **Data → Content pipeline**, and fix anything listed in
   the validation log.
