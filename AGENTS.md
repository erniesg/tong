# Tong Agent Context

## Mission
Build a mobile-first language learning demo with:
- YouTube subtitle augmentation (hangul/hanja/kanji + romanization + English translation)
- Per-word dictionary popover with cross-CJK mappings
- A personalized narrative game world ("Tong" assistant in-character)

## Demo narrative (MVP)
1. Show Korean variety clip with caption overlays.
2. Hover/tap any token to open dictionary card.
3. Show "last 3 days" frequency-derived vocab feed from transcripts/lyrics.
4. Start or resume a profile-driven game session.
5. Tong introduces a city/world and first scene.
6. Run first food-location hangout scene.
7. Show advanced CN texting mission and reward unlock.

## Architecture split
- `apps/client`: Next.js app shell + overlay UI + game UI; wrapped by Capacitor for iOS/Android.
- `apps/server`: server-side APIs, transcript/lyrics ingestion, ranking, personalization.
- `packages/contracts`: request/response contracts and shared domain types.
- `docs/`: build sequencing, worktree map, and decisions.

## Core game model (must stay consistent)
- Cities (swipe map): Seoul, Tokyo, Shanghai.
- Shared location set per city (same 5): Food Street, Cafe, Convenience Store, Subway Hub, Practice Studio.
- Per-location modes: `hangout` and `learn`.
- Every session must be objective-specific and stateful (no generic free chat).
- Progress currencies: XP (mastery progress), SP (unlock spend), RP (relationship progress).
- Gate loop:
1. Learn mode raises mastery readiness.
2. Hangouts validate mastery in-context and raise RP.
3. After enough validated hangouts, open mission assessment.
4. Passing mission unlocks next mastery tier and location options.
- Special advanced flow:
1. Shanghai advanced texting mission (WeChat-like UI).
2. Completion triggers video call reward.
3. Reward also grants collectible "polaroid memory" card.

## UX constraints (must stay consistent)
- Hangout mode:
1. First-person immersion.
2. On-screen content is dialogue + Tong hints/tips only.
3. No admin/debug/meta panels visible during active scene.
- Shanghai H1 onboarding must follow `docs/shanghai/h1-onboarding-contract.md`: continuous webtoon strip packets, exactly two webtoon source modes, Seoul-consistent Tong UI, tappable Chinese bubble text, reusable Mandarin exercise generators, dynamic transferable exercises, and no Tong narration inside webtoon packets.
- Learn mode:
1. Chatbox styled by current country social app aesthetic.
2. Must support "Start new session" and "View previous sessions".
3. Each session is tied to explicit vocabulary/grammar/sentence objectives.

## Parallel workstream ownership
Lanes, not branch names. New branches use `feat/`, `fix/`, `chore/` or `docs/`; existing branches keep their names.
- `client-ui`: Next.js shell, onboarding, world map, HUD, and player-facing layout hierarchy.
- `client-runtime`: `/game` runtime state, exercises, transitions, streaming dialogue, resume UX.
- `client-overlay`: subtitle augmentation UI and dictionary hover/tap interactions.
- `qa-platform`: QA routing, reviewer-proof capture, issue templates, cloud execution runbooks.
- `runtime-assets`: runtime asset manifests, fallbacks, and asset/evidence contract boundaries.
- `server-api`: API routes, profile/session persistence, game endpoints.
- `server-ingestion`: transcript/lyrics ingest + vocabulary frequency pipeline.
- `game-engine`: branching scene model + Tong in-character response orchestration.
- `infra-deploy`: Cloudflare/Vercel config, CI, environments, release scripts.
- `mock-ui`: clickable high-fidelity mock/demo screens and scripted happy paths.
- `creative-assets`: image/video generation, preset asset pipeline, and content packs.

## Collaboration contracts (do not break without a contract PR)
1. Enriched captions endpoint: `GET /api/v1/captions/enriched?videoId=...&lang=ko`
2. Dictionary entry endpoint: `GET /api/v1/dictionary/entry?term=...&lang=ko`
3. Vocab feed endpoint: `GET /api/v1/vocab/frequency?windowDays=3`
4. Game bootstrap endpoint: `POST /api/v1/game/start-or-resume`
5. Profile endpoint: `PUT /api/v1/profile/proficiency`

