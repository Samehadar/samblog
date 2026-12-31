# AGENTS.md — AI Agent Instructions

This file provides context for AI coding agents (Claude Code, Cursor, Copilot, etc.).

## Project

**samblog** — multilingual personal blog. Astro 7 + Vue 3 + Tailwind CSS 4 + MDX.
Domain: `https://lyutarevich.com`. Deployed to GitHub Pages via GitHub Actions on push to `master`.

## Quick reference

| Area | Path |
|---|---|
| Pages | `src/pages/[locale]/` |
| Root redirect | `src/pages/index.astro` (detects locale via localStorage / navigator) |
| Layouts | `src/layouts/Base.astro`, `src/layouts/Post.astro` |
| Components | `src/components/` (`.astro` + `.vue`) |
| Blog articles | `src/content/blog/` |
| Same-slug language versions of an article | `src/content/blog-i18n/` |
| Static pages | `src/content/pages/` |
| Things I Do | `src/content/things/` |
| Collection schemas | `src/content.config.ts` |
| i18n strings | `src/i18n/ui.ts` |
| i18n helpers | `src/i18n/utils.ts` |
| Timer strings | `src/i18n/timer.ts` |
| RSS items for one or all locales | `src/i18n/feed.ts` |
| Site constants | `src/consts.ts` |
| SEO meta + JSON-LD | `src/components/SEO.astro` |
| Global styles | `src/styles/global.css` |
| Fonts | `public/fonts/fira/` |
| Static assets | `public/` (images, papers, robots.txt, CNAME, favicons) |
| Bundled third-party script | `public/vendor/howler.min.js` (Howler 2.2.4, unmodified; the timer's sounds) |
| RSS feeds | `src/pages/rss.xml.ts`, `src/pages/[locale]/rss.xml.ts` |
| Markdown and build plugins | `src/plugins/` (reading time, trailing slash in content links, timecode links with tests, canonical-only sitemap) |
| Confidential names check | `scripts/check-confidential-names.mjs`, its tests in `scripts/check-confidential-names.test.mjs` (see "Confidential names") |

## Content collections

### blog

Fields: `title`, `date`, `locale`, `tags`, `description`, `toc`, optional `lead` (2–3 sentence standfirst shown above the article body), optional `takeaways` (3–5 key points), optional `habr` (URL to Habr article), optional `translations` (`{ ru, en, pl }`), optional `author` (`name`, optional `url`).
`readingTime` is computed by `remark-reading-time` plugin — not a frontmatter field.
Posts with `habr` get a branded Habr badge in post cards and article pages.
`author` is for a translated article: metadata then names the original author, and the site owner as translator.
The build fails when a `translations` value is not a post id, is filed under a key other than the target post's locale, or is not linked back from the target; and when a `blogI18n` `postId` matches no post.

### blogI18n

A version of a blog post in another language, served at the **same slug**: `/{locale}/blog/{postId}` renders the version whose `locale` matches the URL prefix, and falls back to the original post when there is none. Files: `src/content/blog-i18n/{postId}-{locale}.mdx`.
Fields: `postId` (id of the post in `blog`), `locale`, `title`, `description`, optional `lead`, `takeaways`. Date, tags, `toc`, `habr`, `ogImage` come from the original post.
A post with versions gets language chips, `hreflang` and a self-canonical for every version; listing cards show the title and description in the page language. When a language is chosen in the blog filter, each card shows that language's version and links to its own address.
Use this when the URL must stay the same in every language (talk pages). Use `translations` when a translation lives under its own slug.

### things

Fields: `title`, `locale`, `thingId`, `description`, `tags`, `links` (array of `{ label, href, ruOnly }`), `order`.
Uses `thingId` (not `slug`) to group translations and avoid Astro glob loader conflicts.
Links with `ruOnly: true` are only visible when locale is `ru`.
Scientific publications (`thingId: publications`) link to PDFs stored in `public/papers/`.

### pages

Fields: `title`, `locale`, optional `updated`.

## Key rules

- Three locales: `en` (default), `ru`, `pl`. All i18n keys must exist in all three.
- The theme is dark unless the reader chose light with the toggle (saved to localStorage) or their system asks for a light theme. The dark palette applies on screen only: print always uses the light one.
- `<html lang>` is the interface language. An article shown under another interface language carries its own `lang` on the title, lead, takeaways, contents and body.
- The timer page loads Howler from `public/vendor/howler.min.js`. Do not edit that file, and do not load scripts from other hosts on the timer page.
- Font: Fira Sans for all text, self-hosted in `public/fonts/fira/` with Latin, Latin Extended and Cyrillic subsets (`--font-serif` is the historical variable name); Fira Mono for code. Body line-height 1.6. Preloaded in `Base.astro`.
- Blog post locale and site UI locale are decoupled — articles stay in original language regardless of UI language, unless the post has a `blogI18n` version for that locale.
- Talk recordings are not in the repo: `<TalkVideo slug="…" title="…" />` (`src/components/TalkVideo.astro`) plays `{SITE.media}/talks/{slug}.mp4` (H.264 + AAC, `faststart`) with the poster `public/images/blog/{slug}/poster.jpg`. Optional `start` (seconds) and `subtitles`. The player is rendered only for slugs listed in `publishedTalkVideos` (`src/consts.ts`): when a recording is on the media host, add its slug there and its length in seconds to `talkVideoDurations`. Every file in `/opt/blog-media/talks` on the media host is public the moment it is there, whatever `publishedTalkVideos` says: keep drafts outside that directory, upload a new version to `/opt/blog-media/incoming/` (not served) and move the complete file into `talks/`.
- The component renders a native `<video>` and replaces it with PlayerJS when it comes close to the viewport. If the script does not load, the native player stays. Recordings with `subtitles` get a CC button in the control bar, left of the gear, with a menu: English, Русский, off. The button and its menu are ours: they work through the PlayerJS JS API and are placed into the `#<player id>cntrlbg` element of the player, so check them after every new build. `public/playerjs/playerjs-{en,ru,pl}.js` are builds of one player from the playerjs.com builder that differ only in the interface language. Never edit them by hand: change the player in the builder and download all three again. The colours there repeat the design tokens (`#fb923c`, `#c2410c`, `#1c1917`). The player's bundled shortcuts are switched off (`hotkey: { on: 0 }`): they took keys pressed anywhere on the page. After the replacement the player is one tab stop named by the recording title, with our own keys: Space, Enter and K toggle playback, Left and Right seek 5 seconds, Up and Down change the volume, M mutes, F toggles full screen. Like the CC button they work through the PlayerJS JS API and rely on the player's inner frame (the first child of our mount element), so check them after every new build.
- In articles with `<TalkVideo>` write timecodes as plain text (`0:08:00`, `**07:02**`): `src/plugins/rehype-talk-timecodes.mjs` turns them into links like `#t=480`, and the player starts from that second. In an article with more than one `<TalkVideo>` the link gets `&video=slug` of the closest recording above the timecode in the same `##` section, of the section's first recording when the timecode stands above them all, or of the closest one above the section. Ranges such as `18:40–19:10` (also with each end in bold), headings, code, existing links and timecodes of a recording that is not in `publishedTalkVideos` stay as they are. A `slug` written as an expression cannot be a link target. Back and Forward do not start the video again. `astro.config.mjs` imports `publishedTalkVideos` from `src/consts.ts` for this, so that file stays plain TypeScript that Node can strip. Two cases need care: a clock time without a range also becomes a link, and a timecode of a recording from another article must be linked by hand: `[1:02:16](/ru/blog/talk-jvm-guild-meetup/#t=3736)`.
- MDX files use `{/* */}` for comments, not `<!-- -->`.
- No code comments unless explaining non-obvious intent.
- The company name is written `Dats.Team` in every locale, in text, alt text, subtitles and metadata. The lower-case form is only for its domain (`https://dats.team`).
- Do not rename existing methods/fields or do major refactoring without explicit request.

## Confidential names

The site, the media server and this repository are public. Names of the employer's internal products, teams, partner programmes, clients and partners must not appear in anything published from here: article text in any locale, titles, descriptions, tags, slugs and file names, alt text, SVG labels, images and diagrams, PDFs, RSS, audio and video, link targets, commit messages and pull request descriptions. The company's own public name and public tools are fine.

- The list of names is deliberately not in this repository. It is a local file on the owner's machine, `~/.config/samblog/confidential-names.txt` (another path: `SAMBLOG_CONFIDENTIAL_NAMES`). Never copy the list or a name from it into the repository, a commit message, a pull request, an issue or a CI log.
- `npm run check:names` (`scripts/check-confidential-names.mjs`) checks the text and the names of tracked files, of untracked files that git does not ignore, of the built `dist/`, and of any path given to it explicitly, against the list. It finds a name split by a line break or by inline markup. The base64 of an embedded file (`data:…;base64,…`) is not searched: short patterns match it by chance. A path that does not exist is an error. It also runs after every `npm run build` and fails the build on a match. Run it before each commit.
- `npm test` runs the tests of the script (with a made-up list) and of the timecode plugin; CI runs it before the build.
- Without the list file (CI, a fresh machine) the check prints `SKIPPED` and passes. That is not a clean result: get the list from the owner before publishing new content.
- The check reads text files and file names only (binary files and files over 8 MB are skipped). Screenshots, slides, diagrams, PDFs, audio and video are checked by eye and ear. A recording goes public only in the version the owner has cleared.
- When source material (a transcript, a recording, slides, an internal page) uses such a name, write a generic description instead ("a product team", "a partner programme"). Do not transliterate, abbreviate or hint at the name, and do not link to copies that still show it (unedited recordings, old OneDrive, Wayback or YouTube links).
- A name that looks internal but is not on the list: stop and ask the owner.

## Analytics

[Umami](https://umami.is) (privacy-friendly, no cookies). Script injected in `Base.astro` only when `PUBLIC_UMAMI_WEBSITE_ID` env variable is set, and limited to the production hostname via `data-domains` (local dev visits are not counted). In CI, it's read from GitHub Actions repository variable.

Article reading events are sent from `src/layouts/Post.astro` (each carries `post` = article id):

| Event | Properties | When |
|---|---|---|
| `read-depth` | `depth`: 25 / 50 / 75 / 100 | The bottom of the viewport passes that share of the article body |
| `read-time` | `minutes`: 1 / 3 / 5 / 10 / 20 | Active reading time: tab visible and reader interacted within the last minute |
| `toc-click` | `place`: sidebar / inline / cards, `target` | Click on a table-of-contents link |
| `habr-click` | `host`, `place`: badge / body / page | Click on a habr.com link |
| `outbound-click` | `host`, `place` | Click on any other external link |
| `share` | `network`: telegram / linkedin / twitter / copy | Click on a share button |

`read-depth` and `read-time` count nothing before the reader's first own input (wheel, touch, key or pointer press): a link to a section, a `#t=` link or a restored position scrolls the page too. If the reader lands in the middle of an article, the part above the landing point is not reported.

## Development

```bash
nvm use 22    # Node.js >= 22.23.4 required
cp .env.example .env  # fill in PUBLIC_UMAMI_WEBSITE_ID (optional)
npm install
npm run dev   # starts on localhost:4321
npm run build
```

## Git

- **Never** change git config (user.name, user.email).
- **Never** commit as the AI agent. All commits must be authored by: `Vitaly Lyutarevich <vitaly.lyutarevich@gmail.com>`.
- Local git config is already set — do not override it.
- **Never** commit or push without explicit user permission.

## Author

Vitaly Lyutarevich (EN), Виталий Лютаревич (RU), Witalis Lutorowicz (PL).
