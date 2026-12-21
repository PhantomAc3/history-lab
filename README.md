# History Lab

An **offline-first history study app**: read short sourced briefings, test yourself with
flashcards and quizzes, and let an SM-2 spaced-repetition scheduler bring each fact back at the
right moment. No account, no server, no analytics — progress stays in your browser and can be
exported as JSON.

Around that core sit **four clearly separated activity sections** — a daily story, an ideas feed,
branching dilemmas and timed practice exams — each on its own page with its own label in the
navigation, its own progress and its own streak contribution, so you always know which activity
you are doing.

Built with **React 19 + Vite 7 + TypeScript + Tailwind CSS 3**, tested with **Vitest**.

| Dashboard | Study session |
|---|---|
| ![Dashboard](docs/dashboard.jpg) | ![Flashcard review](docs/study-session.jpg) |

| Timeline with cause/effect links | Study tracker |
|---|---|
| ![Timeline](docs/timeline.jpg) | ![Tracker](docs/tracker.jpg) |

---

## Quick start

Requirements: **Node.js 20 or newer** and npm.

```bash
cd history-lab
npm install
npm run dev        # http://localhost:5173
```

Other scripts:

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server with hot reload. |
| `npm run build` | Type-check the project and build a static site into `dist/`. |
| `npm run preview` | Serve the production build locally (needed to test the service worker / offline mode). |
| `npm test` | Run the unit tests once (`npm run test:watch` for watch mode). |
| `npm run typecheck` | TypeScript only, no emit. |

> **Windows tip:** if `node` is not on your PATH but you use `fnm`, run commands through
> `fnm exec --using=default -- npm run dev`, or add the active Node folder to PATH first.

---

## Sections at a glance

Every section has its own route, its own page header and its own entry in the top navigation
(short labels on desktop, a horizontally scrollable bar on smaller screens). The **Today** page
shows all four optional daily activities side by side with their status, so you can pick one
deliberately.

| Section | Nav label | Route | What you do there | Saved as |
|---|---|---|---|---|
| **Today** | Today | `#/` | Choose an activity for the day, see due cards, streak and era progress. | — (reads other progress) |
| **Daily story** | Story | `#/daily` | Read one short sourced story picked for the day (about 5 minutes), answer up to two quick-check questions, mark it as read. Browse the archive and read any story early with `#/daily?story=<readingId>`. | `storiesRead`, quiz answers in `quizLog`, activity in `days` |
| **Ideas feed** | Feed | `#/feed` | Scroll short standalone ideas, **stash** the ones worth keeping into collections, dismiss the rest as “not for me”, hit a daily reading goal, and publish ideas of your own. Tabs: Ideas feed · My stash · Write an idea. | `stash`, `dismissed`, `ideasRead`, `ownInsights` |
| **Dilemmas** | Dilemmas | `#/dilemmas` | Play a branching historical scenario — “dilemma of the day” or any from the library. There are no right answers: each choice weighs a set of values, and the end screen shows what your path leaned toward plus what actually happened, with sources. Replay any dilemma. | `dilemmas` (every run), activity in `days` |
| **Study** | Study | `#/study` | Classic flashcard review: due, new, missed or full-deck sessions with Again / Hard / Good / Easy grading and keyboard shortcuts. | `progress`, `reviews`, `days` |
| **Practice exams** | Exams | `#/exam` | Build a timed paper (5, 10, 15 or 20 questions; all eras or one era), answer without feedback, submit, then read a report with score band, time used, per-topic breakdown and every question marked. Past attempts are listed on the setup screen. Linked questions feed the flashcard schedule. | `exams`, answers in `quizLog`, activity in `days` |
| **Library & Timeline** | Library · Timeline | `#/library`, `#/timeline` | Browse and search the era/topic library, read the sourced briefings, and explore cause → effect links on the interactive timeline. | — |
| **Tracker** | Tracker | `#/tracker` | Streaks, a 30-day activity heat-map, completion and mastery per era, the missed-concepts queue and **milestones** (unlockables calculated from your progress). | derived from saved state |
| **Data** | Data | `#/data` | Download or copy a JSON backup, import it (merge or replace), change study and daily-goal settings, reset progress, and view the content validation log. | `localStorage` key `history-lab.v1` |

**Milestones** are the app’s own unlockables (shown on **Tracker** and linked from the Daily story
page): first review, first published idea, five stashed ideas, first met daily idea goal, three
stories read, first completed dilemma, two different dilemmas, seven-day streak, 80%+ on an exam of
at least ten questions, and ten mastered flashcards. They are computed on the fly — nothing extra
is stored.

