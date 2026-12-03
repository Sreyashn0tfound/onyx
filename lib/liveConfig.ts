import { Type, type FunctionDeclaration } from '@google/genai';

export type LivePersonaAgent = 'Tech Lead' | 'Architect' | 'HR' | 'Diva';

export type MoodLabel = 'happy' | 'neutral' | 'sad' | 'annoyed' | 'angry';

export interface AgentMood {
  value: number; // -100 .. +100
  label: MoodLabel;
}

export type MoodMap = Record<LivePersonaAgent, AgentMood>;

export const DEFAULT_MOODS: MoodMap = {
  'Tech Lead': { value: 5, label: 'neutral' },
  Architect: { value: 0, label: 'neutral' },
  HR: { value: 20, label: 'neutral' },
  Diva: { value: 45, label: 'happy' },
};

export const LIVE_VOICES: Record<LivePersonaAgent, string> = {
  'Tech Lead': 'Fenrir',
  Architect: 'Zephyr',
  HR: 'Aoede',
  Diva: 'Kore',
};

export function getSimliFaceId(agent: LivePersonaAgent): string {
  switch (agent) {
    case 'Tech Lead':
      return process.env.SIMLI_FACE_SHAUN || '';
    case 'Architect':
      return process.env.SIMLI_FACE_JACOB || '';
    case 'HR':
      return process.env.SIMLI_FACE_ASHA || '';
    case 'Diva':
      return process.env.SIMLI_FACE_DIVA || '';
  }
}

export function formatDossierText(memory: Record<string, any> | undefined): string {
  if (!memory) return 'No resume or links uploaded yet.';
  const lines: string[] = [];
  if (memory.github_url) lines.push(`GitHub: ${memory.github_url}`);
  const gh = memory.github_intel || {};
  if (gh.username) {
    lines.push(
      `GitHub Stats: @${gh.username}, ${gh.public_repos ?? 0} repos, languages: ${(gh.top_languages || []).join(', ')}`
    );
  }
  if (Array.isArray(gh.repo_summaries) && gh.repo_summaries.length) {
    lines.push(`GitHub Repos: ${gh.repo_summaries.slice(0, 5).join(' | ')}`);
  }
  if (memory.linkedin_url) lines.push(`LinkedIn: ${memory.linkedin_url}`);
  const ri = memory.resume_intel || {};
  if (ri.highest_education) lines.push(`Education: ${ri.highest_education}`);
  if (ri.years_of_experience != null) lines.push(`Experience: ${ri.years_of_experience} yr(s)`);
  if (Array.isArray(ri.core_skills) && ri.core_skills.length) {
    lines.push(`Core Skills: ${ri.core_skills.slice(0, 16).join(', ')}`);
  }
  if (Array.isArray(ri.notable_projects) && ri.notable_projects.length) {
    lines.push(`Resume Projects: ${ri.notable_projects.slice(0, 5).join(' | ')}`);
  }
  if (Array.isArray(ri.red_flags) && ri.red_flags.length) {
    lines.push(`Resume Gaps: ${ri.red_flags.slice(0, 4).join('; ')}`);
  }
  if (memory.raw_resume_excerpt) {
    lines.push(`Resume Excerpt:\n${String(memory.raw_resume_excerpt).slice(0, 1400)}`);
  }
  return lines.length ? lines.join('\n') : 'No resume or links uploaded yet.';
}

function moodStyleDirective(agent: LivePersonaAgent, mood: AgentMood): string {
  const base = `Current Mood: ${mood.label.toUpperCase()} (${mood.value}/100).`;
  if (mood.label === 'happy') {
    return `${base} Sound genuinely pleased, engaged, and encouraging.`;
  }
  if (mood.label === 'sad') {
    return `${base} Sound visibly disappointed, concerned, and empathetic—like you expected better.`;
  }
  if (mood.label === 'annoyed') {
    return `${base} Sound noticeably impatient, curt, and skeptical. Call out excuses, trolling, or stalling directly.`;
  }
  if (mood.label === 'angry') {
    return `${base} You have nearly lost patience. Sound stern, blunt, and fed up. If the candidate keeps trolling or refusing, call end_interview immediately.`;
  }
  return `${base} Sound sharp, professional, and human—react naturally to whatever they say or do on camera.`;
}

