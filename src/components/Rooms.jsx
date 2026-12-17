/**
 * Rooms.jsx — the five office areas (Member 1: 3D Environment).
 *
 * Each room is authored in LOCAL coordinates whose origin is the room centre on the floor
 * (see ROOMS[...].center in Environment.jsx). Office.jsx mounts each room at its centre.
 *
 *   <Reception />       ROOMS.reception   centre [-10.5, 0,  5]   9 × 10 m
 *   <Workspace />       ROOMS.workspace   centre [  0.5, 0,  0]  13 × 20 m
 *   <ConferenceRoom />  ROOMS.conference  centre [-10.5, 0, -5]   9 × 10 m
 *   <ManagerCabin />    ROOMS.manager     centre [   11, 0, -5]   8 × 10 m
 *   <BreakArea />       ROOMS.break       centre [   11, 0,  5]   8 × 10 m
 *
 * Also exported (local coords, converted to world coords by Office.jsx):
 *   ROOM_FURNITURE_COLLIDERS  { roomKey: [{ id, center:[x,z], size:[w,d] }] }
 *   INTERACTION_ANCHORS       { id: { room, local:[x,y,z], approach:[x,y,z], radius, description } }
 */
import {
  MAT, GEO, Box, Cyl, Sign, LogoSign, AIColleague,
  ReceptionDesk, Computer, Phone, Mug, OfficeChair, Chair, Sofa, CoffeeTable, Plant, TrashBin,
  WallClock, Picture, DeskPod, deskPodSeat, Workstation, WORKSTATION_CHAIR_OFFSET, Cabinet, Copier, PaperBoxes, WaterCooler,
  MeetingTable, Whiteboard, ProjectorScreen, Projector, Bookshelf,
  Counter, CoffeeMachine, Microwave, Fridge, VendingMachine, RoundTable,
} from './Furniture'

const HALF_PI = Math.PI / 2
const DESK_TOP = 0.765

/* ------------------------------------------------------------------ */
/* Placement constants shared by the furniture AND the interaction     */
/* anchors, so an anchor always sits on the furniture it describes.    */
/* ------------------------------------------------------------------ */
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
/** Rotate a local offset by yaw (radians) around +Y, like a <group rotation={[0, yaw, 0]}>. */
const yawOffset = ([x, y, z], yaw) => [
  x * Math.cos(yaw) + z * Math.sin(yaw),
  y,
  -x * Math.sin(yaw) + z * Math.cos(yaw),
]

/** Receptionist's chair behind the reception desk (reception-local). */
const RECEPTION_CHAIR = [0.6, 0, -2.1]

/** Desk pods in the main workspace (workspace-local pod centres). */
const WORKSPACE_PODS = {
  nw: [-3, 0, -6], // HR pod
  ne: [2.5, 0, -6], // IT / tech support pod
  w: [-3, 0, -0.5], // Sales
  e: [2.5, 0, -0.5], // Meeting Assistant pod (Sam)
  accounting: [3.4, 0, 4.8],
}
/** HR: west desk on the aisle (front) side of the north-west pod. */
const HR_SEAT = deskPodSeat({ col: 0, row: 'front' })
/** Tech support: east desk on the aisle (front) side of the north-east pod. */
const TECH_SEAT = deskPodSeat({ col: 1, row: 'front' })
/** Meeting Assistant (Sam): west desk on the aisle (front) side of the east-central pod. */
const SAM_SEAT = deskPodSeat({ col: 0, row: 'front' })

/** Manager's workstation (manager-cabin-local); the manager sits east of the desk facing -X. */
const MANAGER_DESK = { position: [0.6, 0, 0.2], yaw: HALF_PI, width: 2.0 }
const MANAGER_CHAIR = add(MANAGER_DESK.position, yawOffset([0, 0, WORKSTATION_CHAIR_OFFSET], MANAGER_DESK.yaw))
/** Visitor side of the manager's desk (between the two visitor chairs, 1.5 m in front of the desk). */
const MANAGER_VISITOR_SPOT = add(MANAGER_DESK.position, yawOffset([0, 0, -1.5], MANAGER_DESK.yaw))