### How the new sections use the core

- **The daily story** reuses the library readings and each topic’s quizzes. Completing a story
  marks it read and bumps the activity calendar.
- **The ideas feed** starts with short ideas authored in the era JSON files (`insights`). Your own
  published ideas are stored separately (`ownInsights`) and survive a progress reset.
- **Dilemmas** are branching JSON graphs in `content/dilemmas/`; the value tally is a plain sum of
  the weights on the choices you picked.
- **Practice exams** draw from every quiz item in the library, rotate across topics so one topic
  cannot dominate a short paper, and grade linked quiz items through the same logic as quizzes, so
  an exam also schedules flashcards.
- **Stories, dilemmas and exams** all count toward the same activity calendar as reviews and quiz
  answers, so one streak reflects every kind of learning.

---

## What you get

| Feature | Where |
|---|---|
| **Today page** — the four daily activities (story, ideas feed, dilemma, practice exam) with live status, plus due cards and era progress. | `#/` |
| **Daily story** — a deterministic “story of the day” from the library, quick-check quiz, read archive, completion tracking. | `#/daily` |
| **Ideas feed** — short sourced ideas, stash with collections, “not for me” dismissing, daily idea goal, publishing your own ideas. | `#/feed` |
| **Dilemmas** — dilemma of the day, branching scenario library, value profile at the end, factual “what actually happened” panel with sources, replay. | `#/dilemmas`, `#/dilemmas/:id` |
| **Practice exams** — timed papers, scope and length choice, no feedback until submit, score report with per-topic breakdown, attempt history. | `#/exam` |
| **Era & topic browser** — filter by period, full-text search across readings and cards, reading cards with collapsible **source notes** on every claim. | `#/library` → `#/topic/:id` |
| **Interactive timeline** — chronological events with **cause → effect links**. Selecting an event shows what contributed to it and what followed; click a linked event to jump. Debated causal claims are flagged. | `#/timeline` |
| **Active recall** — flashcard sessions with Again / Hard / Good / Easy grading, keyboard shortcuts (`Space`, `1`–`4`), interval previews on each button. | `#/study` |
| **Quizzes** — multiple choice and short-answer questions with explanations. Items linked to a flashcard also grade that card (correct → Good, wrong → Again). | `#/quiz/:topicId` |
| **SM-2 spaced repetition** — ease factor, 1 → 6 → interval × EF progression, lapses, per-card due dates. Saved in `localStorage`; JSON export/import with validation and merge. | `src/lib/sm2.ts`, `#/data` |
| **Tracker & milestones** — daily streak, 30-day activity heat-map, completion % and mastery per era, a **missed-concepts queue** ordered by severity, and ten unlockable milestones. | `#/tracker` |
| **Content pipeline** — drop JSON era decks in `content/eras/`, dilemma files in `content/dilemmas/` and Markdown notes in `content/notes/`; validated on every load, with a visible validation log. | `content/SCHEMA.md`, `#/data` |
| **Offline** — all data is local; the production build registers a small service worker so the app keeps working without a network after the first visit. | `public/sw.js` |

Two sample eras ship in `content/eras/` (29 flashcards, 18 readings, 19 quiz items, 25 timeline
events and 17 feed ideas between them):

1. **Ancient River Valleys** (c. 3500–539 BCE) — Mesopotamia, Egypt, Indus cities, Shang China.
2. **The Industrial Revolution** (1709–1900) — why Britain first, cotton and steam, railways, cities and public health.

Three branching dilemmas ship in `content/dilemmas/` (about five minutes each):

1. **The Flooded Granary** — a grain steward’s shortage in early Mesopotamia.
2. **The Mill on the River** — a first factory inspector in Lancashire, 1833.
3. **The Pump on Broad Street** — cholera in Soho, London, September 1854.

A sample Markdown note (`content/notes/example-note.md`) demonstrates the notes pipeline.

---

## Project structure

