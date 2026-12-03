import operator
import re
from typing import Annotated, Sequence, TypedDict, Dict, Any, Optional

from langchain_core.messages import BaseMessage
from langgraph.graph import StateGraph, END
from llm import get_llm
from complexity import is_quadratic_or_worse

# Canonical panel member keys. Persona nodes MUST return exactly these as current_agent.
PANEL_MEMBERS = ("Tech Lead", "Architect", "HR")

# Import the isolated persona brains
from personas.shaun_tech_lead import shaun_tech_lead_node
from personas.jacob_architect import jacob_architect_node
from personas.asha_hr import asha_hr_node

# Live voiced panel -> FAST tier (Gemini Flash, low thinking) for snappy turns.
llm = get_llm("fast", temperature=0.7)


# 1. THE HIVE MIND STATE
class AgentState(TypedDict):
    messages: Annotated[Sequence[BaseMessage], operator.add]
    target_role: str
    target_company: str
    diagnostic_score: int
    live_code: str
    cv_telemetry: Dict[str, Any]
    ast_analysis: Dict[str, Any]
    candidate_memory: Dict[str, Any]  # Injected from Sam's Database
    current_agent: str
    module_context: Optional[str]
    latest_utterance: Optional[str]
    
    # 🔥 NEW: The Consensus Protocol Array
    # Tracks which interviewers have met their Goal State and tapped out.
    panel_satisfaction: Dict[str, bool]


_NAME_PATTERNS = {
    "HR": r"\b(asha|ahsa|aasha)\b",
    "Tech Lead": r"\b(shaun|shawn|sean|shon)\b",
    "Architect": r"\b(elena|elina|jacob|jakob|jake)\b",
}
_ROLE_PATTERNS = {
    "HR": r"\b(hr|recruiter|human resources|behavioral|behavioural)\b",
    "Tech Lead": r"\b(tech lead|coding|code review)\b",
    "Architect": r"\b(architect|system design|scaling|infrastructure)\b",
}


def _earliest_match(t: str, patterns: Dict[str, str]) -> Optional[str]:
    best, best_pos = None, len(t) + 1
    for agent, pat in patterns.items():
        m = re.search(pat, t)
        if m and m.start() < best_pos:
            best, best_pos = agent, m.start()
    return best


def _detect_addressed_interviewer(text: str) -> Optional[str]:
    """Detect if the candidate explicitly called on Shaun (Tech Lead), Jacob (Architect), or Asha (HR).
    A spoken name beats a role keyword; among names, the first one mentioned is the addressee
    (e.g. "hi jacob, is asha here?" -> Jacob)."""
    t = (text or "").lower()
    if not t:
        return None
    return _earliest_match(t, _NAME_PATTERNS) or _earliest_match(t, _ROLE_PATTERNS)


# 2. THE DYNAMIC SUPERVISOR ROUTER
def swarm_router(state: AgentState) -> str:
    """Analyzes candidate speech, live visual/biometric telemetry, AST code complexity,
    and satisfaction flags to decide exactly which of the 3 co-present interviewers gets the mic."""
    
    # Default state if not yet initialized in the payload; missing keys count as unsatisfied.
    raw = state.get("panel_satisfaction") or {}
    satisfaction = {k: bool(raw.get(k, False)) for k in PANEL_MEMBERS}
    
    # 🔥 THE KILL SCREEN: If all interviewers are satisfied, terminate the boss fight.
    if all(satisfaction.values()):
        return END

    latest_text = str(state.get("latest_utterance") or "")
    if not latest_text and state.get("messages"):
        last_msg = state["messages"][-1]
        content = getattr(last_msg, "content", "")
        if isinstance(content, str):
            latest_text = content
        elif isinstance(content, list):
            latest_text = " ".join(
                b.get("text", "") for b in content if isinstance(b, dict) and b.get("type") == "text"
            )

    # PRIORITY 0: Explicit UI / tile click handoff
    explicit_agent = state.get("current_agent")
    if explicit_agent in PANEL_MEMBERS:
        return explicit_agent

    # PRIORITY 1: Direct Address / Candidate Handoff Request
    # All 3 interviewers (Shaun, Jacob, Asha) are in the Zoom call simultaneously.
    # If the candidate directly addresses one of them ("hi asha", "lets do hr first", "hi shaun"),
    # route the microphone directly to that interviewer!
    addressed = _detect_addressed_interviewer(latest_text)
    if addressed in PANEL_MEMBERS:
        return addressed

    stress_level = str(state.get("cv_telemetry", {}).get("stress_level", "Nominal") or "Nominal")
    live_code = (state.get("live_code") or "").strip()
    complexity = state.get("ast_analysis", {}).get("time_complexity", "Unknown")
    is_hr_flag = state.get("current_agent") == "HR"

    # Check if the candidate has actually written real code beyond the starter template
    is_default_stub = (
        not live_code
        or ("# Write optimized implementation here" in live_code and len(live_code.splitlines()) <= 12)
    )

    # CASE 1: HR Intercept
    # If HR is not satisfied yet, and either the UI forces it or critical panic is detected.
    if not satisfaction.get("HR", False) and (is_hr_flag or "Critical" in stress_level):
        return "HR"
    
    # CASE 2: The Code Executioner (Shaun — Tech Lead)
    # Shaun leads the technical coding evaluation first until satisfied (or whenever code is unoptimized/stub).
    if not satisfaction.get("Tech Lead", False) and (is_default_stub or is_quadratic_or_worse(complexity) or "compiled my code" in latest_text.lower()):
        return "Tech Lead"
    
    # CASE 3: The Scaler (Jacob — System Architect)
    # If Jacob is not satisfied yet, probe system design & scaling.
    if not satisfaction.get("Architect", False):
        return "Architect"
        
    # Fallback: Find the first agent who isn't satisfied
    for agent, is_satisfied in satisfaction.items():
        if not is_satisfied:
            return agent
            
    return END


# 3. WEAVE THE GRAPH
workflow = StateGraph(AgentState)

# Add the nodes (We use lambda to pass our centralized LLM instance into your persona files)
workflow.add_node("Tech Lead", lambda state: shaun_tech_lead_node(state, llm))
workflow.add_node("Architect", lambda state: jacob_architect_node(state, llm))
workflow.add_node("HR", lambda state: asha_hr_node(state, llm))

# Set the conditional entry point to our router
workflow.set_conditional_entry_point(
    swarm_router,
    {
        "Tech Lead": "Tech Lead",
        "Architect": "Architect",
        "HR": "HR",
        END: END  # Allow the router to end the graph natively
    }
)

# Terminate after one response so FastAPI can stream the audio back to the UI
workflow.add_edge("Tech Lead", END)
workflow.add_edge("Architect", END)
workflow.add_edge("HR", END)

# Compile the engine
swarm_app = workflow.compile()