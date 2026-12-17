import { useState, useRef, useEffect, useCallback } from "react";
import "./Receptionist.css";

/* ─── Knowledge base ─────────────────────────────────── */
const KB = [
  {
    id: "kb-greet",
    keywords: ["hello", "hi", "hey", "good morning", "good afternoon", "howdy", "greetings"],
    answer:
      "Welcome to Dunder Mifflin Scranton! 👋 I'm your AI Receptionist. I can help you find employees, check meeting schedules, locate conference rooms, or answer general office questions. What can I do for you?",
  },
  {
    id: "kb-help",
    keywords: ["help", "what can you do", "options", "assist", "capabilities", "menu"],
    answer:
      "I can help you with: 📍 Finding employees · 📅 Meeting schedules · 🏢 Conference room availability · 🅿️ Parking · 🍕 Lunch options · 📦 Office supplies · 🔒 WiFi · 👥 HR & policies · 🎉 Office events. Just ask!",
  },
  {
    id: "kb-michael",
    keywords: ["michael", "boss", "manager", "regional", "scott", "ceo", "who's in charge"],
    answer:
      "Michael is in his glass office overlooking the bullpen. He's available but please knock — he's currently rehearsing his 'World's Best Boss' speech for the holiday party and doesn't like to be interrupted mid-monologue.",
  },
  {
    id: "kb-dwight",
    keywords: ["dwight", "schrute", "assistant", "beet", "security", "arm farm"],
    answer:
      "Dwight is at his desk in the bullpen. He's installed a new perimeter rope around his workspace this week — please declare your intentions before crossing it. He's also monitoring the office with his homemade security camera system.",
  },
  {
    id: "kb-jim",
    keywords: ["jim", "halpert", "prank", "sales rep"],
    answer:
      "Jim is at his desk across from Dwight. His sales calls are logged as 'in progress'. He may appear to be doing nothing — he is definitely doing something to Dwight's desk supplies. His actual sales numbers are, oddly, still excellent.",
  },
  {
    id: "kb-pam",
    keywords: ["pam", "reception", "beesly", "front desk", "artist"],
    answer:
      "Pam is right here at the reception desk! She's currently coordinating the December 22nd client appreciation lunch AND the holiday party committee. Very multitasking. She painted the mural in the break room, by the way.",
  },
  {
    id: "kb-stanley",
    keywords: ["stanley", "hudson", "newspaper", "pretzel", "crossword", "hudson"],
    answer:
      "Stanley is at his desk in the bullpen. Rule of thumb: do not disturb him before 11 AM. He's doing his morning crossword and considers unsolicited interaction a declaration of war. After 2 PM he is marginally more receptive.",
  },
  {
    id: "kb-toby",
    keywords: ["toby", "hr", "human resources", "flenderson", "complaint", "policy"],
    answer:
      "Toby Flenderson from HR is in the annex — the small office at the back past the break room. His door is always open. Michael prefers you don't go there, but legally you absolutely can and should if you have any HR concern.",
  },
  {
    id: "kb-rooms",
    keywords: ["room", "conference", "book", "booking", "reserve", "available", "meeting room", "space"],
    answer:
      "Available rooms right now: 🏢 Conference Room A — seats 10, has projector and HDMI. 🏢 Conference Room B — seats 6, whiteboard only (currently open). 🏢 The Annex — seats 20, used for all-hands and major announcements. The main conference room is booked until 2 PM for performance reviews.",
  },
  {
    id: "kb-meetings",
    keywords: ["meeting", "schedule", "calendar", "today", "upcoming", "agenda"],
    answer:
      "Today's schedule: ✅ 10:00 AM — Weekly Sales Strategy (Conf Room B, completed). 🔜 2:00 PM — Performance Reviews (Michael's office). 🔜 4:30 PM — Holiday Party Planning (Break Room). No other meetings on file.",
  },
  {
    id: "kb-wifi",
    keywords: ["wifi", "password", "internet", "network", "wi-fi", "connect", "wireless"],
    answer:
      "WiFi network: DunderMifflinPaper · Password: BestPaperScranton2026. Please don't share this — Dwight changes it every Monday and hasn't told us this week's update yet. If it doesn't work, check with Dwight directly (he will make you fill out a form).",
  },
  {
    id: "kb-parking",
    keywords: ["parking", "car", "space", "lot", "park", "vehicle"],
    answer:
      "🅿️ Main lot for employees. Spot 1: Reserved for Michael Scott. Spot 7: Dwight Schrute's spot — he has mentioned 'deterrents' (do not test this). Visitor parking is at the front entrance by the main door.",
  },
  {
    id: "kb-lunch",
    keywords: ["lunch", "food", "eat", "cafeteria", "break room", "kitchen", "hungry", "coffee"],
    answer:
      "🍕 Break room has microwave and fridge — please label your food (Kevin's incident file is very thick). Local recommendations: Alfredo's Pizza Café (excellent, NOT Pizza by Alfredo — a critical distinction). Poor Richard's Pub nearby for a proper sit-down. Coffee machine is on the left as you enter the break room.",
  },
  {
    id: "kb-supplies",
    keywords: ["supply", "paper", "order", "restock", "print", "printer", "toner", "pen", "stapler"],
    answer:
      "📦 Office supply requests go through Pam. We are a paper company — we have paper. For specialty orders: fill out form PM-109 and place it in Dwight's inbox. He holds final approval authority on all supply requests and takes this role very, very seriously.",
  },
  {
    id: "kb-holiday",
    keywords: ["holiday", "party", "christmas", "celebration", "event", "festive", "december"],
    answer:
      "🎉 Dunder Mifflin Holiday Party: December 22nd! Planning committee is Pam, Jim, and Angela. Angela insists on no wool blends near the food. Michael has submitted 17 theme ideas so far. The working title is 'A Very Dunder Mifflin Christmas (But Make It Chic)'.",
  },
  {
    id: "kb-sales",
    keywords: ["sales", "target", "quota", "q4", "performance", "numbers", "revenue"],
    answer:
      "Q4 update (from today's sales meeting): Scranton is tracking $2.1M against a $2.4M target — 12% below goal. The team just approved a client appreciation event and a new loyalty bundle called 'The Dunder Deal' to close the gap. Dwight is also investigating the Staples threat.",
  },
  {
    id: "kb-thanks",
    keywords: ["thank", "thanks", "thank you", "cheers", "great", "perfect", "awesome", "helpful"],
    answer:
      "You're very welcome! That's what I'm here for. If you need anything else, just ask — I'm available all day. Unlike Stanley.",
  },
];