```
history-lab/
├── content/                        ← your content lives here (no code changes needed)
│   ├── SCHEMA.md                   ← full content schema + authoring guide
│   ├── dilemmas/
│   │   ├── broad-street-pump.json  ← branching dilemmas (one file each)
│   │   ├── flooded-granary.json
│   │   └── mill-on-the-river.json
│   ├── eras/
│   │   ├── ancient-river-valleys.json
│   │   └── industrial-revolution.json
│   └── notes/
│       └── example-note.md
├── docs/                           ← screenshots used in this README
├── public/
│   ├── favicon.svg
│   ├── manifest.webmanifest
│   └── sw.js                       ← cache-first service worker (production only)
├── src/
│   ├── main.tsx                    ← React root, HashRouter, service-worker registration
│   ├── App.tsx                     ← routes
│   ├── index.css                   ← Tailwind layers + component classes
│   ├── types.ts                    ← content + persistence types
│   ├── content/
│   │   ├── index.ts                ← loads / validates / merges content at build time
│   │   ├── validate.ts (+ test)    ← defensive JSON validators (era decks + dilemmas)
│   ├── lib/
│   │   ├── sm2.ts                  ← ⭐ SM-2 scheduler (pure functions)
│   │   ├── sm2.test.ts             ← ⭐ scheduler unit tests
│   │   ├── session.ts (+ test)     ← builds due / new / missed study queues
│   │   ├── stats.ts (+ test)       ← streaks, era completion, missed queue, activity
│   │   ├── storage.ts (+ test)     ← localStorage, export, validated import, merge
│   │   ├── daily.ts (+ test)       ← day numbers, story/dilemma-of-the-day rotation, reading time
│   │   ├── insights.ts (+ test)    ← ideas feed ordering, stash collections, daily goal helpers
│   │   ├── dilemmas.ts (+ test)    ← value scoring, dominant values, choice trails
│   │   ├── exam.ts (+ test)        ← exam sampling, grading, score bands, time formatting
│   │   ├── milestones.ts (+ test)  ← unlockable milestones derived from saved progress
│   │   ├── markdown.ts (+ test)    ← small safe Markdown subset + frontmatter parser
│   │   ├── quiz.ts (+ test)        ← short-answer normalisation / checking
│   │   └── date.ts                 ← local-date helpers (DST-safe day maths)
│   ├── state/
│   │   ├── store.tsx               ← React context provider + localStorage persistence
│   │   ├── actions.ts (+ test)     ← pure state transitions (grade, quiz, feed, story, dilemma, exam, reset)
│   ├── components/                 ← Layout, MarkdownView, SourceNotes, ui primitives
│   └── pages/                      ← Dashboard (Today), Story, Feed, Dilemmas, DilemmaPlay, Exam,
│                                     Study, Quiz, Library, TopicPage, Timeline, Tracker, DataPage, NotFound
├── index.html
├── package.json
├── tailwind.config.js
├── postcss.config.js
├── tsconfig.json
└── vite.config.ts                  ← Vite + Vitest config
```

---

## How the spaced repetition works

`src/lib/sm2.ts` implements the classic SuperMemo 2 algorithm using only whole days:

| Grade | Quality | Effect |
|---|---|---|
| Again | 1 | Lapse: repetitions reset to 0, interval = 1 day, `lapses + 1`. |
| Hard | 3 | Pass: repetitions + 1, EF decreases. |
| Good | 4 | Pass: repetitions + 1, EF unchanged. |
| Easy | 5 | Pass: repetitions + 1, EF increases. |

- First successful review → **1 day**, second → **6 days**, later → `round(previous interval × EF)`.
- Easiness factor starts at **2.5**, updates as
  `EF' = EF + (0.1 − (5 − q) × (0.08 + (5 − q) × 0.02))` and is clamped to **≥ 1.3**.
- Intervals are capped at 10 years (`MAX_INTERVAL_DAYS`).
- **Simplify-then-requeue:** SM-2 has no sub-day learning steps, so the scheduler stays
  deterministic and whole-day. Cards graded “Again” are re-inserted into the *current* session
  (up to twice) by the study screen; the saved schedule marks them due tomorrow.
- **Quizzes feed the scheduler:** a quiz item with `cardId` grades the linked flashcard
  (correct → 4, wrong → 1). First encounters through a quiz create the card’s schedule too.

Study queues (`src/lib/session.ts`):

- **Due** — cards whose `due <= today` (oldest first), then unseen cards up to the
  “new cards per session” setting.
- **Missed** — cards with `lapses > 0` or `lastQuality < 3`, ordered by lapses → quality → date.
- **New** — unseen cards only. **Full deck** — everything in scope.

### Tests

```bash
npm test
```

