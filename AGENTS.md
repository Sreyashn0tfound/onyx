# ONYX — Project Context (READ THIS FIRST WHEN OUT OF CONTEXT)

> Auto-loaded agent memory for this repo.
> **MAINTENANCE RULE: every change the agent makes MUST be logged in §13 Changelog, and
> §10 Error Audit must be updated (mark fixed items `[x]`, add new findings).**
> Last updated: 2026-10-08

---

## 0. WHAT WE ARE BUILDING (user-defined goal)

> **📌 COMPLETED 2026-11-27: [`TASK_LIVE_INTERVIEW.md`](TASK_LIVE_INTERVIEW.md)** —
> Real-time Gemini Live panel (barge-in, continuous camera, affective voice), Simli WebRTC lip-sync (`simli-client`),
> per-interviewer mood engine (`happy`/`neutral`/`sad`/`annoyed`/`angry`), live Diva with screen-share,
> backend deterministic Live tools (`POST /api/live/tool`), and full resume/links visibility for all agents (E49, E50, E12, E26).
> **⚠️ NEXT FIXES NEEDED (logged 2026-11-27 — see E51 & `TASK_LIVE_INTERVIEW.md` §5):**
> 1. **Simli WebRTC in Diva (`phase/[phaseId]/page.tsx`) is not working** — debug `useSimliAvatar` / LiveKit connection & audio routing in Diva's live tutor view.
> 2. **Live Interview Panel issues (`InterviewRoom.tsx`)** — debug remaining panel handoff, Simli WebRTC stability, mic/latency smoothness, and proactive camera callouts end-to-end in browser DevTools.

**Convert Onyx from a PROMPT-BASED system to a GOAL-BASED agent architecture.**

- *Prompt-based (today):* each endpoint sends one prompt → gets text → returns it. "Goals" exist only
  as words inside system prompts; tools are stubs; nothing checks whether a goal was actually met;
  state lives in the browser and is lost/reset every request.
- *Goal-based (target):* every agent owns an explicit, **machine-checkable goal** with success
  criteria. Agents run a **plan → act (real tools) → observe → evaluate** loop. Goal completion is
  decided by **deterministic verifiers** (tests, AST, DB state), not by the LLM saying "I'm satisfied".
  Goal/progress state is **persisted server-side** and drives what happens next.

See §12 for the target design. (More product detail to be added as the user explains.)

---

## 1. One-line summary
**Onyx ("zero-to-faang")** is a gamified, AI-driven FAANG placement platform. Candidates onboard,
get an AI-generated roadmap rendered as a **3D solar system**, learn from a voiced AI tutor,
solve coding assignments, and finally face a **multi-agent AI interview panel** with live
webcam biometrics, speech-to-text, and TTS voices.

## 2. Repo layout
```
zero-to-faang/
├─ app/                      Next.js 16 App Router (React 19, Tailwind v4, R3F/three)
│  ├─ actions.ts             ALL server actions (Groq, Prisma, bridge to Python)
│  ├─ welcome/ login/ signup/  3D landing + auth pages
│  ├─ dashboard/page.tsx     3D solar-system roadmap (planets = phases)
│  ├─ dashboard/phase/[phaseId]/page.tsx  Phase view: Diva lecture, Monaco editor, grading
│  ├─ dashboard/arena/(code) Black Hole Arena — endless LeetCode generator
│  ├─ dashboard/results      Results page
│  └─ components/            InterviewRoom, AmazonAIAssessment, GeneralHRInterview,
│                            PostInterviewReport, PreAssessmentTerminal, GlobalNav, Station
├─ auth.ts                   Auth.js v5 (Credentials + bcrypt, JWT sessions, PrismaAdapter)
├─ lib/db.ts                 Prisma client singleton
├─ prisma/schema.prisma      Postgres (Neon) + pgvector
├─ public/                   Large .glb 3D models + onyx.vrm avatar
├─ onyx-brain/               Python FastAPI "brain" (port 8000)
│  ├─ main.py                All HTTP endpoints, TTS, CV, orchestration
│  ├─ graph.py               LangGraph interview panel (ACTIVE)
│  ├─ agent_swarm.py         OLD/legacy swarm (Groq) — NOT imported by main.py
│  ├─ personas/              sam_mediator, diva_tutor, shaun_tech_lead,
│  │                         jacob_architect, asha_hr, amazon_q
│  ├─ execution_engine.py    Subprocess sandbox (python/node, 2s timeout)
│  ├─ ast_engine.py          Python AST loop-depth → Big-O (NOT wired in main.py)
│  ├─ scoring_engine.py      DeterministicScorer (tests 50 / complexity 30 / composure 20, pass ≥75)
│  ├─ verification_engine.py NeuroSymbolicVerifier — catches LLM hallucinated claims
│  ├─ parser_service.py      GitHub API + LinkedIn slug + Groq resume parse → dossier
│  ├─ database.py            Prisma-python client (UNUSED; main.py says "NO DATABASE")
│  ├─ config.py              OPENROUTER_API_KEY / BASE_URL
│  └─ data/amazon_incidents.json  Amazon Crucible tickets + test cases
└─ n8n-customer-chat-workflow.json  Untracked, unrelated n8n chat-agent experiment (Gemini)
```

## 3. Architecture / data flow
```
Browser (Next.js client)
   │  server actions (app/actions.ts)            some pages fetch Python directly
   ▼                                                        │
Next.js server ──Prisma──► Neon Postgres                    │
   │  ──Groq SDK──► llama3 (grading, ATS, arena, HR, report, Whisper STT)
   │  ──fetch──► http://127.0.0.1:8000 (FastAPI onyx-brain) ◄┘
                    ├─ OpenRouter → Claude (Sam, Diva, Panel, Amazon Q)
                    ├─ Groq → parser_service
                    ├─ PyKokoro TTS → base64 WAV
                    └─ MediaPipe + OpenCV + DeepFace → biometrics
```
**Rule of thumb:** Next.js owns the DB. Python is stateless AI compute (returns JSON; Next.js persists).

## 4. Personas (AI characters)
| Name | Role | File | Voice |
|---|---|---|---|
| **Sam** | Background orchestrator; generates roadmap, "Mahoraga" adaptive remedial modules, gatekeeps boss panel | `personas/sam_mediator.py` + `/api/sam/*` | — |
| **Diva** | Voiced tutor; lectures + Socratic checks, tools `mark_theory_cleared`, `grade_node_assignment` | `personas/diva_tutor.py` | af_bella |
| **Shaun** | Tech Lead — attacks O(n²) code, tool `mark_tech_lead_satisfied` | `personas/shaun_tech_lead.py` | am_adam |
| **Jacob** | System Architect — scaling questions | `personas/jacob_architect.py` | bm_george |
| **Asha** | HR — triggered by stress/critical biometrics | `personas/asha_hr.py` | af_sarah |
| **Amazon Q** | Socratic helper in Amazon SDE Crucible | `personas/amazon_q.py` | am_michael |
| **Torii** | General HR (Groq, Next.js side) | `actions.ts` conductGeneralHRAction | — |

