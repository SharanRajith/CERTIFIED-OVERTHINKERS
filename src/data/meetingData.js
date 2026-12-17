export const EMPLOYEE_PROFILE = {
  id: 'emp-001',
  name: 'Michael Scott',
  role: 'Regional Manager',
  branch: 'Scranton Virtual Branch',
  location: 'Virtual Branch',
  status: 'ONLINE',
  badgeCode: 'DM-SCR-01',
  greeting: 'Welcome back to the Scranton Virtual Branch, Michael.',
  mugQuote: "World's Best Virtual Boss",
};

export const OFFICE_ZONES = {
  office: {
    id: 'office',
    label: 'Office Overview',
    shortLabel: 'Office',
    panel: null,
    position: [0, 0, 0],
    cameraPosition: [20, 22, 24],
    cameraTarget: [0, 0.8, 0],
    description: 'Full 30x20m overview of the Scranton Virtual Branch across all five rooms.',
    accent: '#3b82f6',
  },
  receptionist: {
    id: 'receptionist',
    label: 'Reception Desk',
    shortLabel: 'Reception',
    panel: 'reception',
    position: [-9.9, 0, 2.9],
    cameraPosition: [-6.5, 6.0, 11.8],
    cameraTarget: [-9.9, 1.0, 3.6],
    description: 'Check in with Pam Beesly AI for visitor logs, branch routing, and instant office updates.',
    accent: '#f3c6cf',
  },
  'memory-wall': {
    id: 'memory-wall',
    label: 'Memory Wall',
    shortLabel: 'Memory Wall',
    panel: 'memory-wall',
    position: [0.5, 1.55, -9.86],
    cameraPosition: [0.5, 4.6, -2.0],
    cameraTarget: [0.5, 1.55, -9.86],
    description: 'Explore pinned branch decisions, milestone recaps, and institutional Dunder Mifflin knowledge.',
    accent: '#c4b5fd',
  },
  'rejoin-zone': {
    id: 'rejoin-zone',
    label: 'RE:JOIN Zone',
    shortLabel: 'RE:JOIN Zone',
    panel: 'rejoin-zone',
    position: [0, 0, 6.5],
    cameraPosition: [3.2, 6.4, 13.8],
    cameraTarget: [0, 0.6, 6.5],
    description: 'AI catch-up pod delivering 30-second meeting recaps, action items, and live sync re-entry.',
    accent: '#818cf8',
  },
  'conference-room': {
    id: 'conference-room',
    label: 'Conference Room',
    shortLabel: 'Conference',
    panel: 'rejoin-zone',
    position: [-10.1, 0, -5],
    cameraPosition: [-4.8, 7.2, 3.0],
    cameraTarget: [-10.1, 1.0, -5.0],
    description: 'Glass-walled meeting room for branch standups, Dundie planning, and live AI transcription.',
    accent: '#9ec0ac',
  },
};

export const EMPLOYEES = [
  {
    id: 'pam',
    name: 'Pam Beesly',
    role: 'Office Administrator & AI Concierge',
    status: 'ONLINE',
    zone: 'Reception Desk',
    note: 'Routing calls, welcoming visitors, and organizing branch schedules.',
  },
  {
    id: 'jim',
    name: 'Jim Halpert',
    role: 'Senior Sales Representative',
    status: 'IN SYNC',
    zone: 'Main Bullpen — Desk A2',
    note: 'Closing Northeast regional paper & cloud bundle.',
  },
  {
    id: 'dwight',
    name: 'Dwight Schrute',
    role: 'Assistant to the Regional Manager',
    status: 'FOCUS',
    zone: 'Main Bullpen — Desk A1',
    note: 'Auditing branch security protocols and beet logistics.',
  },
  {
    id: 'angela',
    name: 'Angela Martin',
    role: 'Head of Accounting',
    status: 'ONLINE',
    zone: 'Accounting Corner',
    note: 'Reconciling Q4 expense reports (zero tolerance for errors).',
  },
  {
    id: 'oscar',
    name: 'Oscar Martinez',
    role: 'Senior Accountant',
    status: 'IN SYNC',
    zone: 'Accounting Corner',
    note: 'Actually, preparing the fiscal variance deck.',
  },
  {
    id: 'ryan',
    name: 'Ryan Howard',
    role: 'AI Innovation Lead',
    status: 'AWAY',
    zone: 'RE:JOIN Zone',
    note: 'Iterating on WUPHF-to-RE:JOIN notification pipelines.',
  },
];

