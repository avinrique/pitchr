# Pitch Roulette: Angel Investor Academy

A single-player investing game with fictional companies and simulated money.

## Run locally

Use Node.js 20.19+ or 22.12+ and npm.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Run `npm run build` to type-check the source and create `dist/`. Run `npm run preview` to serve that production build locally.

## How the game works

Each ten-hand campaign starts with five founder pitches per hand. Fresh players have $1 million in virtual chips and a $1.25 million target. Pick a face-down card to read the startup pitch in a speech bubble beneath the founder. Choose up to three investment questions per founder to see their answers in the same bubble. You can compare the evidence, open investment terms, and answer an optional quiz before reserving your first founder. Reservation costs no chips.

The remaining founders share the 37 wheel numbers according to room in their funding rounds. The displayed map covers every pocket, including zero. Call a number and optionally place chips on its founder card. If that founder opens, the chips carry into your investment ticket. If a different founder opens, the chips return to your tray. An ordinary landing opens the company assigned to that pocket. An exact call lets you choose any of the four remaining founders.

For each of the two available offers, tap or drag chips onto the face-up card, enter a custom stake, or pass, and select the claim the evidence supports. Each stake can use up to 25% of the hand’s opening balance. Lock both decisions to reveal all five authored company endings. The dealer collects losses and returns investment proceeds to your tray. The journal records the stakes, proceeds, net change and reasoning for each available deal. A return multiple includes principal. Access, investment results and learning rewards are recorded separately.

A new glossary term earns 3 XP, a correct optional quiz earns 8 XP, and each supported reason earns 8 XP. Your browser saves your current hand, choices, bankroll, learning and campaign journal. The game imports balances, terms and XP from the previous rules into a fresh campaign.

The [interactive walkthrough](public/how-to-play/index.html) follows one worked hand and can be opened as a standalone HTML file. The PowerPoint edition is in the same directory.

## Design and assets

The salon, dealer and roulette wheel share the game’s navy, brass and ivory palette. Interactive card targets and an illustrated table keep the deal playable with a keyboard, on smaller screens and when WebGL is unavailable. Reduced motion skips the animated deal and spin. The wheel model’s source, license and modifications are recorded in [the model attribution](public/assets/roulette/ATTRIBUTION.txt).

The salon backdrop in `public/assets/casino/salon.webp` was created with the built-in image generator. Its brief was a panoramic midnight Art Deco gaming salon with an arched city window, brass mullions, blue velvet alcoves, ribbed glass sconces, dark marble, and empty foreground for the animated scene.

### Animated dealer

The seated dealer uses **Confident Executive Portrait** by **XRProfXR** under CC BY 4.0. Her face, hair and clothing come from the original scan. The adapted model includes a seated lower body, tailored sleeves, and articulated wrists, thumbs and fingers. Creator credit and modifications appear in Model credits and in `public/assets/dealer/ATTRIBUTION.txt`.

The intro and table use the same overhand shuffle. One hand receives cards as the other carries the remaining stock across. The hand and card transforms share a coordinate system and clock. The playable table finishes the current transfer before dealing, and reduced motion holds a still pose.

Run `npm test` to check packet order, hand contact and skinning. To rebuild the model from a Y-up copy of the portrait, run `python scripts/rig-dealer.py input.glb output.glb` with NumPy, SciPy and Pillow installed. The shipped source geometry was welded and simplified to 28% with meshoptimizer before rigging. A custom intro can use `public/assets/dealer-shuffle.webm`, `.mp4` or `.json` (Lottie).

## Founding Sharks multiplayer

Multiplayer rooms run on a small Node server in `server/` with no extra dependencies.

```bash
npm run server   # http://localhost:8787 (API, and serves dist/ after `npm run build`)
npm run dev      # Vite proxies /api to the server
```

- Rooms hold 2 to 6 players, joined by a 6-letter code or invite link (`?room=CODE`), or by public quick match.
- Each round everyone hears the same pitch, then decides in secret within 30 seconds. The server scores each decision with the Gold Standard rating.
- Finished games are saved to `server/data/results.json` (set `RESULTS_FILE` to change the path). They feed the weekly and all-time leaderboards at `/api/leaderboard?period=week|all`.
- To host the client separately from the server, set `VITE_MP_SERVER` to the server's URL when building.
- Gold Coins are virtual and have no cash value.

## Founder voices (Gradium)

Founders speak with [Gradium](https://gradium.ai) text-to-speech when a key is set, and fall back to the browser's built-in voice otherwise.

1. Copy `.env.example` to `.env` (git ignores it) and set `VITE_GRADIUM_API_KEY`.
2. Optionally set `MALE_VOICE_ID` and `FEMALE_VOICE_ID` to Gradium voice IDs. The defaults are Warren and Marlowe.
3. Restart `npm run dev`.

Requests go to `/gradium/api/speech/tts` on the game's own origin. In development Vite proxies that path to Gradium, and in production `npm run server` does. Vite builds `VITE_` variables into the JavaScript, so anyone who can load a build made with a real key can read that key. Before a public launch, leave the key out of the build and set `GRADIUM_API_KEY` on the server instead.
