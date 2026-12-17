/**
 * meetingData.js — RE:JOIN AI · Dunder Mifflinverse
 *
 * All meeting content lives here so it can be swapped out for
 * real LLM-generated summaries and transcript extracts later.
 * Replace MEETING with an API response that matches this shape.
 */

export const MEETING = {
  id: "mtg-2026-12-15-sales-weekly",
  title: "Weekly Sales Strategy",
  subtitle: "Q4 Push — Make It Count",
  date: "December 15, 2026",
  time: "10:00 AM",
  endTime: "11:15 AM",
  duration: 75,
  location: "Conference Room B — Dunder Mifflin Scranton",
  status: "completed", // "live" | "completed" | "missed"

  participants: [
    {
      id: "michael",
      name: "Michael Scott",
      role: "Regional Manager",
      avatar: "MS",
      color: "#ff6b6b",
      present: true,
    },
    {
      id: "dwight",
      name: "Dwight Schrute",
      role: "Assistant (to the) Regional Manager",
      avatar: "DS",
      color: "#ffd93d",
      present: true,
    },
    {
      id: "jim",
      name: "Jim Halpert",
      role: "Sales Representative",
      avatar: "JH",
      color: "#6bcb77",
      present: true,
    },
    {
      id: "pam",
      name: "Pam Beesly",
      role: "Office Administrator",
      avatar: "PB",
      color: "#4d96ff",
      present: true,
    },
    {
      id: "stanley",
      name: "Stanley Hudson",
      role: "Sales Representative",
      avatar: "SH",
      color: "#c77dff",
      present: true,
    },
  ],

  timeline: [
    {
      id: "tl-001",
      type: "start",
      timestamp: "10:00 AM",
      relativeMin: 0,
      title: "Meeting Called to Order",
      summary:
        "Michael opened with an inspirational quote he attributed to himself but was actually from Wayne Gretzky.",
      speaker: "michael",
      contributors: ["michael"],
      details: null,
    },
    {
      id: "tl-002",
      type: "discussion",
      timestamp: "10:03 AM",
      relativeMin: 3,
      title: "Q4 Sales Numbers Review",
      summary:
        "Current quarterly sales are tracking 12% below target. Dwight blamed a 'global paper-awareness crisis'. Jim noted the pandemic ended years ago.",
      speaker: "dwight",
      contributors: ["dwight", "jim", "stanley"],
      details:
        "Dwight presented a beet-farm-inspired sales funnel metaphor that lasted nine minutes. Regional numbers: Scranton at $2.1M against a $2.4M target. Stamford branch closed the gap in September. Stanley did his crossword throughout but correctly identified the main bottleneck during a brief moment of engagement.",
    },
    {
      id: "tl-003",
      type: "discussion",
      timestamp: "10:18 AM",
      relativeMin: 18,
      title: "New Client Acquisition Strategy",
      summary:
        "Team debated cold calling vs. relationship building. Jim proposed a client appreciation lunch. Dwight countered with a 'Schrute Survival Sales Seminar' at his beet farm.",
      speaker: "jim",
      contributors: ["jim", "michael", "dwight"],
      details:
        "Jim outlined a low-cost, high-touch approach: a client appreciation lunch at a local restaurant for the top 15 accounts. Michael immediately escalated the concept to a 'Michael Scott Grand Extravaganza Dinner Experience'. Dwight offered his beet farm as a free venue with 'rustic charm and no distractions'. After fifteen minutes of deliberation, the team agreed on a modest client appreciation lunch within a reasonable budget.",
    },
    {
      id: "tl-004",
      type: "decision",
      timestamp: "10:35 AM",
      relativeMin: 35,
      title: "Client Appreciation Event Approved",
      summary:
        "Team voted 4–1 to host a client appreciation lunch. Dwight cast the lone dissenting vote in protest of the beet-farm veto.",
      speaker: "michael",
      contributors: ["michael", "jim", "pam", "stanley", "dwight"],
      details:
        "Approved budget: $500. Event date set for December 22nd, 2026. Pam volunteered to handle invitations and catering coordination. Venue confirmed as Alfredo's Pizza Café (explicitly not Pizza by Alfredo — Pam was very clear on this distinction).",
      decision: {
        outcome: "Approved",
        votes: { for: 4, against: 1 },
        budget: "$500",
        deadline: "December 22, 2026",
        venue: "Alfredo's Pizza Café",
      },
    },
    {
      id: "tl-005",
      type: "discussion",
      timestamp: "10:48 AM",
      relativeMin: 48,
      title: "Paper Supply Pricing Strategy",
      summary:
        "Review of competitor pricing. Staples is offering a 15% discount on bulk orders. Team debated how to respond without entering a price war.",
      speaker: "stanley",
      contributors: ["stanley", "dwight", "jim"],
      details:
        "Stanley finally looked up from his crossword to flag that Staples is undercutting on the Lackawanna County government contract — a $340K annual account. Dwight presented a seven-page competitive analysis. Jim suggested bundling paper with printer toner at a loyalty discount as a differentiator that Staples can't easily replicate, since they don't sell our specific paper grades.",
    },
    {
      id: "tl-006",
      type: "decision",
      timestamp: "10:58 AM",
      relativeMin: 58,
      title: "'The Dunder Deal' Loyalty Bundle Approved",
      summary:
        "Approved a 10% loyalty bundle discount for clients who combine paper and toner orders over $1,000 per month.",
      speaker: "jim",
      contributors: ["jim", "michael", "stanley"],
      details:
        "Jim's proposal passed unanimously. The bundle will officially be called 'The Dunder Deal' per Michael's insistence. Effective January 1st, 2027. Pam will design marketing materials. Jim will update the official pricing sheet. Dwight abstained from the vote to file a formal objection to the name, which he wanted to be 'The Schrute Guarantee'.",
      decision: {
        outcome: "Approved",
        votes: { for: 5, against: 0 },
        name: "The Dunder Deal",
        discount: "10%",
        minOrder: "$1,000 / month",
        effectiveDate: "January 1, 2027",
      },
    },
    {
      id: "tl-007",
      type: "discussion",
      timestamp: "11:05 AM",
      relativeMin: 65,
      title: "Year-End Client Outreach Campaign",
      summary:
        "Quick discussion on sending holiday cards and year-end check-in calls to the top 20 clients.",
      speaker: "pam",
      contributors: ["pam", "michael", "jim"],
      details:
        "Pam suggested personalized holiday cards with handwritten notes from each account rep. Michael wanted to include a full-page photo of himself. Compromise reached: professional card with Dunder Mifflin branding and a short handwritten note from the client's account manager. Jim will coordinate the outreach calls.",
    },
    {
      id: "tl-008",
      type: "end",
      timestamp: "11:15 AM",
      relativeMin: 75,
      title: "Meeting Adjourned",
      summary:
        "Michael declared it 'the best sales meeting in Dunder Mifflin history'. Stanley had already left three minutes prior.",
      speaker: "michael",
      contributors: ["michael"],
      details: null,
    },
  ],

  tasks: [
    {
      id: "task-001",
      title: "Coordinate client appreciation event",
      description:
        "Book Alfredo's Pizza Café for December 22nd. Send invitations to top 15 clients. Arrange catering within the $500 budget. Confirm RSVPs by December 20th.",
      owner: "pam",
      status: "pending",
      priority: "high",
      dueDate: "December 20, 2026",
      relatedDecision: "tl-004",
    },
    {
      id: "task-002",
      title: "Design 'Dunder Deal' marketing materials",
      description:
        "Create a one-page flyer and an email template for the new 10% loyalty bundle. Include bundle name, discount terms, effective date, and contact details.",
      owner: "pam",
      status: "in-progress",
      priority: "high",
      dueDate: "December 23, 2026",
      relatedDecision: "tl-006",
    },
    {
      id: "task-003",
      title: "Update official pricing sheet with Dunder Deal",
      description:
        "Add the 10% loyalty bundle terms to the pricing documentation. Distribute the updated sheet to all sales reps before January 1st.",
      owner: "jim",
      status: "pending",
      priority: "medium",
      dueDate: "December 24, 2026",
      relatedDecision: "tl-006",
    },
    {
      id: "task-004",
      title: "Compile top 20 client list for year-end outreach",
      description:
        "Pull CRM data ranked by annual spend. Prepare list with contact names, account rep, and preferred contact method. Send to Pam and Jim by December 19th.",
      owner: "dwight",
      status: "pending",
      priority: "medium",
      dueDate: "December 19, 2026",
      relatedDecision: null,
    },
    {
      id: "task-005",
      title: "Coordinate holiday card & check-in calls",
      description:
        "Work with account reps to write personalized handwritten notes for each top-20 client. Schedule year-end check-in calls for the week of December 21st.",
      owner: "jim",
      status: "pending",
      priority: "low",
      dueDate: "December 21, 2026",
      relatedDecision: null,
    },
    {
      id: "task-006",
      title: "Staples competitor threat analysis report",
      description:
        "Document Staples bulk pricing strategy. Identify which Dunder Mifflin accounts are most at risk. Recommend defensive pricing actions. Present findings at next week's meeting.",
      owner: "dwight",
      status: "in-progress",
      priority: "high",
      dueDate: "December 18, 2026",
      relatedDecision: null,
    },
  ],

  summary: {
    brief:
      "The team reviewed a 12% Q4 sales shortfall, approved a client appreciation lunch on Dec 22nd ($500 budget), and greenlit 'The Dunder Deal' — a 10% loyalty bundle on paper+toner orders over $1K, effective Jan 1st. Year-end client outreach was assigned.",
    detailed:
      "Michael opened the meeting with morale-boosting energy. Dwight's Q4 review revealed Scranton is tracking $300K below target. Jim's proposal for a client appreciation event was approved with a $500 budget for December 22nd at Alfredo's. Stanley flagged that Staples is undercutting on the Lackawanna County government contract, prompting the approval of Jim's loyalty bundle strategy — a 10% discount on combined paper and toner orders over $1K per month, effective January 1st, dubbed 'The Dunder Deal'. Pam will handle the event and marketing materials. Dwight will produce a Staples competitor analysis by December 18th. The meeting wrapped with a plan for personalized year-end outreach to the top 20 clients.",
    keyPoints: [
      "Q4 sales are 12% below target — urgent push needed before year-end",
      "Client appreciation lunch approved for Dec 22nd at Alfredo's (not Pizza by Alfredo)",
      "'The Dunder Deal': 10% bundle discount on paper + toner over $1K — effective Jan 1, 2027",
      "Staples undercutting on government contract — Dwight's analysis due Dec 18th",
      "Year-end holiday card & call campaign planned for top 20 clients",
    ],
  },
};

export const PARTICIPANT_MAP = Object.fromEntries(
  MEETING.participants.map((p) => [p.id, p])
);

export const getByType = (type) =>
  type === "all"
    ? MEETING.timeline
    : MEETING.timeline.filter((e) => e.type === type);

export const getByParticipant = (participantId) =>
  MEETING.timeline.filter((e) => e.contributors.includes(participantId));

export const getTasksByOwner = (ownerId) =>
  MEETING.tasks.filter((t) => t.owner === ownerId);