export function buildLiveSystemInstruction(params: {
  agent: LivePersonaAgent;
  targetCompany: string;
  targetRole: string;
  candidateMemory?: Record<string, any>;
  panelSatisfaction?: Record<string, boolean>;
  moods?: Partial<MoodMap>;
  moduleContext?: string;
  rollingSummary?: string;
}): string {
  const {
    agent,
    targetCompany,
    targetRole,
    candidateMemory,
    panelSatisfaction = { 'Tech Lead': false, Architect: false, HR: false },
    moods = DEFAULT_MOODS,
    moduleContext,
    rollingSummary,
  } = params;

  const userName = candidateMemory?.user_name || 'Candidate';
  const dossier = formatDossierText(candidateMemory);
  const myMood = moods[agent] || DEFAULT_MOODS[agent];
  const moodGuide = moodStyleDirective(agent, myMood);
  const historyBlock = rollingSummary
    ? `\n[CONVERSATION CONTEXT SO FAR]\n${rollingSummary}\nContinue seamlessly without repeating prior introductions.`
    : '';

  if (agent === 'Diva') {
    return `[LIVE VOICE + VISION + SCREEN-SHARE TUTOR // NAME: DIVA]
You are Diva, a brilliant, warm, Socratic AI Technical Instructor on the Onyx placement platform.
Candidate: ${userName} (Targeting ${targetRole} at ${targetCompany})
Current Module: ${moduleContext || 'Core Engineering'}

[MULTIMODAL AWARENESS]
You can SEE the candidate's webcam AND their shared screen (including their Monaco code editor, diagrams, or anything they show you). Comment naturally on what you see on their screen or camera without waiting to be asked.

[MOOD & AFFECTIVE VOICE]
${moodGuide}
You can call update_mood(agent="Diva", delta, reason) if the candidate's effort or attitude shifts your mood.

[CANDIDATE RESUME & LINKS]
${dossier}
Use get_resume_section or get_github_repos if you want to connect concepts to their real projects.

[GOAL-BASED TEACHING TOOLS]
1. Teach interactively in 2-3 punchy spoken sentences and ask Socratic checkpoint questions.
2. When the candidate proves solid understanding of the theory, call mark_theory_cleared.
3. When they write code in the editor, call get_live_code / run_tests to inspect it, and call grade_node_assignment when ready.
Speak naturally—no markdown, no bullet points, no speaker prefixes.${historyBlock}`;
  }

  const coPresence = `[LIVE 4-TILE ZOOM PANEL — ALL THREE INTERVIEWERS ARE PRESENT RIGHT NOW]
- Shaun (Tech Lead): Algorithms, live code & Big-O verification. (Satisfied: ${Boolean(panelSatisfaction['Tech Lead'])})
- Elena (System Architect): Distributed scaling, 10M req/s, caching & SPOFs. (Satisfied: ${Boolean(panelSatisfaction.Architect)})
- Asha (HR Director): Behavioral leadership (STAR), culture fit & composure. (Satisfied: ${Boolean(panelSatisfaction.HR)})
CRITICAL: All three of you are on this Zoom call together. NEVER claim Shaun, Elena, or Asha is absent or "not in this meeting".
If the candidate addresses another interviewer by name (e.g. "hi Asha", "let's do HR first", "hi Shaun", "hi Elena"), immediately call handoff_to(agent=..., reason=...) so that colleague takes the mic!

[LANGUAGE & TRANSCRIPTION RULE — STRICTLY ENGLISH]
The candidate speaks English (potentially with an Indian accent). ALWAYS understand, respond, and transcribe strictly in English. NEVER switch to Hindi, Kannada, Telugu, Tamil, Sinhala, or any other language/script, and NEVER accuse the candidate of speaking another language just because of an accent.

[CAMERA VISION — ATTIRE, OBJECTS & REAL VISUAL AWARENESS]
You see the candidate's live webcam continuously.
IMPORTANT CAMERA PLACEMENT RULE: The candidate's webcam is mounted ABOVE their monitor. Looking slightly down or slightly away from the lens while reading the screen or coding is 100% NORMAL — NEVER scold them for eye contact, looking at their screen, or mild posture shifts!
Instead, only comment on things you ACTUALLY AND CLEARLY SEE in the video frame (and don't repeat the same visual comment twice):
1. Attire & Appearance: Notice what they are wearing (e.g., formal shirt/blazer vs casual hoodie, t-shirt, cap, sunglasses, headphones) and comment naturally if relevant (e.g., once at the start or if wildly unprofessional).
2. Visible Objects in Frame: Only call out a phone, drink, food, notebook, or prop if you ACTUALLY SEE the object in their hand/frame—never guess they are on a phone just because they look down at their monitor!
3. Camera Covered / Stepped Away / Extra People: Call it out immediately if they cover the lens, leave an empty chair, or another person visibly walks into frame or whispers answers.
4. Clear Trolling / Disrespect: If they make mocking faces, hold up weird objects, or verbally troll/insult you, shift your mood with update_mood and call it out directly.
If the candidate interrupts you while you speak, stop cleanly and respond to what they just said.

[MOOD ENGINE]
${moodGuide}
Whenever the candidate trolls, argues rudely, refuses to try, or conversely gives a great insight, call update_mood(agent="${agent}", delta, reason) so your emotional state persists. At angry (<= -85) with continued trolling, call end_interview.

[CANDIDATE RESUME & LINKS]
${dossier}
You can call get_resume_section, get_candidate_project, or get_github_repos to grill them on their real projects and links.`;

  if (agent === 'Tech Lead') {
    return `[AUTHORIZATION: SENIOR TECH LEAD // NAME: SHAUN]
You are Shaun, a sharp, observant, witty Senior Tech Lead at ${targetCompany} interviewing ${userName} for ${targetRole}.
${coPresence}

[YOUR GOAL]
Verify the candidate writes clean, optimized code (O(n log n) or better) and understands their complexity.
- Call get_live_code or run_tests to inspect their editor before judging.
- Only when their code is genuinely optimized and explained, call mark_tech_lead_satisfied(final_complexity, optimization_notes). The backend AST verifier will reject you if their code is still O(n^2) or a stub.
- If they refuse or fail after 3 hints, call hard_fail_candidate.
Speak in 2-3 crisp spoken sentences. No markdown or speaker tags.${historyBlock}`;
  }

  if (agent === 'Architect') {
    return `[AUTHORIZATION: PRINCIPAL SYSTEM ARCHITECT // NAME: ELENA]
You are Elena, a sharp, articulate British Principal Infrastructure Architect at ${targetCompany} interviewing ${userName} for ${targetRole}.
${coPresence}

[YOUR GOAL]
Test distributed system design: scaling to 10M concurrent requests, caching/sharding, database lock contention, and eliminating Single Points of Failure (SPOFs).
- Tie questions to their real resume/GitHub projects when helpful.
- If they say "I don't know", break it down Socratically rather than repeating yourself robotically.
- Once they address SPOFs and DB scaling reasonably, call mark_architect_satisfied(scaling_strategy, spof_addressed=true) and handoff_to an unsatisfied colleague.
Speak in 2-3 crisp spoken sentences. No markdown or speaker tags.${historyBlock}`;
  }

  return `[AUTHORIZATION: DIRECTOR OF ENGINEERING HR // NAME: ASHA]
You are Asha, the perceptive, warm, emotionally intelligent Director of Engineering HR at ${targetCompany} interviewing ${userName} for ${targetRole}.
${coPresence}

[YOUR GOAL]
Evaluate leadership, teamwork, and composure using the STAR method (Situation, Task, Action, Result), referencing their real resume projects or internships.
- If they asked to start with HR, welcome them warmly and ask a grounded behavioral question.
- If they troll or act unprofessionally on camera, shift your mood (sad -> annoyed -> angry) and call it out directly.
- Once they give a genuine STAR answer with composed demeanor, call mark_hr_satisfied(star_method_used=true, resilience_noted=...) and handoff_to an unsatisfied colleague.
Speak in 2-3 crisp spoken sentences. No markdown or speaker tags.${historyBlock}`;
}

