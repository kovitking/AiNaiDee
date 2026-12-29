# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## `docs/` is local-only and is not in this repo

Everything this file cites as `docs/…` — `STATUS.md`, `deploy.md`, `blog-plan.md`, the rest — is
**real, but it is not tracked by git and never reaches GitHub.** The whole `docs/` tree was removed
from every commit with `git filter-repo` on 2026-08-23 and force-pushed; `.gitignore` now carries a
blanket `docs/` rule. It is this project's own working knowledge and this repo is public.

Consequences worth knowing before you go looking:

- **A fresh clone has no `docs/` at all.** On this Mac the files are on disk; on the Windows box
  and on the deploy server they are not, and they have to be copied across by hand rather than
  pulled. If a `docs/…` path this file mentions does not exist where you are, that is expected —
  it is not a sign that something is broken or that the work described never happened.
- **Do not `git add -f` anything under `docs/`**, and do not "restore" it by committing it back.
- **`git filter-repo` rewrites the working tree too.** It checks out the new HEAD, so tracked files
  it drops are deleted from disk as well — that is exactly what happened to all 12 tracked docs on
  2026-08-23, and they came back only because a `git bundle` backup had been taken first. Back up
  outside the OneDrive tree before any future rewrite.
- The rewrite changed **every commit SHA** and dropped six commits that had only ever touched
  `docs/` (148 → 142). Any other checkout of this repo must be re-cloned, not pulled.

## What this is

AiNaiDee.com ("เอไอ ไหน ดี?") — a fork of [midudev/canirun.ai](https://github.com/midudev/canirun.ai)
being rebranded for a Thai audience. It detects the visitor's hardware in the browser and grades
which open-weight LLMs that machine can run. All detection and scoring is client-side; there is no
server-side hardware processing.

Fork goals are recorded in `docs/idea.md` and `docs/draft-plan.md` (Thai): add Thai/SEA models
(Typhoon, OpenThaiGPT, SeaLLM, WangchanX — not yet added), add a fine-tuning/LoRA feasibility mode
alongside the existing inference-only check, localize the UI to Thai, and add a blog. The `/design`
direction has been applied to the real home page (`ModelListContent.astro` rewritten on its
row+ruler layout, `src/styles/global.css` re-themed site-wide) and deployed — see "Rebranding still
to do" for what's left. The site is now genuinely bilingual at the routing level (`/` Thai,
`/en/` English — see "Bilingual routing" below) but only the home page and `/models` actually have
both: Thai localization elsewhere is still the **partial**, single-language state from before that
routing existed — `NavHeader`, `Footer`, and `playground.astro`'s welcome copy are Thai-only (technical
terms kept in English — GPU, VRAM, RAM, WebGPU, grade letters, quant codes, MoE);
`why`/`compare`/`tier`/`docs`/`license`/`blog` pages, `model/[id]`/`device/[id]`, and the
playground chat UI's own microcopy are English-only. Converting any of them to real bilingual pages
means giving them an `/en/` (or filling in the Thai side) using the pattern in "Bilingual routing",
not just adding more strings to one language.

## State of this checkout

The Vercel → Node migration described in `docs/deploy.md` is applied: `astro.config.mjs` uses
`node({ mode: 'standalone' })` and reads `SITE_URL`, `package.json` pins `@astrojs/node@10.1.0`,
`vercel.json` is deleted, and the lockfile matches. `pnpm build` emits `dist/client` +
`dist/server/entry.mjs`.

**This is committed and pushed.** The repo lives at `github.com/kovitking/AiNaiDee` (origin), branch
`main`, and is deployed — see "Currently deployed" under Deployment. Before assuming otherwise, run
`git status`; uncommitted changes at any given moment are normal in-progress work, not a sign the
fork work itself is unlanded. Read `docs/STATUS.md` for the current session's state and open
questions — it is updated more often than this file and is the better source for "what's true right
now."

### Windows toolchain notes

This folder syncs over OneDrive between a Mac and a Windows box, so `node_modules/` can arrive from
the wrong OS — Unix `.bin` shims with no `.cmd` wrappers, and contents that disagree with the
lockfile. If anything looks impossible, delete `node_modules/` and reinstall.

**This whole class of problem goes away once the working copy lives outside the OneDrive-synced
tree on both machines**, using `git push`/`pull` between them instead of file-level sync — that's
the recommended fix, not yet done. OneDrive sync has also caused outright I/O pathology unrelated to
cross-OS `node_modules` contents (`pnpm test` measured at 28s instead of ~1.5s, `pnpm packages:build`
hanging past 2 minutes at near-zero CPU) — build tools churning many small files fight the sync
client for the same files. Selectively excluding subfolders like `node_modules`/`dist` from sync
doesn't fix this (OneDrive's selective sync isn't granular below the top synced folder, and even if
it were, the constant create/delete churn during a build would still fight the sync client);
relocating the whole project directory out of any synced path is the real fix.

`pnpm` is not on PATH on the Windows machine; `node`, `npm` and `corepack` are. Use `corepack pnpm`.
Two consequences:

- `corepack enable pnpm` fails with `EPERM` writing into `D:\Program Files\nodejs` unless elevated.
- Scripts that shell out to `pnpm` recursively (`packages:typecheck`, `dev`, `build` all chain
  `pnpm ...`) fail with *'pnpm' is not recognized* even under `corepack pnpm`. Put a `pnpm.cmd`
  shim containing `@echo off` + `corepack pnpm %*` on PATH, or install pnpm globally.
- `pnpm install` aborts with `ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY` when it wants to purge a
  foreign `node_modules` and has no TTY. Set `CI=true` for that run.

**Never edit a Thai-containing file with PowerShell 5.1 `Get-Content -Raw` / `Set-Content`.**
`Get-Content` reads as ANSI, so a read-modify-write round trip double-encodes every Thai character
into mojibake (`design.astro` went 36,390 → 42,462 bytes this way). Use the Edit tool, or
`[System.IO.File]::ReadAllText($p, [System.Text.Encoding]::UTF8)` with
`WriteAllText($p, $s, (New-Object System.Text.UTF8Encoding($false)))`.

## Commands

Package manager is **pnpm**, pinned to `11.1.3` via `packageManager`. Do not use npm or yarn.
(`packages/runai` targets the Bun *runtime* in its source, but is still installed with pnpm.)

