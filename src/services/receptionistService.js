/**
 * receptionistService.js — RE:JOIN AI · Dunder Mifflinverse
 *
 * Local structured response engine for the AI Receptionist.
 *
 * HOW TO UPGRADE TO A REAL LLM:
 *   Replace processQuery() with an async call to your API endpoint.
 *   Shape: processQuery(query, context?) → Promise<{ answer, navigateTo? }>
 *   Load API keys via import.meta.env.VITE_AI_KEY — never hardcode them here.
 */

/* ─── Office room registry ───────────────────────────────
   navigable: true  = Member 4 can wire onNavigate(roomId)
   ──────────────────────────────────────────────────────── */
export const OFFICE_ROOMS = [
  {
    id: "conference-a",
    name: "Conference Room A",
    description: "Seats 10 · Projector & HDMI · Available now",
    location: "Second floor, east wing",
    navigable: true,
  },
  {
    id: "conference-b",
    name: "Conference Room B",
    description: "Seats 6 · Whiteboard only · Booked until 2 PM",
    location: "Ground floor, right of reception",
    navigable: true,
  },
  {
    id: "break-room",
    name: "Break Room",
    description: "Microwave · Fridge · Coffee machine",
    location: "Ground floor, center",
    navigable: true,
  },
  {
    id: "michaels-office",
    name: "Michael's Office",
    description: "Glass-walled office overlooking the bullpen",
    location: "Ground floor, front corner",
    navigable: true,
  },
  {
    id: "annex",
    name: "The Annex",
    description: "Seats 20 · All-hands events · HR office here",
    location: "Back of office, past the break room",
    navigable: true,
  },
  {
    id: "bullpen",
    name: "The Bullpen",
    description: "Main open workspace — Jim, Dwight, Stanley, Kelly, Ryan",
    location: "Ground floor, main area",
    navigable: true,
  },
  {
    id: "reception",
    name: "Reception",
    description: "Front desk — Pam Beesly",
    location: "Ground floor, main entrance",
    navigable: true,
  },
];

const ROOM_MAP = Object.fromEntries(OFFICE_ROOMS.map((r) => [r.id, r]));

/* ─── Today's office data ──────────────────────────────── */
const TODAY = {
  meetings: [
    { time: "10:00 AM", title: "Weekly Sales Strategy",   room: "Conference Room B",  status: "completed" },
    { time: "2:00 PM",  title: "Performance Reviews",      room: "Michael's Office",   status: "upcoming"  },
    { time: "4:30 PM",  title: "Holiday Party Planning",   room: "Break Room",         status: "upcoming"  },
  ],
  currentMeeting: {
    title: "Weekly Sales Strategy",
    attendees: ["Michael Scott", "Dwight Schrute", "Jim Halpert", "Pam Beesly", "Stanley Hudson"],
    room: "Conference Room B",
    status: "completed",
  },
};

