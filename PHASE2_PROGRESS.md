# Phase 2 progress: database, founder characters, research PDF

Living log so work can continue across sessions. Newest decisions first within each section.

## Status at a glance

| Area | Status |
|---|---|
| Audit of existing game | Done (2026-12-17) |
| Shark Tank check of the original 8 | Done: 4 confirmed on Shark Tank India S1, being replaced |
| Founder art provenance | Investigated: unverifiable, see below |
| Database schema + build/validate script | Done: `data/startups/*.json` → `npm run build:data` |
| Fictional identities (all 8) | Done; leak-checked by build script and tests |
| Replacement startups (4) | Done: Dunzo, Quibi, Razorpay, Canva (sourced, Shark Tank-checked) |
| Character pipeline | Installed on the Mac (`tools/chargen`); Fetchwise prototype awaiting the user's style approval (D7) |
| PDF dossier | Done: `node scripts/build-dossier.mjs` → `docs/dossier/founding-sharks-dossier.pdf` |
| Database expansion | 15 catalogued (8 in play + 7 awaiting founder art: Nykaa, Ather, Housing.com, Pebble, Babylon, Duolingo, Flutterwave) |
| Source spot-check | Done: `node scripts/check-sources.mjs`; 179/181 excerpts found verbatim; quotes corrected to page wording |

## Audit findings (2026-12-17)

- Stack: React 19 + Vite 6 + three.js / react-three-fiber client; Node `server/index.mjs` (in-memory rooms, SSE, JSON-file
  leaderboard). Deploys to Render free tier. Voices: Gradium TTS (paid API) with browser speechSynthesis fallback.
- Startup data lived in hand-written TS: `startups.ts` (pitch metadata + look + voice), `shortPitches.ts` (scripts),
  `realDeck.ts` (table text, ask numbers) and `research.json` (sourced facts). Server reads `research.json` for the deck.
- Founders are **flat 237×853 WebP cut-outs** (`public/assets/founding/founders/`). Motion is CSS only: walk-in, bob,
  breathing scale, a small bounce per spoken word. No blinking, lip-sync, gestures or expressions. `Segment.gesture`
  and `.expression` exist in the data but nothing renders them; `StartupGame.character` (Look) is unused.
- Regression found: the 2026-12-17 "checkpoint" commit (869eb86) overwrote 3 founder images with copies of others
  (biteclub = hammer, get-a-whey = skippi, ola = urban-company). Unique originals exist in git at e08d5bc.
- `node_modules` is damaged locally (`.bin/vite` lost its exec bit; `@rollup/rollup-darwin-arm64` missing).
  Fix: `rm -rf node_modules && npm ci`. Tests (`npm test`) run without it: 63/63 passing at audit time.
- Baseline tests: 63 pass.

## Decisions

### D1. Shark Tank companies in the original 8 (user decision 2026-12-17)
Verified by web search: Skippi Ice Pops (STI S1, all-shark ₹1 cr deal), TagZ Foods (STI S1 E2, Ashneer Grover),
Hammer Lifestyle (STI S1 E15, Aman Gupta), Get-A-Whey (STI S1 E20). All four are removed from play and from the
catalogue; their records move to `data/excluded/` so the PDF can list them in the exclusion log.

### D2. Fictional names everywhere in play (user decision)
The game shows only fictional company and founder names. Real names, founders and sources appear only in the PDF.
In-game "what really happened" text is passed through `fictionalize()` (alias list per company); a test fails if any
real alias or real founder name reaches a game-facing string.

### D3. Shark Tank exclusion scope
Exclude any company that pitched on any Shark Tank edition worldwide. Also checked: Dragons' Den and other editions of
the same format (conservative). Indirect links (a Shark investing off-show, sponsorship) are recorded, not excluded.
Uncertain → exclude.

### D4. Founder art provenance (investigated 2026-12-17)
- Commits c45546b / c5e55ea / bfab249 (2026-12-13/14, from cloud session session_01BXgax19XQqYXAGF9kcEmvk) say the
  founders, the stage and the chairs were "adapted from the Cashflow game's characters, recoloured to look Indian".
- No ATTRIBUTION file covers `public/assets/founding/` (the Open Peeps CC0 note covers only `public/assets/founders/`).
- Images carry no metadata (no XMP/C2PA/software tag). The cloud session is no longer readable. No local "Cashflow"
  project exists. Web search found no identifiable "Cashflow" game with these assets.
- **Conclusion: licence cannot be verified. Do not assume permission.** Recommendation: replace founders, stage and
  chairs with newly generated, original assets whose licence is recorded; keep the old ones only until replacements
  ship, and do not use them as img2img/style sources.

### D5. Character approach (decided 2026-12-17 after inspecting the implementation)
Findings: the founders in play today are photo-real, full-body 2D cut-outs (237×853 WebP) on a 2D stage, animated only
by CSS. An older set (commit e08d5bc) was stylised cartoons "adapted from the Cashflow game". Neither set has a recorded
source or licence (D4). The game's 3D (three.js) is used only for the dealer and table.