**171 tests across 13 files.** The scheduler suite (`src/lib/sm2.test.ts`, 14 tests) covers EF
rewards/penalties, the 1.3 floor, the 1 → 6 → interval×EF sequence, lapse resets, month/year
boundaries, interval caps and preview labels. The other suites cover:

| Suite | Tests | Covers |
|---|---|---|
| `src/lib/sm2.test.ts` | 14 | ⭐ SM-2 scheduler |
| `src/lib/session.test.ts` | 10 | study queue construction (due, new, missed, full deck) |
| `src/lib/storage.test.ts` | 20 | defaults, round-trip, validation of old and new backups, new-field sanitising, merge rules, export envelope |
| `src/state/actions.test.ts` | 18 | grading, quiz-linked cards, feed actions (stash, dismiss, publish, delete), story/dilemma/exam recording, reset rules |
| `src/content/validate.test.ts` | 15 | dilemma graph validation (values, scenes, start, dangling links, closed loops), era insights |
| `src/lib/exam.test.ts` | 17 | exam sampling across topics, grading, per-topic results, score bands, clock formatting |
| `src/lib/daily.test.ts` | 14 | day numbers across DST/year boundaries, daily rotation determinism, reading time |
| `src/lib/dilemmas.test.ts` | 13 | value profiles, tied dominant values, shares, choice trails, remaining depth with cycles |
| `src/lib/insights.test.ts` | 12 | feed ordering, own ideas in the feed, stash collections, daily goal helpers, input cleaners |
| `src/lib/milestones.test.ts` | 11 | each unlockable, caps, distinct-dilemma and minimum-exam-size rules |
| `src/lib/stats.test.ts` | 12 | streaks, era completion, missed concepts, activity series |
| `src/lib/markdown.test.ts` | 10 | Markdown subset, frontmatter parsing, safe links |
| `src/lib/quiz.test.ts` | 5 | short-answer normalisation and checking |

---

## Data, privacy & offline behaviour

- Progress is stored under the `localStorage` key **`history-lab.v1`**. Nothing leaves the
  browser; the app makes no network requests at runtime (no fonts, analytics or external images).
  The saved shape is still `version: 1`: older backups without the new sections load cleanly with
  empty defaults (daily idea goal defaults to 3).
- **What is saved:** card schedules, review log, quiz log, activity days, settings; plus the new
  sections — `stash` (idea → collection + saved time), `dismissed`, `ideasRead` (per day),
  `ownInsights` (ideas you wrote), `storiesRead`, `dilemmas` (one record per completed run) and
  `exams` (one record per attempt).
- **Export** (`#/data`) downloads `history-lab-backup-YYYY-MM-DD.json` with a small envelope
  `{ app, exportedAt, data }`.
- **Import** accepts that file (or pasted JSON) in two modes:
  - **Merge** — per card, the more recently reviewed record wins; logs are unioned and
    de-duplicated; activity counts take the larger value per day. For the new sections: stash keeps
    the more recently saved copy of each idea; dismissals keep the earliest date; ideas-read days
    are unioned; own ideas, story reads (earliest completion), dilemma runs and exams are
    de-duplicated by id; settings come from the incoming backup.
  - **Replace** — restore the backup exactly.
  Validation never throws: unknown versions are rejected, malformed progress entries are skipped
  with warnings, and out-of-range values are clamped.
- **Reset progress** (`#/data`) clears schedules, reviews, quiz log, activity days, stash,
  dismissals, ideas-read history, story archive, dilemma runs and exam attempts. **Settings and
  the ideas you wrote (`ownInsights`) are kept.**
- If storage is unavailable or full, the app keeps working in memory and shows a warning on the
  Data page. Multiple open tabs stay in sync via the `storage` event.
- **Offline:** after `npm run build` and a first online visit (e.g. `npm run preview`), the service
  worker caches the app shell and hashed assets. Navigation is network-first (so new deploys are
  picked up online) with a cache fallback; assets are stale-while-revalidate.

---

## Content pipeline

Full reference: [`content/SCHEMA.md`](content/SCHEMA.md).

In short:

- **Era decks** — one JSON file per era in `content/eras/`: metadata, `topics` (each with
  `readings`, `cards`, optional `quizzes`), optional `insights` for the ideas feed, and timeline
  `events` (each event lists the `causes` it was influenced by — the reverse “contributed to”
  links are derived automatically).