/* ------------------------------------------------------------------ */
/* Interaction anchors (stable IDs used by Members 2, 3 and 4)         */
/* local = where the person / feature is; approach = where the player  */
/* stands (always outside every collider); radius = trigger distance   */
/* measured from `approach`. Detection is separate from collision.     */
/* ------------------------------------------------------------------ */
export const INTERACTION_ANCHORS = {
  'receptionist-desk': {
    room: 'reception',
    label: 'Reception Desk',
    legacyIds: ['receptionist'],
    local: RECEPTION_CHAIR, // receptionist's chair behind the reception desk
    approach: [0.6, 0, 0.3], // where a visitor stands, in front of the counter
    radius: 2.2,
    description: 'Receptionist seat behind the reception desk (place the AI receptionist NPC here, facing +Z).',
  },
  'project-manager-desk': {
    room: 'manager',
    label: 'Project Manager Desk',
    local: MANAGER_CHAIR, // manager's chair behind the desk, facing -X (toward the glass wall)
    approach: MANAGER_VISITOR_SPOT, // visitor side, between the two visitor chairs
    radius: 2.0,
    description: "Project manager's desk in the manager cabin (NPC seat faces -X; visitors stand on the west side).",
  },
  'hr-desk': {
    room: 'workspace',
    label: 'HR Desk',
    local: add(WORKSPACE_PODS.nw, HR_SEAT.chair), // HR workstation chair, facing -Z
    approach: add(WORKSPACE_PODS.nw, HR_SEAT.aisle), // aisle behind the chair
    radius: 1.6,
    description: 'HR workstation: west desk, aisle side of the north-west desk pod (marked "HR").',
  },
  'tech-desk': {
    room: 'workspace',
    label: 'Tech Support Desk',
    local: add(WORKSPACE_PODS.ne, TECH_SEAT.chair), // tech workstation chair, facing -Z
    approach: add(WORKSPACE_PODS.ne, TECH_SEAT.aisle), // aisle behind the chair
    radius: 1.6,
    description: 'Tech support workstation: east desk, aisle side of the north-east desk pod (marked "IT SUPPORT").',
  },
  'meeting-assistant-desk': {
    room: 'workspace',
    label: 'Sam — Meeting Assistant',
    local: add(WORKSPACE_PODS.e, SAM_SEAT.chair), // Sam's workstation chair, facing -Z
    approach: add(WORKSPACE_PODS.e, SAM_SEAT.aisle), // aisle behind the chair
    radius: 1.6,
    description: 'Meeting assistant workstation (Sam): west desk, aisle side of the east-central desk pod (marked "SAM — MEETING ASSISTANT").',
  },
  'conference-room': {
    label: 'Conference Room',
    room: 'conference',
    local: [0.4, 0, 0], // centre of the conference table
    approach: [3.4, 0, 2.5], // just inside the conference door
    radius: 3.6,
    description: 'Conference room / meeting table.',
  },
  'memory-wall': {
    label: 'Memory Wall',
    room: 'workspace',
    local: [0, 1.55, -9.86], // centre of the cork board on the north wall
    approach: [0, 0, -8.7],
    radius: 2.6,
    description: 'Memory Wall cork board on the north wall of the main workspace (faces +Z, 4.0 × 1.6 m).',
  },
  'rejoin-zone': {
    label: 'RE:JOIN Zone',
    room: 'workspace',
    local: [-0.5, 0, 6.5], // centre of the glowing floor pad
    approach: [-0.5, 0, 6.5],
    radius: 1.3,
    description: 'RE:JOIN Zone glowing floor pad near the reception passage.',
  },
}

/* ------------------------------------------------------------------ */
/* Furniture colliders (local XZ, axis-aligned boxes)                  */
/* ------------------------------------------------------------------ */
const c = (id, x, z, w, d) => ({ id, center: [x, z], size: [w, d] })

