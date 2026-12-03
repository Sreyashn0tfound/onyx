from typing import Any, Dict, List, Optional
from ast_engine import analyze_code_complexity, feedback_for
from complexity import is_quadratic_or_worse
from execution_engine import ExecutionEngine
from scoring_engine import DeterministicScorer
from verification_engine import NeuroSymbolicVerifier

PANEL_MEMBERS = ("Tech Lead", "Architect", "HR")
TECH_LEAD_REQUIRED_COMPLEXITY = "O(n log n)"

AGENT_ALIASES = {
    "tech lead": "Tech Lead",
    "shaun": "Tech Lead",
    "architect": "Architect",
    "system architect": "Architect",
    "elena": "Architect",
    "jacob": "Architect",
    "hr": "HR",
    "asha": "HR",
    "diva": "Diva",
}


def normalize_agent_name(name: Optional[str]) -> str:
    if not name:
        return "Tech Lead"
    return AGENT_ALIASES.get(name.strip().lower(), name.strip())


def mood_label_for(value: int, agent: str) -> str:
    """Map numeric mood [-100..+100] to happy / neutral / sad / annoyed / angry."""
    if value >= 35:
        return "happy"
    if value >= -14:
        return "neutral"
    if value >= -40:
        return "sad" if agent in ("HR", "Diva") else "annoyed"
    if value >= -70:
        return "annoyed"
    return "angry"


def default_moods() -> Dict[str, Dict[str, Any]]:
    return {
        "Tech Lead": {"value": 5, "label": "neutral"},
        "Architect": {"value": 0, "label": "neutral"},
        "HR": {"value": 20, "label": "neutral"},
        "Diva": {"value": 45, "label": "happy"},
    }


def _is_stressed(stress: str) -> bool:
    return (stress or "").strip().lower() in ("elevated", "critical")


def _compute_scorecard(satisfaction: Dict[str, bool], complexity: str, stress_level: str, hard_failed: bool = False) -> Dict[str, Any]:
    satisfied_count = sum(1 for k in PANEL_MEMBERS if satisfaction.get(k))
    tests_passed = satisfied_count
    scorecard = DeterministicScorer.calculate_interview_score(
        tests_passed=tests_passed,
        total_tests=len(PANEL_MEMBERS),
        ast_complexity=complexity,
        stress_level=stress_level or "Nominal",
    )
    if hard_failed:
        scorecard["passed_threshold"] = False
    return scorecard


