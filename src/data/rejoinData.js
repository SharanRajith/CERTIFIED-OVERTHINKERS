/**
 * rejoinData.js — RE:JOIN AI · Dunder Mifflinverse
 *
 * Jim Halpert's catch-up data for the RE:JOIN Zone.
 * Slices meetingData.js to only the events and tasks missed after disconnection.
 * Replace AI_KB answers with LLM-generated content in production.
 */

import { MEETING, PARTICIPANT_MAP } from "./meetingData.js";

/* ─── Scenario metadata ───────────────────────────────── */
export const JIM_SCENARIO = {
  participantId:   "jim",
  disconnectedAt:  "10:48 AM",
  disconnectedMin: 48,
  reason:          "Internet outage — Lackawanna County ISP failure",
};

/** Events Jim missed (relativeMin >= disconnectedMin) */
export const MISSED_EVENTS = MEETING.timeline.filter(
  (e) => e.relativeMin >= JIM_SCENARIO.disconnectedMin
);

/** Tasks assigned to Jim */
export const JIM_TASKS = MEETING.tasks.filter((t) => t.owner === "jim");

/** Jim's participant record */
export const JIM = PARTICIPANT_MAP["jim"];

/* ─── Missed-period summary ───────────────────────────── */
export const MISSED_SUMMARY = {
  brief:
    "After you disconnected at 10:48 AM, Stanley flagged a Staples threat, the team approved 'The Dunder Deal' — your bundled discount idea — unanimously, and planned year-end client outreach. You were assigned two follow-up tasks.",
  detailed:
    "Following your disconnection, Stanley flagged that Staples is offering 15% bulk discounts on the Lackawanna County government contract ($340K annual). Dwight produced a competitive analysis. Your proposal to bundle paper and toner at a 10% loyalty discount passed unanimously as 'The Dunder Deal' — effective January 1, 2027. The meeting wrapped with Pam's suggestion for personalized holiday cards; you were assigned to coordinate outreach calls to the top 20 clients. Michael declared it the best meeting in Dunder Mifflin history. Stanley had already left three minutes prior.",
  keyPoints: [
    "Staples is undercutting on the Lackawanna County government contract — $340K at risk",
    "'The Dunder Deal' passed unanimously: your bundle idea is now official company policy",
    "Terms: 10% off combined paper + toner orders over $1,000/month, effective Jan 1, 2027",
    "You're assigned: update pricing sheet by Dec 24 and coordinate holiday cards by Dec 21",
  ],
};

/* ─── Ask-AI knowledge base ───────────────────────────── */
const AI_KB = [
  {
    id: "ai-miss",
    triggers: [
      "what did i miss", "what happened", "catch me up", "summary", "overview",
      "missed", "while i was gone", "during my absence",
    ],
    answer:
      "After you disconnected at 10:48 AM, three main things happened:\n\n1. Stanley flagged that Staples is undercutting on the Lackawanna County government contract ($340K/year). Your bundled discount idea was discussed.\n\n2. 'The Dunder Deal' was approved unanimously — a 10% loyalty bundle on paper+toner orders over $1K/month, effective Jan 1, 2027. This was your proposal!\n\n3. Pam suggested personalized holiday cards with handwritten notes. You were assigned to coordinate year-end outreach calls.\n\nThe meeting ended at 11:15 AM.",
  },
  {
    id: "ai-decisions",
    triggers: [
      "what decisions", "decisions made", "decided", "approved", "voted",
      "outcome", "decision", "passed",
    ],
    answer:
      "One key decision was made after you disconnected:\n\n⚡ 'The Dunder Deal' — Approved (10:58 AM)\nYour bundled discount idea passed unanimously (5–0). The official name, 'The Dunder Deal', was Michael's choice. Dwight abstained from the vote to file a formal objection — he wanted it called 'The Schrute Guarantee'.\n\n◈ 10% off combined paper + toner orders over $1,000/month\n◈ Effective: January 1, 2027\n◈ Pam will design the marketing materials",
  },
  {
    id: "ai-assigned",
    triggers: [
      "assigned to me", "my tasks", "what do i need to do", "my action items",
      "task", "responsible", "my job", "action items",
    ],
    answer:
      "You have two tasks from this meeting:\n\n✓ Update Official Pricing Sheet — due Dec 24\nAdd The Dunder Deal terms to the pricing documentation. Distribute to all sales reps before January 1st. Priority: Medium.\n\n✓ Coordinate Holiday Cards & Check-in Calls — due Dec 21\nWork with account reps on handwritten notes for top-20 clients. Schedule year-end check-in calls for the week of December 21st. Priority: Low.\n\n⚠ The Dec 21st deadline is sooner — prioritize holiday cards first.",
  },
  {
    id: "ai-next",
    triggers: [
      "what should i do next", "next steps", "action", "priority",
      "first", "start", "where do i begin",
    ],
    answer:
      "Recommended order of action:\n\n1. ⚡ TODAY — Read the full Dunder Deal terms in the Decisions tab so you can explain them to clients.\n\n2. 📅 By Dec 19 — Wait for Dwight's top-20 client list (his deadline).\n\n3. 🎄 By Dec 21 — Coordinate holiday cards and schedule check-in calls for the top 20 clients.\n\n4. 📄 By Dec 24 — Update the official pricing sheet with the Dunder Deal terms and distribute to all reps before Jan 1.\n\n5. 🍕 Dec 22 — Attend the client appreciation lunch at Alfredo's (not Pizza by Alfredo).",
  },
  {
    id: "ai-explain",
    triggers: [
      "explain", "simple", "plain english", "layman", "summarize",
      "break it down", "what does it mean", "simpler", "plain terms",
    ],
    answer:
      "Here's what happened in plain English:\n\nThe team found out Staples is offering big discounts to poach a major client. Your idea to bundle paper + toner at a 10% discount passed — now it's official policy called 'The Dunder Deal'. The team also decided to send personal holiday cards and make check-in calls to the top 20 clients.\n\nYour original bundle idea is now company policy. That's a win.\n\nThe meeting ended with Stanley having already left before it was officially over.",
  },
];

