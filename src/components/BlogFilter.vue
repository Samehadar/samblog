<template>
  <div class="filter-bar">
    <select v-model="selectedLang" :aria-label="filterLanguageLabel" class="filter-select" @pointerdown="markPointer" @keydown="unmarkPointer" @blur="unmarkPointer">
      <option value="">{{ allLanguagesLabel }}</option>
      <option v-for="l in languages" :key="l" :value="l">{{ l.toUpperCase() }}</option>
    </select>

    <select v-model="selectedTag" :aria-label="filterTagLabel" class="filter-select" @pointerdown="markPointer" @keydown="unmarkPointer" @blur="unmarkPointer">
      <option value="">{{ allTagsLabel }}</option>
      <option v-for="tag in allTags" :key="tag" :value="tag">#{{ tag }}</option>
    </select>

    <span class="filter-count" aria-live="polite" aria-atomic="true">{{ selectedLang || selectedTag ? `${resultsLabel} · ${filtered.length}` : "" }}</span>
  </div>

  <div aria-live="polite">
    <div v-if="filtered.length === 0" class="no-results">
      {{ noResultsLabel }}
    </div>
  </div>

  <div v-if="filtered.length > 0" class="post-list">
    <article v-for="post in filtered" :key="post.slug" class="post-item">
      <div class="post-item-link">
        <div class="post-item-meta">
          <span
            v-for="loc in localesOf(post)"
            :key="loc"
            :class="['lang-pill', `lang-${loc}`]"
          >{{ loc.toUpperCase() }}</span>
          <span v-if="post.video" class="video-badge">&#9654; {{ videoLabel }}</span>
          <a v-if="post.habr" :href="post.habr" target="_blank" rel="noopener noreferrer" class="habr-badge">
            <img src="/images/habr.svg" alt="Habr" width="14" height="14" class="habr-icon" />
            Habr
          </a>
          <span class="post-item-date">
            <time :datetime="post.date">{{ formatDate(post.date) }}</time>
            <span v-if="post.readingTime">&middot; {{ post.readingTime }} {{ readingTimeLabel }}</span>
          </span>
        </div>
        <h2 class="post-item-title" :lang="cardLang">
          <a :href="post.href" class="post-item-title-link">{{ post.title }}</a>
        </h2>
        <p class="post-item-desc" :lang="cardLang">{{ post.description }}</p>
        <div v-if="post.tags.length" class="post-item-tags">
          <span v-for="tag in post.tags" :key="tag" class="post-tag">#{{ tag }}</span>
        </div>
      </div>
    </article>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";

interface Post {
  slug: string;
  title: string;
  date: string;
  locale: string;
  availableLocales?: string[];
  tags: string[];
  description: string;
  readingTime?: number;
  habr?: string;
  video?: boolean;
  href: string;
  versions: Record<string, { title: string; description: string; readingTime?: number; href: string }>;
}

const props = defineProps<{
  posts: Post[];
  languages: string[];
  allLanguagesLabel: string;
  videoLabel: string;
  resultsLabel: string;
  allTagsLabel: string;
  filterLanguageLabel: string;
  filterTagLabel: string;
  noResultsLabel: string;
  readingTimeLabel: string;
  pageLocale: string;
}>();

const selectedLang = ref("");
const selectedTag = ref("");

const allTags = computed(() => {
  const tags = new Set<string>();
  for (const post of props.posts) {
    for (const tag of post.tags) tags.add(tag);
  }
  return [...tags].sort();
});

function localesOf(post: Post): string[] {
  return post.availableLocales && post.availableLocales.length > 0
    ? post.availableLocales
    : [post.locale];
}

const cardLang = computed(() =>
  selectedLang.value && selectedLang.value !== props.pageLocale ? selectedLang.value : undefined,
);

const filtered = computed(() => {
  const matches = props.posts.filter((p) => {
    if (selectedLang.value && !localesOf(p).includes(selectedLang.value)) return false;
    if (selectedTag.value && !p.tags.includes(selectedTag.value)) return false;
    return true;
  });
  return matches.map((p) => ({ ...p, ...p.versions[selectedLang.value] }));
});