const SUGGESTIONS = [
  "What meetings are today?",
  "Where is Michael?",
  "Conference rooms?",
  "WiFi password?",
  "Where can I eat?",
  "Holiday party?",
];

function findAnswer(query) {
  if (!query.trim()) return null;
  const q = query.toLowerCase();

  let best = null;
  let bestScore = 0;

  for (const item of KB) {
    const score = item.keywords.reduce(
      (acc, kw) => acc + (q.includes(kw) ? (kw.length > 5 ? 2 : 1) : 0),
      0
    );
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }

  if (bestScore === 0) {
    return "I don't have information on that specifically, but I can help with employee locations, meeting schedules, conference rooms, parking, lunch options, WiFi, and office events. Try asking about any of those!";
  }

  return best.answer;
}

/* ─── Message bubble ─────────────────────────────────── */
function Message({ msg }) {
  return (
    <div className={`rc-msg rc-msg--${msg.role}`} aria-live={msg.role === "assistant" ? "polite" : undefined}>
      {msg.role === "assistant" && (
        <div className="rc-msg__avatar" aria-hidden="true">AI</div>
      )}
      <div className="rc-bubble">
        <p className="rc-bubble__text">{msg.text}</p>
        <span className="rc-bubble__time">{msg.time}</span>
      </div>
    </div>
  );
}

/* ─── Typing indicator ───────────────────────────────── */
function TypingIndicator() {
  return (
    <div className="rc-msg rc-msg--assistant rc-msg--typing">
      <div className="rc-msg__avatar" aria-hidden="true">AI</div>
      <div className="rc-bubble rc-bubble--typing" aria-label="AI is typing">
        <span className="rc-dot" />
        <span className="rc-dot" />
        <span className="rc-dot" />
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   Main Receptionist component
   ═══════════════════════════════════════════════════════ */
export default function Receptionist({ isOpen, onClose }) {
  const now = () =>
    new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  const [messages, setMessages] = useState([
    {
      id: 0,
      role: "assistant",
      text: "Welcome to Dunder Mifflin Scranton! 👋 I'm your AI Receptionist. Ask me about employees, meetings, conference rooms, parking, or anything about the office!",
      time: now(),
    },
  ]);
  const [input, setInput]       = useState("");
  const [typing, setTyping]     = useState(false);
  const bottomRef               = useRef(null);
  const inputRef                = useRef(null);

  const scrollBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(scrollBottom, [messages, typing, scrollBottom]);

  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 120);
  }, [isOpen]);

  /* Close on Escape */
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, onClose]);

  const send = useCallback((text) => {
    if (!text.trim()) return;

    setMessages((prev) => [
      ...prev,
      { id: Date.now(), role: "user", text: text.trim(), time: now() },
    ]);
    setInput("");
    setTyping(true);

    const delay = 550 + Math.random() * 450;
    setTimeout(() => {
      const answer = findAnswer(text);
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, role: "assistant", text: answer, time: now() },
      ]);
      setTyping(false);
    }, delay);
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    send(input);
  };

  if (!isOpen) return null;

  return (
    <div
      className="rc-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="AI Receptionist"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="rc-panel">

        {/* ── Header ── */}
        <header className="rc-header">
          <div className="rc-header__icon" aria-hidden="true">
            <span className="rc-header__icon-inner">◈</span>
          </div>
          <div className="rc-header__info">
            <h2 className="rc-header__title">AI Receptionist</h2>
            <span className="rc-header__status">
              <span className="rc-status-dot" aria-hidden="true" />
              Online · Dunder Mifflin Scranton
            </span>
          </div>
          <button
            className="rc-close"
            onClick={onClose}
            type="button"
            aria-label="Close AI Receptionist"
          >
            ✕
          </button>
        </header>

        {/* ── Messages ── */}
        <div className="rc-messages" aria-label="Conversation history">
          {messages.map((msg) => (
            <Message key={msg.id} msg={msg} />
          ))}
          {typing && <TypingIndicator />}
          <div ref={bottomRef} />
        </div>

        {/* ── Suggestion chips ── */}
        <div className="rc-suggestions" aria-label="Quick questions">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              className="rc-chip"
              onClick={() => send(s)}
              type="button"
            >
              {s}
            </button>
          ))}
        </div>

        {/* ── Input row ── */}
        <form className="rc-input-row" onSubmit={handleSubmit} aria-label="Send a message">
          <input
            ref={inputRef}
            className="rc-input"
            type="text"
            placeholder="Ask me anything about the office…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            aria-label="Your message"
            autoComplete="off"
          />
          <button
            className="rc-send"
            type="submit"
            disabled={!input.trim()}
            aria-label="Send message"
          >
            ↑
          </button>
        </form>
      </div>
    </div>
  );
}