- **Dilemma files** — one JSON file per branching scenario in `content/dilemmas/`: setting,
  values, a small graph of `scenes` with weighted `choices` (each points to the next scene or
  `null` to end), and a factual `history` panel with sources shown at the end. The validator
  requires at least two values, two scenes, a valid `start`, at least two choices per scene, turns
  dangling or self-looping links into endings with a warning, and rejects graphs where no path
  from `start` reaches an ending.
- **Markdown notes** — `content/notes/*.md` with simple frontmatter (`era`, optional `topic`,
  `title`, `source`…). The body is appended as a reading card to that era/topic, in a safe
  Markdown subset (headings, lists, quotes, bold/italic, code, http(s)/mailto links; raw HTML is
  never rendered, `javascript:` links are dropped).
- Files are picked up by Vite’s `import.meta.glob` at startup/build, so **restart the dev server
  (or rebuild) after adding files**. Every file is validated; problems appear in the
  **Data → Content pipeline** log with file names, and bad entries are skipped rather than
  crashing the app. Dangling cause links, unknown card links in quizzes, unknown insight topics
  and duplicate IDs are reported there too.
- All ids for cards, quiz items and insights share one namespace and must be **globally unique**
  (prefix them, e.g. `c-ind-…`, `q-ind-…`, `i-ind-…`), because review progress is keyed by id.
  Dilemma ids are unique among dilemma files.

### Writing ethically

- Every reading and card supports `sources` (label, kind, URL, note), shown one click away in the
  UI. The seeded content was written for this project and points to museums, archives and other
  reference pages for verification — no text is copied from them.
- Seed timeline entries mark contested causal claims with `"certainty": "debated"` and say so in
  the detail panel. Keep that habit when adding your own content.
- Only add text you wrote, public-domain text, or openly licensed text with attribution.

---

## Design notes & originality

The app takes the *core study patterns* of four popular learning apps and rebuilds each as an
original, clearly separated section:

- a **short-ideas feed** with saving, collections, a daily reading goal and publishing your own
  ideas (in the spirit of Deepstash);
- a **bite-sized daily history story** with quick quizzes, an archive and unlockable milestones
  (in the spirit of Paladin);
- a **timed practice-exam section** with setup, countdown, marking, per-topic reports and attempt
  history (in the spirit of Emperio);
- a **dilemma of the day and branching scenario library** where choices have no right answer and
  the ending shows what your choices leaned toward next to what actually happened (in the spirit
  of Dilemmo).

It is an **original implementation**: no code, text, logos, illustrations, scraped data or visual
assets were taken from Deepstash, Paladin, Emperio, Dilemmo or any other commercial product. All
copy, seed content, iconography (inline SVG) and styling were written for this project; the names
above are used only to describe which study pattern each section explores. Fonts are system fonts,
so nothing is fetched from a CDN.

---

## Limitations & possible next steps

- **Local-only by design** — no sync across devices. Use Export/Merge to move progress manually.
- **SM-2, simplified** — no sub-day learning steps, no per-deck retention tuning, no cloze cards.
- **Accuracy is yours** — seed facts were checked against reputable reference sources, but always
  verify dates and figures before relying on them in exams; edit the JSON freely. Dilemma scenes
  and your role in them are imagined; the history panel at the end is the sourced part.
- **Dilemmas are linear-ish trees, not simulations** — choices route between scenes and tally
  values; there is no hidden state or scoring of “correct” outcomes.
- **No editing UI** — content (including feed ideas and dilemmas) is authored in files. A
  browser-side editor, image support, and `fsrs`-style scheduling would be natural next steps.
- **Single large bundle** — Vite warns that the main JS chunk is just over 500 kB (about 150 kB
  gzipped); route-level code splitting would trim the first load if that matters.
- Service worker caching is runtime-based (not precached), so the very first visit still needs a
  network connection.

---

## Deployment

**Live site: <https://phantomac3.github.io/history-lab/>** (GitHub Pages, built from the
`gh-pages` branch of [PhantomAc3/history-lab](https://github.com/PhantomAc3/history-lab)).

The build is fully static. `vite.config.ts` uses `base: './'` and the app uses `HashRouter`, so
`dist/` works from any sub-path (GitHub Pages project sites, a USB stick, an intranet folder) or
via `file://` preview with a simple static server.

```bash
npm run build
# upload the contents of dist/ to any static host
```

To update the live site after changing content or code, rebuild and push the new `dist/` to the
`gh-pages` branch (a GitHub Actions workflow for automatic deploys is included locally in
`.github/workflows/deploy.yml`; it needs a GitHub token with the `workflow` scope before it can be
pushed).