// Chrome matches :focus-visible on a clicked <select> too, so CSS alone cannot tell a click from the keyboard.
function markPointer(e: Event) {
  (e.currentTarget as HTMLElement).dataset.pointer = "";
}

function unmarkPointer(e: Event) {
  delete (e.currentTarget as HTMLElement).dataset.pointer;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(props.pageLocale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}
</script>

<style scoped>
.filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 2rem;
}

.filter-select {
  font-family: var(--font-serif);
  font-size: 1.087rem;
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background-color: var(--color-bg-card);
  color: var(--color-text);
  cursor: pointer;
  transition: border-color 0.15s ease;
}
.filter-select:focus { border-color: var(--color-accent); }
.filter-select:focus:not(:focus-visible), .filter-select[data-pointer] { outline: none; }
.filter-select:focus-visible:not([data-pointer]) { outline: 2px solid var(--color-accent); outline-offset: 2px; }

.filter-count {
  font-family: var(--font-serif);
  font-size: 1rem;
  color: var(--color-text-muted);
}
/* A live region has to exist before its text changes; out of the flow, the empty one takes no flex gap. */
.filter-count:empty { position: absolute; }

.no-results {
  text-align: center;
  padding: 3rem 0;
  color: var(--color-text-muted);
  font-family: var(--font-serif);
}

.post-list {
  display: flex;
  flex-direction: column;
}

.post-item {
  border-bottom: 1px solid var(--color-border);
}
.post-item:last-child { border-bottom: none; }

.post-item-link {
  display: block;
  position: relative;
  padding: 1.25rem 0;
}
.post-item-link:hover .post-item-title { color: var(--color-accent); }

/* The title link is stretched over the whole card, so the card stays clickable without wrapping the Habr link in another link. */
.post-item-title-link {
  color: inherit;
  text-decoration: none;
}
.post-item-title-link:hover { text-decoration: none; }
.post-item-title-link::after {
  content: "";
  position: absolute;
  inset: 0;
}

.post-item-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 0.5rem;
  font-family: var(--font-serif);
  font-size: 1.087rem;
  color: var(--color-text-muted);
  margin-bottom: 0.375rem;
}

.post-item-date {
  display: inline-flex;
  gap: 0.5rem;
  white-space: nowrap;
}

.lang-pill {
  font-size: 0.85rem;
  font-weight: 600;
  padding: 0.1em 0.4em;
  border-radius: 3px;
  background-color: var(--color-bg-alt);
  border: 1px solid var(--color-border);
}
.lang-ru { color: #3b82f6; }
.lang-en { color: #10b981; }
.lang-pl { color: #f43f5e; }

.video-badge {
  font-size: 0.85rem;
  font-weight: 600;
  padding: 0.1em 0.4em;
  border-radius: 3px;
  color: var(--color-accent);
  background-color: var(--color-bg-alt);
  border: 1px solid var(--color-accent);
}

.habr-badge {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.85rem;
  font-weight: 600;
  color: #629FBC;
  padding: 0.1em 0.4em;
  border-radius: 3px;
  background-color: var(--color-bg-alt);
  border: 1px solid #629FBC;
  text-decoration: none;
  transition: background-color 0.15s ease, color 0.15s ease;
}
.habr-badge:hover {
  background-color: #629FBC;
  color: #fff;
  text-decoration: none;
}
.habr-icon {
  display: block;
  border-radius: 50%;
}

.post-item-title {
  font-family: var(--font-serif);
  font-weight: bold;
  font-size: 1.4rem;
  color: var(--color-text);
  margin: 0 0 0.25rem;
  line-height: 1.3;
  transition: color 0.15s ease;
}

.post-item-desc {
  font-family: var(--font-serif);
  font-size: 1.15rem;
  color: var(--color-text-muted);
  margin: 0;
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.post-item-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
  margin-top: 0.5rem;
}

.post-tag {
  font-family: var(--font-serif);
  font-size: 0.9rem;
  color: var(--color-text-faint);
  background-color: var(--color-bg-alt);
  padding: 0.15em 0.5em;
  border-radius: 4px;
}
</style>