## Rules for agent PRs
- Keep all schema changes in `packages/contracts` first.
- Add fixtures/mocks for any new endpoint before wiring UI.
- Prefer additive migrations; no destructive data changes during active development.
- Include a short "How to test" section in each PR description.

## Functional QA routing
- When the user asks to step through GitHub issues, fix the issue queue, or decide what can run in parallel, start with `.agents/skills/work-github-issues/SKILL.md`.
- That front-door skill must generate the queue plan first, then route each issue to `validate-issue`, `trace-ui-state`, `validate-issue --verify-fix`, and `publish-issue-update` as needed.
- Use the existing worktree model in `docs/worktree-ownership-map.md` and `docs/workstreams.md`; parallelize by worktree lane, not by raw issue count.
- Treat `docs/agent-native-project-setup.md` as the control-plane contract for the GitHub Project fields, issue portability, deterministic checkpoints, and unattended execution gates.
- When the user explicitly wants Codex cloud or GitHub PR execution, also use `docs/codex-cloud-issue-runbook.md` and `python .agents/skills/_functional-qa/scripts/codex_cloud_queue.py plan` to generate the current batch order, direct task prompts, and PR notes.
- Prefer the direct Codex environment task flow for implementation work: launch a task on the `tong` environment, get a diff, then create a PR from the task result.
- Do not assume shell-level `git push` or `gh` is available inside Codex cloud tasks.
- Use GitHub comment triggers primarily for `@codex review` or explicitly manual experiments, not as the default implementation path.
- When the user asks to reproduce bugs, verify fixes, validate current behavior, or gather screenshots and traces for a specific issue, start with the functional QA workflow in `.agents/skills/validate-issue/SKILL.md`.
- If validation is ambiguous, timing-sensitive, or points to a state race, continue with `.agents/skills/trace-ui-state/SKILL.md`.
- For timing-sensitive UI issues that need reviewer-visible proof, use `.agents/skills/capture-reviewer-proof/SKILL.md` after validation or fix verification.
- Publish structured GitHub updates with `.agents/skills/publish-issue-update/SKILL.md` after the run is finalized or when the runtime policy allows auto-commenting.
- For `/game` issues, use the generated `browser-playbook.md` in the run directory and open `/game` with `qa_run_id` and `qa_trace=1` so browser-capable agents can use `window.__TONG_QA__` for state and log exports.
- Treat the functional QA artifact bundle under `artifacts/qa-runs/` as the local workspace bundle for reruns, manifests, and fix verification. Treat published QA evidence on the external `tong-runs` host as the reviewer-visible proof surface.

## More project notes

Moved here from CLAUDE.md so that every tool reads the same rules.

### Branch & Worktree Safety

Multiple Claude Code sessions may run concurrently on this repo. To avoid conflicts:

1. **Check your branch before editing**: Run `git branch --show-current` at session start. Confirm you're on the correct feature branch — not `main` and not another session's branch.
2. **Use worktrees for parallel work**: If another session is active on a branch, create a worktree (`/worktree`) instead of switching branches in the main checkout.
3. **Never force-push or reset shared branches** without explicit user approval.
4. **Dev server ports**: Main repo uses port 3000. Worktrees must use different ports (3001, 3002, etc.). Before starting a dev server, check for existing Next.js processes: `ps aux | grep next`.

### Project Structure

- Monorepo: `apps/client/` is the Next.js 14 (App Router) game client
- Game entry: `apps/client/app/game/page.tsx`
- Game store: `apps/client/lib/store/game-store.ts` (singleton with localStorage persistence)
- Components: `apps/client/components/` (scene/, city-map/, learn/)
- CSS: `apps/client/app/globals.css` (plain CSS, no Tailwind utility classes in components)

### Dev Commands

```bash
cd apps/client
npx next dev -p 3001   # dev server (pick unused port)
npx tsc --noEmit        # type check
```

### Conventions

- Plain CSS classes in `globals.css`, not Tailwind utilities
- Functional components with hooks, no class components
- `useChat` from `ai/react` for AI streaming
- Game state via singleton store (`dispatch` / `useGameState`), persisted to localStorage
- All external API integrations should be structured as callable tools for AI