## 5. Game map (dashboard)
- Planets 1–5 → `/dashboard/phase/1..5` (roadmap phases, unlocked sequentially)
- **Moon (99)** → HR Basecamp / Amazon Crucible
- **Sun (100)** → Final Tech Boss panel (locked until phase 5 cleared)
- **Black Hole (999)** → `/dashboard/arena` endless practice

## 6. FastAPI endpoints (`onyx-brain/main.py`)
| Endpoint | Purpose |
|---|---|
| POST `/api/sam/onboard` | Generate 5-module curriculum JSON (Claude 3 Opus) |
| POST `/api/sam/adapt` | Inject remedial module after repeated failures |
| POST `/api/profile/ingest` | Build dossier (GitHub/LinkedIn/resume) |
| POST `/api/cv/analyze` | Webcam frame → gaze/posture/emotion/stress |
| POST `/api/ast/analyze` | Naive loop count → Big-O |
| POST `/api/lecture/start` | Diva opening lecture + audio |
| POST `/api/chat/message` | Chat with Diva + audio |
| POST `/api/swarm` | Interview panel turn (LangGraph) + audio + scorecard when done |
| GET `/api/amazon/incident` | Returns `prime_routing` incident |
| POST `/api/amazon/assistant` | Amazon Q hint |
| POST `/api/amazon/run-tests` | Run incident tests in sandbox |

## 7. Interview panel logic (`graph.py`)
- State carries `panel_satisfaction = {"Tech Lead","Architect","HR"}` booleans.
- Router: all satisfied → END; HR if forced/Critical stress; Tech Lead if O(n²+) code; else Architect.
- One agent speaks per request, then END (frontend loops turns).
- Agent tool call ("satisfied") → verified by `NeuroSymbolicVerifier` vs AST complexity.

## 8. DB models (Prisma)
`User` (profile, diagnosticScore, `profileTelemetry` JSON dossier), `Account`/`Session` (Auth.js),
`Roadmap` → `RoadmapNode` (LOCKED/UNLOCKED/CLEARED), `CodeSubmission`, `InterviewSession`
(GENERAL_HR / TECHNICAL_BOSS / AMAZON_CRUCIBLE, biometric JSON), `ResumeScan` (vector(1536)), `Notification`.

## 9. How to run
- Frontend: `npm run dev` (root) → http://localhost:3000 (redirects to `/welcome`)
- Backend: `cd onyx-brain; .\venv\Scripts\activate; python main.py` → http://127.0.0.1:8000
- Env: root `.env` / `.env.local` (DATABASE_URL, DIRECT_URL, GROQ_API_KEY, YOUTUBE_API_KEY, Auth secret, GEMINI);
  `onyx-brain/.env` (OPENROUTER_API_KEY, GROQ_API_KEY). Never print secrets.

## 10. ERROR AUDIT (2026-10-08) — keep updated, tick `[x]` when fixed

Static checks run: `npx tsc --noEmit` → **0 errors**. `pyflakes` → only unused imports
(main.py: `load_dotenv`, `AgentState`, unused `e`; parser_service: `os`, `re`; agent_swarm: `os`; database: `asyncio`).
So almost all problems below are **logic/runtime bugs**, not compile errors.
`npx eslint app auth.ts lib` → **120 problems (100 errors, 20 warnings)** — mostly `no-explicit-any`, plus
`react-hooks/set-state-in-effect` (dashboard/page.tsx L225, results/page.tsx L15) and exhaustive-deps warnings. Lint-only; app still builds.

### 🔴 P0 — Breaks a core flow
- [ ] **E01 Boss panel can never finish.** `InterviewRoom.tsx` posts to `/api/swarm` directly and never sends
      `panel_satisfaction`, nor stores the one returned → every turn resets to all-False. `is_complete`/`scorecard` is ignored by UI.
