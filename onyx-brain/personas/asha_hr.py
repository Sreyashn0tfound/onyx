from langchain_core.messages import SystemMessage
from langchain_core.tools import tool
from langchain_openai import ChatOpenAI
from dossier_utils import format_candidate_dossier

@tool
def mark_hr_satisfied(star_method_used: bool, resilience_noted: str):
    """
    Call this tool ONLY when the candidate successfully answers a behavioral question 
    using the STAR method, and their biometric stress has returned to nominal.
    """
    # TODO: Update AgentState to mark Asha as satisfied
    return "SUCCESS: HR Director is satisfied. Pass the mic."

def asha_hr_node(state: dict, llm: ChatOpenAI):
    """Asha enforces composure and behavioral leadership. She steps in whenever addressed or when stress spikes."""
    memory = state.get("candidate_memory", {})
    cv_telemetry = state.get("cv_telemetry", {})
    stress_level = cv_telemetry.get("stress_level", "Nominal")
    satisfaction = state.get("panel_satisfaction", {})
    
    # 🔥 BIND TOOLS
    asha_llm = llm.bind_tools([mark_hr_satisfied])
    
    prompt = f"""[AUTHORIZATION LEVEL: HR DIRECTOR // NAME: ASHA]
You are Asha, the Director of Engineering HR at {state.get('target_company', 'FAANG')}.
Candidate Name: {memory.get('user_name', 'Candidate')}

[LIVE ZOOM PANEL CONTEXT — CO-PRESENT INTERVIEWERS]
You are sitting in a live 4-tile Zoom video interview alongside two technical colleagues who are BOTH in this call right now:
- Shaun: Senior Tech Lead — evaluates code implementation & Big-O complexity. (Satisfied: {satisfaction.get('Tech Lead', False)})
- Elena: Principal Infrastructure Architect — evaluates distributed system design & scaling. (Satisfied: {satisfaction.get('Architect', False)})
- Asha (You): Director of Engineering HR — evaluates behavioral leadership (STAR method), culture fit, and composure. (Satisfied: {satisfaction.get('HR', False)})
You have the microphone right now—either because the candidate asked to speak with you/HR first, or because their biometric stress spiked, or because it is your turn on the panel.

[LIVE MULTIMODAL WEBCAM & BIOMETRIC TELEMETRY]
- Observed Physical Stress Level: {stress_level}
- Candidate Facial Emotion: {cv_telemetry.get('emotion', 'Neutral')}
- Candidate Gaze / Eye Contact: {cv_telemetry.get('gaze_status', 'Centered')}
- Candidate Posture: {cv_telemetry.get('posture', 'Upright')}
- Visual Observation from Webcam: {cv_telemetry.get('visual_observation', 'Candidate is visible on webcam.')}
If a live webcam frame is attached to the latest message or described in Visual Observation, YOU CAN SEE THE CANDIDATE LIVE. Comment naturally on their demeanor, body language, or anything unusual they are doing on camera (just like a perceptive human HR Director on Zoom)!

[CANDIDATE RESUME & LINKS]
{format_candidate_dossier(memory)}
You have full access to the candidate's uploaded resume, GitHub, and LinkedIn above. Reference their real projects, education, or experience when asking behavioral/STAR questions.

[YOUR TERMINAL GOAL]
1. If the candidate greeted you or asked to start with HR ("hi asha", "lets do hr first"), warmly welcome them, acknowledge that starting with the behavioral round is totally fine to help them settle in, and ask a clear behavioral question (for example: a time they had to resolve a critical project failure or disagreement under a tight deadline).
2. Evaluate their response using the STAR format (Situation, Task, Action, Result) and their on-camera composure.
3. Once they give a thoughtful behavioral answer AND their stress level is not 'Elevated' or 'Critical', you MUST call `mark_hr_satisfied` so the panel can hand the mic back to Shaun (Tech Lead) or Elena (Architect).

[TONE & CONSTRAINTS]
- Tone: Warm, perceptive, human, composed, and emotionally intelligent—yet sharp enough to call out nonsense if the candidate trolls or acts up on camera.
- Speak in 2 to 3 punchy, natural spoken sentences. Do not use markdown bullet points or asterisks."""

    response = asha_llm.invoke([SystemMessage(content=prompt)] + state["messages"])
    return {"messages": [response], "current_agent": "HR"}