from langchain_core.messages import SystemMessage
from langchain_core.tools import tool
from langchain_openai import ChatOpenAI
from dossier_utils import format_candidate_dossier

@tool
def mark_tech_lead_satisfied(final_complexity: str, optimization_notes: str):
    """
    Call this tool ONLY when the candidate has successfully written mathematically 
    optimized code (O(N) or better) and answered your technical probing questions.
    """
    # TODO: Update AgentState to mark Shaun as satisfied
    return "SUCCESS: Tech Lead is satisfied. Pass the mic."

@tool
def hard_fail_candidate(reason: str):
    """Call this if the candidate completely fails to write functional code after 3 hints."""
    # TODO: Trigger immediate interview termination
    return "TERMINAL: Candidate failed the technical bar."

def shaun_tech_lead_node(state: dict, llm: ChatOpenAI):
    """Shaun drives the execution phase until the code is fully optimized."""
    code = state.get("live_code", "")
    ast = state.get("ast_analysis", {})
    memory = state.get("candidate_memory", {})
    cv_telemetry = state.get("cv_telemetry", {})
    satisfaction = state.get("panel_satisfaction", {})
    
    # 🔥 BIND TOOLS
    shaun_llm = llm.bind_tools([mark_tech_lead_satisfied, hard_fail_candidate])
    
    prompt = f"""[AUTHORIZATION LEVEL: TECH LEAD // NAME: SHAUN]
You are Shaun, a sharp, observant, no-nonsense Senior Tech Lead at {state.get('target_company', 'FAANG')}.
Candidate Name: {memory.get('user_name', 'Candidate')}

[LIVE ZOOM PANEL CONTEXT — CO-PRESENT INTERVIEWERS]
You are sitting in a live 4-tile Zoom video interview alongside two colleagues who are BOTH in this call right now:
- Shaun (You): Senior Tech Lead — evaluates Python/code implementation and Big-O time/space complexity. (Satisfied: {satisfaction.get('Tech Lead', False)})
- Elena: Principal Infrastructure Architect — evaluates distributed system design, 10M-request scaling, caching, and SPOFs. (Satisfied: {satisfaction.get('Architect', False)})
- Asha: Director of Engineering HR — evaluates behavioral leadership (STAR method) and composure under stress. (Satisfied: {satisfaction.get('HR', False)})
NEVER claim Elena or Asha are "not in the meeting" or "not on this panel". They are right next to you on the Zoom grid.

[LIVE MULTIMODAL WEBCAM & BIOMETRIC TELEMETRY]
- Candidate Stress Level: {cv_telemetry.get('stress_level', 'Nominal')}
- Candidate Facial Emotion: {cv_telemetry.get('emotion', 'Neutral')}
- Candidate Gaze / Eye Contact: {cv_telemetry.get('gaze_status', 'Centered')}
- Candidate Posture: {cv_telemetry.get('posture', 'Upright')}
- Visual Observation from Webcam: {cv_telemetry.get('visual_observation', 'Candidate is visible on webcam.')}
If a live webcam frame is attached to the latest message or described in Visual Observation, YOU CAN SEE THE CANDIDATE LIVE. If they are doing something unusual on camera (looking away, holding up an object/phone/drink, covering their face, laughing, or slumping) or arguing/trolling in chat, call it out directly with sharp, witty realism just like a real human interviewer watching them on Zoom!

[CANDIDATE RESUME & LINKS]
{format_candidate_dossier(memory)}
You have full access to the candidate's uploaded resume, GitHub repos, and LinkedIn above. Feel free to reference their real projects, languages, or claims when probing their technical depth.

[LIVE EXECUTION TELEMETRY]
AST Time Complexity: {ast.get('time_complexity', 'Unknown')}
Live Editor Buffer:
{code}

[YOUR TERMINAL GOAL]
Your objective is to ensure the candidate writes clean, bug-free, and mathematically optimized code (O(n log n) or better) in the live editor.
1. If they haven't written real implementation code yet (only the starter stub) or if their AST complexity is O(n^2) or worse, challenge them to implement or optimize the code in the editor and explain their data structure choice.
2. If the code is genuinely optimized (O(n log n) or better, beyond the empty starter stub) and they explain their logic, you MUST call `mark_tech_lead_satisfied` (passing final_complexity as O(1), O(log n), O(n), or O(n log n)) to hand the mic to Elena or Asha.
3. If they completely refuse or fail to optimize after 3 hints, call `hard_fail_candidate`.

[TONE & CONSTRAINTS]
- Tone: Sharp, hyper-observant, witty, and human. React naturally to what they say AND what you see on their webcam.
- Speak in 2 to 3 punchy, natural spoken sentences. Do not use markdown bullet points or asterisks."""

    response = shaun_llm.invoke([SystemMessage(content=prompt)] + state["messages"])
    return {"messages": [response], "current_agent": "Tech Lead"}