Chosen: **2.5D layered founder puppets in the current photo-real style**, all generated fresh with licence-clear tools.
- Art: a local open image model on Apple Silicon (PyTorch MPS is available; 47 GB free). Candidates: SDXL base
  (CreativeML OpenRAIL++-M, commercial use of outputs allowed) or FLUX.1-schnell (Apache-2.0; ~24 GB, heavy for 16 GB
  RAM). The old images are NOT used as references (unverified licence).
- Per character, the pipeline produces a layer pack: body, head, arms, plus eye states (open/half/closed) and 5–6 mouth
  shapes made by inpainting the face region; face landmarks from MediaPipe (Apache-2.0) place them.
- One shared runtime rig (canvas/WebGL): breathing and sway (mesh warp), blinking, mouth shapes driven by the existing
  word-timing from the voice player, head nods/tilts, and arm gestures from each segment's `gesture`/`expression`
  (already in the data, unused today). Reduced-motion users get the still image.
- Rejected: 3D rigged models (would change the art style the game uses); single static portraits (not animated).
- ~~All 8 founders are regenerated~~ **Superseded by the user (2026-12-17):** the existing 8 founder images stay exactly
  as they are (not modified, replaced or used as input). Only NEW founders are generated: one per new startup, plus a
  separate new TrustyHands founder. Existing founders keep the CSS-only motion, so animation will differ between old
  and new characters until the user decides otherwise.

### D6. Database format
One JSON file per company in `data/startups/<id>.json` (diff-friendly, mergeable across sessions, no DB server).
`scripts/build-startups.mjs` validates every file and generates `src/founding/research.json` (unchanged shape, so the
server and existing code keep working) and `src/founding/gameDeck.json` (the fictional game layer).

### D7. Character generation on the Mac (2026-12-18)
- Project-only Python venv `tools/chargen/.venv`; models pinned by revision in `tools/chargen/models.json` and cached
  in `tools/chargen/.cache` (9.4 GB): SDXL 1.0 base fp16 (CreativeML Open RAIL++-M), SDXL VAE fp16 fix (MIT),
  OpenPose ControlNet xinsir/controlnet-openpose-sdxl-1.0 (Apache-2.0), BiRefNet (MIT; remote code reviewed),
  MediaPipe face and pose landmarkers (Apache-2.0). Nothing runs on the HP laptop.
- Text prompts only; the existing founder images are never model input. A stick-figure pose guide is drawn from
  numbers (6.7 heads tall, shoulders 0.175 of height = the measured average of the existing founders; wrists held
  clear of the hips for gestures; space under the feet).
- Lessons: SDXL reads only 77 prompt tokens (the script now refuses longer prompts); on a 16 GB M2 the text
  encoders run on the CPU and are released before UNet + ControlNet load, and pipelines are built from shared parts
  (`from_pipe` re-cast and duplicated models → GPU out-of-memory). Peak GPU 9.3 GB at 640×1536. A memory guard
  stops cleanly before each heavy step when free memory is low.
- Workflow: `candidates` → review sheet beside existing founders → user approves → `build` (cut-out, eye/mouth
  states, head layer, rig.json with seed/prompt/models) → user approves → `promote` (refuses to overwrite).

### D8. Catalogued vs in play
`game.inPlay`: researched companies are validated and appear in the PDF immediately, but join the game only once
their founder character is generated and approved. `build-startups.mjs` writes only in-play companies to the
game files, so the game is unchanged by research batches.

## Data sources and restrictions
| Source | Use | Restriction |
|---|---|---|
| Company sites, founder letters, investor announcements | primary facts | free |
| ET, Mint, Inc42, Entrackr, TechCrunch, Reuters, etc. | funding, revenue, status | skip paywalled pages; never bypass |
| SEC EDGAR | US filings | free API; requires a User-Agent with contact info — use a generic one unless the user approves |
| Companies House | UK filings | free API key |
| India MCA | filings | paid per document; cite press reporting of filings instead |
| IBBI | Indian insolvency status | free |
| Crunchbase / Dealroom / Tracxn | cross-check only | paid APIs, no scraping; manual free pages only |
| YC directory, Wikipedia/Wikidata | discovery + Shark Tank episode lists | tertiary; facts must cite primary/press |

## Session log

### 2026-12-17
- `data/startups/<id>.json` is now the single source of truth: `real` (sourced facts, Shark Tank check, conflicts,
  due diligence), `game` (fictional name/founders, aliases, pitch script, table text, founder answers, deal checks,
  character). `scripts/build-startups.mjs` validates and generates `src/founding/research.json` + `gameDeck.json`.
  `npm run build` fails if the generated files are stale.