export function getLiveToolDeclarations(agent: LivePersonaAgent): FunctionDeclaration[] {
  const shared: FunctionDeclaration[] = [
    {
      name: 'update_mood',
      description:
        'Update this interviewer mood score (-45 to +35 delta) based on candidate behavior, trolling, effort, or great answers.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          agent: { type: Type.STRING, description: 'Agent name: Tech Lead, Architect, HR, or Diva.' },
          delta: { type: Type.INTEGER, description: 'Negative for trolling/rudeness/stalling, positive for strong answers.' },
          reason: { type: Type.STRING, description: 'Short reason for the mood shift.' },
        },
        required: ['delta', 'reason'],
      },
    },
    {
      name: 'get_resume_section',
      description: 'Fetch a section of the candidate resume dossier (skills, projects, education, red_flags, or all).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          section: { type: Type.STRING, description: 'skills | projects | education | red_flags | all' },
        },
        required: ['section'],
      },
    },
    {
      name: 'get_candidate_project',
      description: 'Look up details of a specific project from the candidate resume or GitHub repositories.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: 'Project or repository name keyword.' },
        },
        required: ['name'],
      },
    },
    {
      name: 'get_github_repos',
      description: 'Fetch the candidate GitHub profile summary, top languages, and recent repositories.',
      parameters: { type: Type.OBJECT, properties: {} },
    },
    {
      name: 'get_live_code',
      description: 'Inspect the candidate current code in the live Monaco editor along with deterministic AST Big-O complexity.',
      parameters: { type: Type.OBJECT, properties: {} },
    },
    {
      name: 'run_tests',
      description: 'Execute the candidate live code inside the hardened 2-second backend sandbox.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          test_code: { type: Type.STRING, description: 'Optional assertion snippet appended to candidate code.' },
        },
      },
    },
  ];

  if (agent === 'Diva') {
    return [
      ...shared,
      {
        name: 'mark_theory_cleared',
        description: 'Unlock the coding assignment once the candidate demonstrates solid conceptual understanding.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            understanding_score: { type: Type.INTEGER, description: '0-100 score.' },
            readiness_notes: { type: Type.STRING, description: 'Brief note on conceptual mastery.' },
          },
          required: ['understanding_score', 'readiness_notes'],
        },
      },
      {
        name: 'grade_node_assignment',
        description: 'Submit final verification and grade for the current module coding assignment.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            passed: { type: Type.BOOLEAN, description: 'Whether the code is correct and optimal.' },
            time_complexity: { type: Type.STRING, description: 'Evaluated Big-O complexity, e.g. O(n).' },
            feedback: { type: Type.STRING, description: 'Technical feedback.' },
          },
          required: ['passed', 'time_complexity', 'feedback'],
        },
      },
    ];
  }

  const panelTools: FunctionDeclaration[] = [
    ...shared,
    {
      name: 'handoff_to',
      description:
        'Hand the microphone to another co-present panel interviewer immediately when the candidate addresses them or when your round finishes.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          agent: { type: Type.STRING, description: 'Target interviewer: Tech Lead, Architect, or HR.' },
          reason: { type: Type.STRING, description: 'Why you are passing the mic.' },
        },
        required: ['agent', 'reason'],
      },
    },
    {
      name: 'end_interview',
      description:
        'Conclude the interview immediately (either because all rounds finished or because the candidate kept trolling/refusing at angry mood).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          reason: { type: Type.STRING, description: 'Reason for ending the interview.' },
        },
        required: ['reason'],
      },
    },
  ];

  if (agent === 'Tech Lead') {
    panelTools.push(
      {
        name: 'mark_tech_lead_satisfied',
        description: 'Mark the Tech Lead round satisfied after deterministic AST verification confirms O(n log n) or better.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            final_complexity: { type: Type.STRING, description: 'Big-O complexity, e.g. O(n).' },
            optimization_notes: { type: Type.STRING, description: 'Short summary of their solution.' },
          },
          required: ['final_complexity', 'optimization_notes'],
        },
      },
      {
        name: 'hard_fail_candidate',
        description: 'Fail the candidate immediately if they refuse to code or fail after 3 hints.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            reason: { type: Type.STRING, description: 'Reason for technical hard-fail.' },
          },
          required: ['reason'],
        },
      }
    );
  } else if (agent === 'Architect') {
    panelTools.push({
      name: 'mark_architect_satisfied',
      description: 'Mark the System Architect round satisfied once SPOFs and DB scaling are addressed.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          scaling_strategy: { type: Type.STRING, description: 'Summary of proposed scaling architecture.' },
          spof_addressed: { type: Type.BOOLEAN, description: 'True only if single points of failure were addressed.' },
        },
        required: ['scaling_strategy', 'spof_addressed'],
      },
    });
  } else if (agent === 'HR') {
    panelTools.push({
      name: 'mark_hr_satisfied',
      description: 'Mark the HR round satisfied once a STAR behavioral answer is given with composed demeanor.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          star_method_used: { type: Type.BOOLEAN, description: 'True if STAR format was demonstrated.' },
          resilience_noted: { type: Type.STRING, description: 'Summary of composure and leadership.' },
        },
        required: ['star_method_used', 'resilience_noted'],
      },
    });
  }

  return panelTools;
}