export const MEMORY_WALL_ITEMS = [
  {
    id: 'mem-1',
    title: 'Q4 Paper & AI Synergy Alignment',
    category: 'Decision',
    author: 'Michael Scott & Jim Halpert',
    date: 'Today • 09:45 AM',
    tags: ['Strategy', 'Sales', 'Q4'],
    pinned: true,
    summary:
      'Agreed to pair every Scranton enterprise paper contract with an automated RE:JOIN AI onboarding recap so clients never miss kickoff deliverables.',
    impact: 'Projected +18% enterprise retention across Northeast accounts.',
  },
  {
    id: 'mem-2',
    title: 'Conference Room Glass-Wall Upgrade',
    category: 'Milestone',
    author: 'Pam Beesly',
    date: 'Yesterday • 04:15 PM',
    tags: ['Workspace', 'Branch Ops'],
    pinned: true,
    summary:
      'Installed ambient spatial audio sensors and glass-wall live captions in the Scranton Conference Room for seamless hybrid re-entry.',
    impact: 'Zero context loss when stepping out for coffee or client calls.',
  },
  {
    id: 'mem-3',
    title: 'Emergency Fire Drill & Safety Protocol v2',
    category: 'Protocol',
    author: 'Dwight Schrute',
    date: 'Dec 15 • 02:30 PM',
    tags: ['Safety', 'Compliance'],
    pinned: false,
    summary:
      'Updated virtual evacuation muster points after last quarter’s unscheduled smoke simulation. Do NOT lock exit doors.',
    impact: 'Branch readiness score improved to 99.4%.',
  },
  {
    id: 'mem-4',
    title: 'The Dundies: Digital Edition Criteria',
    category: 'Culture',
    author: 'Michael Scott',
    date: 'Dec 14 • 11:20 AM',
    tags: ['Culture', 'Awards'],
    pinned: false,
    summary:
      'Approved new categories including "Fastest Meeting Catch-Up", "Whitest Sneakers", and "Most Consecutive Days Without Mutiny".',
    impact: 'Team morale index boosted ahead of holiday quarter close.',
  },
  {
    id: 'mem-5',
    title: 'Pretzel Day Queue Optimization',
    category: 'Culture',
    author: 'Stanley Hudson',
    date: 'Dec 12 • 03:00 PM',
    tags: ['Wellness', 'Tradition'],
    pinned: false,
    summary:
      'RE:JOIN AI now automatically records any morning standup that overlaps with Pretzel Day distribution so no one has to choose.',
    impact: '100% Stanley approval rating.',
  },
];

export const RECEPTION_BRIEFING = {
  receptionistName: 'Pam Beesly',
  title: 'Front Desk AI Concierge',
  status: 'Active • Listening at Reception',
  welcomeLine:
    'Dunder Mifflin, this is Pam! Welcome back to the Virtual Branch, Michael. You missed 2 quick syncs while grabbing your World’s Best Boss mug.',
  quickStats: [
    { label: 'Active Staff', value: '5 / 6 Online' },
    { label: 'Missed Syncs', value: '2 Ready for Recap' },
    { label: 'Next Event', value: '1:30 PM Client Pitch' },
  ],
  visitorQueue: [
    {
      id: 'vis-1',
      visitor: 'David Wallace (CFO)',
      purpose: 'Requested Q4 branch retention snapshot before 3:00 PM.',
      time: '12 mins ago',
      priority: 'High',
    },
    {
      id: 'vis-2',
      visitor: 'Bob Vance, Vance Refrigeration',
      purpose: 'Dropped off holiday logistics partnership flyer.',
      time: '38 mins ago',
      priority: 'Normal',
    },
    {
      id: 'vis-3',
      visitor: 'Karen Filippelli (Utica)',
      purpose: 'Shared cross-branch sales territory notes.',
      time: '1 hr ago',
      priority: 'Normal',
    },
  ],
  quickQuestions: [
    {
      id: 'q-missed',
      prompt: 'What did I miss while away?',
      answer:
        'You missed the 10:30 AM Sales Pipeline Huddle (Jim & Dwight aligned on the Lackawanna County renewal) and a 10-minute Accounting Budget Check (Oscar flagged a 4% toner surplus). Head to the RE:JOIN Zone for full AI catch-up briefs.',
    },
    {
      id: 'q-wallace',
      prompt: 'What does David Wallace need?',
      answer:
        'David Wallace called 12 minutes ago asking for your top 3 Q4 retention numbers before his 3:00 PM executive review. Oscar already dropped the updated chart on the Memory Wall.',
    },
    {
      id: 'q-team',
      prompt: 'Who is currently online in the branch?',
      answer:
        'Jim, Dwight, Angela, Oscar, and I are all active at our desks. Ryan is temporarily Away inside the RE:JOIN Zone testing notification triggers.',
    },
    {
      id: 'q-schedule',
      prompt: 'What is next on my calendar?',
      answer:
        'Your next live session is the 1:30 PM Lackawanna Client Pitch in the Conference Room. You have 45 minutes to review the RE:JOIN AI brief beforehand.',
    },
  ],
};

