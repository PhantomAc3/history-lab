import { useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge, EmptyState, PageHeader, ProgressBar } from '../components/ui';
import { eras, findTopic, insightRefs } from '../content';
import { todayISO } from '../lib/date';
import {
  buildFeed,
  cleanCollection,
  GENERAL_COLLECTION,
  ideasReadOn,
  MAX_INSIGHT_LENGTH,
  MAX_SOURCE_LENGTH,
  stashCollections,
} from '../lib/insights';
import { computeStreak } from '../lib/stats';
import { useStore } from '../state/store';
import type { InsightRef } from '../types';

type Tab = 'feed' | 'stash' | 'write';

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'feed', label: 'Ideas feed' },
  { id: 'stash', label: 'My stash' },
  { id: 'write', label: 'Write an idea' },
];

function parseTab(raw: string | null): Tab {
  return raw === 'stash' || raw === 'write' ? raw : 'feed';
}

export function Feed() {
  const { state } = useStore();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<Tab>(() => parseTab(params.get('view')));
  const today = todayISO();

  const feed = useMemo(
    () =>
      buildFeed(insightRefs, state.ownInsights, (topicId) => {
        const found = findTopic(topicId);
        return found
          ? { eraId: found.era.id, eraTitle: found.era.title, topicTitle: found.topic.title }
          : null;
      }),
    [state.ownInsights],
  );

  const readToday = ideasReadOn(state, today);
  const goal = state.settings.dailyIdeas;
  const streak = computeStreak(state.days, today);
  const goalMet = readToday >= goal;
  const stashCount = Object.keys(state.stash).length;
  const stashedInsights = useMemo(() => {
    const byId = new Map(feed.map((item) => [item.id, item]));
    return Object.values(state.stash)
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt))
      .map((entry) => byId.get(entry.insightId))
      .filter((item): item is InsightRef => item !== undefined);
  }, [feed, state.stash]);

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Ideas feed" title="One idea at a time">
        Short, sourced takes on the past. Stash the ones worth keeping, mark the rest as read, and
        publish an idea of your own. Ideas you act on count toward your daily goal.
      </PageHeader>

      {/* Daily goal strip */}
      <section className="panel p-5" aria-label="Daily reading goal">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="label">Today’s reading goal</p>
              <p className="text-sm tabular-nums text-parchment-200">
                {readToday} / {goal} ideas
                {goalMet ? <span className="ml-2 text-sage-300">✓ goal met</span> : null}
              </p>
            </div>
            <ProgressBar
              className="mt-2"
              value={goal ? (readToday / goal) * 100 : 0}
              label={`Daily idea goal: ${readToday} of ${goal} ideas read`}
            />
            <p className="mt-2 text-xs text-parchment-400">
              Stash an idea, mark it “Got it”, write your own, or dismiss it as “not for me” — each
              counts once per day. Change the goal on the Data page.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <div className="rounded-xl border border-ink-700 bg-ink-950/50 px-4 py-2 text-center">
              <p className="label">Streak</p>
              <p className="mt-0.5 font-serif text-xl tabular-nums">
                {streak} <span className="text-sm text-parchment-400">day{streak === 1 ? '' : 's'}</span>
              </p>
            </div>
            <div className="rounded-xl border border-ink-700 bg-ink-950/50 px-4 py-2 text-center">
              <p className="label">Stashed</p>
              <p className="mt-0.5 font-serif text-xl tabular-nums">{stashCount}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div role="tablist" aria-label="Feed sections" className="flex flex-wrap gap-2">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`chip ${tab === item.id ? 'chip-active' : ''}`}
          >
            {item.label}
            {item.id === 'stash' && stashCount > 0 ? (
              <span className="tabular-nums opacity-80">({stashCount})</span>
            ) : null}
            {item.id === 'write' && state.ownInsights.length > 0 ? (
              <span className="tabular-nums opacity-80">({state.ownInsights.length})</span>
            ) : null}
          </button>
        ))}
      </div>

      {tab === 'feed' ? <FeedTab feed={feed} today={today} /> : null}
      {tab === 'stash' ? (
        stashCount === 0 ? (
          <EmptyState
            title="Your stash is empty"
            action={
              <button type="button" className="btn-primary mt-2" onClick={() => setTab('feed')}>
                Browse the ideas feed
              </button>
            }
          >
            <p>
              When an idea is worth keeping, press <span className="text-parchment-100">Stash idea</span>{' '}
              and it will wait for you here, sorted into collections.
            </p>
          </EmptyState>
        ) : (
          <StashTab stashed={stashedInsights} />
        )
      ) : null}
      {tab === 'write' ? <WriteTab onPublished={() => setTab('feed')} /> : null}
    </div>
  );
}