- `startups.ts`, `shortPitches.ts`, `realDeck.ts`, `interviewScript.ts`, `investorCases.ts` now read the deck instead of
  hand-written per-company literals. New `deck.ts`, `fictionalize.ts`.
- Timeline ("what really happened") shows only fictional names; real names, founders and source links moved to the
  PDF. Company brief shows dollar asks (e.g. "$12 million") instead of "Not made public".
- Removed from play: Skippi Ice Pops, TagZ Foods, Hammer Lifestyle, Get-A-Whey → `data/excluded/` (Shark Tank India S1).
- Added: Dunzo → Fetchwise (2017, Failure), Quibi → Shortcut TV (2018, Failure), Razorpay → Tillpoint (2015 Series A,
  Strong Success), Canva → Layoutly (2013 seed, Strong Success). Kept: Ola → Ridewell Cabs, UrbanClap → TrustyHands,
  Dazo → Duo Dishes, Bite Club → Hearth Table. Fictional names searched for clashes (none found).
- Temporary art: the 4 new startups share existing images (`game.character.artStatus` says so) until D5 ships.
- Tests: 66/66 pass (added: deck validation + no real name in any game-facing string; Shark Tank check recorded).
  The deck-spread test now requires ≥1 loser and ≥1 winner; 1× (Uncertain) and 2× (Success) cases left with the
  Shark Tank companies and must come back through research, never by re-rating.
- Rebuilt `node_modules` with `npm ci`; `npm run build` passes.

### 2026-12-18
- Character pipeline set up and debugged on the Mac (D7). Test 1 (no pose guide) was cropped at the hips/feet with
  hands near pockets; test 2 adds the pose guide. Not promoted; awaiting the user's approval.
- Research batch via 7 parallel researchers, each Shark Tank-checked (none excluded): Nykaa → Rougeway (Strong
  Success), Ather Energy → Voltwing (Strong Success), Housing.com → Plotlight (Uncertain), Pebble → Inkwrist
  (Failure), Babylon Health → Medvane (Failure), Duolingo → Wordhatch (Strong Success), Flutterwave → Crosstide
  (Strong Success). All `inPlay: false`.
- Validator: unique fictional founder names across records (caught a duplicate "Dev Malhotra"), roundType enum
  (added `venture`), roundTitle ≤ 40 chars.
- `scripts/check-sources.mjs`: re-fetched 199 cited pages; corrected 12 quotes to exact page wording; 8 labelled
  paraphrases/headlines now carry no quote (`quoteNote`). Remaining: ThePrint (bot check) and StockAnalysis
  (script-rendered) cannot be auto-verified.
- `scripts/build-dossier.mjs` + `data/asset-register.json`: 66-page PDF (cover, methodology, catalogue, 15 profiles,
  mapping, exclusion log, character/asset register, tools and licences, 162-source register with check marks).
- Tests 66/66, `npm run build` passes.

- Deal mix (user request): every hand of 5 holds 3 bad investments (Failure/Uncertain, below 1x after dilution)
  and 2 good ones, in multiplayer and solo (`shared/deal.mjs`; test deals 200 hands). Ratings unchanged.
- Local-only pages over the tunnel: `/downloads/` (`node scripts/build-downloads.mjs`: dossier PDF, startups.csv,
  sources.csv) and `/review/` (`node tools/chargen/review.mjs`). Both are git-ignored and never deployed, because
  the repo is public and they hold real names / unapproved images. Re-run both after `npm run build`.
- Deployed via the founding-sharks branch (Render builds from it).

## Known limitations
- No "Success (2×)" company yet (8 Strong Success, 1 Uncertain, 6 Failure): the next research batch should look for
  moderate outcomes; ratings are never adjusted to fill a gap.
- Ola, UrbanClap, Dazo and Bite Club have no structured due-diligence fields yet.
- Some sources (SEC, Nykaa press PDFs, Business Standard) block automated fetches; they were read by the researchers
  but cannot be re-checked by the script.
- The client bundle contains `research.json` (real names) because the PDF and server share it; names are hidden in
  play, not secret from someone reading the JavaScript. Splitting the real layer out of the client is a follow-up.
- Fictional founder backgrounds loosely mirror the real ones (needed for due diligence); for famous founders this can
  hint at the company.
- Agent-gathered quotes came through a summarising fetch tool; spot-check them against live pages before the PDF.
- Canva founding year and Quibi's city are unverified (recorded in `unverified`).

## Next steps
1. User approves the Fetchwise style → generate 4 candidates each for Fetchwise, Shortcut TV, Tillpoint, Layoutly and
   a new TrustyHands founder (+ the 7 catalogued companies) → user approves each → build face states → promote.
2. Runtime rig in `PitchPopup` for generated founders (blink, mouth shapes from word timing, head nod, gestures).
3. Due-diligence fields for the 4 original companies; a research batch aimed at Success (2×) outcomes.
4. Optionally split the real layer out of the client bundle.