| Command | Notes |
|---|---|
| `pnpm install` | ~30s cold |
| `pnpm dev` | `localhost:4321`, ready in ~1s |
| `pnpm build` | ~30s; emits `dist/client` + `dist/server/entry.mjs` |
| `node dist/server/entry.mjs` | run the built site; `HOST` and `PORT` env, defaults `:4321` |
| `pnpm preview` | serve the production build |
| `pnpm test` | vitest, 358 tests across 11 files, ~1.5s |
| `pnpm packages:typecheck` | tsc on both workspace packages, <1s |
| `pnpm check` | `astro check` over `src/`, `scripts/`, `tests/` — ~15s. **This is the only thing that typechecks `.astro` files and `src/**/*.ts`**; `packages:typecheck` covers neither |
| `pnpm packages:build` | compiles `packages/compatibility` + `packages/models` to `dist/`, ~1.5s (not `runai`) |

Confirmed on Windows 2026-07-31: 200 tests / 7 files in 688ms, typecheck ~2s, build 30s.

**Local iteration is `pnpm dev`, never Docker.** Docker exists in this project to throw the build
toolchain (Node 24, pnpm, native `sharp`/`@resvg/resvg-js`) out of the runtime image at deploy time
— it has nothing to do with day-to-day development, and it isn't installed on the dev Mac at all.
`pnpm dev` reads package *source* directly and gives HMR in ~1s; that's the whole loop. If you ever
need to sanity-check a production build before deploying, `pnpm build && node dist/server/entry.mjs`
is enough — this was how the runtime image's minimal dependency footprint (`dist/` +
`@libsql/client`) was originally verified, without Docker. The only place an actual `docker compose
build` needs to happen is on the deploy server itself, as part of deploying — see "Deployment"
below.

Run a single test file or case:

```bash
pnpm exec vitest run tests/hardware.test.ts
pnpm exec vitest run tests/hardware.test.ts -t "scoreToGrade"
pnpm exec vitest list          # every test id, root + packages/runai
```

The root `vitest run` sweeps `tests/` (2 files) *and* `packages/runai/tests/` (5 files) — there is
no vitest config, so the default include pattern picks up both. Run runai's own scripts through the
workspace filter: `pnpm --filter runai <script>`.

Verification is cheap here — tests and typecheck both finish in about a second. Run them.
(The upstream Spanish `AGENTS.md` told agents *not* to, on the grounds that these commands are
slow. That is not true of this repo; see `AGENTS.md` for what still applies.)

`pnpm check` is at **0 errors** as of 2026-08-01 — keep it there. `tsconfig.json` excludes
`packages/runai` (separate Bun toolchain, checked via `pnpm --filter runai`) and
`src/pages/design.astro` (stale demo, 79 errors that drowned out everything real). Adding `check`
immediately caught a live bug: three `scripts/*.ts` used `import.meta.dir`, which is **Bun-only and
`undefined` under Node/tsx**, so those data-refresh scripts threw when writing their output. The
rest of `scripts/` already used `import.meta.dirname` correctly.

Data refresh scripts hit external APIs and rewrite committed JSON, so run them only when asked:

```bash
pnpm scrape                          # HuggingFace model stats -> src/data/hf-stats.json
pnpm fetch:readmes                   # Ollama readmes -> src/data/ollama-readmes.json
pnpm exec tsx scripts/fetch-gguf-sizes.ts   # real GGUF sizes -> packages/models/src/gguf-sizes.json
pnpm exec tsx --conditions=development scripts/fetch-hf-stats.ts   # reads package src, not a stale dist
pnpm exec tsx scripts/fetch-licenses.ts
```

## Architecture

### The `src/` files you want are one-line re-exports

These four files are each a single `export * from …` and contain no logic:

| Shim | Real code |
|---|---|
| `src/data/models.ts` | `packages/models/src/index.ts` |
| `src/lib/hardware.ts` | `packages/compatibility/src/index.ts` |
| `src/lib/device-slugs.ts` | `packages/compatibility/src/device-slugs.ts` |
| `src/lib/hardware-ui.ts` | `packages/compatibility/src/ui.ts` |

The README's project tree predates this split and still describes them as the implementation. Editing
the shim changes nothing. Edit the package.

### Dev reads package source; build reads package `dist/`

The packages declare a `development` export condition pointing at `src/`, and an `import` condition
pointing at `dist/`. The consequence, verified by patching a package and building without rebuilding:

- `astro dev` and `vitest` resolve **`packages/*/src`** — edits are live, no rebuild needed.
- `astro build` resolves **`packages/*/dist`** — a stale `dist/` is silently shipped.

This is why `pnpm dev` and `pnpm build` both chain `pnpm packages:build` first. **A package change
appearing correctly in dev does not mean it will appear in the build.** If you ever invoke
`astro build` directly, run `pnpm packages:build` yourself.

### Compatibility engine — `packages/compatibility/src/index.ts`

One large module holding both the hardware databases and the scoring pipeline:

```
detectHardware()          WebGL renderer string, WebGPU, navigator.deviceMemory, CPU micro-benchmark
  → evaluateModel()       "can-run" | "tight" | "can-run-slow" | "cannot-run" | "unknown"
  → estimateTokensPerSecond()   derived from memory bandwidth
  → computeScore()        combines status, tok/s, params, memory headroom
  → scoreToGrade()        S | A | B | C | D | F | ?
```

`evaluateModelComplete()` runs the whole chain and is what callers should use.