/* ------------------------------------------------------------------- feed */

type FeedFilter = 'all' | 'unread' | string;

function FeedTab({ feed, today }: { feed: InsightRef[]; today: string }) {
  const { state } = useStore();
  const [filter, setFilter] = useState<FeedFilter>('all');

  const readIds = useMemo(() => {
    const ids = new Set<string>();
    for (const list of Object.values(state.ideasRead)) for (const id of list) ids.add(id);
    return ids;
  }, [state.ideasRead]);

  const visible = feed.filter((item) => {
    if (!item.own && state.dismissed[item.id]) return false;
    if (filter === 'unread') return !readIds.has(item.id) && !state.stash[item.id];
    if (filter !== 'all' && item.eraId !== filter) return false;
    return true;
  });

  const activeFilter = filter === 'all' || filter === 'unread' || eras.some((era) => era.id === filter);

  return (
    <div role="tabpanel" aria-label="Ideas feed" className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`chip ${filter === 'all' ? 'chip-active' : ''}`}
          aria-pressed={filter === 'all'}
        >
          All ideas
        </button>
        <button
          type="button"
          onClick={() => setFilter('unread')}
          className={`chip ${filter === 'unread' ? 'chip-active' : ''}`}
          aria-pressed={filter === 'unread'}
        >
          Unread
        </button>
        {eras.map((era) => (
          <button
            key={era.id}
            type="button"
            onClick={() => setFilter(era.id)}
            className={`chip ${filter === era.id ? 'chip-active' : ''}`}
            aria-pressed={filter === era.id}
          >
            {era.shortTitle ?? era.title}
          </button>
        ))}
      </div>

      {!activeFilter || visible.length === 0 ? (
        <div className="panel p-6 text-center text-sm text-parchment-300">
          {filter === 'unread' ? (
            <p>You’re all caught up — nothing unread here. Switch to “All ideas” to revisit them.</p>
          ) : (
            <p>No ideas match this filter yet. Write one of your own from the “Write an idea” tab.</p>
          )}
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {visible.map((item) => (
            <li key={item.id} className="min-w-0">
              <IdeaCard item={item} variant="feed" today={today} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ stash */

function StashTab({ stashed }: { stashed: InsightRef[] }) {
  const { state } = useStore();
  const [collection, setCollection] = useState<'all' | string>('all');
  const collections = stashCollections(state.stash);

  const counts = new Map<string, number>();
  for (const entry of Object.values(state.stash)) {
    counts.set(entry.collection, (counts.get(entry.collection) ?? 0) + 1);
  }
  const visible =
    collection === 'all'
      ? stashed
      : stashed.filter((item) => (state.stash[item.id]?.collection ?? GENERAL_COLLECTION) === collection);

  return (
    <div role="tabpanel" aria-label="My stash" className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCollection('all')}
          className={`chip ${collection === 'all' ? 'chip-active' : ''}`}
          aria-pressed={collection === 'all'}
        >
          All stashed <span className="tabular-nums opacity-80">({stashed.length})</span>
        </button>
        {collections.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => setCollection(name)}
            className={`chip ${collection === name ? 'chip-active' : ''}`}
            aria-pressed={collection === name}
          >
            {name} <span className="tabular-nums opacity-80">({counts.get(name) ?? 0})</span>
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="panel p-6 text-center text-sm text-parchment-300">
          Nothing in “{collection}” yet. Use the collection menu on a stashed idea to move it here or
          create a new collection.
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {visible.map((item) => (
            <li key={item.id} className="min-w-0">
              <IdeaCard item={item} variant="stash" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ write */

function WriteTab({ onPublished }: { onPublished: () => void }) {
  const { state, publishInsight } = useStore();
  const [text, setText] = useState('');
  const [source, setSource] = useState('');
  const [topicId, setTopicId] = useState('');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return;
    publishInsight({ text, source, topicId: topicId || undefined });
    setText('');
    setSource('');
    setTopicId('');
    onPublished();
  };

  return (
    <div role="tabpanel" aria-label="Write an idea" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <form className="panel space-y-4 p-5 sm:p-6" onSubmit={handleSubmit}>
        <div>
          <h2 className="text-xl">Publish your own idea</h2>
          <p className="mt-1 text-sm text-parchment-300">
            Write a single takeaway in your own words — from a lecture, a book, a documentary or your
            own reading. It appears at the top of your feed and counts toward today’s goal.
          </p>
        </div>

        <label className="block">
          <span className="label">The idea</span>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={4}
            maxLength={MAX_INSIGHT_LENGTH}
            placeholder="e.g. The Factory Act of 1833 mattered less for what it banned than for who it paid to enforce it."
            className="input mt-1.5"
            required
          />
          <span className="mt-1 block text-right text-[11px] tabular-nums text-parchment-400">
            {text.length} / {MAX_INSIGHT_LENGTH}
          </span>
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="label">Source (optional)</span>
            <input
              type="text"
              value={source}
              onChange={(event) => setSource(event.target.value)}
              maxLength={MAX_SOURCE_LENGTH}
              placeholder="Lecture 4, week 2"
              className="input mt-1.5"
            />
          </label>
          <label className="block">
            <span className="label">Topic (optional)</span>
            <select
              value={topicId}
              onChange={(event) => setTopicId(event.target.value)}
              className="input mt-1.5"
            >
              <option value="">General — no topic</option>
              {eras.map((era) => (
                <optgroup key={era.id} label={era.shortTitle ?? era.title}>
                  {era.topics.map((topic) => (
                    <option key={topic.id} value={topic.id}>
                      {topic.title}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn-primary" disabled={!text.trim()}>
            Publish to feed
          </button>
          <span className="text-xs text-parchment-400">
            Stored only in this browser and included in JSON backups.
          </span>
        </div>
      </form>

      <section className="space-y-4" aria-labelledby="your-ideas-heading">
        <div>
          <h2 id="your-ideas-heading" className="text-xl">
            Your published ideas
            <span className="ml-2 text-sm font-normal text-parchment-400">
              {state.ownInsights.length}
            </span>
          </h2>
          <p className="mt-1 text-sm text-parchment-300">
            Ideas you have written. They live in your feed and stash like any other idea.
          </p>
        </div>

        {state.ownInsights.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-ink-700 p-6 text-sm text-parchment-400">
            Nothing published yet. Your first idea will appear here.
          </div>
        ) : (
          <ul className="space-y-4">
            {[...state.ownInsights].reverse().map((own) => (
              <li key={own.id}>
                <IdeaCard
                  item={{
                    id: own.id,
                    text: own.text,
                    source: own.source,
                    eraId: null,
                    eraTitle: null,
                    topicId: own.topicId ?? null,
                    topicTitle: own.topicId ? findTopic(own.topicId)?.topic.title ?? null : null,
                    own: true,
                    createdAt: own.createdAt,
                  }}
                  variant="feed"
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* --------------------------------------------------------------- one card */

function IdeaCard({
  item,
  variant,
  today,
}: {
  item: InsightRef;
  variant: 'feed' | 'stash';
  today?: string;
}) {
  const { state, stashIdea, unstashIdea, moveStashedIdea, markIdeaRead, dismissIdea, deleteOwnInsight } =
    useStore();
  const day = today ?? todayISO();
  const stashed = state.stash[item.id];
  const readToday = state.ideasRead[day]?.includes(item.id) ?? false;
  const wasRead = Object.values(state.ideasRead).some((ids) => ids.includes(item.id));
  const collections = stashCollections(state.stash);

  const [newCollection, setNewCollection] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <article className="panel flex h-full flex-col p-5">
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-parchment-400">
        {item.own ? (
          <Badge tone="brass">Yours</Badge>
        ) : item.eraTitle ? (
          <span>{item.eraTitle}</span>
        ) : null}
        {item.topicTitle ? (
          <>
            <span aria-hidden="true">·</span>
            <span>{item.topicTitle}</span>
          </>
        ) : item.own ? (
          <span>General</span>
        ) : null}
        <span className="ml-auto">
          {readToday ? (
            <span className="text-sage-300">✓ Read today</span>
          ) : wasRead ? (
            <span>Read earlier</span>
          ) : null}
        </span>
      </div>

      <p className="mt-3 font-serif text-xl leading-snug text-parchment-100">{item.text}</p>
      {item.detail ? (
        <p className="mt-2.5 text-sm leading-relaxed text-parchment-300">{item.detail}</p>
      ) : null}
      {item.source ? (
        <p className="mt-3 text-xs text-parchment-400">
          <span className="text-parchment-400/80">Source:</span> {item.source}
        </p>
      ) : null}

      <div className="mt-auto pt-5">
        {stashed ? (
          <div className="mb-3">
            <label htmlFor={`collection-${item.id}`} className="label">
              Collection
            </label>
            {newCollection === null ? (
              <select
                id={`collection-${item.id}`}
                value={stashed.collection}
                onChange={(event) => {
                  if (event.target.value === '__new__') {
                    setNewCollection('');
                    return;
                  }
                  moveStashedIdea(item.id, event.target.value);
                }}
                className="input mt-1.5 py-1.5 text-xs"
              >
                {collections.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
                {!collections.includes(stashed.collection) ? (
                  <option value={stashed.collection}>{stashed.collection}</option>
                ) : null}
                <option value="__new__">New collection…</option>
              </select>
            ) : (
              <div className="mt-1.5 flex gap-2">
                <input
                  type="text"
                  value={newCollection}
                  onChange={(event) => setNewCollection(event.target.value)}
                  maxLength={40}
                  placeholder="Collection name"
                  aria-label="New collection name"
                  className="input py-1.5 text-xs"
                />
                <button
                  type="button"
                  className="btn-secondary px-3 py-1.5 text-xs"
                  disabled={!newCollection.trim()}
                  onClick={() => {
                    moveStashedIdea(item.id, cleanCollection(newCollection));
                    setNewCollection(null);
                  }}
                >
                  Save
                </button>
                <button
                  type="button"
                  className="btn-ghost px-2 py-1.5 text-xs"
                  onClick={() => setNewCollection(null)}
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          {variant === 'feed' ? (
            stashed ? (
              <button
                type="button"
                className="btn-secondary px-3 py-1.5 text-xs"
                onClick={() => unstashIdea(item.id)}
                aria-label="Remove from stash"
              >
                ✓ Stashed
              </button>
            ) : (
              <button
                type="button"
                className="btn-primary px-3 py-1.5 text-xs"
                onClick={() => stashIdea(item.id, GENERAL_COLLECTION)}
              >
                Stash idea
              </button>
            )
          ) : (
            <button
              type="button"
              className="btn-secondary px-3 py-1.5 text-xs"
              onClick={() => unstashIdea(item.id)}
            >
              Remove from stash
            </button>
          )}

          {variant === 'feed' && !stashed && !readToday ? (
            <button
              type="button"
              className="btn-secondary px-3 py-1.5 text-xs"
              onClick={() => markIdeaRead(item.id)}
            >
              Got it
            </button>
          ) : null}

          {item.topicId ? (
            <Link to={`/topic/${item.topicId}`} className="link text-xs">
              Read the topic →
            </Link>
          ) : null}

          <span className="ml-auto flex items-center gap-2 text-xs">
            {item.own ? (
              confirmDelete ? (
                <>
                  <span className="text-parchment-400">Delete?</span>
                  <button
                    type="button"
                    className="font-medium text-clay-400 hover:text-clay-500"
                    onClick={() => deleteOwnInsight(item.id)}
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    className="text-parchment-400 hover:text-parchment-200"
                    onClick={() => setConfirmDelete(false)}
                  >
                    No
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="text-parchment-400 transition-colors hover:text-clay-400"
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete
                </button>
              )
            ) : variant === 'feed' ? (
              <button
                type="button"
                className="text-parchment-400 transition-colors hover:text-clay-400"
                onClick={() => dismissIdea(item.id)}
                title="Hide this idea from your feed"
              >
                Not for me
              </button>
            ) : null}
          </span>
        </div>
      </div>
    </article>
  );
}