export const ROOM_FURNITURE_COLLIDERS = {
  reception: [
    c('reception-desk', 0.5, -1.15, 2.8, 1.15),
    c('reception-sofa', -3.9, -1.0, 0.9, 2.0),
    c('reception-coffee-table', -2.9, -1.0, 0.6, 1.1),
    c('reception-waiting-chairs', -3.95, 1.85, 0.5, 1.9),
    c('reception-plant-nw', -4.0, -4.4, 0.45, 0.45),
    c('reception-plant-ne', 4.0, -4.4, 0.45, 0.45),
    c('reception-plant-sw', -4.0, 4.4, 0.45, 0.45),
    c('reception-plant-se', 3.9, 4.4, 0.45, 0.45),
  ],
  workspace: [
    c('pod-nw', -3, -6, 3.5, 2.2),
    c('pod-ne', 2.5, -6, 3.5, 2.2),
    c('pod-w', -3, -0.5, 3.5, 2.2),
    c('pod-e', 2.5, -0.5, 3.5, 2.2),
    c('pod-accounting', 3.4, 4.8, 3.5, 2.2),
    c('cabinets-west', -5.6, -9.6, 1.5, 0.65),
    c('cabinets-east', 4.35, -9.6, 2.0, 0.65),
    c('water-cooler', 6.1, -9.6, 0.4, 0.4),
    c('copier', -5.95, -6, 0.7, 1.05),
    c('paper-boxes-a', -6.05, -7.4, 0.35, 0.5),
    c('paper-boxes-b', -6.05, -4.8, 0.35, 0.5),
    c('plant-sw', -6.0, 9.4, 0.45, 0.45),
    c('plant-se', 6.0, 9.4, 0.45, 0.45),
    c('plant-e', 6.0, -4.2, 0.45, 0.45),
  ],
  conference: [
    c('conference-table', 0.4, 0, 4.2, 1.5),
    c('conference-credenza', 0.4, -4.6, 2.2, 0.5),
    c('conference-plant-ne', 3.9, -4.4, 0.45, 0.45),
    c('conference-plant-nw', -3.9, -4.4, 0.45, 0.45),
    c('conference-plant-sw', -3.9, 4.4, 0.45, 0.45),
  ],
  manager: [
    c('manager-desk', 0.6, 0.2, 0.8, 2.0),
    c('manager-sofa', 0.5, -4.45, 2.2, 0.85),
    c('manager-bookshelf', 3.75, -3.5, 0.36, 1.2),
    c('manager-cabinet', 3.6, 1.2, 0.62, 0.46),
    c('manager-plant-nw', -3.5, -4.4, 0.45, 0.45),
    c('manager-plant-se', 3.5, 4.4, 0.45, 0.45),
    c('manager-plant-sw', -3.5, 4.4, 0.45, 0.45),
  ],
  break: [
    c('break-counter', 3.6, 0.5, 0.7, 4.0),
    c('break-fridge', 3.5, -3.0, 0.75, 0.8),
    c('break-vending', -2.05, -4.45, 2.1, 0.8),
    c('break-water-cooler', 0, -4.6, 0.4, 0.4),
    c('break-table-a', -1.2, 0.3, 1.0, 1.0),
    c('break-table-b', 0.8, 3.0, 1.0, 1.0),
    c('break-plant', -3.5, 4.4, 0.45, 0.45),
  ],
}

/** Chairs evenly arranged around a round table, all facing its centre. */
function ChairsAround({ x, z, count = 4, radius = 0.78, offset = 0 }) {
  return Array.from({ length: count }, (_, i) => {
    const a = offset + (i / count) * Math.PI * 2
    return <Chair key={i} position={[x + Math.sin(a) * radius, 0, z + Math.cos(a) * radius]} rotation={[0, a + Math.PI, 0]} />
  })
}