/* ─── Knowledge base ───────────────────────────────────── */
const KB = [
  {
    id: "kb-greet",
    keywords: ["hello", "hi", "hey", "good morning", "good afternoon", "howdy", "greetings"],
    answer:
      "Hello! Welcome to Dunder Mifflin. 👋\n\nI'm your virtual office assistant. I can help you find rooms and people, check the meeting schedule, or answer general office questions. What can I help you with today?",
  },
  {
    id: "kb-help",
    keywords: ["help", "what can you do", "options", "assist", "capabilities", "features", "menu"],
    answer:
      "Here's what I can help you with:\n\n📍 Employee locations\n📅 Today's meeting schedule\n🏢 Conference room availability\n🔁 RE:JOIN Zone guidance\n🅿️ Parking info\n🍕 Lunch spots nearby\n📦 Office supplies\n🔒 WiFi details\n🎉 Office events\n\nJust ask!",
  },
  {
    id: "kb-conference",
    keywords: [
      "conference room", "where is the conference", "conference", "meeting room",
      "book a room", "reserve a room", "room available", "find a room",
    ],
    answer:
      "Available conference rooms right now:\n\n🏢 Conference Room A — seats 10, projector & HDMI, second floor. Available now.\n\n🏢 Conference Room B — seats 6, whiteboard only, ground floor. Booked until 2 PM for performance reviews.\n\n🏢 The Annex — seats 20, back of the office past the break room. Good for large groups.",
    navigateTo: "conference-a",
  },
  {
    id: "kb-current-attendees",
    keywords: [
      "who is attending", "who is in the meeting", "current meeting attendees",
      "who attended", "attendees", "who is in", "who was at",
    ],
    answer:
      "The most recent meeting was the Weekly Sales Strategy (10:00–11:15 AM, Conference Room B — now completed).\n\nAttendees:\n👤 Michael Scott — Regional Manager\n👤 Dwight Schrute — Asst. Regional Manager\n👤 Jim Halpert — Sales Rep\n👤 Pam Beesly — Office Administrator\n👤 Stanley Hudson — Sales Rep\n\nNext meeting: Performance Reviews at 2:00 PM in Michael's Office.",
    navigateTo: "conference-b",
  },
  {
    id: "kb-meetings-today",
    keywords: [
      "what meetings", "meetings today", "meetings happening", "today schedule",
      "what is happening today", "agenda", "schedule today", "today's meetings",
    ],
    answer:
      "Today's meeting schedule:\n\n✅ 10:00 AM — Weekly Sales Strategy\n   Conference Room B · Completed\n\n🔜 2:00 PM — Performance Reviews\n   Michael's Office · Upcoming\n\n🔜 4:30 PM — Holiday Party Planning Committee\n   Break Room · Upcoming\n\nAll times are Scranton local.",
  },
  {
    id: "kb-michael",
    keywords: [
      "michael", "where is michael", "find michael", "michael scott",
      "boss", "manager", "regional manager", "who's the boss",
    ],
    answer:
      "Michael Scott is in his glass-walled office at the front corner of the floor — you can see him from anywhere in the bullpen.\n\nHe's available, but please knock. He's currently rehearsing his closing remarks for the holiday party and doesn't like to be interrupted mid-monologue.",
    navigateTo: "michaels-office",
  },
  {
    id: "kb-rejoin",
    keywords: [
      "rejoin", "re:join", "rejoin zone", "what is rejoin", "missed meeting",
      "catch up", "i missed", "what did i miss", "rejoining", "reconnect",
    ],
    answer:
      "The RE:JOIN Zone is Dunder Mifflin's AI-powered catch-up system! 🔁\n\nIf you disconnected from a meeting — internet outage, power failure, or life happened — RE:JOIN Zone shows you exactly what you missed:\n\n◈ AI-generated summary\n◈ Chronological timeline of events\n◈ Decisions that were made\n◈ Tasks assigned to you\n◈ Chat assistant to answer follow-up questions\n\nNo more asking everyone to repeat themselves!",
  },
  {
    id: "kb-dwight",
    keywords: ["dwight", "schrute", "assistant regional", "beet", "security", "where is dwight"],
    answer:
      "Dwight K. Schrute is at his desk in the bullpen, directly in front of Michael's office.\n\nHe has installed a rope perimeter around his workspace — please declare your intentions before crossing it. He's monitoring the office with his self-installed 14-camera security network and considers both roles equally important.",
    navigateTo: "bullpen",
  },
  {
    id: "kb-jim",
    keywords: ["jim", "halpert", "where is jim", "find jim"],
    answer:
      "Jim Halpert is at his desk in the bullpen, directly across from Dwight. His sales calls are logged as 'in progress'.\n\nHe may appear to be doing nothing — he is definitely doing something to Dwight's desk supplies. Somehow, he's still one of the top performers.",
    navigateTo: "bullpen",
  },
  {
    id: "kb-pam",
    keywords: ["pam", "beesly", "reception", "front desk", "receptionist", "where is pam"],
    answer:
      "Pam Beesly is at the front reception desk — right at the main entrance. She's simultaneously coordinating the December 22nd client appreciation lunch AND the holiday party committee. She also painted the mural in the break room, which is quite good.",
    navigateTo: "reception",
  },
  {
    id: "kb-stanley",
    keywords: ["stanley", "hudson", "crossword", "where is stanley"],
    answer:
      "Stanley Hudson is at his desk in the bullpen. Rule of thumb: do not approach before 11 AM. He is doing his morning crossword and treats unsolicited conversation before noon as a personal affront.\n\nAfter 2 PM he is marginally more receptive.",
    navigateTo: "bullpen",
  },
  {
    id: "kb-toby",
    keywords: ["toby", "hr", "human resources", "flenderson", "complaint", "policy", "annex"],
    answer:
      "Toby Flenderson (HR) is in the annex — small office at the back past the break room.\n\nHis door is always open. Michael prefers you don't go there, but you absolutely can and should for any workplace concern. That's what HR is for.",
    navigateTo: "annex",
  },
  {
    id: "kb-break-room",
    keywords: ["break room", "kitchen", "food", "eat", "lunch", "coffee", "microwave", "fridge", "hungry"],
    answer:
      "The break room is in the center of the ground floor. It has:\n☕ Coffee machine (left of entrance)\n🧊 Refrigerator — please label your food\n🍽️ Microwave\n\nLocal lunch options:\n🍕 Alfredo's Pizza Café — excellent (NOT Pizza by Alfredo — a critical distinction)\n🍺 Poor Richard's Pub — good for a sit-down",
    navigateTo: "break-room",
  },
  {
    id: "kb-wifi",
    keywords: ["wifi", "wi-fi", "password", "internet", "network", "wireless", "connect"],
    answer:
      "WiFi credentials:\n\nNetwork: DunderMifflinPaper\nPassword: BestPaperScranton2026\n\nPlease don't share this — Dwight updates the password every Monday. If it doesn't work, ask Dwight directly (bring form ITS-114).",
  },
  {
    id: "kb-parking",
    keywords: ["parking", "park", "car", "lot", "vehicle", "spot", "where do i park"],
    answer:
      "🅿️ Main parking lot for all employees.\n\nSpot 1: Reserved for Michael Scott\nSpot 7: Dwight Schrute's spot — he has mentioned 'deterrents'. Do not test this.\n\nVisitor parking: front of building, by the main entrance.",
  },
  {
    id: "kb-supplies",
    keywords: ["supply", "supplies", "paper", "printer", "toner", "pen", "stapler", "order supplies"],
    answer:
      "Office supply requests go through Pam at reception. We are a paper company, so we always have paper.\n\nFor specialty items: fill out form PM-109 and place it in Dwight's inbox. He holds final approval authority on all supply requests and takes this role with great seriousness.",
  },
  {
    id: "kb-holiday",
    keywords: ["holiday", "party", "christmas", "celebration", "festive", "december", "event"],
    answer:
      "🎉 Dunder Mifflin Holiday Party: December 22nd!\n\nPlanning committee: Pam Beesly, Jim Halpert, and Angela Martin.\n\nAngela insists: no wool blends near the food table, no tinsel, and no 'fun'.\nMichael has submitted 17 theme proposals. Working title: 'A Very Dunder Mifflin Christmas (But Make It Chic)'.",
  },
  {
    id: "kb-sales",
    keywords: ["sales", "target", "quota", "q4", "numbers", "revenue", "dunder deal", "strategy"],
    answer:
      "Q4 update (from today's sales meeting):\n\nScranton: $2.1M vs a $2.4M target — 12% below goal.\n\nAction taken: The team approved 'The Dunder Deal' — a 10% loyalty bundle on paper + toner orders over $1K/month, effective Jan 1, 2027.\n\nA client appreciation lunch is also set for December 22nd at Alfredo's Pizza Café.",
  },
  {
    id: "kb-thanks",
    keywords: ["thank", "thanks", "thank you", "cheers", "great", "perfect", "awesome", "brilliant"],
    answer:
      "You're very welcome! That's exactly what I'm here for.\n\nIf you need anything else, just ask — I'm on duty all day. Unlike Stanley.",
  },
];

