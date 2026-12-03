/**
 * All on-screen copy in one place. Edit here to re-word the ad.
 * Timings for each scene live in OnyxPromo.tsx (SCENES).
 */
export const COPY = {
  hook1: "As a FAANG aspirant,",
  hook2a: "you don't want to waste months",
  hook2b: "guessing what to study.",

  promptTitle: "Where do you want to land?",
  promptSub: "Tell Onyx your goal. Sam maps the route.",
  promptTyped: "Google SDE-2 in 6 months. Strong in Python, weak in graphs.",
  thinking: "Mapping your skills, gaps and timeline",

  analyzing: "Analyzing your profile",
  checklist: [
    "Parsing GitHub: 38 repos, 1,204 commits, mostly Python",
    "Resume parsed: 2 internships, 3 shipped projects",
    "Strongest signal: arrays, hashing and clean code style",
    "Gap detected: graphs and dynamic programming",
    "Diagnostic Gauntlet score: 61 / 100",
    "Target bar for Google SDE-2: 85 / 100",
    "Mapping 5 phases across 24 weeks",
    "Building 15 nodes: theory, assignment, verifier",
    "Flagging interview risk: system design, composure",
    "Calibrating your panel: Tech Lead, Architect, HR",
    "Parsing GitHub: 38 repos, 1,204 commits, mostly Python",
    "Resume parsed: 2 internships, 3 shipped projects",
  ],

  quoteLabel: "Diva is reviewing your code",
  quote: "\u201CClean two-pointer fix. Now prove it runs in O(n) and I\u2019ll unlock your next node.\u201D",

  comparing: ["Weighing", "your", "code,", "complexity,", "composure", "and", "clarity"],
  comparingKeys: ["code", "complexity", "composure", "clarity"],

  resultHandle: "@Sam",
  result1: "your roadmap is ready.",
  result2: "5 phases, 15 nodes, built around your gaps.",
  result3: "You can start today.",
  result4: "I've also briefed your interview panel.",

  tagline1: "Get FAANG-ready.",
  tagline2: "Every round.",
  tagline3a: "For",
  tagline3b: "every",
  tagline3c: "company on your list.",

  cta: "Start your orbit",
  url: "onyx.veltrex.co.in",
  endPill: "Zero to FAANG",
};

export const PANEL = [
  { name: "Jacob", role: "System Architect", initials: "J", grad: ["#60a5fa", "#2563eb"], stats: [["10M", "Users to scale"], ["Deep", "Trade-offs"], ["CAP", "Focus"], ["Today", "Available"]] },
  { name: "Shaun", role: "Tech Lead", initials: "S", grad: ["#a78bfa", "#7c3aed"], featured: true, stats: [["O(n log n)", "Your bar"], ["Live", "Code review"], ["96%", "Rigor"], ["Today", "Available"]] },
  { name: "Asha", role: "HR & Composure", initials: "A", grad: ["#f9a8d4", "#db2777"], stats: [["STAR", "Answers"], ["Live", "Biometrics"], ["Calm", "Target"], ["Today", "Available"]] },
] as const;

export const COMPANIES = [
  { label: "Google", doodle: "\u{1F50D}" },
  { label: "Amazon", doodle: "\u{1F4E6}" },
  { label: "Meta", doodle: "\u267E\uFE0F" },
  { label: "Apple", doodle: "\u{1F34E}" },
  { label: "Netflix", doodle: "\u{1F3AC}" },
  { label: "Microsoft", doodle: "\u{1FA9F}" },
];