def execute_live_tool(
    tool_name: str,
    args: Dict[str, Any],
    *,
    agent: str,
    live_code: str = "",
    language: str = "python",
    panel_satisfaction: Optional[Dict[str, bool]] = None,
    moods: Optional[Dict[str, Dict[str, Any]]] = None,
    cv_telemetry: Optional[Dict[str, Any]] = None,
    candidate_memory: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Deterministic backend executor for Gemini Live function calls.
    LLM proposes; symbolic verifiers (AST, sandbox, biometrics) decide.
    """
    agent_key = normalize_agent_name(agent)
    satisfaction = {k: bool((panel_satisfaction or {}).get(k, False)) for k in PANEL_MEMBERS}
    mood_state = default_moods()
    if moods:
        for k, v in moods.items():
            if isinstance(v, dict) and "value" in v:
                val = max(-100, min(100, int(v["value"])))
                mood_state[k] = {"value": val, "label": mood_label_for(val, k)}

    telemetry = cv_telemetry or {}
    stress_level = str(telemetry.get("stress_level") or "Nominal")
    memory = candidate_memory or {}
    ast_result = analyze_code_complexity(live_code or "", language or "python")
    complexity = ast_result["time_complexity"]

    # 1. Handoff between co-present panel interviewers
    if tool_name == "handoff_to":
        target = normalize_agent_name(args.get("agent") or args.get("target_agent"))
        if target not in PANEL_MEMBERS:
            return {"ok": False, "error": f"Unknown panel member '{target}'. Choose Tech Lead, Architect, or HR."}
        return {
            "ok": True,
            "action": "handoff",
            "handoff_to": target,
            "reason": str(args.get("reason") or "Candidate requested handoff."),
            "panel_satisfaction": satisfaction,
            "moods": mood_state,
        }

    # 2. Tech Lead deterministic AST + NeuroSymbolicVerifier check
    if tool_name == "mark_tech_lead_satisfied":
        claimed = str(args.get("final_complexity") or "")
        verification = NeuroSymbolicVerifier.verify_agent_claim(
            agent_name="Tech Lead",
            agent_claim_passed=True,
            actual_execution_passed=None,
            agent_claim_complexity=claimed,
            actual_ast_complexity=complexity,
            required_complexity=TECH_LEAD_REQUIRED_COMPLEXITY,
        )
        # Reject if code is still the empty starter stub
        stripped = (live_code or "").strip()
        is_stub = (not stripped) or ("# Write optimized implementation here" in stripped and len(stripped.splitlines()) <= 6)
        ok = (not is_stub) and verification["verified"] and ast_result["valid_syntax"]
        if ok:
            satisfaction["Tech Lead"] = True
            is_complete = all(satisfaction.values())
            resp: Dict[str, Any] = {
                "ok": True,
                "verified": True,
                "actual_complexity": complexity,
                "panel_satisfaction": satisfaction,
                "is_complete": is_complete,
                "message": "Tech Lead goal verified and marked satisfied.",
            }
            if is_complete:
                resp["scorecard"] = _compute_scorecard(satisfaction, complexity, stress_level)
                resp["passed"] = True
            return resp
        reason = (
            "Candidate has not replaced the starter stub with a real implementation yet."
            if is_stub
            else (verification["conflicts"][0] if verification["conflicts"] else (ast_result.get("error_message") or "Code failed AST verification."))
        )
        satisfaction["Tech Lead"] = False
        return {
            "ok": False,
            "verified": False,
            "actual_complexity": complexity,
            "panel_satisfaction": satisfaction,
            "reason": reason,
            "message": f"REJECTED by deterministic verifier: {reason} Do NOT approve yet; push the candidate to fix it.",
        }

    # 3. Architect satisfaction check
    if tool_name == "mark_architect_satisfied":
        spof_ok = bool(args.get("spof_addressed", False))
        if spof_ok:
            satisfaction["Architect"] = True
            is_complete = all(satisfaction.values())
            resp = {
                "ok": True,
                "verified": True,
                "panel_satisfaction": satisfaction,
                "is_complete": is_complete,
                "message": "System Architect goal verified and marked satisfied.",
            }
            if is_complete:
                resp["scorecard"] = _compute_scorecard(satisfaction, complexity, stress_level)
                resp["passed"] = True
            return resp
        return {
            "ok": False,
            "verified": False,
            "panel_satisfaction": satisfaction,
            "reason": "Single Points of Failure (SPOF) have not been addressed yet.",
            "message": "REJECTED: Candidate has not yet addressed SPOFs and database scaling.",
        }

    # 4. HR satisfaction check
    if tool_name == "mark_hr_satisfied":
        star_ok = bool(args.get("star_method_used", True))
        if star_ok and not _is_stressed(stress_level):
            satisfaction["HR"] = True
            is_complete = all(satisfaction.values())
            resp = {
                "ok": True,
                "verified": True,
                "panel_satisfaction": satisfaction,
                "is_complete": is_complete,
                "message": "HR Director goal verified and marked satisfied.",
            }
            if is_complete:
                resp["scorecard"] = _compute_scorecard(satisfaction, complexity, stress_level)
                resp["passed"] = True
            return resp
        reason = (
            f"Candidate biometric stress is still {stress_level}."
            if _is_stressed(stress_level)
            else "Candidate has not completed a structured STAR behavioral answer."
        )
        return {
            "ok": False,
            "verified": False,
            "panel_satisfaction": satisfaction,
            "reason": reason,
            "message": f"REJECTED: {reason}",
        }

    # 5. Hard fail or early termination (e.g. severe trolling / angry mood)
    if tool_name in ("hard_fail_candidate", "end_interview"):
        hard_fail = tool_name == "hard_fail_candidate" or not all(satisfaction.values())
        scorecard = _compute_scorecard(satisfaction, complexity, stress_level, hard_failed=hard_fail)
        return {
            "ok": True,
            "action": "end_interview",
            "is_complete": True,
            "passed": (not hard_fail) and all(satisfaction.values()),
            "reason": str(args.get("reason") or "Interview concluded by panel."),
            "panel_satisfaction": satisfaction,
            "moods": mood_state,
            "scorecard": scorecard,
        }

    # 6. Mood engine update
    if tool_name == "update_mood":
        target = normalize_agent_name(args.get("agent") or agent_key)
        delta = int(args.get("delta", 0))
        delta = max(-45, min(35, delta))
        cur_val = mood_state.get(target, {"value": 0})["value"]
        new_val = max(-100, min(100, cur_val + delta))
        new_label = mood_label_for(new_val, target)
        mood_state[target] = {"value": new_val, "label": new_label}
        return {
            "ok": True,
            "agent": target,
            "mood": mood_state[target],
            "moods": mood_state,
            "should_end_interview": new_val <= -85,
            "reason": str(args.get("reason") or ""),
        }

    # 7. Resume / GitHub / Project lookup tools
    if tool_name == "get_resume_section":
        section = str(args.get("section") or "all").lower()
        resume_intel = memory.get("resume_intel") or {}
        if section in ("skills", "core_skills"):
            data = resume_intel.get("core_skills") or []
        elif section in ("projects", "notable_projects"):
            data = resume_intel.get("notable_projects") or []
        elif section in ("education", "highest_education"):
            data = resume_intel.get("highest_education") or "Not specified"
        elif section in ("red_flags", "weaknesses", "gaps"):
            data = resume_intel.get("red_flags") or memory.get("weak_spots") or []
        else:
            data = {
                "resume_intel": resume_intel,
                "raw_resume_excerpt": memory.get("raw_resume_excerpt") or "No resume text uploaded.",
                "github_url": memory.get("github_url") or "",
                "linkedin_url": memory.get("linkedin_url") or "",
            }
        return {"ok": True, "section": section, "data": data}

    if tool_name == "get_candidate_project":
        query = str(args.get("name") or "").lower()
        projects = (memory.get("resume_intel") or {}).get("notable_projects") or []
        repos = (memory.get("github_intel") or {}).get("repo_summaries") or []
        matches = [p for p in (list(projects) + list(repos)) if query and query in str(p).lower()]
        return {
            "ok": True,
            "query": query,
            "matches": matches if matches else (list(projects)[:4] + list(repos)[:4]),
        }

    if tool_name == "get_github_repos":
        return {
            "ok": True,
            "github_url": memory.get("github_url") or "",
            "github_intel": memory.get("github_intel") or {},
        }

    # 8. Live code & sandbox test execution
    if tool_name == "get_live_code":
        return {
            "ok": True,
            "language": language,
            "code": live_code,
            "ast_complexity": complexity,
            "valid_syntax": ast_result["valid_syntax"],
            "ast_feedback": feedback_for(ast_result),
            "is_quadratic_or_worse": is_quadratic_or_worse(complexity),
        }

    if tool_name == "run_tests":
        test_harness = str(args.get("test_code") or "").strip()
        code_to_run = f"{live_code}\n\n{test_harness}".strip() if test_harness else live_code
        if not code_to_run:
            return {"ok": False, "error": "No code in editor to execute."}
        result = ExecutionEngine.run_code(code_to_run, language=language or "python")
        return {
            "ok": result.get("success", False),
            "stdout": result.get("output", ""),
            "stderr": result.get("error", ""),
            "timed_out": result.get("timed_out", False),
            "ast_complexity": complexity,
        }

    # 9. Diva tutor progression tools
    if tool_name == "mark_theory_cleared":
        return {
            "ok": True,
            "action": "theory_cleared",
            "understanding_score": int(args.get("understanding_score", 85)),
            "readiness_notes": str(args.get("readiness_notes") or ""),
            "message": "Theory cleared. Coding assignment unlocked.",
        }

    if tool_name == "grade_node_assignment":
        claimed_passed = bool(args.get("passed", False))
        ok_complexity = ast_result["valid_syntax"] and not is_quadratic_or_worse(complexity)
        verified_passed = claimed_passed and ok_complexity
        return {
            "ok": True,
            "action": "grade_node_assignment",
            "passed": verified_passed,
            "actual_complexity": complexity,
            "feedback": str(args.get("feedback") or feedback_for(ast_result)),
            "message": (
                f"Assignment verified and cleared ({complexity})."
                if verified_passed
                else f"Assignment not passed yet. AST complexity: {complexity}."
            ),
        }

    return {"ok": False, "error": f"Unknown tool '{tool_name}'."}