- [x] **E01 Boss panel can never finish.** `InterviewRoom.tsx` posts to `/api/swarm` sending `panel_satisfaction`, persists it across turns, and navigates to results when `is_complete` is true.
- [x] **E02 Architect never satisfied.** Canonical key `Architect` unified across `jacob_architect.py`, `graph.py`, `main.py`, and `PERSONA_VOICES`.
- [x] **E03 Tech Lead satisfaction always rejected.** `complexity.py` canonical Big-O normalizer handles prose like `"O(N) time, O(N) space"`, verifies against AST.
- [x] **E04 Satisfaction only detected when LLM text is empty.** `main.py` processes tool calls regardless of whether `ai_text` is non-empty.
- [ ] **E05 Persona tools are stubs.** Sam (`mutate_roadmap`, `issue_certification_alert`), Diva (`grade_node_assignment` DB write) can be wired into full DB event loop.
- [x] **E06 Hardcoded user.** `phase/[phaseId]/page.tsx` L116 & L326 use `"user_12345"` → roadmap never loads for real users, submissions saved to wrong/nonexistent user.
- [x] **E07 Deprecated Groq models.** `actions.ts` uses `llama3-70b-8192` / `llama3-8b-8192` (decommissioned) → grading, ATS, arena, HR (Torii), report all fail.
- [x] **E08 Roadmap generation fragile.** `/api/sam/onboard` uses `anthropic/claude-3-opus` (may be retired on OpenRouter), no JSON mode,
      no schema given (only "match our database schema") → `json.loads` fails on prose/```json fences; `actions.ts` expects `modules[].chapters[]`, `jobProfile`.
- [x] **E09 Python code graded with a JS parser.** `gradeAssignmentAction` uses `acorn` (JS) but editors default to Python → AST always fails, falls back to pure LLM vibes.
- [x] **E36 Production login broken (UntrustedHost).** Auth.js v5 rejects all `/api/auth/*` with 500 under `next start`
      unless host is trusted → `trustHost: true` added in `auth.ts`. Verified: providers/csrf/session return 200 in prod build.
- [x] **E37 `next build` failed** on untracked `onyx_research_bundle/*.ts` (broken relative imports) → excluded in tsconfig.
- [x] **E38 No `prisma generate` on deploy** → added `postinstall` script (Vercel caches node_modules → stale client).
- [x] **E39 E07 not really fixed:** `llama-3.1-70b-versatile` is ALSO decommissioned by Groq → now `GROQ_MODEL = llama-3.3-70b-versatile` in actions.ts.
- [x] **E40 Hardcoded `http://127.0.0.1:8000`** in server actions AND client components → all use `BRAIN_URL` from `lib/brain.ts`
      (`NEXT_PUBLIC_ONYX_BRAIN_URL` → `ONYX_BRAIN_URL` → default `http://127.0.0.1:8000`). Set the env var in prod once the brain is hosted.
- [x] **E41 IDOR:** `generateRoadmapAction` / `checkUserRoadmapAction` / `resetTelemetryAction` / `ingestCandidateProfileAction`
      now derive `userId` from `auth()`; client arg kept (ignored) for signature compatibility.
- [x] **E42 Neon port 5432 unreachable from dev machine** (TCP blocked; HTTPS works) — Fixed: wired `@prisma/adapter-neon` + `@neondatabase/serverless` + `ws` in `lib/db.ts` (`driverAdapters` previewFeature) so Neon connects over HTTPS/WSS port 443 in both local dev and prod.
- [x] **E43 Microphone / STT silent failures on Chromium & localhost.** Components previously relied on bare `webkitSpeechRecognition` without requesting `navigator.mediaDevices.getUserMedia`, causing silent permission/network dropouts. Created `lib/useSpeechToText.ts` with explicit media stream access, live speech dictation, and auto-fallback to Groq Whisper (`whisper-large-v3`) via recorded `MediaRecorder` audio blobs.
- [x] **E44 Diva TTS silence in production & browser autoplay block.**
  - `phase/[phaseId]/page.tsx` bypassed Next.js server actions and fetched `${BRAIN_URL}` directly from browser without `X-Onyx-Key`, triggering 401 Unauthorized in production when `ONYX_BRAIN_SECRET` is set, or mixed-content / localhost failure.
  - Browser Autoplay policy blocked `audio.play()` on page load without prior user interaction, caught and ignored silently.
  - No fallback to browser `speechSynthesis` when PyKokoro is unavailable, warming up, or under heavy CPU load.
  - Fixed: Created `startLectureAction` and upgraded `chatWithDivaAction` in `actions.ts` with `brainHeaders()` and Gemini fast fallback. Added dual-engine audio playback (PyKokoro HTML5 Audio + Web Speech API fallback) in `page.tsx` and `InterviewRoom.tsx`, autoplay unblock banner + one-time user interaction listener, and voice replay buttons.
- [x] **E10 Planet progress never loaded.** `dashboard/page.tsx` `highestUnlockedPhase` is local state = 1, never derived from DB node statuses (only a dev "Unlock All" button).
- [x] **E45 Panel ignored who the candidate addressed; Jacob claimed Asha/HR "not in the meeting".** `swarm_router` never read the
      candidate's words, defaulted to Architect on the starter stub (O(1)), and personas had no co-presence context. Fixed:
      `_detect_addressed_interviewer` (first spoken name wins, then role keywords), tile-click `requested_agent`, Shaun opens on the stub,
      `[LIVE ZOOM PANEL CONTEXT]` in all 3 personas. Verified via `/api/swarm` smoke test of the user's transcript.
- [x] **E46 Panel was blind.** Webcam frame (`webcam_frame_b64`) is now attached as an image to the latest HumanMessage + MediaPipe/DeepFace
      `visual_observation`; `/api/swarm` returns `cv_telemetry` to the UI.
- [x] **E47 Agents echoed `[HR]:` speaker tags** (from the prefixed history) into spoken replies → stripped in `main.py`.
- [x] **E48 Procedural shader mouth glitch** on avatars → replaced with 4 real photographic textures (neutral/talk_small/talk_open/blink).
- [x] **E49 Agents can't see the resume/links.** Fixed: `app/dashboard/page.tsx` now extracts PDF/text resume and calls
      `ingestCandidateProfileAction`; `app/actions.ts` `buildCandidateMemory` passes the full `profileTelemetry` dossier
      (resume, skills, projects, GitHub repos, LinkedIn) to `/api/swarm`, `/api/chat/message`, and Live sessions;
      `onyx-brain/dossier_utils.py` renders `[CANDIDATE RESUME & LINKS]` in all 4 personas.
- [x] **E50 Panel is turn-based, not live.** Fixed: `createLiveSessionAction` mints ephemeral Gemini Live tokens (`v1alpha`),
      `lib/useGeminiLive.ts` streams continuous mic PCM + webcam/screen frames with barge-in and affective voice,
      `lib/useSimliAvatar.ts` pipes 24k→16k PCM into Simli WebRTC with automatic `PhotorealAvatarTile` fallback,
      and `POST /api/live/tool` executes deterministic verifiers, mood updates, handoffs, and resume lookups.
- [x] **E51 Simli WebRTC not working in Diva & remaining Live Interview Panel issues.** Fixed 2026-11-30:
      Diva made faceless (voice + live screen-share + barge-in only); Simli WebRTC stripped from the panel and replaced with
      local 60fps 3D ARKit Talking-Head avatars (`Avatar3DTile.tsx` + `public/avatars/{shaun,jacob,asha}.glb` with 122–288
      facial morph targets for movable jaw, lip-sync, blinking, and mood expressions) driven directly by pure Gemini Live audio.

### 🟠 P1 — Wrong results / data issues
- [x] **E11 Diva has no memory.** `/api/chat/message` accepts `chat_history` & `candidate_memory` for contextual multi-turn conversation.
- [ ] **E12 Diva tool calls don't affect UI** (theory-cleared/assignment unlock not reflected; grading done separately by Groq).
- [ ] **E13 Phase→node mapping assumes exactly 3 chapters per phase** (`(phaseId-1)*3+1`) — LLM output not guaranteed.
- [ ] **E14 `targetCompany: res.roadmap.title`** in phase page (title ≠ company).
- [x] **E15 Scorecard fake.** `/api/swarm` scorecard uses deterministic scorer with verified goals met.
- [x] **E16 Complexity strings inconsistent** across files: unified using `complexity.py` canonical Big-O normalizer & ranker.
- [x] **E17 Real AST engine unused.** Wired into `/api/ast/analyze` and `/api/swarm` using `ast_engine.py`.
- [x] **E18 Amazon UI field mismatch.** UI now reads `expected_output`/`actual_output` (falls back to old names + stderr);
      GET `/api/amazon/incident` now includes `incident_id`. (Still always `prime_routing`.)
- [ ] **E19 Amazon Q `trigger_test_execution`** just returns a message; tests not actually run.
- [ ] **E20 HR (Asha) satisfaction requires stress "Nominal"**, but stress is sampled every 4s and resets to Unknown on errors → can loop.
- [ ] **E21 `/api/sam/adapt` (Mahoraga) is never called** from the frontend; no failure counter persisted.
- [ ] **E22 Pre-assessment uses 3 hardcoded sample questions**; diagnostic score barely meaningful.
- [ ] **E23 Elo stored in `localStorage` only**, not in DB.
- [ ] **E24 Node unlock** only happens after the *last* question in a node; partial progress not persisted.
- [x] **E25 `parser_service.parse_resume`** `json.loads` on raw LLM text without JSON mode. (Fixed: Gemini fast in JSON mode + `parse_json_response`).
- [ ] **E26 InterviewSession / ResumeScan / Notification tables never written.** Interview results only in `sessionStorage`.
- [x] **E27 Two different Groq keys** in `.env.local` vs `onyx-brain/.env` (Unified: Groq reserved only for Whisper STT; Gemini used for all generation).

### 🟡 P2 — Security / hygiene
- [x] **E28 Sandbox runs untrusted code** via plain `subprocess` (no container/resource limits) — Hardened: scrubbed environment (no API keys/secrets leaked to child process), isolated temp workdir, output capped, POSIX rlimits and Docker mode support (`SANDBOX_MODE=docker`).
- [x] **E29 CORS `*` with credentials**; browser calls `127.0.0.1:8000` directly. Configurable `ALLOWED_ORIGINS` in `config.py` and credentials disabled for wildcards.
- [x] **E30 No auth on FastAPI** endpoints. `require_brain_key` middleware enforces `X-Onyx-Key: ONYX_BRAIN_SECRET` between Next.js and FastAPI.
- [ ] **E31 Dead code:** `agent_swarm.py` (temp=2!), `database.py`, stale Supabase env vars.
- [x] **E32 `__pycache__` committed** to git. (Untracked and added to `.gitignore`).
- [x] **E33 Deprecated `@app.on_event("startup")`** (Converted to FastAPI async `lifespan`).
- [x] **E34 `resetTelemetryAction` / dev buttons** exposed in production UI. (Guarded with `process.env.NODE_ENV !== 'production'`).
- [x] **E35 Voice map** has `"System Architect"` (Unified to `"Architect"`).

## 11. Conventions
- Persona = function `xxx_node(state, llm)` returning `{"messages":[resp], "current_agent": name}`; tools via `@tool` + `llm.bind_tools`.
- Persona text is read aloud → **no markdown** in persona outputs.
- LLM architecture:
  - Deep tier: `gemini-4-argon` (Sam roadmap generation, Mahoraga adaptation, final interview evaluation report).
  - Fast tier: `gemini-3.5-flash` with low thinking (Panel swarm, Diva tutor, Amazon Q, Torii HR, Arena generator, resume parsing).
  - Speech-to-text: Groq Whisper (`whisper-large-v3`).
  - Text-to-speech: Local PyKokoro with sentence-chunked streaming support.
- Next.js server actions return `{ success: boolean, ... }`.
- Heavy blocking work in FastAPI wrapped with `asyncio.to_thread`.

## 12. TARGET: GOAL-BASED ARCHITECTURE (design, not yet implemented)

**Core idea:** a `Goal` is data, not prose.
```
Goal {
  id, owner_agent, user_id, scope (node/phase/interview/placement),
  objective: str,                       # human readable
  success_criteria: [Criterion],        # machine-checkable
  status: PENDING|ACTIVE|MET|FAILED|BLOCKED,
  attempts, max_attempts, evidence: JSON, parent_goal_id
}
Criterion { type: TESTS_PASS | COMPLEXITY_LTE | QUIZ_SCORE_GTE | STRESS_NOMINAL | STAR_ANSWER | NODE_CLEARED ..., params }
```
**Hierarchy:** `PLACEMENT (Sam)` → `PHASE x5` → `NODE (Diva: theory + assignment)` → `INTERVIEW (panel: TechLead/Architect/HR sub-goals)`.

**Agent loop (LangGraph):** `load_goal → plan → act (real tools) → observe → verify (deterministic) → update_goal → (loop | handoff | end)`.
- LLM proposes; **verifiers decide** (ExecutionEngine tests, ast_engine complexity, quiz key, biometrics).
- Tools are real: write to DB through Next.js API or a shared DB layer; tool results fed back to the LLM (ToolNode).
- Goal state persisted (new Prisma `Goal` + `GoalEvent` tables); frontend reads goal state instead of holding it.
- Sam = supervisor: watches goal events, on repeated FAILED spawns remedial sub-goal (Mahoraga), gates the boss panel when all phase goals MET.
- One canonical complexity format (`O(1)`, `O(log n)`, `O(n)`, `O(n log n)`, `O(n^2)`, ...) with an ordering for `COMPLEXITY_LTE`.

**Migration order (proposed):** 1) fix P0 bugs E01–E10 · 2) add Goal schema + verifier registry ·
3) convert interview panel to goal loop · 4) Diva node goals · 5) Sam supervisor + Mahoraga · 6) security hardening.

### 12.1 TARGET: HYBRID PHOTOREALISTIC INTERVIEWER AVATARS (Option A + Option B — Planned)

**Goal:** Replace the single `public/onyx.vrm` anime 3D mesh (and random `aa` mouth blendshape in `InterviewRoom.tsx` / `phase/[phaseId]/page.tsx`) with **5 distinct, photorealistic Zoom/Meet-style human interviewers** (inspired by Cam Whitt's *"Obviously Ignoring My AI Job Interviewer"*, `https://youtu.be/34q6ZxF7MUc`), while cutting cloud streaming costs by ~80% and staying resilient on slow internet.

**5 Distinct Human Personas:**
1. **Shaun** (Tech Lead) — `en-US-GuyNeural`
2. **Jacob** (System Architect) — `en-GB-RyanNeural`
3. **Asha** (HR & Composure) — `en-US-MichelleNeural`
4. **Diva** (Socratic Tutor) — `en-US-JennyNeural`
5. **Amazon Q / Torii** (Crucible / General HR) — `en-US-AndrewMultilingualNeural`

**Hybrid Architecture (Local Idle MP4 Loops + On-Demand Simli/HeyGen Lip-Sync Stream):**
1. **Idle / Listening State (Option B — 100% Local, $0 Cost, 0 Bandwidth):**
   - Store a pre-generated 6–8s seamless 1080p loop per interviewer in `public/avatars/<persona>_idle.mp4` (photorealistic corporate human in an office/conference room, natural blinking, breathing, subtle head nods).
   - Plays locally whenever the candidate is coding, thinking, or speaking (~80% of a typical 10-min interview). Works completely offline / on slow internet.
2. **Active Speaking State (Option A — Cloud Neural Lip-Sync via Simli API / HeyGen LiveAvatar):**
   - Only when an agent speaks (~10–15s per turn), pipe the existing `edge-tts` audio stream (`audio_base64` from `/api/swarm` or `/api/chat/message`) into **Simli API** (`~$0.01/min`, $10 free tier = 1,000 mins) or **HeyGen LiveAvatar** bound to that persona's exact portrait face ID.
   - Crossfade `<video>` from the local `<persona>_idle.mp4` loop to the live WebRTC lip-synced stream while `isSpeaking === true`, then crossfade back to the local idle loop on `onEnded`.
3. **Graceful Slow-Net Fallback:**
   - If the user's connection drops or WebRTC latency exceeds threshold, automatically fall back to a local `<persona>_talking.mp4` loop (or 2D WebGL audio-reactive jaw/viseme warp driven by Web Audio API `AnalyserNode`) so the interview never freezes.

## 13. CHANGELOG (append every change, newest first)
- 2026-12-04 — Production resilience fix: added a 12s timeout + automatic direct Gemini fallback to `generateRoadmapAction` in `app/actions.ts` so `onyx.veltrex.co.in` never fails with "Failed to wake up Sam in the Python backend" when Render is sleeping or cold-starting; improved `signUpAction` DB error logging and messaging.
- 2026-12-03 — Generated updated 15-slide Phase-II Final Presentation (`ONYX_Major_Project_Phase_II_Presentation.pptx`) and updated `ONYX_Major_Project_Phase_II_Report.docx` with team names/USNs (`PRATHYUSH C M`, `SHREYES SIMHA J R`, `SREYASH RANJAN`, `SUJAN GOWDA S`), guide (`Prof. Prathibha B N`), Elena architect persona, expanded ¾-page Abstract, and actual production stack (Next.js 16, Neon PostgreSQL, FastAPI/LangGraph, Gemini Live, 3D ARKit avatars).
- 2026-12-03 — Renamed System Architect persona from Jacob to **Elena** with female voices (`Zephyr` in Gemini Live, `en-GB-SoniaNeural` in Edge-TTS) across `lib/liveConfig.ts`, `PhotorealAvatarTile.tsx`, `InterviewRoom.tsx`, `onyx-brain/main.py`, `graph.py`, `live_tools.py`, and all persona prompts to match her female 3D avatar. Stopped localhost servers and pushed to GitHub.
- 2026-12-03 — Generated NCET/VTU-formatted Major Project Phase-II Report (`ONYX_Major_Project_Phase_II_Report.docx`) with A4 1.25"/1"/0.75"/0.75" margins, 1.5 line spacing, 18/16/14/12 pt Times New Roman hierarchy, 84-word abstract, Roman/Arabic section page numbering, 5 generated 300-DPI Chapter 5 engineering diagrams, 6 real UI snapshots in Appendix A, and core AST/scoring code excerpts in Appendix B.
- 2026-12-01 — Forced English-only Live transcription (`en-US`), stripped `<ctrlNN>` tokens, and recalibrated camera vision for top-mounted webcams:
  - `lib/useGeminiLive.ts` & `app/actions.ts`: set `speechConfig.languageCode: 'en-US'` and stripped `<ctrl\d+>` control tokens from input/output transcripts so Indian-accented English never mis-transcribes into Hindi/Kannada/Telugu/Tamil/Sinhala script.
  - `lib/liveConfig.ts`: added `[LANGUAGE & TRANSCRIPTION RULE — STRICTLY ENGLISH]` and replaced harsh eye-contact surveillance with `[CAMERA VISION — ATTIRE, OBJECTS & REAL VISUAL AWARENESS]` (top-mounted webcam awareness: looking at the screen/editor is normal; observe attire, visible objects held in frame, covered camera, empty chair, or extra people instead).
  - `onyx-brain/main.py` & `app/components/InterviewRoom.tsx`: removed false-positive `"On Phone / Looking Down"` pitch triggers and automatic eye-contact/slouching/fidgeting alert spam; kept auto-alerts only for unambiguous `face_detected === false` (camera covered or stepped away). Stopped all localhost dev servers.
- 2026-12-01 — Switched Push-to-Talk hold delay to 1.0s, hardened Spacebar capture-phase listener & button blur (`useHoldToTalk.ts`), and retained `micSourceRef` in `useGeminiLive.ts` so Chrome never garbage-collects the mic source node.
- 2026-12-01 — Removed all mic filters (`BiquadFilterNode`, `noiseSuppression`, `autoGainControl`) and fixed 48k→16k AudioWorklet chunk alignment (`3840` samples = exact 80ms / 1280 @ 16kHz, eliminating boundary click distortion that caused garbled speech transcription).
- 2026-12-01 — Guarded Neon DB lookups in `app/actions.ts` (`submitToOnyxBrainAction` & `getCachedCandidateMemory`) with `try/catch` session fallback so transient Wi-Fi DNS (`ENOTFOUND neon.tech`) never crashes an active interview turn.
- 2026-12-01 — Added 2-second Hold-Spacebar Push-to-Talk (explicit `activityStart`/`activityEnd`) + fluid word-by-word live transcript:
  - `app/actions.ts` & `lib/useGeminiLive.ts`: disabled flaky automatic VAD (`automaticActivityDetection: { disabled: true }`) and wired explicit `startPushToTalk()` (`activityStart`) / `stopPushToTalk()` (`activityEnd`) so Gemini responds immediately on key release with zero accidental air-noise triggers.
  - Created `lib/useHoldToTalk.ts`: global Spacebar (and mic-button press) 2.0s hold-to-arm progress timer (auto-ignored while typing in inputs, textareas, or Monaco Editor).
  - `InterviewRoom.tsx` & `phase/[phaseId]/page.tsx`: added real-time word-by-word streaming draft bubbles (`liveUserDraft` & `liveAiDraft`) for both human and AI speech, plus the 2s Push-to-Talk progress bar and live VU level indicator.
- 2026-12-01 — Fixed Windows WASAPI Live mic silent-zero bug + upgraded MediaPipe 468-landmark camera behaviour detection:
  - `lib/useGeminiLive.ts`, `InterviewRoom.tsx`, `phase/[phaseId]/page.tsx`: switched mic `AudioContext` from forced `16000 Hz` (which silently outputs zeros on Windows 48 kHz WASAPI drivers) to native hardware rate + JS 48k→16k downsampler; added synchronous `primeAudio()` on click gesture and live green mic VU level meter on the mic button; bumped Live webcam clarity to `320px @ 0.60`.
  - `onyx-brain/main.py` & `InterviewRoom.tsx`: upgraded `_analyze_frame_sync` with MediaPipe 468-landmark behaviour analysis (no TensorFlow needed): head pitch (looking down at phone/lap), yaw (looking away / 2nd monitor), Eye Aspect Ratio (sleepy / eyes closed), Mouth Aspect Ratio & corner lift (yawning, smiling/laughing, frowning), head movement velocity (fidgeting/restless), pose slouching & hands-near-face; surfaced live behaviour HUD on candidate tile + proactive `[BEHAVIOUR ALERT]` triggers.
- 2026-11-30 — Replaced Simli WebRTC with 3D ARKit Talking-Head avatars + clean Pure Gemini Live (fixes E51):
  - Downloaded 3 realistic ARKit `.glb` human avatars (`public/avatars/{shaun,jacob,asha}.glb`: 122, 187, and 288 morph targets including `jawOpen`, `eyeBlinkLeft/Right`, `mouthSmile`, `browDown`, `viseme_*`).
  - Created `app/components/Avatar3DTile.tsx`: auto-framed 3D Zoom bust shot with studio 3-point lighting, real-time 60fps jaw & lip-sync from Gemini Live PCM (or `<audio>` fallback), blinking, breathing, head nods, and mood-driven facial expressions (`happy`/`neutral`/`sad`/`annoyed`/`angry`).
  - Stripped Simli WebRTC from `app/actions.ts` and `app/components/InterviewRoom.tsx` (~2x faster handoffs, zero UDP timeout errors); removed `proactivity` flag from Gemini Live config and tightened proactive camera alert threshold so interviewers always finish full sentences cleanly.
- 2026-11-30 — Fixed Live mic blocked by aggressive noise gate & silenced Simli timeout console overlay:
  - `lib/useGeminiLive.ts`: removed the `rms >= 0.016` noise gate (which was muting normal laptop mic speech into silence); lowered high-pass filter to 85 Hz and added graceful `AudioWorklet` → `ScriptProcessor` fallback with console confirmation.
  - `lib/useSimliAvatar.ts`: passed `LogLevel.CRITICAL` (`3`) to `SimliClient` so WebRTC timeouts on UDP-restricted Wi-Fi fall back silently to `PhotorealAvatarTile` without popping Next.js's red error overlay.
- 2026-11-30 — Made Diva faceless (voice + live screen-share + barge-in only): removed `PhotorealAvatarTile` and Simli session from `app/dashboard/phase/[phaseId]/page.tsx` and skipped Simli minting for Diva in `app/actions.ts` (saves Simli quota exclusively for the 3-interviewer Grand Panel and gives Diva instant live connect + more transcript space).
- 2026-11-30 — Switched Neon DB transport to HTTPS/WSS port 443 (`@prisma/adapter-neon` + `@neondatabase/serverless` + `ws` in `lib/db.ts` & `driverAdapters` in `prisma/schema.prisma`), fixing E42 on campus/firewall networks while remaining fully prod-safe.
- 2026-11-30 — Fixed Diva Simli audio/lifecycle & InterviewRoom handoff/AST live routing (E51):
  - `app/dashboard/phase/[phaseId]/page.tsx`: removed stale `divaSimli.isConnected` closure in `onAudioPcm24k`, routed typed chat & mic mute through Live Diva + Simli when `divaLiveMode` is ON, serialized `divaSimli.close()` before starting a new session and on leaving/switching modules (frees Simli's 1-session slot), added `onUnexpectedClose` auto-reconnect and `Live + Simli` status badge.
  - `app/components/InterviewRoom.tsx`: added `switchingLockRef` to prevent overlapping handoffs from colliding on Simli's 1-session limit; updated `handleRunASTAnalysis` (`Run & Submit Code`) to route through Gemini Live + Simli instead of firing turn-based `submitToSwarm` on top of the live call.
- 2026-11-27 — Logged open Live Interview & Diva Simli issues (E51) in `AGENTS.md` and `TASK_LIVE_INTERVIEW.md` §5; stopped all local dev servers.
- 2026-11-27 — Fixed persona handoff silence & Simli LiveKit `Client initiated disconnect`:
  - `lib/useGeminiLive.ts`: cleared `resumptionHandleRef` when switching to a different interviewer persona (reusing Shaun's session resumption handle on Asha/Jacob's new token caused the second interviewer to fail/go silent).
  - `lib/useSimliAvatar.ts` & `app/components/InterviewRoom.tsx`: serialized `prev.stop()` + 250ms cooldown before `next.start()`, and tore down the previous Simli session BEFORE minting the next persona's token so Simli's 1-concurrent-session Free tier never collides on handoff.
- 2026-11-27 — Fixed Live mic random shutoff, air-noise gate, auto-reconnect, and typed Simli routing:
  - `lib/useGeminiLive.ts`: connected `AudioWorkletNode` to a retained `GainNode(0)` sink (prevents Chrome from GC/suspending the mic worklet mid-call); added 120 Hz high-pass `BiquadFilterNode` + RMS noise gate (`0.016`, 450ms hangover) to ignore air/fan/breathing noise; added `onUnexpectedClose` hook for automatic live reconnection.
  - `app/components/InterviewRoom.tsx`: auto-reconnects Live on unexpected close so mic stays on; always forwards PCM to `simli.sendPcm24k` (using live ref, no stale closure); routes typed answers exclusively through Gemini Live + Simli when `liveModeEnabled` is active instead of falling back to turn-based `/api/swarm`.
- 2026-11-27 — Restored Simli fallback visemes, replaced silence timer with event-based callouts, and cut handoff/tool latency:
  - `public/avatars/*_{talk_small,talk_open,blink}.jpg`: regenerated real LAB-matched photographic viseme & eyelid-blink frames on the 4 Simli portraits (fixing the frozen fallback avatar regression).
  - `lib/useGeminiLive.ts` & `app/components/InterviewRoom.tsx`: removed the blind 8.5s silence timer; replaced with real event-based proactive alerts (MediaPipe `/api/cv/analyze` 2.5s check for phone/looking down, looking away, face missing, hands near face + AudioWorklet RMS check for sustained background music/reels audio, with 15–20s cooldowns).
  - `app/actions.ts` & `app/components/InterviewRoom.tsx`: parallelized Gemini ephemeral token + Simli session token + ICE server minting (`Promise.all`), and fast-pathed `handoff_to` & `update_mood` locally (0ms round-trip).
- 2026-11-27 — VAD pause tuning, proactive camera/audio surveillance, matching Simli fallback avatars, latency cut & Results page fix:
  - `app/actions.ts` & `lib/useGeminiLive.ts`: tuned Gemini Live VAD (`silenceDurationMs: 1400`, `START_SENSITIVITY_LOW`, `END_SENSITIVITY_LOW`, `prefixPaddingMs: 250`) so natural mid-sentence pauses aren't cut off; enabled `proactivity: { proactiveAudio: true }`; added 8.5s proactive camera/room-audio watchdog; slimmed webcam frames to `256px @ 0.50` JPEG + 100ms AudioWorklet chunks; added 5-min `candidateMemoryCache` to skip Neon DB round-trips on every Live tool call.
  - `lib/liveConfig.ts`: added comprehensive `[PROACTIVE CAMERA & ROOM-AUDIO SURVEILLANCE]` scenarios (phone/reels, zoning out, music/background audio, second-screen reading, eating/leaving, camera tampering, long silence).
  - `public/avatars/*` & `PhotorealAvatarTile.tsx`: replaced fallback portraits with 16:9-cropped exact Simli Trinity-2 faces (Lukas/Victor/Zahra/Sara) so fallback and live video are the same person.
  - `app/dashboard/results/page.tsx` & `InterviewRoom.tsx`: fixed Results page to evaluate raw `{ transcript, finalCode, telemetry }` via `evaluateInterviewAction` with deterministic fallback, panel consensus, moods, AST complexity, and full transcript.
- 2026-11-27 — Upgraded Live mic to off-main-thread `AudioWorkletNode` & fixed Simli WebRTC ICE/mount:
  - `lib/useGeminiLive.ts`: replaced main-thread `ScriptProcessorNode` with native 16 kHz `AudioWorkletNode` (2048-sample chunks on dedicated audio thread) to eliminate mic stuttering.
  - `app/actions.ts` & `lib/useSimliAvatar.ts`: fetch Simli `generateIceServers(apiKey)` alongside `generateSimliSessionToken`, pass `iceServers` to `SimliClient`, and wait for `<video>`/`<audio>` ref mount via `requestAnimationFrame`.
  - `app/components/InterviewRoom.tsx`: skipped redundant 4s `/api/cv/analyze` canvas polling while Gemini Live vision is active.
- 2026-11-27 — Fixed Live mic & audio glitches:
  - `lib/useGeminiLive.ts`: resumed suspended `AudioContext` on mic capture, routed `ScriptProcessorNode` through a muted `GainNode(0)` to eliminate mic-to-speaker feedback/self-interruption, gated audio sends on `isOpenRef`, added 45ms playback jitter buffer, and deduplicated `setIsModelSpeaking` state updates (eliminating 50/sec React re-renders).
  - `lib/useSimliAvatar.ts`: tracked `isConnectedRef` to avoid stale send closures.
  - `app/components/InterviewRoom.tsx` & `app/dashboard/phase/[phaseId]/page.tsx`: fixed unstable `geminiLive`/`divaLive` effect dependencies that were re-sending code context updates on every render.
- 2026-11-27 — Implemented `TASK_LIVE_INTERVIEW.md` (T1–T8, fixing E49, E50, E12, E26):
  - **Resume & links visibility (T7 / E49):** `app/dashboard/page.tsx` extracts uploaded PDF/text resume and calls
    `ingestCandidateProfileAction`; `app/actions.ts` persists raw links/resume + parsed dossier and passes full
    `buildCandidateMemory` to `/api/swarm`, `/api/chat/message`, and Live sessions; `onyx-brain/parser_service.py` captures
    GitHub repo summaries; `onyx-brain/dossier_utils.py` injects `[CANDIDATE RESUME & LINKS]` into Shaun, Jacob, Asha, and Diva.
  - **Backend Live decision tools & Mood Engine (T3, T5):** added `onyx-brain/live_tools.py` and `POST /api/live/tool`
    (`mark_tech_lead_satisfied` with AST + `NeuroSymbolicVerifier`, `mark_architect_satisfied`, `mark_hr_satisfied`,
    `hard_fail_candidate`, `end_interview`, `handoff_to`, `update_mood`, `get_resume_section`, `get_candidate_project`,
    `get_github_repos`, `get_live_code`, `run_tests`, `mark_theory_cleared`, `grade_node_assignment`).
    `executeLiveToolAction` persists `InterviewSession` (E26) and Diva's `CodeSubmission`/`RoadmapNode` status (E12).
  - **Gemini Live + Simli WebRTC hooks (T1, T2, T4):** added `lib/liveConfig.ts`, `lib/useGeminiLive.ts` (ephemeral token,
    continuous 16kHz mic PCM, 2s webcam/screen JPEG streaming, 24kHz PCM playback, barge-in `interrupted`, context compression,
    session resumption), and `lib/useSimliAvatar.ts` (24k→16k PCM resampler + `simli-client` v3 WebRTC + `ClearBuffer` on barge-in).
  - **Live Panel & Live Diva UI (T2, T4, T6, T8):** upgraded `PhotorealAvatarTile.tsx` (Simli video overlay, live PCM lip-sync,
    mood pills), `InterviewRoom.tsx` (Live/Turn-Based toggle, automatic fallback, tile-click & `handoff_to` persona switching,
    debounced Monaco code sync), and `app/dashboard/phase/[phaseId]/page.tsx` (Live Diva + `getDisplayMedia()` screen-share).
- 2026-11-27 — Planned (no code): `TASK_LIVE_INTERVIEW.md` — Gemini Live browser sessions + backend decision tools, Simli from day one,
  mood engine, Diva screen-share, resume visibility. Added E49/E50 to §10 and a pointer in §0.
- 2026-11-27 — Smarter, seeing interview panel (E45–E48).
  - `onyx-brain/graph.py`: `_detect_addressed_interviewer` routes the mic to whoever the candidate names (Asha/Shaun/Jacob, typo-tolerant;
    first name mentioned wins; role keywords like "hr"/"system design" as fallback). Tile click → `requested_agent` has top priority.
    Shaun (Tech Lead) takes the first turn while the editor holds the starter stub.
  - `personas/{shaun_tech_lead,jacob_architect,asha_hr}.py`: co-present Zoom panel context + live webcam/biometric telemetry block.
  - `onyx-brain/main.py`: `HiveMindPayload.webcam_frame_b64` / `requested_agent`; frame analysed (MediaPipe face mesh + pose, DeepFace) into
    `visual_observation` and also passed to Gemini as an image; history prefixed with `[Agent]:`; echoed tags stripped from replies;
    `cv_telemetry` returned in the response.
  - `app/actions.ts`, `app/components/InterviewRoom.tsx`: send a 320×240 webcam JPEG + telemetry each turn; clickable interviewer tiles.
  - `app/components/PhotorealAvatarTile.tsx` + `public/avatars/*_{talk_small,talk_open,blink}.jpg`: 4-texture photographic viseme/blink blend.
- 2026-11-27 — Implemented Option 3 Hybrid Photorealistic Interviewer Panel (2×2 Zoom Grid) & Diva Live Video Tutor.
  - Generated 4 photorealistic 16:9 corporate webcam portraits in `public/avatars/` (`shaun.jpg`, `jacob.jpg`, `asha.jpg`, `diva.jpg`) and extracted exact 468-point MediaPipe facial landmarks (`public/avatars/landmarks.json`).
  - Built `<PhotorealAvatarTile />` (`app/components/PhotorealAvatarTile.tsx`) featuring a custom 60fps WebGL GLSL facial deformation shader driven in real time by the Web Audio API `AnalyserNode` (jaw/lower-face displacement, upper/lower lip parting, realistic oral cavity & teeth shading, natural double-blinking eyelids, breathing, and listening head nods), plus automatic crossfade support for local MP4 loops (`public/avatars/<persona>_idle.mp4`) and Simli WebRTC (`NEXT_PUBLIC_SIMLI_API_KEY`).
  - Upgraded `app/components/InterviewRoom.tsx` from a single anime VRM canvas to a 2×2 Zoom conference grid where all 3 panel interviewers (**Shaun** Tech Lead, **Jacob** System Architect, **Asha** HR Director) and the candidate's live biometric webcam feed are visible simultaneously with active-speaker green borders, live audio equalizers, and per-agent goal satisfaction badges.
  - Upgraded `app/dashboard/phase/[phaseId]/page.tsx` (`moduleDetail` state) so **Diva**'s live photorealistic video tile sits above the Socratic chat transcript and lip-syncs in real time while she teaches and reviews code.
- 2026-11-27 — Designed and integrated the official Onyx crystal-constellation logo across all pages and browser tab icons.
  - Generated vector & high-DPI raster brand icons: `public/onyx-mark.svg`, `app/icon.svg`, `public/onyx-icon.png` (512×512), `app/apple-icon.png` (180×180), and multi-resolution `app/favicon.ico` (16px–256px) wired into `app/layout.tsx` metadata.
  - Created reusable `<OnyxLogo />` component (`app/components/OnyxLogo.tsx`) featuring a faceted obsidian crystal, glowing cyan/violet neural AST constellation circuit, and tilted orbital ring.
  - Integrated `<OnyxLogo />` into `GlobalNav.tsx`, `app/welcome/page.tsx` (navbar & 2D hero), `app/login/page.tsx`, `app/signup/page.tsx`, `app/dashboard/page.tsx` (galaxy header & intake card), `app/dashboard/phase/[phaseId]/page.tsx`, `app/dashboard/arena/page.tsx`, `app/dashboard/arena/code/page.tsx`, `app/dashboard/results/page.tsx`, `app/components/InterviewRoom.tsx`, `app/components/AmazonAIAssessment.tsx`, and `app/components/PreAssessmentTerminal.tsx`.
- 2026-11-20 — Documented Hybrid Photorealistic Interviewer Avatar architecture (Option A + Option B) in `AGENTS.md`, `README.md`, and `TODO_HYBRID_AVATARS.txt` for future implementation (no code changes).
- 2026-11-10 — Created 41.23s Apple-styled 3D SaaS promo video (`promo-video/` & `public/onyx-promo.mp4`) + ElevenLabs TTS script.
  - Analyzed reference ad (`I_Made_This_3D_SaaS_Ad_in_23_Hours.mp4`) frame-by-frame (1237 frames @ 30fps, 13 scenes) and extracted original audio track.
  - Captured live 1080p screenshots of Onyx pages (`welcome`, `signup`, `login`, `dashboard`, `arena`) and generated 10 custom 3D tactile & background assets (`bg_landscape`, `bg_light_shadows`, `bg_soft_blur`, `prop_moss_star`, `prop_moss_ball`, `prop_moss_planet`, `prop_pencil`, `prop_duck`, `prop_grass_ledge`, `prop_onyx_crystal`) with automatic border-connected alpha matting (`promo-video/scripts/prep_assets.py`).
  - Built full Remotion composition (`promo-video/src/`) featuring Apple frosted-glass (`backdrop-filter: blur saturate`) UI, word-by-word blur reveals, redacted bar flips, pixel-dissolve transitions, 3D perspective camera choreography, and time-synced ElevenLabs voiceover script (`promo-video/README.md`).
  - Excluded `promo-video` from root Next.js `tsconfig.json` and `.eslintignore` so web builds remain untouched.
- 2026-10-23 — Upgraded TTS to Microsoft Edge Neural Voices & unlocked Sun Boss Panel.
  - Replaced CPU-heavy PyKokoro with Microsoft Edge Neural TTS (`edge-tts`) for studio-grade, expressive voices at zero GPU/CPU cost: Diva (`en-US-JennyNeural`), Shaun (`en-US-GuyNeural`), Jacob (`en-GB-RyanNeural`), Asha (`en-US-MichelleNeural`).
  - Added seamless MP3 & WAV MIME detection in `page.tsx` and `InterviewRoom.tsx` for instant HTML5 audio playback.
  - Unlocked The Sun (`Phase 100`, Technical Boss Interview) in both 3D solar system and 2D map views so it is accessible from the start for testing in production.
- 2026-10-23 — Fixed Text-to-Speech (TTS) and Diva audio in production & browser environments (E44).
  - Eliminated unauthorized direct browser requests from `phase/[phaseId]/page.tsx` by routing all lecture and chat communication through new server actions (`startLectureAction` & enhanced `chatWithDivaAction`) with `brainHeaders()` and Gemini fast fallback.
  - Implemented dual-engine audio playback: tries neural base64 PyKokoro audio first, and automatically falls back to browser Web Speech API (`window.speechSynthesis`) if audio is absent or unplayable.
  - Resolved browser Autoplay policy blocking (`NotAllowedError`) on initial page load: added one-time user interaction listener and an animated "Unmute Diva" banner.
  - Added message-level replay 🔊 buttons on transcript messages so candidates can re-listen to Diva anytime.
  - Hardened PyKokoro audio synthesis in `onyx-brain/main.py` with safe string length, try/except boundaries, and concise speakable lecture scripts.
- 2026-10-23 — Committed & pushed all pending work (Gemini migration, STT hook, P0/P1/P2 fixes, AGENTS.md,
  research bundle) to `origin/main` (github.com/Sreyashn0tfound/onyx). Pre-push scan: no API keys in tree; `.env*` ignored.
- 2026-10-22 — Fixed microphone and Speech-To-Text across the entire app (E43).
  - Created reusable client hook `lib/useSpeechToText.ts` combining explicit `navigator.mediaDevices.getUserMedia` permission acquisition, parallel `MediaRecorder` chunk capture, and auto-fallback to Groq Whisper (`whisper-large-v3`) via server action `transcribeAudioAction` whenever browser WebSpeech fails or returns empty transcripts.
  - Upgraded `phase/[phaseId]/page.tsx` (Diva voice tutor), `InterviewRoom.tsx` (Final Tech Boss panel), and `GeneralHRInterview.tsx` (Torii HR) to use the unified microphone hook.
- 2026-10-22 — Full Gemini migration (Gemini 4 Argon for Deep tier reasoning + Gemini 3.5 Flash for real-time interactions).
  - Created `onyx-brain/llm.py` providing cached `get_llm("fast" | "deep")` with JSON mode support and low thinking reasoning effort.
  - Created `lib/gemini.ts` with Google Gen AI SDK singleton for Next.js actions.
  - Switched Next.js `actions.ts` (grading, ATS resume scanner, resume builder, arena generator, Torii HR, interview evaluation) from Groq LLMs to Gemini.
  - Retained Groq solely for Whisper-large-v3 STT.
  - Resolved frontend-backend communication latency: offloaded `/api/cv/analyze` MediaPipe/DeepFace computation from the event loop to worker thread with non-blocking try-lock; added background model pre-warming for all Kokoro TTS voices and DeepFace in FastAPI lifespan.
  - Fixed P0/P1/P2 issues: E01, E02, E03, E04, E11, E15, E16, E17, E25, E28, E29, E30, E32, E33, E34, E35.
- 2026-10-20 — Behaviour-preserving fixes E18, E39, E40, E41 (+ unused imports E31, dup import E33). New `lib/brain.ts`.
  No feature logic changed; defaults identical to before. Verified: tsc 0 errors, py_compile OK, `next build` OK.
- 2026-10-20 — Fixed production login (E36): `trustHost: true` in `auth.ts`. Added `postinstall: prisma generate` (E38).
  Excluded `onyx_research_bundle` + `onyx-brain` from tsconfig so `next build` passes (E37). Logged E39–E42.
- 2026-10-09 — Fixed Next.js data integrity and API integrations (E06, E07, E08, E09, E10). Actions now securely derive user identity from `auth()`, roadmap generation upgraded to strict JSON with Claude 3.5 Sonnet, AST grading delegates to Python instead of parsing JS locally, and deprecated Groq models replaced.
- 2026-10-08 — Created AGENTS.md (codebase map). Ran tsc/pyflakes, wrote full error audit (§10),
  recorded goal-based architecture goal (§0) and target design (§12). No code changed yet.