export const REJOIN_MEETINGS = [
  {
    id: 'mtg-101',
    title: 'Morning Sales Pipeline & Renewal Huddle',
    room: 'Conference Room',
    timeRange: '10:30 AM – 10:55 AM',
    missedDuration: '25 mins missed',
    urgency: 'High Priority',
    attendees: ['Jim Halpert', 'Dwight Schrute', 'Pam Beesly'],
    aiSummary:
      'Jim and Dwight finalized pricing tiers for the Lackawanna County School District renewal. They preserved a 14% volume margin while bundling automated delivery tracking. Only your sign-off on the executive welcome note is pending.',
    keyDecisions: [
      'Locked 12-month renewal rate at Tier B enterprise pricing.',
      'Assigned Dwight to verify pallet delivery SLA by Friday.',
      'Scheduled follow-up client walkthrough for 1:30 PM today.',
    ],
    actionItems: [
      { id: 'act-1', owner: 'Michael Scott', task: 'Approve executive welcome intro before 1:15 PM', done: false },
      { id: 'act-2', owner: 'Jim Halpert', task: 'Send updated SLA PDF to Lackawanna procurement', done: true },
    ],
    transcriptSnippets: [
      { speaker: 'Jim', time: '10:34', line: 'If we bundle Priority Restock, they sign before Friday.' },
      { speaker: 'Dwight', time: '10:36', line: 'Agreed. My beet-truck logistics model confirms zero late deliveries.' },
      { speaker: 'Pam', time: '10:49', line: 'Pinning the final summary for Michael in the RE:JOIN Zone.' },
    ],
  },
  {
    id: 'mtg-102',
    title: 'Q4 Budget Variance & Surplus Check',
    room: 'Accounting Corner Sync',
    timeRange: '11:15 AM – 11:30 AM',
    missedDuration: '15 mins missed',
    urgency: 'Action Needed',
    attendees: ['Oscar Martinez', 'Angela Martin', 'Kevin Malone'],
    aiSummary:
      'Oscar presented a favorable 4.2% variance in Q4 branch supplies. Angela approved routine vendor payouts but paused the discretionary morale fund pending your selection between ergonomic chairs or an espresso machine.',
    keyDecisions: [
      'Confirmed Scranton branch is tracking 6% ahead of quarterly profit target.',
      'Held $1,200 discretionary surplus for Regional Manager allocation.',
    ],
    actionItems: [
      { id: 'act-3', owner: 'Michael Scott', task: 'Choose surplus allocation: Espresso Bar vs. Conference Chairs', done: false },
      { id: 'act-4', owner: 'Oscar Martinez', task: 'Send Q4 variance slide to David Wallace', done: true },
    ],
    transcriptSnippets: [
      { speaker: 'Oscar', time: '11:18', line: 'Actually, we have a $1,200 surplus even after the holiday party.' },
      { speaker: 'Angela', time: '11:22', line: 'Let Michael choose between chairs or espresso, not magic kits.' },
    ],
  },
  {
    id: 'mtg-103',
    title: 'RE:JOIN AI Spatial Audio & Onboarding Sync',
    room: 'RE:JOIN Zone Pod',
    timeRange: '11:45 AM – 12:00 PM',
    missedDuration: '15 mins missed',
    urgency: 'FYI Recap',
    attendees: ['Ryan Howard', 'Pam Beesly'],
    aiSummary:
      'Ryan tested 30-second AI catch-up cards triggered whenever an employee returns to the virtual floor. Latency is down to 1.2 seconds and spatial beacons now highlight relevant zones automatically.',
    keyDecisions: [
      'Enabled one-click Memory Wall pinning directly from meeting recaps.',
      'Added quick-jump keyboard shortcuts and WASD spatial exploration.',
    ],
    actionItems: [
      { id: 'act-5', owner: 'Ryan Howard', task: 'Monitor beacon telemetry during afternoon pitch', done: true },
    ],
    transcriptSnippets: [
      { speaker: 'Ryan', time: '11:48', line: 'Think of it like joining a meeting ten minutes late, except you know everything instantly.' },
      { speaker: 'Pam', time: '11:55', line: 'And nobody has to repeat "sorry, can you recap the last five minutes?"' },
    ],
  },
];
