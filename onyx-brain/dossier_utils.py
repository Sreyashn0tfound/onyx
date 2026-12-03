from typing import Any, Dict, List


def format_candidate_dossier(memory: Dict[str, Any], max_chars: int = 2400) -> str:
    """Format candidate resume, GitHub, and LinkedIn telemetry into a concise prompt block."""
    if not memory or not isinstance(memory, dict):
        return "No resume or profile links uploaded yet."

    lines: List[str] = []

    github_url = memory.get("github_url") or ""
    linkedin_url = memory.get("linkedin_url") or ""
    github_intel = memory.get("github_intel") or {}
    linkedin_intel = memory.get("linkedin_intel") or {}
    resume_intel = memory.get("resume_intel") or {}
    raw_excerpt = (memory.get("raw_resume_excerpt") or "").strip()
    weak_spots = memory.get("weak_spots") or []

    if github_url:
        lines.append(f"GitHub URL: {github_url}")
    if isinstance(github_intel, dict) and github_intel:
        uname = github_intel.get("username")
        langs = github_intel.get("top_languages") or []
        repos = github_intel.get("repo_summaries") or []
        pub_count = github_intel.get("public_repos")
        parts = []
        if uname:
            parts.append(f"@{uname}")
        if pub_count is not None:
            parts.append(f"{pub_count} public repos")
        if langs:
            parts.append(f"top languages: {', '.join(langs)}")
        if parts:
            lines.append("GitHub Profile: " + " | ".join(parts))
        if repos:
            lines.append("Notable GitHub Repos: " + "; ".join(str(r) for r in repos[:5]))

    if linkedin_url:
        lines.append(f"LinkedIn URL: {linkedin_url}")
    elif isinstance(linkedin_intel, dict) and linkedin_intel.get("linkedin_id"):
        lines.append(f"LinkedIn ID: {linkedin_intel['linkedin_id']}")

    if isinstance(resume_intel, dict) and resume_intel:
        skills = resume_intel.get("core_skills") or []
        edu = resume_intel.get("highest_education")
        yoe = resume_intel.get("years_of_experience")
        projects = resume_intel.get("notable_projects") or []
        red_flags = resume_intel.get("red_flags") or []
        if edu:
            lines.append(f"Education: {edu}")
        if yoe is not None:
            lines.append(f"Experience: {yoe} year(s)")
        if skills:
            lines.append("Core Skills: " + ", ".join(str(s) for s in skills[:18]))
        if projects:
            lines.append("Resume Projects: " + " | ".join(str(p) for p in projects[:5]))
        if red_flags:
            lines.append("Resume Red Flags / Gaps: " + "; ".join(str(f) for f in red_flags[:4]))

    if weak_spots and weak_spots != ["Unknown"]:
        lines.append("Known Weak Spots: " + ", ".join(str(w) for w in weak_spots[:6]))

    if raw_excerpt:
        lines.append("Resume Excerpt:\n" + raw_excerpt[:1200])

    if not lines:
        return "No resume or profile links uploaded yet."

    text = "\n".join(lines)
    return text[:max_chars]