/* ─── Public API ───────────────────────────────────────── */

/**
 * Process a user query and return a structured response.
 *
 * @param {string} query  - The user's message
 * @returns {{ answer: string, navigateTo: string|null }}
 *
 * To replace with LLM: make this async, call your endpoint,
 * map the response to the same shape, and update Receptionist.jsx
 * to await processQuery().
 */
export function processQuery(query) {
  if (!query.trim()) return { answer: "", navigateTo: null };

  const q = query.toLowerCase();
  let best = null;
  let bestScore = 0;

  for (const item of KB) {
    const score = item.keywords.reduce((acc, kw) => {
      const kwLower = kw.toLowerCase();
      return acc + (q.includes(kwLower) ? (kwLower.length > 8 ? 4 : kwLower.length > 5 ? 3 : kwLower.length > 3 ? 2 : 1) : 0);
    }, 0);
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }

  if (bestScore === 0) {
    return {
      answer:
        "I don't have specific information about that — but I can help with employee locations, meeting schedules, conference rooms, parking, lunch spots, WiFi, office events, and the RE:JOIN Zone.\n\nTry one of the quick questions below, or rephrase your question!",
      navigateTo: null,
    };
  }

  return {
    answer: best.answer,
    navigateTo: best.navigateTo ?? null,
  };
}

/**
 * Get a room by its ID.
 * @param {string} roomId
 * @returns {object|null}
 */
export function getRoom(roomId) {
  return ROOM_MAP[roomId] ?? null;
}

export { TODAY };
