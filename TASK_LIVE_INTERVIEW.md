# TASK: Live Real-Time Interview Panel + Live Diva (Gemini Live API + Simli)

> **Status: IMPLEMENTED (2026-11-27) — Ready for live testing with `GEMINI_API_KEY` (and optional `SIMLI_API_KEY` + `SIMLI_FACE_*`).**
> Goal: match the realism of Cam Whitt's "Arguing With My AI Job Interviewer" (https://youtu.be/MjhTnuDIL3Y):
> the interviewer sees the candidate continuously, can be interrupted mid-sentence, reacts emotionally,
> and knows the candidate's resume/links. Log every change in `AGENTS.md` §13 and update §10.

---

## 0. Agreed decisions (from the user — do not re-litigate)
| Topic | Decision |
|---|---|
| Transport | **Browser ↔ Gemini Live API directly** (WebSocket) for audio/video/barge-in. Browser gets an **ephemeral token** minted server-side (Next.js server action) — the real `GEMINI` key never ships to the client. |
| Decisions / resume questions | **Go to the backend.** Any decision (satisfaction, handoff, hard-fail, scoring, resume lookups) is a Live **function call** that the browser forwards to FastAPI (`onyx-brain`) and returns as the function response. |
| Lip-sync | **Simli from day one** (real lip-synced video per persona, fed by Gemini Live's 24 kHz PCM output). Keep `PhotorealAvatarTile.tsx` as the offline/slow-net fallback. |
| Mood | Full emotional range: **happy → neutral → sad → annoyed → angry** (per interviewer, persisted across the session). Drives voice tone and words. |
| Diva | Gets the same live treatment **plus screen-share** (sees the candidate's screen, Monaco code, everything). |
| Resume / links | Panel and Diva MUST see the uploaded resume, GitHub, LinkedIn dossier (currently they don't — see §4). |
| Paid key | User has a paid Gemini API key → use it for Live API. |

---

## 1. Current state (what exists today — keep as fallback)
- Turn-based panel: `InterviewRoom.tsx` → `submitToOnyxBrainAction` (`app/actions.ts`) → `POST /api/swarm` (`onyx-brain/main.py`) →
  LangGraph router (`graph.py`, `_detect_addressed_interviewer`) → personas (`personas/{shaun_tech_lead,jacob_architect,asha_hr}.py`).
- One 320×240 webcam snapshot per turn (`webcam_frame_b64`) + MediaPipe/DeepFace `visual_observation`.
- TTS = PyKokoro / edge-tts per persona; avatars = `PhotorealAvatarTile.tsx` 4-texture blend (`public/avatars/*`).
- Verifiers: `NeuroSymbolicVerifier`, `ast_engine.py`, `complexity.py`, `scoring_engine.py`.
- **Keep all of this working** as the fallback when Live/Simli is unavailable or the network is slow.

## 2. Target architecture
```
Browser (InterviewRoom / Diva phase page)
  ├─ mic 16kHz PCM + webcam frames (~1 fps, JPEG) [+ screen-share frames for Diva] ──► Gemini Live (WSS, ephemeral token)
  ◄── 24kHz PCM audio + input/output transcripts + function calls ───────────────────┘
  ├─ PCM audio ──► Simli (WebRTC) ──► lip-synced <video> tile for the active persona
  └─ function calls ──► Next.js server action ──► FastAPI onyx-brain (verify / decide / resume lookup) ──► function response back to Live
Next.js server: mints ephemeral Live token (system prompt + tools + voice locked in), owns DB writes.
```

## 3. Work items (in order)

### T1. Ephemeral token + Live session bootstrap
- [ ] Server action `createLiveSessionAction(persona, interviewId)` in `app/actions.ts`: auth via `auth()`, build system prompt
      (persona + panel co-presence + **resume dossier** + mood state + current goal state), tool declarations, voice name;
      mint an ephemeral token (Gemini Live auth-token API) constrained to that config. Return token only.
- [ ] Client hook `lib/useGeminiLive.ts`: open WSS, stream mic PCM (AudioWorklet, 16 kHz), stream webcam JPEG frames every 1–3 s
      (configurable; lower = cheaper), play 24 kHz PCM out, expose transcripts, `interrupted` events, function-call handler.
- [ ] Enable **context window compression** (sliding window) and **session resumption** — audio+video sessions otherwise cap
      at ~2 min, connections drop at ~10 min ("goAway" message ~60 s before). Verify current limits in Google docs.

### T2. Three interviewers, three voices (one active Live session at a time)
- [ ] A Live session has one voice for its lifetime → **one session per persona**; only the active one streams.
- [ ] Tool `handoff_to(agent: "Tech Lead"|"Architect"|"HR", reason)` — model calls it when the candidate addresses someone else
      ("hi Asha", "let's do HR first") or its own goal is done. On call: close current session, open the target persona's session
      with a short rolling summary + last N transcript lines. Target < 1 s perceived gap (pre-mint the next token).
- [ ] Keep `_detect_addressed_interviewer` (graph.py) running on the input transcript as a backup trigger.
- [ ] Clicking a tile = forced handoff.
- [ ] Pick 3 distinct prebuilt Gemini Live voices (male tech lead, male architect, female HR) + 1 for Diva.

### T3. Backend decision tools (FastAPI) — goal-based, deterministic
New endpoint(s), e.g. `POST /api/live/tool` (protected by `X-Onyx-Key` via Next.js proxy):
- [ ] `mark_tech_lead_satisfied(final_complexity)` → `NeuroSymbolicVerifier` + `ast_engine` on the live code (browser sends current Monaco code).
- [ ] `mark_architect_satisfied(spof_addressed, ...)`, `mark_hr_satisfied()` → stress check from biometrics.
- [ ] `hard_fail_candidate(reason)`, `end_interview()` → scorecard via `DeterministicScorer`; write `InterviewSession` row (fixes E26).
- [ ] `get_resume_section(section)` / `get_candidate_project(name)` / `get_github_repos()` → read `User.profileTelemetry` dossier
      so interviewers can ask resume-specific questions ("Tell me about your X project on GitHub").
- [ ] `get_live_code()` / `run_tests()` → `ExecutionEngine`.
- [ ] `update_mood(agent, delta, reason)` (or compute server-side from transcript) → see T5.
- [ ] Panel satisfaction + mood + transcript persisted server-side (not just browser state).

### T4. Simli lip-sync (day one)
- [ ] Create 4 Simli faces from `public/avatars/{shaun,jacob,asha,diva}.jpg`; store face IDs in env (`SIMLI_API_KEY`, `SIMLI_FACE_SHAUN`, ...).
- [ ] Pipe Gemini Live PCM (resample 24k → Simli's expected rate, likely 16 kHz PCM16) into the Simli client; render its WebRTC
      `<video>` in the active tile. On barge-in (`interrupted`), clear Simli's audio buffer immediately.
- [ ] Idle tiles: local idle loop / `PhotorealAvatarTile`. Fallback to `PhotorealAvatarTile` if Simli fails or latency is too high.
- [ ] Cost note: Simli ~$0.01/min (verify); only the speaking persona streams.

### T5. Mood engine (happy / neutral / sad / annoyed / angry)
- [ ] Per-interviewer `mood` {value -100..+100, label}, persisted for the session. Inputs: trolling/insults/refusals (from transcript),
      off-topic loops, good answers, biometrics (stress, looking away, camera covered).
- [ ] Inject mood into the system prompt on each (re)connect and via mid-session text context updates; persona prompts describe how
      each mood sounds (Shaun gets curt, Jacob gets cold, Asha gets concerned/sad before angry).
- [ ] Threshold: at "angry" + repeated trolling, interviewer may call `end_interview` (like the video).
- [ ] Show a subtle mood indicator per tile in the UI (optional).

### T6. Diva live tutor with screen share
- [ ] Same `useGeminiLive` hook on `app/dashboard/phase/[phaseId]/page.tsx`; Simli face for Diva.
- [ ] `getDisplayMedia()` screen-share → frames to Live (alternate with webcam or send both at low fps). Also send Monaco code text on change (debounced) as text context.
- [ ] Diva tools → backend: `mark_theory_cleared`, `grade_node_assignment` (real DB write — fixes E05/E12), `get_resume_section`.

### T7. Resume / links visibility (BUG — do this even before Live)
- [ ] **Today the panel only gets `weak_spots`** — `app/actions.ts` ~L360–376 builds `candidate_memory` from `user.profileTelemetry`
      but drops everything except `weaknesses`. Diva (`actions.ts` ~L468) is similar.
- [ ] Pass the full dossier (resume summary, skills, projects, experience, GitHub repos/languages, LinkedIn slug) into
      `candidate_memory` for `/api/swarm` and `/api/chat/message`, and render it in persona prompts
      (`personas/*.py`, `diva_tutor.py`) under a `[CANDIDATE RESUME & LINKS]` block. Cap length (~2–3k tokens).
- [ ] Verify the dossier is actually saved: `ingestCandidateProfileAction` (`actions.ts` ~L552) → `profileTelemetry`. Check the onboarding
      flow calls it with the uploaded resume text + GitHub/LinkedIn URLs.

### T8. Fallback, cost, testing
- [ ] Feature flag `NEXT_PUBLIC_LIVE_INTERVIEW=1`; auto-fallback to turn-based `/api/swarm` if WSS fails.
- [ ] Rough cost estimate (verify pricing): audio in ≈ $0.005/min, audio out ≈ $0.018/min, plus video frames and accumulated context
      ⇒ roughly $0.30–$1 per 15-min interview; frame interval is the main lever.
- [ ] Manual test script: replay the user's transcript scenarios ("hi", "lets do hr first", "hi ahsa", "hi shaun",
      "yo wtf u mean hr is in the meeting", trolling → mood escalates → interview ends) and a vision check ("what am I holding?").

## 4. Definition of done
- Candidate can interrupt any interviewer mid-sentence and it stops instantly.
- Interviewers comment on what the candidate is doing on camera without being asked.
- "Hi Asha" → Asha's Simli face and voice answer within ~1 s; nobody ever claims a co-present member is absent.
- Interviewers reference real resume/GitHub details.
- Mood visibly/audibly shifts; sustained trolling can end the interview.
- Diva can see the screen and code and comment on it live.
- Goal completion still decided by backend verifiers; results persisted to DB.
- Turn-based fallback still works.

## 5. Open Issues to Fix Next Session (logged 2026-11-27 — E51)
- [ ] **Simli not working in Diva (`app/dashboard/phase/[phaseId]/page.tsx`):** inspect browser console / network / WebRTC logs for `divaSimli` (`useSimliAvatar.ts`, `SIMLI_FACE_DIVA`), verify `<video>`/`<audio>` mount timing and `simli-client` v3 LiveKit join, and confirm 24k→16k PCM reaches Simli cleanly.
- [ ] **Remaining Live Interview Panel issues (`app/components/InterviewRoom.tsx`):** verify Simli handoff stability (Shaun → Asha → Jacob), mic reliability, response latency, proactive camera/audio callouts, and end-to-end `/dashboard/results` flow in a live browser session.
