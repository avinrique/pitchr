# Natural Dealer Implementation Plan

> **For agentic workers:** Execute inline using superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Make the existing dealer performance more natural while preserving card contact and gameplay.

**Architecture:** A pure motion sampler drives the existing body/head bones and hand targets. A shared packet displacement drives cards and wrists in both intro and playable scenes. Keep the current skin and geometry; retain its spatial material maps instead of flattening all surfaces to the same roughness.

**Tech Stack:** React, TypeScript, Three.js, React Three Fiber.

**Spec:** ../specs/2026-11-21-natural-dealer-design.md

## Global Constraints
- Improve the existing rig; no rebuilt skeleton, paid services or new dependencies.
- Preserve intro, five-card deal timing, game behavior, reduced motion and attribution.
- Keep secrets out of source and browser assets.

## Review Focus
- The real imported skin must remain finite while body motion and IK are combined.
- Both intro and game must use identical packet offsets in their respective coordinate spaces.
- No release discontinuity may make the wrist jump between cards.
- Reduced motion must remain independent of time.
- Idle motion must remain subtle and must not move the feet or slide held cards away from wrists.

### Task 1: Natural performance and synchronized packet
**Files:** Create src/dealerPerformance.ts, tests/dealerPerformance.test.mjs; modify src/handShuffle.ts, src/TableDealer.tsx, src/ShufflePerformance.tsx, src/PitchCardScene.tsx.
**Interfaces:** sampleDealerPerformance(seconds, shuffle, age, reduced) returns body/head rotation triples, relaxed amount and draw displacement. shufflePacket(shuffle) returns the shared world-space displacement.
- [ ] Write tests for motion bounds/continuity, time-independent reduced motion, release continuity and curved packet clearance; run and observe failure.
- [ ] Implement sampler and shared packet curve; integrate with both card scenes and rig. Keep wrist targets pinned while body moves and ease finger grip with packet motion.
- [ ] Run npm test; expect all tests to pass.

### Task 2: Materials and verification
**Files:** Modify src/TableDealer.tsx and README.md.
**Interfaces:** Reuse original material's packed roughness/metallic and normal maps; clone owned materials only.
- [ ] Preserve spatial material response, adjust reflections and light without extra geometry or textures.
- [ ] Run npm test and npm run build; expect success.
- [ ] Browser-check desktop/mobile, shuffle, intro, deal and reduced motion. Sample actual imported rig for finite deformation and contact. Capture screenshots and report limitations honestly.

No git commits/worktree: this project directory has no Git repository. Keep backups of edited files instead.