/**
 * Process a question asked in the RE:JOIN Ask-AI chat.
 * @param {string} query
 * @returns {{ answer: string }}
 */
export function askAI(query) {
  if (!query.trim()) return { answer: "" };

  const q = query.toLowerCase();
  let best = null;
  let bestScore = 0;

  for (const item of AI_KB) {
    const score = item.triggers.reduce((acc, kw) => {
      const kwLower = kw.toLowerCase();
      return (
        acc +
        (q.includes(kwLower)
          ? kwLower.length > 8 ? 4 : kwLower.length > 5 ? 3 : kwLower.length > 3 ? 2 : 1
          : 0)
      );
    }, 0);
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }

  if (bestScore === 0) {
    return {
      answer:
        "I can answer questions about what you missed. Try: 'What did I miss?', 'What decisions were made?', 'What was assigned to me?', 'What should I do next?', or 'Explain the discussion in simple terms.'",
    };
  }

  return { answer: best.answer };
}

export const MISSED_TOPICS = [
  {
    id: 'topic-1',
    title: 'Lackawanna County Competitive Threat',
    timeRange: '10:48 AM – 10:55 AM',
    lead: 'stanley',
    tag: 'Pricing Risk',
    takeaway:
      'Staples is offering a 15% bulk discount targeting the $340K Lackawanna County government account.',
  },
  {
    id: 'topic-2',
    title: "'The Dunder Deal' Loyalty Bundle",
    timeRange: '10:55 AM – 11:04 AM',
    lead: 'jim',
    tag: 'Approved Policy',
    takeaway:
      'Unanimous 5–0 approval for a 10% loyalty discount on combined paper + toner orders over $1,000/month starting Jan 1, 2027.',
  },
  {
    id: 'topic-3',
    title: 'Year-End Top-20 Client Outreach',
    timeRange: '11:05 AM – 11:15 AM',
    lead: 'pam',
    tag: 'Action Plan',
    takeaway:
      'Personalized Dunder Mifflin holiday cards with handwritten rep notes and check-in calls coordinated by Jim before Dec 21.',
  },
];

export const MISSED_TRANSCRIPT = [
  {
    id: 'tr-1',
    time: '10:48 AM',
    speakerId: 'stanley',
    speaker: 'Stanley Hudson',
    line: 'Before everyone celebrates, Staples just offered 15% off bulk paper on Lackawanna County. That is a $340K annual contract.',
  },
  {
    id: 'tr-2',
    time: '10:51 AM',
    speakerId: 'dwight',
    speaker: 'Dwight Schrute',
    line: 'I anticipated this. Here is a seven-page competitive breakdown. We must NOT enter a suicidal paper price war.',
  },
  {
    id: 'tr-3',
    time: '10:55 AM',
    speakerId: 'jim',
    speaker: 'Jim Halpert',
    line: 'Wait—Staples does not carry our custom bond grades with toner priority. If we bundle paper and toner at 10% off over $1K/month, they cannot match it.',
  },
  {
    id: 'tr-4',
    time: '10:58 AM',
    speakerId: 'michael',
    speaker: 'Michael Scott',
    line: "Genius! We will call it 'The Dunder Deal.' All in favor? Passed 5–0. Pam, make a flyer that screams synergy.",
  },
  {
    id: 'tr-5',
    time: '11:06 AM',
    speakerId: 'pam',
    speaker: 'Pam Beesly',
    line: 'We should also send handwritten holiday cards and check-in calls to our top 20 clients. Jim, can you coordinate the outreach schedule by Dec 21?',
  },
  {
    id: 'tr-6',
    time: '11:14 AM',
    speakerId: 'michael',
    speaker: 'Michael Scott',
    line: 'Best sales meeting in Dunder Mifflin history! Wait—did Stanley already leave?',
  },
];

export const SUGGESTED_QUESTIONS = [
  "What did I miss?",
  "What decisions were made?",
  "Was anything assigned to me?",
  "What should I do next?",
  "Explain the discussion in simple terms.",
];