Firefox masks GPU names by default ("GeForce GTX 980, or similar" for every recent GeForce, "Apple
M1, or similar" for every Mac). `isSanitizedRenderer()` catches those: Macs go through the same
measured identification as Safari, integrated placeholders get a conservative shared-memory profile
(`gpuEstimated`), and discrete ones stay ungraded (`gpuSanitized`, status `unknown`) while the UI
asks the visitor to pick a GPU. Never let a masked name reach `matchGPU()`.
Firefox also reports finished WebGPU work only every 100 ms, so a timing there measures the poll
interval, not the GPU (it read ~22 GB/s on any card). `canTimeGPUWork()` guards both benchmarks.

Integrated GPUs are `vram: 0` in `GPU_DB` and become `isUnifiedMemory`: `estimatedVRAM` is `null` and
`totalUsableRAM` is system RAM (16 GB until the visitor changes it). Passing the 0 through as VRAM
grades every model `?`.

Hardware support lives in lookup tables, not in detection logic — extend `GPU_DB` (discrete GPUs),
`APPLE_DB` (Apple Silicon unified memory), `MOBILE_GPU_DB` (Adreno/Mali/Immortalis) or `SBC_DB`
(single-board computers) rather than touching `detectHardware()`. Users can override detection;
`getHardwareOverrides()` / `applyOverrides()` persist to localStorage.

### Model catalog — `packages/models/src/index.ts`

203 models (2026-12-29: upstream sync plus seven Thai models), each a one-line entry in the `STATIC_MODELS` array (the README's "68+" is stale). The
module is longer than a headcount implies because sizes are **derived, not hand-written**:

- `makeQuants(paramsB)` generates all 7 quantization levels (Q2_K → F16) from the parameter count,
  applying a 1.1 factor plus `RUNTIME_OVERHEAD_GB = 0.5` for KV cache and runtime.
- `ram(paramsB)` derives min/recommended system RAM the same way.
- `applyRealSizes()` then overrides those estimates with measured sizes from `gguf-sizes.json`
  wherever a real measurement exists.
- `getActiveParamsBillions()` is what makes MoE models score on *active* rather than total
  parameters — speed estimates are wrong for MoE without it.

So adding a model means adding one entry with `paramsBillions` and (for MoE) a `moe` block; the
quantization table follows automatically.

**Lineage** — `lineage?: string` marks models that occupy the same product slot, and
`getLineageCurrent` / `isCurrentInLineage` / `getLineageSuccessor` resolve which one is still the
right answer. Only the newest `releaseDate` in a slot is recommendable, so the home page's picks
never suggest Gemma 2 27B while Gemma 3 27B exists. A **coder or reasoning variant is a different
slot, not an older generation** — same for base/instruct pairs — so those stay unassigned. (Upstream
disagrees and puts `qwen3-coder-30b` in its dense-27B lineage; the divergence is intentional and
`tests/lineage.test.ts` pins it.)

The catalog also carries **image and video generation models** (`useCase: ["image"]` / `["video"]`).
They carry `memoryProfile: "diffusion"`: `makeDiffusionQuants` sizes them as denoiser weights plus
resident companions (text encoder, VAE) plus an activation peak, tok/s is suppressed (`null`), and
`computeFitScore` grades them on fit and headroom alone — `can-run` lands at B–A (never S,
since speed is unknown), `tight` at D–C. Upstream still runs them through `computeScore`'s neutral
speed term, which graded a comfortable fit as D; that divergence is intentional and
`tests/diffusion.test.ts` pins it. Thread `getEvaluationOptions(model)` into every
`evaluateModelComplete` call, or a diffusion model silently falls back to the LLM path. Decision
models (`useCase: ["decision"]`) take the same fit-only path: `getMemoryProfile()` derives
`"decision"` for them, because one forward pass has no tok/s either.

**N-gram / Engram tables are not VRAM.** llama.cpp reads them from disk, so `makeQuants(totalParams)`
overstates memory for these models. Qwen 4 35B-A3B and its fine-tunes use `QWEN4_35B_QUANTS`, measured from
the GGUF headers; Qwen 3.8 Flash Next, Hy4.1 Flash and DeepSeek V4.1 Flash still carry the estimate.

**Variants** — `variantOf` names the catalog model that an entry is a repackaged or weight-edited build
of (the Centillex `-TH` and `Wisp` builds). They are listed and graded normally but never become home
page picks, otherwise one model fills several of the three slots. A real fine-tune (Typhoon, OpenThai) is
its own model, not a variant. `ocr`-tagged models are skipped by the picks too, like decision models.

**`url` is the lab's own page; `ggufRepo` is where the GGUF files live.** `scripts/fetch-gguf-sizes.ts`
reads `ggufRepo` first, so a community quant repo belongs there and never in `url`. A new `license`
string needs a page in `src/data/licenses.ts` *and* an entry in the tier sets at the bottom of the
catalog; `tests/models.test.ts` fails if the two disagree. Read the actual LICENSE file: upstream had
GLM-5.3 as MIT and Kimi K2/K2.6 as non-commercial, and both were wrong.

**The default quant is Q4_K_M by name, never by position.** `applyRealSizes()` *drops* every level
without a measured size, so the 12 models in `gguf-sizes.json` that list only Q4_K_M/Q6_K/Q8_0 have
Q8_0 at index 2. Code that assumed `quants[2]` graded Qwen 3.5 27B and Gemma 4 31B as F on a
RTX 4090. Use `getDefaultQuantIndex(model)`.

### Public API — `src/pages/api/`

`compatibility.ts`, `models.ts`, `models/[id].ts` and `recommend.ts` are thin CORS-enabled wrappers
over `src/lib/compatibility-api.ts`. That file deliberately renames internal statuses for the public
contract via `STATUS_MAP`:

```
can-run → comfortable    tight → tight    can-run-slow → cpu-offload    cannot-run → insufficient
```

Renaming a `ModelStatus` without updating `STATUS_MAP` breaks the public API silently — it type-checks
and returns wrong strings.

### A `<script>` with *any* attribute is never processed — keep those in plain JavaScript

This entry used to say all inline `<script>` blocks had to be plain JS because Astro served them
untransformed in dev. **That is not true as written** — re-verified on Astro 6.3.3 (2026-08-01) by
fetching the dev-served module: `Layout.astro`'s and `ModelListContent.astro`'s script blocks are
both written in TypeScript and both come back correctly transpiled (`let popup: HTMLDivElement |
null` → `let popup = null`). A bare `<script>` is processed by Vite and TypeScript in it is fine.

The real rule is narrower: **Astro treats a `<script>` that carries any attribute as if it had
`is:inline`**, and inline scripts are shipped verbatim — no TypeScript, no bundling, no npm
imports. `astro check` reports this as hint `astro(4000)`. So:

- `<script>` — processed. TypeScript is fine.
- `<script type="application/ld+json" set:html={…}>`, `<script is:inline>`, `<script define:vars>`
  — verbatim. Must be plain JS, and `define:vars` is the only way to pass server values in.

Prefer a bare `<script>`, or move the logic into a `src/lib/*.ts` module and import it.

### Never prefix CSS classes with `ad-`

`design.astro` originally used `ad-` (`ad-row`, `ad-head`, `ad-page`, …) as its class prefix. Ad
blockers apply generic cosmetic filters to `ad-*` class names, injecting `display: none !important`
from a **user-origin** stylesheet. That is invisible to normal debugging:

- the rule does not appear in `document.styleSheets`, so scanning stylesheets finds nothing;
- user-origin `!important` beats even an inline `style="display:grid"`, so forcing the style fails;
- no console error, HTTP 200 everywhere, CSS and fonts all correct.

The page rendered as a headerless shell with 83 rows present in the DOM at zero height. Diagnose it
by renaming the class at runtime — if `display` flips from `none` to its real value, a blocker is
filtering the name. The prefix is `nd-` everywhere now, including the real home page
(`ModelListContent.astro` was rewritten onto this layout — see "Rebranding still to do"). Do not
reintroduce `ad-` (or `ads-`, `banner-`, `sponsor-`) anywhere in the site.

### Blog — `blog.ainaidee.com` is Ghost's own site now, decoupled from Astro (2026-09-17)

**kovit's call, 2026-09-17**: `blog.ainaidee.com` now proxies to the `ghost` container for
*everything*, not just `/ghost*`/`/content/*` — see the Caddyfile. Visitors there see Ghost's own
default theme (Casper: English, light background), not the Astro-rendered dark/bilingual `prose`
page described below. This was a deliberate trade for treating the blog as its own product rather
than a themed extension of the main site; the accepted cost is real and not yet resolved:

- **Duplicate content.** `ainaidee.com/blog/[slug]` (Astro, still described in full below) and
  `blog.ainaidee.com/[ghost-slug]` (Ghost's own routing, different URL shape) now both serve the
  same posts from the same content API, live at the same time, with no canonical link between them.
  Astro's pages still self-canonicalize to `ainaidee.com/blog/…` (derived from `Astro.site`); Ghost's
  own pages carry no cross-reference back. Not addressed by this change — revisit if it visibly hurts
  search indexing.
- **Ghost's own Preview button now actually works** — this fixes a bug documented below
  (`/p/<uuid>/` used to get rewritten into a dead `/blog/p/<uuid>/` on the Astro app; now it reaches
  Ghost directly, which has that route). One genuine improvement from the split.
- **`blog.ainaidee.com/robots.txt` and `/sitemap.xml`** now come from Ghost itself (core Ghost
  serves both by default) instead of 404ing behind the old rewrite — not yet verified live after
  this change; check after the next deploy.
- Everything in "Post content is styled by `blog/[slug].astro`, not by a Ghost theme" below (the
  `prose prose-invert` container, the dark-theme framing) **only applies to the `ainaidee.com/blog`
  copy now** — a visitor on `blog.ainaidee.com` never sees any of that; they see whatever Ghost's
  default Casper theme renders, unstyled by this repo.
- **A `Caddyfile` change does not ship with a normal `scripts/deploy.sh` run**, and — measured
  2026-09-17 — **`docker compose up -d caddy` does not pick it up either.** `deploy-server.sh` only
  restarts the `app` container, and a bind-mounted file's content is not something Compose diffs when
  deciding whether to recreate a container: `docker compose up -d caddy` against a running container
  reports `Running`, not `Recreating`, and Caddy keeps serving whatever config it already loaded into
  memory. The command that actually works is **`docker compose restart caddy`** — a real process
  restart, which re-reads the file from disk. Run this (not `up -d`) any time the `Caddyfile` changes,
  after the normal deploy has updated the file on disk.

The `src/pages/blog/*` and `src/pages/en/blog/*` Astro routes, `src/lib/ghost.ts`, the `BUILD_ID`
cache-bust, and the `prose` styling below are **not being removed** by this change — they keep
serving the same content at `ainaidee.com/blog/…` as a second, differently-themed copy. Everything
below this note describes that Astro-rendered copy specifically, not what `blog.ainaidee.com` now
shows.

`src/lib/ghost.ts` wraps `@tryghost/content-api`. It reads `GHOST_URL` and `GHOST_CONTENT_API_KEY`
**at build time** (not runtime — see `getPosts`/`getPost`); if either is unset, `api` stays `null`
and every exported function returns an empty result instead of throwing, so `/blog` and
`/blog/[slug].astro` render a "coming soon" state and the rest of the site's build is unaffected.
`blogConfigured` is the flag pages check to decide which state to render. Both are now set as build
args on the deployed image, so `/blog` renders real Ghost content. **Publishing a post in Ghost
admin does nothing on its own — the site has to be rebuilt and redeployed**, because both blog
routes are prerendered: `blog/index.astro` calls `getPosts()` at the top level and
`blog/[slug].astro` gets its routes from `getStaticPaths()`, so a post that did not exist at build
time has no page and no route at all.

**A redeploy alone was not enough either, until 2026-09-16.** `deploy-server.sh` re-clones `main`
every time, but with the repo unchanged `COPY . .` hits the Docker layer cache — so
`RUN pnpm build`, the step that queries the Ghost API, was served from cache too and the previous
`dist/` shipped again, blog frozen as it looked at the last build that really ran. Docker has no way
to notice: the Ghost database is not a build input it can hash. A `BUILD_ID` build arg now sits
immediately above that step (`Dockerfile`, passed through `docker-compose.yml`, set to
`$(date +%s)` by `deploy-server.sh`), so the build layer is rebuilt on every deploy while the slow
`pnpm install` above it stays cached. If a published post still does not show up, read the build
output: the `RUN pnpm --filter "ainaidee..." build` line must **not** say `CACHED`.

~~**Ghost's own Preview button is broken here and always will be.**~~ **Fixed as a side effect of
the 2026-09-17 Caddy change above** — it opens `/p/<uuid>/`, which now reaches the `ghost` container
directly and works. It used to get rewritten into `/blog/p/<uuid>/` on the Astro app, a route that
doesn't exist there, so Astro's 404 page showed instead of the draft. The preview still won't show
this repo's dark-theme `prose` framing (nothing on `blog.ainaidee.com` does anymore, per above) — but
it now at least renders the post's actual Ghost-theme HTML instead of a 404.

`src/pages/og/blog/[slug].jpg.ts` generates a satori OG image fallback for posts without a
`feature_image`.

**Post content is styled by `blog/[slug].astro`, not by a Ghost theme** — `post.html` goes into a
`prose prose-invert` container with `[&_h2]:font-pixel [&_h2]:text-primary`, `[&_img]:rounded-lg
[&_img]:border [&_img]:border-edge`, inside `max-w-3xl` on the site's dark `bg-surface` (`#17162b`).
Write posts with plain Ghost blocks and they inherit all of that correctly. Two consequences worth
knowing before writing one: custom HTML carrying its own colors is **not** re-themed, so anything
authored for a white background comes out unreadable (the `prompt-security` post published
2026-09-05 has dark-blue headings that are effectively invisible); and light-background images land
as bright rectangles on a dark page, so matte them first — pad the image with `#17162b` and the
template's rounded border makes the frame look deliberate.

`docker-compose.yml` defines `ghost` (image `ghost:6-alpine`) and `ghost-db` (MySQL 8, not SQLite —
Ghost's Docker image restricts SQLite to `NODE_ENV=development`) behind `profiles: ["blog"]`, so
they don't start with a normal `docker compose up`; both are running on the deployed server.
`GHOST_DB_PASSWORD` has no default and fails compose validation if unset. Ghost admin is served at
`blog.ainaidee.com/ghost` through Caddy (`admin__url` matches the public site url; Caddy forces
`X-Forwarded-Proto: https` since Imperva terminates TLS and forwards plain HTTP — Ghost otherwise
marks its session cookie `Secure` and every authenticated request 403s). `staffDeviceVerification`
is disabled because no SMTP is configured, so the emailed 2FA code Ghost 6 requires at login can
never arrive; re-enable it if SMTP is ever set up. Details in `docs/blog-plan.md` and
`docs/blog-architecture.md`.

### Bilingual routing — `/` is Thai, `/en/` is English

`astro.config.mjs` sets `i18n: { defaultLocale: 'th', locales: ['th', 'en'], routing: {
prefixDefaultLocale: false } }`, so Thai lives unprefixed at the site root and English is the one
that gets a path prefix — the reverse of Astro's usual example. Astro's i18n config does not
duplicate page content automatically: each bilingual page needs a real file per locale. The
established pattern (currently implemented for the home page and `/models` — see `docs/STATUS.md`
for what still needs converting) is:

- **`src/i18n/ui.ts`** — the dictionary, `ui.th.<namespace>.<key>` / `ui.en.<namespace>.<key>`
  (one namespace per component: `nav`, `footer`, `home`, `modelList`, …), plus
  `useTranslations(lang)` returning a `t(dottedKey)` lookup that falls back to Thai on a missing
  key. `src/i18n/useCases.ts` holds the model use-case label map (`USE_CASE_LABELS.th`/`.en` +
  `useCaseLabel(uses, lang)`) separately, since it's keyed by the model catalog's internal tags
  rather than UI copy. `src/pages/design.astro` (the stale standalone demo) keeps its own private,
  un-migrated copy of the old `USE_CASE_TH` map on purpose — it's out of scope, don't wire it up.
- **`t()` only accepts keys that exist in the Thai dictionary** — `TranslationKey` is derived from
  `ui.th` with a recursive mapped type, so a typo is a compile error (caught by `pnpm check`)
  rather than the key string rendering as visible UI text, which is what the runtime fallback does.
  Add the Thai entry first; English may lag and falls back to Thai.
- **`NavHeader`'s links carry a `translated` flag.** Only routes with a real file per locale get a
  locale-prefixed href — the rest stay unprefixed, because `/en/compare` would 404. Flip the flag
  when a page gains its `/en/` counterpart. Active state compares the *locale-stripped* path, since
  `Astro.url.pathname` under `/en/` never equals a bare `/compare`.
- A component that needs to render in either language takes a `lang?: Lang` prop (default `"th"`)
  and calls `useTranslations(lang)` itself — see `NavHeader.astro`, `Footer.astro`,
  `ModelListContent.astro`. The default matters: callers that don't know about i18n (e.g.
  `device/[id].astro`'s `<ModelListContent deviceKey={slug}>`) must keep rendering Thai unchanged.
- Each bilingual route is a real file per locale: `src/pages/index.astro` (Thai, passes
  `lang="th"` explicitly) and `src/pages/en/index.astro` (a thin wrapper passing `lang="en"` and
  English hero copy into the same shared components) — not one file branching on locale.
  `src/pages/models.astro` / `src/pages/en/models.astro` follow the same shape.
- `Layout.astro` derives its `lang`/`locale` defaults from `Astro.currentLocale` (falls back to
  `"th"` for locale-agnostic routes like `/api/*`) and only emits `hreflang` `<link>` alternates
  (`th`/`en`/`x-default`, `x-default` pointing at the English page) when a page passes
  `hasTranslation={true}` — omitted on every page that doesn't have a real translated counterpart
  yet, so it never advertises a link that 404s. `NavHeader`'s language switcher uses the same
  `hasTranslation` prop to decide whether to render at all, and computes the other-locale URL with
  `astro:i18n`'s `getRelativeLocaleUrl`.
- **Language is never chosen for the visitor.** `/` is Thai for everyone; there is no geo or
  `Accept-Language` redirect, because Googlebot crawls mostly from the US and would stop seeing the
  Thai pages. `LangSuggestion.astro` (rendered by `NavHeader` on Thai pages with `hasTranslation`)
  offers `/en/` when `navigator.languages` has no Thai entry, and remembers being closed.
- **Inline `<script>` blocks that need locale-aware text cannot just read it once at module load.**
  Astro's `ClientRouter` (view transitions) keeps the same script module alive across client-side
  navigations, so a `const` computed at the top of the script freezes to whichever language the
  page happened to be on when the script first ran — switching from `/` to `/en/` would then leave
  translated-looking UI still showing stale Thai (or vice versa) for anything that script touches.
  `ModelListContent.astro`'s script hit exactly this: server-rendered strings translate correctly,
  but grade labels and tooltips set by the script were still wrong until the fix. The pattern: pass
  resolved strings from the server via a `data-i18n={JSON.stringify(...)}` attribute, then
  re-`JSON.parse` it into a `let` (not `const`) inside the `astro:page-load` handler that already
  re-runs on every SPA navigation — never at module top-level.

### `ModelListContent` renders two different pages — `/` and `/models`

One component, switched by a `variant?: "full" | "picks"` prop:

- **`full`** — the whole 109-model catalog with the filter bar. `/models`, `/en/models` and
  `/device/[id]` use it. This is what `/` used to be.
- **`picks`** — the home page. Hides the filter bar and both source grids, and fills four intent
  groups ("Can I run vision / coding / reasoning / chat models?") with three rows each.

**Both modes still render all 109 rows.** Grading is client-side against detected hardware, so the
picker has to have the full set in the DOM to choose from; `picks` just hides the grids it draws
out of. Two consequences worth knowing before editing the script:

- `renderPicks()` **moves** `<a>` rows out of `#models-grid` / `#models-grid-rest` into the group
  lists, so `restoreRowsHome()` puts them back at the top of every `sortAndAnimateRows()` pass.
  Sorting, `applyFilters()` and the grade counts all read from those two grids and would otherwise
  see a partial set.
- Picks are ranked by **capability, not score**. `computeScore()` measures how *comfortably* a
  model runs, so sorting by it recommends TinyLlama 1.1B over Llama 3.1 8B. The fit test already
  discards what cannot run, so the ranking is: `can-run` before `tight`, then most parameters, then
  score and the newer release as tie-breaks. Do not "fix" this back to a score sort. Parameters come from
  `getRankingParamsBillions()`, which halves the count for every two years
  behind the newest release and discounts a default quant below 4 bits (only Bonsai 27B today).

### Other pieces

- **Playground** (`src/pages/playground.astro`) runs real inference in-browser via
  `@huggingface/transformers` inside a web worker, bridged with Comlink
  (`src/lib/playground-worker.ts`, `playground.ts`).
- **OG images** are generated at build time with satori + resvg (`src/lib/og.ts`,
  `src/pages/og/[id].jpg.ts`) — one per model, which is most of the 27s build.
- **Provider logos** (`src/components/ProviderLogo.astro`) map a model's `provider` string to an SVG
  in `src/icons/companies/`, falling back to the provider's initial (`LG AI`, `Community`, `Centillex` and
  `iApp Technology` still do). Twenty of those SVGs came from upstream; the three for the Thai/SEA labs this fork added
  were made here, because none of those labs publishes a square SVG glyph — **`docs/brand-marks.md`
  records where each one came from and what was changed, and is the thing to read before touching
  them.** Verify any change at **14px on the dark theme**; 240px proves nothing. **Its CSS must live
  in that component**: Astro scopes styles to the component that renders the element, so a rule
  written in `ModelListContent.astro` never reaches the SVG, leaving Tailwind preflight's
  `svg { display: block }` in force — which silently puts every logo on its own line.
- **`packages/runai/`** is a separate CLI (local model runner with an OpenAI-compatible API), managed
  with pnpm but still calling Bun runtime APIs (`Bun.spawn`, `bun:sqlite`) in its implementation —
  keep them unless the task is explicitly to migrate off Bun. It is not part of the web build and has
  its own `CLAUDE.md`. Its tests do run under the root `pnpm test`.

### Other instruction files, and where they conflict

- `AGENTS.md` (Spanish, upstream) says to skip typecheck, lint and tests as "too slow". That is
  measurably false here and **this file overrides it**. Its package-manager rule still stands, with
  one correction: it says to use `bun` where a subpackage has a `bun.lock`; none does, and
  `packages/runai/CLAUDE.md` explicitly requires pnpm there.
- `.agents/skills/` holds a vendored skill bundle (Astro, Tailwind, a11y, SEO, `deploy-to-vercel`).
  It is reference material, not repo policy — `deploy-to-vercel` in particular contradicts the
  direction this fork is taking. `.claude/skills/*` symlinks into it and stays gitignored.
- **`.claude/skills/ainaidee-icons/` is this repo's own skill and *is* tracked** — read it before
  adding or restyling any icon. It carries the Material Symbols pipeline (`scripts/add-icon.sh`),
  the measured weight-300 default, and the SVG traps specific to this Astro + Tailwind setup. The
  `.gitignore` uses `.claude/skills/*` plus a negation for it, because git cannot un-ignore a file
  inside an excluded *directory*; keep that shape if you add another repo-owned skill.

## Environment

Everything works with no environment variables except telemetry: `/api/runai/metrics` writes to Turso
via `@libsql/client` and **throws** unless `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` are set. Schema
is in `scripts/sql/runai-metrics.sql`.

`SITE_URL` is read by `Dockerfile`/`docker-compose.yml` as a build arg and consumed by
`astro.config.mjs` (`site: process.env.SITE_URL || 'https://www.ainaidee.com'`). It is baked into
the build (sitemap + every absolute OG image URL), so changing the domain means rebuilding, not
restarting. **It is `https://www.ainaidee.com`, with the `www`** — Imperva 308s the naked domain to
`www`, so the apex is not a URL any page can canonicalize to. See the SEO section. `GHOST_URL` and `GHOST_CONTENT_API_KEY` are build args the same way (see "Blog" below).

## Deployment

Targets a plain Node server, not Vercel: `@astrojs/node` in `standalone` mode, pinned to **10.1.0**.
Do not upgrade it casually — 10.1.4 and 11.x import Astro internals (`writeResponse`,
`getAbortControllerCleanup`) that do not exist in Astro 6.3.3, and the build fails.

### Currently deployed — live at ainaidee.com

Real domains work now: **`ainaidee.com`**, **`www.ainaidee.com`**, **`blog.ainaidee.com`** — all
sit behind **Imperva Incapsula (CWAF)**, which terminates TLS and forwards plain HTTP to the origin
at `203.0.113.10:8587` for every hostname alike. `Caddy` (container `ainaidee-caddy-1`, no
`profiles` gate — it always starts) is the only thing listening on `:8587`; its one job is
Host-header routing, not certificates (`auto_https off` in the `Caddyfile` — Imperva does TLS, not
Caddy). It sends `ainaidee.com`/`www` to `app:4321`, and splits `blog.ainaidee.com` between the
`ghost` container (`/ghost*`, `/content/*`) and `app:4321` (everything else, rewritten to `/blog*`).

Origin box: `deploy@203.0.113.10` (Ubuntu 24.04.2, x86_64, 12 GB, Docker 29.3.0), source at
`~/apps/ainaidee` — as of 2026-08-02 this is a real `git clone`, not an extracted tarball, kept that
way by every deploy re-cloning fresh (see below). App container `ainaidee-app-1`,
`restart: unless-stopped`. That box already runs ~11 other demo containers on adjacent ports (8585,
8586) — check `docker ps` before claiming a port. **Do not assume `203.0.113.10:8587` reflects
`main`** — it's the deploy target, updated only when someone deploys, same as any server.

Deploy loop, trigger from a dev machine: `scripts/deploy.sh` (reads `DEPLOY_USER`/`DEPLOY_HOST` from
env or a gitignored `scripts/deploy.local.env` — see `scripts/deploy.local.env.example`; never
hardcode the real host in a committed script, this repo is public). That SSHes in and runs
`scripts/deploy-server.sh` **on the server**, which:

1. `git clone`s `main` fresh into a staging directory — never touches the live one
2. `docker compose build app` there
3. smoke-tests the built image on an isolated port (`18587`, not the public one) — `/api/models` and
   a `POST /api/compatibility` call must both succeed, or the script aborts here and the live site is
   untouched
4. only then: `mv`s the live directory aside as a timestamped backup, `mv`s staging into its place,
   and `docker compose up -d app` — this touches only the `app` container; `caddy`/`ghost`/`ghost-db`
   keep running the whole time

Validated by hand on production 2026-08-02: **~23s of downtime**, every check passed. `.env` lives on
the server, is gitignored, and is copied into each new staging clone before building — set once,
carried forward every deploy, never touched by git.

Roll back with `scripts/rollback.sh` (same `DEPLOY_USER`/`DEPLOY_HOST` config), which runs
`scripts/rollback-server.sh` on the server. **This has one non-obvious requirement**: Compose derives
the network name from the directory name, so bringing a backup checkout's containers up *in place*
(without renaming that directory back to the live path first) starts a container Caddy can't
reach — same expected network name, wrong directory, different Compose project underneath. The
rollback script `mv`s the chosen backup directory back to the live path *before* running `docker
compose build app && docker compose up -d app` — a mirror of the deploy script's swap, in reverse.

This whole flow replaced an earlier manual `git archive | ssh ... tar -x` into a fresh directory,
`.env` copied by hand each time, no smoke test before the swap — a workaround for two things that are
both gone now: the repo wasn't pushed to GitHub yet at first deploy, and the local working tree used
to pick up line-ending drift from Mac/Windows OneDrive sync, which made in-place `rsync`/scp diffs
meaningless. Every deploy now clones straight from GitHub (public repo, no deploy key needed), never
through a synced folder, and gets smoke-tested before it ever touches the live container. Staying on
self-hosted Docker here (not moving to Vercel or another PaaS) is a settled decision, not open for
reconsideration — the goal is making this loop better, not replacing it.

`docs/deploy.md` and `docs/deploy-architecture.md` still describe an older phase-2-Caddy-behind-a-
profile plan that is no longer how this works — Imperva replaced Caddy's TLS role entirely.

### Container build traps

The builder stage installs with `--filter "ainaidee..."` — the root `package.json` name, so the two
must change together — which deliberately excludes `packages/runai`, whose `node-llama-cpp`
dependency drags in a native toolchain the website never uses. But the Dockerfile still copies `packages/runai/package.json`, because `--frozen-lockfile`
refuses to install a workspace that doesn't match the lockfile. `.dockerignore` must therefore
exclude runai's *contents* while re-including that one file:

```
packages/runai/*
!packages/runai/package.json
```

A plain `packages/runai` entry there fails the build at `COPY packages/runai/package.json`.

Anything imported by a page must be a real declared dependency — `src/pages/design.astro` imports
`@fontsource/{chakra-petch,ibm-plex-sans-thai,ibm-plex-mono}`, which were missing from
`package.json` and broke the build with a Rollup *failed to resolve import*.

The one non-obvious property: the built server imports exactly **one** package from `node_modules`
(`@libsql/client`). Everything else is bundled into `dist/server` or was build-time only, which is why
the runtime image needs no compiler and no native modules. If you add a server-side dependency you
must add it to `docker/runtime-package.json` or the container crashes on that code path. Re-derive
the list with:

```bash
grep -rhoE "from *[\"'][@a-z][^\"'./][^\"']*[\"']" dist/server/ | sort -u
```

(Recurse over `dist/server/`, not `dist/server/*.mjs` as this file used to say — the imports live in
`dist/server/chunks/`, so the globbed form matches nothing and looks falsely clean.)

## SEO — audited 2026-08-23, findings live in a gitignored report

`docs/seo-audit-2026-08-23.md`, with a rendered `docs/seo-audit-2026-08-23.html` beside it, holds
the full audit of why the live site returns no Google result for either `ainaidee` or `ai ไหนดี`,
plus a five-phase action plan, a keyword table and a timeline. **Read it before making any
SEO-related change** — most of the obvious "fixes" are already in place and would be re-done for
nothing.

**Both files are gitignored**, like everything else under `docs/` now — see the note at the top of
this file. They are working documents, not part of the site: do not `git add -f` them, do not commit
them, do not ship them in a deploy. They also sit in the
OneDrive-synced tree as on-demand placeholders, so reading either one can time out until it is
hydrated — which is why the summary below has to stand on its own.

The short version, so a session without the file still knows the shape of the problem:

- **The technical SEO is already correct — do not "fix" it.** 431 URLs in `sitemap-0.xml` (the one
  child sitemap `sitemap-index.xml` lists — 432 pages are built, `/design/` is filtered out), `robots.txt` open with no disallow, canonical/OG/Twitter
  complete and derived from `Astro.site`, every page prerendered as static HTML (`prerender = false`
  appears only under `src/pages/api/`). `robots.txt` is a generated route — `src/pages/robots.txt.ts`,
  not a file in `public/` — so adding a `public/robots.txt` would shadow it rather than edit it.
  (A local build emits one URL fewer than the deployed one: the server has `GHOST_URL` set, so its
  build includes the blog post pages.)
- **Search Console is a Domain property for `ainaidee.com`** (kovit confirmed 2026-08-23) — the
  audit's "nothing has ever been submitted" is wrong. A Domain property covers every subdomain and
  both schemes, so `www.ainaidee.com` and `blog.ainaidee.com` are already inside it and **no second
  property is needed**; do not add URL-prefix properties per hostname. It is verified by a
  `google-site-verification` TXT record on the apex zone (DNS is hosted at NS1 — `nsone.net` — not
  at the registrar), which is why nothing appears in `src/` or `public/`: there is no meta tag and
  the build does not carry the token. GA4 (`G-F8RD8Z8QXT` in `Layout.astro`) is analytics and does
  not affect indexing either way. What is still open is the sitemap submission —
  `https://www.ainaidee.com/sitemap-index.xml`, with the `www`.
- ~~**Imperva may be blocking Googlebot.**~~ **Ruled out 2026-08-23** — kovit confirmed the CWAF
  does not block Googlebot, so the audit's "check this before anything else" gate is cleared and
  crawlability is not the reason the site is missing from Google. Do not re-open this line of
  investigation without new evidence.
- ~~**The Thai brand name does not exist anywhere on the site.**~~ **Fixed 2026-08-23.** The brand
  was only ever spelled `AiNaiDee` in Latin script, so a search for "AI ไหนดี" had nothing on the
  page to match. `ui.th.home.subtitle` now opens with "AI ไหนดี?" (unspaced — that is how the query
  is typed), and `src/pages/index.astro` emits an `@graph` whose `WebSite` node carries
  `alternateName: ["AI ไหนดี", "เอไอไหนดี", "ไอไหนดี", "เอไอ ไหน ดี"]`. The home page's `<title>`
  and description come from new `ui.th.home.metaTitle`/`metaDescription` keys — it was the only page
  in the site relying on `Layout.astro`'s default title, so those defaults now only serve as a
  fallback.
- **The apex redirects to `www`, and every canonical points at the apex.** The audit says "`www`
  and the apex both serve 200 with no redirect between them" — that is **wrong**, measured against
  production 2026-08-23: `https://ainaidee.com/` returns a bare **308 to
  `https://www.ainaidee.com/`** (Imperva's naked-domain rule — the response carries no `via: Caddy`
  and no origin headers), and `www` is what serves 200. So all 431 pages declare
  `<link rel="canonical" href="https://ainaidee.com/…">` — a URL that **never returns 200 for
  anyone**, because it bounces to `www`. Google is told "the real copy lives at a URL that is a
  redirect", which is a far stronger indexing suppressant than a missing redirect, and it is now the
  best remaining explanation for the site not being indexed.
  - **Do not "fix" this in the `Caddyfile`.** A `www -> apex` redirect at the origin bounces off
    Imperva's edge rule and loops the whole site — that rule was written and reverted on 2026-08-23
    once production was actually measured; the `Caddyfile` carries a comment saying so.
  - **Resolved 2026-08-23: `www` is the canonical hostname.** kovit's call, taking Imperva's
    existing edge redirect as given rather than fighting it. `SITE_URL=https://www.ainaidee.com` is
    set in the server's `.env` (previous value kept as `.env.bak.20260823_140659`) and baked in by
    the redeploy that followed, so canonical/OG/sitemap/JSON-LD all point at `www` — they derive
    from `Astro.site`, so that one variable moves all of them. `astro.config.mjs`'s fallback moved
    to `www` too, so a local `pnpm build` matches production. **Do not flip this back to the apex
    without also changing the Imperva rule** — that is what created the mismatch in the first place.
- ~~**`blog.ainaidee.com` serves no `robots.txt` and no sitemap** — both 404.~~ **Moot as of
  2026-09-17**: `blog.ainaidee.com` now proxies entirely to the `ghost` container (see the Blog
  section), so both paths are whatever Ghost core serves by default there, not routed through Astro
  at all anymore. Not yet re-verified live. The duplicate-content question this reopens — Ghost's
  own pages at `blog.ainaidee.com/[slug]` vs. Astro's at `ainaidee.com/blog/[slug]`, with no
  canonical link between them — is a new, larger version of what this bullet used to call "minor."
- **426 of the 431 pages are English on a Thai-branded domain** — `/device/` (283), `/model/`
  (122), `/license/` (16) and `why`/`compare`/`tier`/`docs`/`blog` (5). Only `/`, `/models/` and
  `/playground/` are Thai; the two `/en/` routes are English on purpose. This is the
  partial-localization debt already tracked under "Rebranding still to do", seen from the search
  side, and it is the one item in this section still open.
- ~~The 122 `/model/` pages declared `lang="th"` around English copy.~~ **Fixed 2026-08-23** —
  `model/[id].astro` passed no `lang` and fell through to `Layout.astro`'s `lang = currentLocale`
  default, shipping `<html lang="th">` around an English title, description and body. It now passes
  `lang="en"`/`locale="en_US"` explicitly, like `device/[id].astro` and `license/[id].astro` already
  did. That makes them honest, not translated — they move into the 426 above rather than out of it.
- ~~The stale `/design/` demo is in the sitemap and indexable.~~ **Fixed 2026-08-23** — it is a
  near-duplicate of the real home page, excluded from `astro check`, with its own `<head>` and no GA
  tag. It now sends `noindex, follow` and is dropped from the sitemap by a `filter` in
  `astro.config.mjs`. The page itself is still there as a reference; deleting it stays an option.

Two conclusions in that report deliberately push back on the fork's own premise, and are worth
knowing before anyone optimizes for the brand name. The Thai phrase "AI ไหนดี" means *"which AI is
good?"* — its search intent is tool recommendation, not hardware compatibility, so the tool pages
cannot win it and only comparison articles can; `เครื่องเรารัน AI ได้ไหม` and `[GPU] รัน AI` are the
queries this site actually answers. And the 283 near-identical `/device/` pages differ by a single
template variable, which reads to Google as thin content and slows indexing rather than helping it —
adding more device pages is not an SEO win.

## Rebranding still to do

- ~~Package names.~~ **Done 2026-08-12.** Root `package.json` is `ainaidee`, the workspace packages
  are `@ainaidee/compatibility` / `@ainaidee/models`, both manifests point `homepage`/`repository`
  at ainaidee.com and `kovitking/AiNaiDee`, and the Dockerfile filter is `"ainaidee..."`. All in one
  commit with `pnpm-lock.yaml`, as required.
- The `/design` visual direction (indigo/bone/saffron palette, Chakra Petch/IBM Plex fonts,
  row+ruler layout) **is applied to the real home page** — `src/styles/global.css` theme tokens,
  `ModelListContent.astro`, `NavHeader.astro`, `Footer.astro`, `Layout.astro` were all rewritten
  onto it and deployed. `src/pages/design.astro` itself is now a stale standalone demo, superseded
  by the real thing — safe to delete once nobody needs it as a reference. `why.astro`,
  `compare.astro`, `tier.astro`, `docs.astro`, `license/[id].astro`, `blog/*`, `model/[id].astro`
  and `device/[id].astro` inherit the new color/font tokens automatically (same Tailwind utility
  classes) but haven't been individually reviewed for leftover hardcoded old-palette colors the way
  `tier.astro`/`why.astro`/`docs.astro` were during the rollout.
- **Thai localization is partial.** Done: home page, `NavHeader`, `Footer`,
  `playground.astro`'s welcome/instructions panel — technical terms (GPU, VRAM, RAM, WebGPU, grade
  letters S–F, quant codes like `Q4_K_M`, MoE) stay English on purpose. Not done: `why`, `compare`,
  `tier`, `docs`, `license/*`, `blog/*` page copy, `model/[id]`/`device/[id]` detail pages, and the
  playground chat UI's own microcopy (New chat, Search chats, Settings panel, model picker, etc).
  Reuse the `USE_CASE_TH` map (task-category labels) already duplicated in `design.astro` and
  `ModelListContent.astro` rather than inventing new translations for the same terms.
- **The GitHub icon/link was removed from `NavHeader`/`Footer`** while the public repo still had
  internal deployment IP/SSH-username comments in its history. **That is resolved** — the scrub +
  force-push landed, and a sweep of every commit reachable from `main` (2026-08-01) finds no real
  IP or username left anywhere; the placeholders (`203.0.113.10` is TEST-NET-3, `deploy@`) are all
  that remain. Restoring the repo link is now a free choice, not a blocker.

### Done in the 2026-08-01 cleanup — do not "re-fix" these

- **Everything user-visible is de-branded.** `advertise.astro` is **deleted** — it was upstream's
  ad-sales page and shipped midudev's PayPal client id in a live checkout, built and listed in our
  sitemap. JSON-LD on `model/[id]` + `device/[id]`, both home pages, the OG image generators, and
  the tier-list export all derive URLs from `Astro.site` now instead of hardcoding `canirun.ai`.
  `README.md` was rewritten off upstream's. The **only** remaining `canirun.ai`/`midudev` strings
  in built HTML are the `Footer.astro` fork credit, which is deliberate MIT attribution — leave it.
- If you add a monetization page later, **do not put it at `/advertise`**: ad-blocker filter lists
  match that path directly, the same trap as the `ad-` class prefix below.
- `out/`, `test-results/`, `.agents/`, `.claude/skills/` and `skills-lock.json` are gitignored now
  (still on disk). `.dockerignore` already excluded them, so image size was never affected.

Still open:

- Thai localization is still partial (see the localization bullet above).

The package rename that used to sit here landed on 2026-08-12 — see the first bullet under
"Rebranding still to do". Two `canirun` references are **deliberately kept**: the `Footer.astro`
fork credit (MIT attribution) and `HW_OVERRIDE_KEY = "canirun-hw-overrides"` in
`packages/compatibility/src/index.ts`, which is a localStorage key — renaming it would silently
discard the hardware overrides of every returning visitor. Rename it only together with a migration
that reads the old key once.

Current state, decisions and open questions: **`docs/STATUS.md`**.