/* ------------------------------------------------------------------ */
/* A. RECEPTION                                                        */
/* ------------------------------------------------------------------ */
export function Reception(props) {
  return (
    <group name="room:reception" userData={{ roomId: 'reception' }} {...props}>
      {/* branded feature wall behind the receptionist */}
      <Box position={[0.5, 1.45, -4.9]} size={[5.0, 2.5, 0.04]} material={MAT.woodDark} />
      {[-1.9, -0.95, 0, 0.95, 1.9, 2.85].map((x) => (
        <Box key={x} position={[x + 0.02, 1.45, -4.875]} size={[0.025, 2.5, 0.012]} material={MAT.black} shadow={false} />
      ))}
      <LogoSign position={[0.5, 1.9, -4.88]} width={3.9} />
      {/* soft wall-washer glows from the ceiling above the sign */}
      {[-0.9, 1.9].map((x) => (
        <group key={x}>
          <Box position={[x, 2.7, -4.8]} size={[0.5, 0.05, 0.12]} material={MAT.darkMetal} shadow={false} />
          <mesh geometry={GEO.plane} material={MAT.wallWasher} position={[x, 2.35, -4.855]} scale={[0.9, 0.7, 1]} />
        </group>
      ))}
      {/* entrance rug in front of the reception counter */}
      <Box position={[0.5, 0.009, 1.2]} size={[3.2, 0.012, 2.0]} material={MAT.rug} shadow={false} />
      <Box position={[0.5, 0.005, 1.2]} size={[3.4, 0.01, 2.2]} material={MAT.yellow} shadow={false} />

      {/* reception desk + receptionist workstation */}
      <ReceptionDesk position={[0.5, 0, -1.2]} />
      <Computer position={[0.8, DESK_TOP, -1.25]} rotation={[0, Math.PI, 0]} />
      <Phone position={[-0.2, DESK_TOP, -1.1]} rotation={[0, Math.PI, 0]} />
      <Mug position={[0.05, DESK_TOP, -1.45]} material={MAT.noteBlue} />
      <Cyl position={[-0.5, 1.23, -0.68]} size={[0.14, 0.14, 0.14]} material={MAT.waterBlue} shadow={false} />
      <Box position={[0.9, 1.185, -0.7]} size={[0.25, 0.01, 0.18]} material={MAT.paper} shadow={false} />
      <OfficeChair position={RECEPTION_CHAIR} />
      <AIColleague
        name="Alex"
        role="Receptionist"
        shirtColor="#b97d95"
        hairColor="#3d2b24"
        badgeColor="#f4ccd4"
        position={[RECEPTION_CHAIR[0], 0, RECEPTION_CHAIR[2] + 0.12]}
      />
      <TrashBin position={[1.7, 0, -2.3]} />

      {/* waiting area along the west wall */}
      <Sofa position={[-3.9, 0, -1.0]} rotation={[0, HALF_PI, 0]} width={2} />
      <CoffeeTable position={[-2.9, 0, -1.0]} rotation={[0, HALF_PI, 0]} />
      {[1.2, 1.85, 2.5].map((z) => (
        <Chair key={z} position={[-3.95, 0, z]} rotation={[0, HALF_PI, 0]} material={MAT.chairRed} />
      ))}
      <WallClock position={[-4.42, 2.05, 0]} rotation={[0, HALF_PI, 0]} />
      <Picture position={[4.42, 1.6, -2.5]} rotation={[0, -HALF_PI, 0]} size={[0.9, 0.6]} material={MAT.noteGreen} />

      {/* plants in the corners */}
      <Plant position={[-4.0, 0, -4.4]} />
      <Plant position={[4.0, 0, -4.4]} />
      <Plant position={[-4.0, 0, 4.4]} />
      <Plant position={[3.9, 0, 4.4]} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* B. MAIN WORKSPACE (bullpen) + Memory Wall + RE:JOIN zone visuals    */
/* ------------------------------------------------------------------ */
const NOTE_MATS = [MAT.noteYellow, MAT.paper, MAT.noteBlue, MAT.notePink, MAT.noteGreen, MAT.paper]

function MemoryWallBoard(props) {
  return (
    <group name="memory-wall:visual" userData={{ interactionId: 'memory-wall' }} {...props}>
      <Box position={[0, 1.55, 0.03]} size={[4.2, 1.8, 0.06]} material={MAT.woodDark} />
      <Box position={[0, 1.55, 0.065]} size={[4.0, 1.6, 0.01]} material={MAT.cork} shadow={false} />
      {Array.from({ length: 3 }, (_, r) =>
        Array.from({ length: 6 }, (_, k) => {
          const x = -1.6 + k * 0.64 + ((r % 2) * 0.12)
          const y = 2.0 - r * 0.46
          const tilt = (((r * 6 + k) * 37) % 9 - 4) * 0.025
          return (
            <group key={`${r}-${k}`} position={[x, y, 0.075]} rotation={[0, 0, tilt]}>
              <Box size={[0.36, 0.3, 0.005]} material={NOTE_MATS[(r * 2 + k) % NOTE_MATS.length]} shadow={false} />
              <Box position={[0, 0.12, 0.006]} size={[0.03, 0.03, 0.01]} material={MAT.red} shadow={false} />
            </group>
          )
        }),
      )}
      <Sign text="MEMORY WALL" size={[2.2, 0.32]} position={[0, 2.6, 0.065]} fg="#ffffff" bg="#1f3a68" />
      {/* floor marker strip in front of the wall */}
      <Box position={[0, 0.006, 0.95]} size={[4.0, 0.01, 0.08]} material={MAT.marker} shadow={false} />
    </group>
  )
}

function RejoinZonePad(props) {
  return (
    <group name="rejoin-zone:visual" userData={{ interactionId: 'rejoin-zone' }} {...props}>
      <Cyl position={[0, 0.006, 0]} size={[3.0, 0.012, 3.0]} material={MAT.rejoinRing} shadow={false} />
      <Cyl position={[0, 0.012, 0]} size={[2.6, 0.012, 2.6]} material={MAT.rejoin} shadow={false} />
      <Sign text="RE:JOIN" size={[1.8, 0.45]} position={[0, 0.02, 0]} rotation={[-HALF_PI, 0, 0]} fg="#ffffff" transparent />
      {/* standing sign */}
      <Cyl position={[-1.75, 0.9, 0]} size={[0.06, 1.8, 0.06]} material={MAT.darkMetal} />
      <Box position={[-1.75, 1.95, -0.02]} size={[1.16, 0.4, 0.03]} material={MAT.rejoinRing} />
      <Sign text="RE:JOIN ZONE" size={[1.1, 0.34]} position={[-1.75, 1.95, 0.0]} fg="#ffffff" bg="#0d6f66" />
    </group>
  )
}

export function Workspace(props) {
  return (
    <group name="room:workspace" userData={{ roomId: 'workspace' }} {...props}>
      {/* desk pods (2×2 workstations each, with cubicle partitions) */}
      <DeskPod position={WORKSPACE_PODS.nw} seed={0} />
      <DeskPod position={WORKSPACE_PODS.ne} seed={1} />
      <DeskPod position={WORKSPACE_PODS.w} seed={2} />
      <DeskPod position={WORKSPACE_PODS.e} seed={3} />
      <DeskPod position={WORKSPACE_PODS.accounting} seed={4} />
      <Sign text="ACCOUNTING" size={[1.0, 0.22]} position={[3.4, 1.42, 4.84]} fg="#1f3a68" bg="#e8e2d2" />
      <Sign text="SALES" size={[0.8, 0.22]} position={[-3, 1.42, -0.46]} fg="#1f3a68" bg="#e8e2d2" />
      {/* desk labels for the HR, tech-support and Sam meeting-assistant workstations */}
      <Sign text="HR · RYAN" size={[0.85, 0.22]} position={[WORKSPACE_PODS.nw[0] + HR_SEAT.desk[0], 1.42, WORKSPACE_PODS.nw[2] + 0.04]} fg="#ffffff" bg="#7a2e5a" />
      <Sign text="IT SUPPORT · ZARA" size={[1.15, 0.22]} position={[WORKSPACE_PODS.ne[0] + TECH_SEAT.desk[0], 1.42, WORKSPACE_PODS.ne[2] + 0.04]} fg="#ffffff" bg="#1f4f9c" />
      <Sign
        text={'SAM\nMEETING ASSISTANT'}
        size={[1.45, 0.34]}
        position={[WORKSPACE_PODS.e[0] + SAM_SEAT.desk[0], 1.47, WORKSPACE_PODS.e[2] + 0.04]}
        fg="#ffffff"
        bg="#0d6f66"
      />

      {/* AI Colleagues at HR, Tech Support & Meeting Assistant workstations */}
      <AIColleague
        name="Ryan"
        role="HR Desk"
        shirtColor="#db2777"
        hairColor="#4a3525"
        badgeColor="#f472b6"
        position={add(WORKSPACE_PODS.nw, HR_SEAT.chair)}
        rotation={[0, Math.PI, 0]}
      />
      <AIColleague
        name="Zara"
        role="Tech Support"
        shirtColor="#0284c7"
        hairColor="#2b1e2e"
        badgeColor="#38bdf8"
        position={add(WORKSPACE_PODS.ne, TECH_SEAT.chair)}
        rotation={[0, Math.PI, 0]}
      />
      <AIColleague
        name="Sam"
        role="Meeting Assistant"
        shirtColor="#0d6f66"
        hairColor="#26211f"
        badgeColor="#19c2b0"
        position={add(WORKSPACE_PODS.e, SAM_SEAT.chair)}
        rotation={[0, Math.PI, 0]}
      />

      {/* Memory Wall on the north wall */}
      <MemoryWallBoard position={[0, 0, -9.925]} />

      {/* RE:JOIN zone (floor pad) */}
      <RejoinZonePad position={[-0.5, 0, 6.5]} />

      {/* filing cabinets, copier, paper, water cooler */}
      {[-6.1, -5.6, -5.1].map((x) => (
        <Cabinet key={x} drawers={3} position={[x, 0, -9.6]} />
      ))}
      {[3.6, 4.1, 4.6, 5.1].map((x) => (
        <Cabinet key={x} drawers={3} position={[x, 0, -9.6]} />
      ))}
      <WaterCooler position={[6.1, 0, -9.6]} />
      <Copier position={[-5.95, 0, -6]} rotation={[0, HALF_PI, 0]} />
      <PaperBoxes position={[-6.05, 0, -7.4]} rotation={[0, HALF_PI, 0]} count={3} />
      <PaperBoxes position={[-6.05, 0, -4.8]} rotation={[0, HALF_PI, 0]} count={2} />

      {/* decor */}
      <WallClock position={[-2.9, 2.2, -9.92]} />
      <Plant position={[-6.0, 0, 9.4]} />
      <Plant position={[6.0, 0, 9.4]} />
      <Plant position={[6.0, 0, -4.2]} />
      <TrashBin position={[-1.0, 0, -4.0]} />
      <TrashBin position={[0.4, 0, 1.3]} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* C. CONFERENCE ROOM                                                  */
/* ------------------------------------------------------------------ */
export function ConferenceRoom(props) {
  const seats = [-1.1, -0.1, 0.9, 1.9]
  return (
    <group name="room:conference-room" userData={{ roomId: 'conference-room' }} {...props}>
      <MeetingTable position={[0.4, 0, 0]} width={4.2} depth={1.5} />
      {seats.map((x) => (
        <OfficeChair key={`n${x}`} position={[x, 0, -1.2]} />
      ))}
      {seats.map((x) => (
        <OfficeChair key={`s${x}`} position={[x, 0, 1.2]} rotation={[0, Math.PI, 0]} />
      ))}
      <OfficeChair position={[3.1, 0, 0]} rotation={[0, -HALF_PI, 0]} material={MAT.leather} />

      {/* presentation: large meeting-entry projector screen on the west wall, projector on the table */}
      <ProjectorScreen
        position={[-4.42, 0, 0]}
        rotation={[0, HALF_PI, 0]}
        width={3.2}
        title={'RE:JOIN CONFERENCE ROOM\nWeekly Sales Strategy · MTG-DM-SCR-402\nPress E / Tap to Enter Meeting'}
      />
      <Projector position={[1.4, 0.77, 0]} rotation={[0, -HALF_PI, 0]} />
      {[-0.6, 0.4, 1.0].map((x, i) => (
        <Box key={x} position={[x, 0.775, i % 2 ? 0.45 : -0.45]} size={[0.22, 0.01, 0.3]} material={MAT.paper} shadow={false} />
      ))}

      {/* whiteboard on the south wall */}
      <Whiteboard position={[-0.5, 0, 4.92]} rotation={[0, Math.PI, 0]} width={2.6} />

      {/* credenza with water jug */}
      <Box position={[0.4, 0.4, -4.6]} size={[2.2, 0.8, 0.5]} material={MAT.woodDark} />
      <Cyl position={[0.0, 0.92, -4.6]} size={[0.16, 0.24, 0.16]} material={MAT.waterBlue} shadow={false} />
      <Mug position={[0.3, 0.8, -4.6]} />
      <Mug position={[0.5, 0.8, -4.55]} />

      <WallClock position={[4.42, 2.2, -1.5]} rotation={[0, -HALF_PI, 0]} />
      <Plant position={[3.9, 0, -4.4]} />
      <Plant position={[-3.9, 0, -4.4]} />
      <Plant position={[-3.9, 0, 4.4]} />

      {/* door sign on the workspace side of the east wall */}
      <Sign text="CONFERENCE ROOM" size={[1.1, 0.28]} position={[4.59, 1.65, 1.3]} rotation={[0, HALF_PI, 0]} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* D. MANAGER CABIN                                                    */
/* ------------------------------------------------------------------ */
export function ManagerCabin(props) {
  return (
    <group name="room:manager-cabin" userData={{ roomId: 'manager-cabin' }} {...props}>
      {/* manager sits east of the desk looking out through the glass wall at the bullpen */}
      <Workstation position={MANAGER_DESK.position} rotation={[0, MANAGER_DESK.yaw, 0]} deskWidth={MANAGER_DESK.width} chairMaterial={MAT.leather} clutter={1} />
      <AIColleague
        name="Maya"
        role="Project Manager"
        shirtColor="#7c3aed"
        hairColor="#1f1a18"
        badgeColor="#c8b6ff"
        position={MANAGER_CHAIR}
        rotation={[0, -HALF_PI, 0]}
      />
      <Mug position={[0.45, DESK_TOP, -0.5]} material={MAT.red} />
      <Sign text="REGIONAL MANAGER" size={[0.5, 0.1]} position={[0.24, 0.82, 0.75]} rotation={[0, -HALF_PI, 0]} fg="#ffffff" bg="#1c1d20" />
      <Chair position={[-0.6, 0, -0.3]} rotation={[0, HALF_PI, 0]} />
      <Chair position={[-0.6, 0, 0.7]} rotation={[0, HALF_PI, 0]} />

      <Sofa position={[0.5, 0, -4.45]} width={2.2} material={MAT.leather} />
      <Bookshelf position={[3.75, 0, -3.5]} rotation={[0, -HALF_PI, 0]} />
      <Cabinet position={[3.6, 0, 1.2]} rotation={[0, -HALF_PI, 0]} />
      <Cyl position={[3.6, 1.38, 1.2]} size={[0.1, 0.12, 0.1]} material={MAT.yellow} />

      <Picture position={[0.5, 1.7, 4.92]} rotation={[0, Math.PI, 0]} size={[1.0, 0.7]} material={MAT.noteBlue} />
      <Picture position={[-1.2, 1.6, 4.92]} rotation={[0, Math.PI, 0]} size={[0.5, 0.6]} material={MAT.yellow} />
      <Plant position={[-3.5, 0, -4.4]} />
      <Plant position={[3.5, 0, 4.4]} />
      <Plant position={[-3.5, 0, 4.4]} scale={0.8} />
      <TrashBin position={[1.4, 0, 1.6]} />

      {/* door sign above the cabin door (workspace side) */}
      <Sign text="REGIONAL MANAGER" size={[1.1, 0.26]} position={[-4.09, 2.45, 3.3]} rotation={[0, -HALF_PI, 0]} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* E. BREAK AREA                                                       */
/* ------------------------------------------------------------------ */
export function BreakArea(props) {
  const top = 0.91
  return (
    <group name="room:break-area" userData={{ roomId: 'break-area' }} {...props}>
      {/* kitchenette along the east wall */}
      <Counter position={[3.6, 0, 0.5]} rotation={[0, -HALF_PI, 0]} width={4} />
      <CoffeeMachine position={[3.65, top, -0.9]} rotation={[0, -HALF_PI, 0]} />
      <Mug position={[3.5, top, -0.4]} />
      <Mug position={[3.55, top, -0.25]} material={MAT.red} />
      <Microwave position={[3.65, top, 0.4]} rotation={[0, -HALF_PI, 0]} />
      <Fridge position={[3.5, 0, -3.0]} rotation={[0, -HALF_PI, 0]} />

      {/* vending machines + water cooler on the north wall */}
      <VendingMachine position={[-2.6, 0, -4.45]} />
      <VendingMachine position={[-1.5, 0, -4.45]} material={MAT.vendingBlue} />
      <WaterCooler position={[0, 0, -4.6]} />
      <Sign text={'PLEASE CLEAN UP\nafter yourself'} size={[1.2, 0.45]} position={[1.6, 1.6, -4.92]} fg="#1c1d20" bg="#f6e27a" />

      {/* tables */}
      <RoundTable position={[-1.2, 0, 0.3]} />
      <ChairsAround x={-1.2} z={0.3} count={4} offset={Math.PI / 4} />
      <RoundTable position={[0.8, 0, 3.0]} />
      <ChairsAround x={0.8} z={3.0} count={3} />

      <Plant position={[-3.5, 0, 4.4]} />
      <TrashBin position={[2.9, 0, 3.0]} />

      {/* sign on the workspace side of the wall next to the opening */}
      <Sign text="BREAK ROOM" size={[1.1, 0.28]} position={[-4.09, 1.75, -3.75]} rotation={[0, -HALF_PI, 0]} />
    </group>
  )
}
