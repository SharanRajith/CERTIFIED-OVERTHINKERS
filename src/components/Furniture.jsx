/**
 * Furniture.jsx — reusable low-poly office furniture (Member 1: 3D Environment).
 *
 * CONVENTIONS (all pieces):
 *  - Units are metres. Origin of every piece is the centre of its footprint ON THE FLOOR (y = 0),
 *    except pieces documented as "desk-top" items (Computer, CoffeeMachine, Microwave, Mug...)
 *    whose origin is the surface they sit on.
 *  - The "front" of every piece faces +Z. Seats: the sitter faces +Z.
 *    Wall-mounted items (Whiteboard, ProjectorScreen, Sign, WallClock) sit on a wall and face +Z.
 *  - Every component accepts the normal R3F group props (position, rotation, scale, name, userData…).
 *
 * PERFORMANCE: every mesh re-uses a handful of shared unit geometries (scaled per mesh) and a
 * shared material palette, so the whole office uses ~5 geometries and ~50 materials in total.
 */
import { useMemo } from 'react'
import * as THREE from 'three'

/* ------------------------------------------------------------------ */
/* Shared geometries                                                   */
/* ------------------------------------------------------------------ */
export const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 14),
  sphere: new THREE.IcosahedronGeometry(0.5, 1),
  plane: new THREE.PlaneGeometry(1, 1),
}

/* ------------------------------------------------------------------ */
/* Shared materials                                                    */
/* ------------------------------------------------------------------ */
const std = (color, opts = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...opts })

export const MAT = {
  wood: std('#8a5a33', { roughness: 0.6 }),
  woodLight: std('#b98a5a', { roughness: 0.6 }),
  woodDark: std('#5a3a22', { roughness: 0.55 }),
  metal: std('#a9afb6', { roughness: 0.4, metalness: 0.5 }),
  darkMetal: std('#4a4f56', { roughness: 0.5, metalness: 0.4 }),
  black: std('#1c1d20', { roughness: 0.5 }),
  plastic: std('#c8cbcf', { roughness: 0.6 }),
  white: std('#f2f1ec'),
  cabinet: std('#9aa0a6', { roughness: 0.55, metalness: 0.2 }),
  chair: std('#2d333b'),
  chairBlue: std('#34495e'),
  chairRed: std('#7a2e2e'),
  partition: std('#8794a3', { roughness: 0.95 }),
  screen: std('#4f8fd6', { emissive: '#4f8fd6', emissiveIntensity: 0.9, roughness: 0.3 }),
  screenOff: std('#111316', { roughness: 0.2 }),
  glass: new THREE.MeshStandardMaterial({
    color: '#a9d2ef', transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.1, depthWrite: false,
  }),
  sky: std('#cfe6f7', { emissive: '#bfe0f7', emissiveIntensity: 0.45, roughness: 0.1 }),
  wall: std('#efe9dc', { roughness: 0.95 }),
  wallInterior: std('#e8e2d2', { roughness: 0.95 }),
  wallAccent: std('#1f3a68', { roughness: 0.9 }),
  baseboard: std('#6b5a48'),
  carpet: std('#6c7884', { roughness: 1 }),
  carpetConference: std('#56657a', { roughness: 1 }),
  carpetManager: std('#7a6f63', { roughness: 1 }),
  tile: std('#d9d3c5', { roughness: 0.7 }),
  tileBreak: std('#cdd5cf', { roughness: 0.7 }),
  ground: std('#55595e', { roughness: 1 }),
  mat: std('#2b2f36', { roughness: 1 }),
  door: std('#a8743f', { roughness: 0.6 }),
  red: std('#b23a3a'),
  yellow: std('#e5b93a'),
  foliage: std('#3f7a3c', { roughness: 0.9 }),
  foliageDark: std('#2f5f2e', { roughness: 0.9 }),
  pot: std('#9a5b34'),
  cork: std('#b98b5b', { roughness: 1 }),
  paperBox: std('#d8c7a3'),
  paper: std('#fbfbf8'),
  fridge: std('#e9e9e6', { roughness: 0.35, metalness: 0.15 }),
  counterTop: std('#3b3e42', { roughness: 0.3 }),
  sofa: std('#4c5d70', { roughness: 0.95 }),
  leather: std('#5b3b2a', { roughness: 0.6 }),
  vending: std('#9c1f24', { roughness: 0.5 }),
  vendingBlue: std('#1f4f9c', { roughness: 0.5 }),
  coffee: std('#3a2416', { roughness: 0.2 }),
  waterBlue: new THREE.MeshStandardMaterial({ color: '#7fc3f0', transparent: true, opacity: 0.6, roughness: 0.1 }),
  ceilingLight: new THREE.MeshBasicMaterial({ color: '#fffdf2' }),
  rejoin: std('#19c2b0', { emissive: '#19c2b0', emissiveIntensity: 0.9, roughness: 0.4 }),
  rejoinRing: std('#0d6f66', { emissive: '#0d6f66', emissiveIntensity: 0.5 }),
  marker: std('#f0c419', { emissive: '#f0c419', emissiveIntensity: 0.6 }),
  noteYellow: std('#f6e27a'),
  noteBlue: std('#9fd0f5'),
  notePink: std('#f5a3c0'),
  noteGreen: std('#a8e0a0'),
}
const BOOK_MATS = ['#8e2f2f', '#2f4e8e', '#2f7a4c', '#c9a227', '#5d3a7a', '#d9d4c7'].map((c) => std(c))

/* ------------------------------------------------------------------ */
/* Primitive helpers                                                   */
/* ------------------------------------------------------------------ */
/** Unit box scaled to `size` = [w, h, d]. */
export function Box({ size = [1, 1, 1], material = MAT.plastic, shadow = true, ...props }) {
  return (
    <mesh geometry={GEO.box} material={material} scale={size} castShadow={shadow} receiveShadow {...props} />
  )
}

/** Unit cylinder scaled to `size` = [diameter, height, diameter]. */
export function Cyl({ size = [1, 1, 1], material = MAT.plastic, shadow = true, ...props }) {
  return (
    <mesh geometry={GEO.cyl} material={material} scale={size} castShadow={shadow} receiveShadow {...props} />
  )
}

/* ------------------------------------------------------------------ */
/* Text signs (canvas textures, no external fonts / assets)            */
/* ------------------------------------------------------------------ */
const textureCache = new Map()
export function getTextTexture(text, { fg = '#1f3a68', bg = '#ffffff', aspect = 4, bold = true } = {}) {
  const key = `${text}|${fg}|${bg}|${aspect}|${bold}`
  if (textureCache.has(key)) return textureCache.get(key)
  const width = 512
  const height = Math.max(32, Math.round(width / aspect))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (bg) {
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, width, height)
  }
  const lines = String(text).split('\n')
  const lineH = height / lines.length
  ctx.fillStyle = fg
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  lines.forEach((line, i) => {
    // first line bigger, following lines smaller (subtitle)
    let size = Math.floor(lineH * (i === 0 ? 0.62 : 0.48))
    ctx.font = `${bold && i === 0 ? 'bold ' : ''}${size}px Arial, Helvetica, sans-serif`
    while (ctx.measureText(line).width > width * 0.92 && size > 8) {
      size -= 2
      ctx.font = `${bold && i === 0 ? 'bold ' : ''}${size}px Arial, Helvetica, sans-serif`
    }
    ctx.fillText(line, width / 2, lineH * (i + 0.5))
  })
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  textureCache.set(key, tex)
  return tex
}

/** Flat text sign facing +Z. size = [width, height] in metres. */
export function Sign({ text, size = [2, 0.5], fg = '#1f3a68', bg = '#ffffff', transparent = false, ...props }) {
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: getTextTexture(text, { fg, bg: transparent ? null : bg, aspect: size[0] / size[1] }),
        toneMapped: false,
        transparent,
      }),
    [text, fg, bg, transparent, size[0], size[1]],
  )
  return <mesh geometry={GEO.plane} material={material} scale={[size[0], size[1], 1]} {...props} />
}

/* ------------------------------------------------------------------ */
/* Desks & seating                                                     */
/* ------------------------------------------------------------------ */
export const DESK_HEIGHT = 0.755

export function Desk({ width = 1.6, depth = 0.8, material = MAT.wood, ...props }) {
  return (
    <group {...props}>
      <Box position={[0, 0.735, 0]} size={[width, 0.04, depth]} material={material} />
      <Box position={[-width / 2 + 0.03, 0.36, 0]} size={[0.04, 0.72, depth - 0.04]} material={MAT.darkMetal} />
      <Box position={[width / 2 - 0.23, 0.36, 0]} size={[0.42, 0.7, depth - 0.06]} material={MAT.cabinet} />
      <Box position={[width / 2 - 0.23, 0.5, depth / 2 - 0.02]} size={[0.12, 0.02, 0.02]} material={MAT.metal} />
      <Box position={[width / 2 - 0.23, 0.25, depth / 2 - 0.02]} size={[0.12, 0.02, 0.02]} material={MAT.metal} />
      <Box position={[0, 0.45, -depth / 2 + 0.03]} size={[width - 0.1, 0.5, 0.02]} material={MAT.darkMetal} />
    </group>
  )
}

/** Swivel office chair. Sitter faces +Z. */
export function OfficeChair({ material = MAT.chair, ...props }) {
  return (
    <group {...props}>
      <Cyl position={[0, 0.04, 0]} size={[0.56, 0.04, 0.56]} material={MAT.black} />
      <Cyl position={[0, 0.25, 0]} size={[0.06, 0.38, 0.06]} material={MAT.metal} />
      <Box position={[0, 0.47, 0]} size={[0.5, 0.08, 0.48]} material={material} />
      <Box position={[0, 0.86, -0.23]} size={[0.46, 0.6, 0.06]} material={material} />
      <Box position={[0.27, 0.62, 0]} size={[0.04, 0.04, 0.34]} material={MAT.black} />
      <Box position={[-0.27, 0.62, 0]} size={[0.04, 0.04, 0.34]} material={MAT.black} />
      <Box position={[0.27, 0.54, 0]} size={[0.03, 0.14, 0.03]} material={MAT.black} />
      <Box position={[-0.27, 0.54, 0]} size={[0.03, 0.14, 0.03]} material={MAT.black} />
    </group>
  )
}

/** Four-legged chair (waiting / break room / visitor). Sitter faces +Z. */
export function Chair({ material = MAT.chairBlue, legMaterial = MAT.darkMetal, ...props }) {
  return (
    <group {...props}>
      {[[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].map(([x, z], i) => (
        <Box key={i} position={[x, 0.22, z]} size={[0.04, 0.44, 0.04]} material={legMaterial} />
      ))}
      <Box position={[0, 0.47, 0]} size={[0.46, 0.06, 0.46]} material={material} />
      <Box position={[0, 0.76, -0.21]} size={[0.44, 0.52, 0.05]} material={material} />
    </group>
  )
}

export function Sofa({ width = 2, material = MAT.sofa, ...props }) {
  return (
    <group {...props}>
      <Box position={[0, 0.2, 0]} size={[width, 0.3, 0.85]} material={material} />
      <Box position={[0, 0.41, 0.05]} size={[width - 0.36, 0.13, 0.7]} material={material} />
      <Box position={[0, 0.65, -0.33]} size={[width, 0.6, 0.2]} material={material} />
      <Box position={[width / 2 - 0.09, 0.47, 0]} size={[0.18, 0.45, 0.85]} material={material} />
      <Box position={[-width / 2 + 0.09, 0.47, 0]} size={[0.18, 0.45, 0.85]} material={material} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Electronics                                                         */
/* ------------------------------------------------------------------ */
/** Monitor + keyboard + mouse + small tower. Origin = desk surface. Screen faces +Z (user at +Z). */
export function Computer({ withTower = true, on = true, ...props }) {
  return (
    <group {...props}>
      <Box position={[0, 0.01, -0.05]} size={[0.22, 0.02, 0.16]} material={MAT.black} />
      <Box position={[0, 0.15, -0.07]} size={[0.05, 0.26, 0.04]} material={MAT.black} />
      <Box position={[0, 0.36, -0.04]} size={[0.56, 0.34, 0.04]} material={MAT.black} />
      <Box position={[0, 0.36, -0.018]} size={[0.52, 0.3, 0.005]} material={on ? MAT.screen : MAT.screenOff} shadow={false} />
      <Box position={[0, 0.012, 0.22]} size={[0.45, 0.02, 0.15]} material={MAT.plastic} />
      <Box position={[0.33, 0.015, 0.24]} size={[0.06, 0.03, 0.1]} material={MAT.black} />
      {withTower && <Box position={[-0.55, 0.2, -0.05]} size={[0.18, 0.4, 0.42]} material={MAT.plastic} />}
    </group>
  )
}

export function Phone(props) {
  return (
    <group {...props}>
      <Box position={[0, 0.03, 0]} size={[0.2, 0.06, 0.18]} material={MAT.black} />
      <Box position={[-0.05, 0.075, 0]} size={[0.06, 0.03, 0.18]} material={MAT.darkMetal} />
    </group>
  )
}

/** Desk + computer + office chair. Sitter sits on +Z side facing -Z (toward the monitor). */
export function Workstation({ chairMaterial = MAT.chair, deskWidth = 1.6, clutter = 0, ...props }) {
  return (
    <group {...props}>
      <Desk width={deskWidth} />
      <Computer position={[0, DESK_HEIGHT, -0.12]} rotation={[0, 0, 0]} />
      <OfficeChair position={[0, 0, 0.7]} rotation={[0, Math.PI, 0]} material={chairMaterial} />
      {clutter % 2 === 0 && <Box position={[0.5, DESK_HEIGHT + 0.03, 0.12]} size={[0.22, 0.06, 0.3]} material={MAT.paper} />}
      {clutter % 3 === 0 && <Mug position={[-0.45, DESK_HEIGHT, 0.2]} />}
      {clutter % 3 === 1 && <Phone position={[-0.5, DESK_HEIGHT, 0.05]} />}
    </group>
  )
}

/** Cubicle partition panel, runs along X. */
export function Partition({ width = 1.6, height = 1.25, ...props }) {
  return (
    <group {...props}>
      <Box position={[0, height / 2, 0]} size={[width, height, 0.06]} material={MAT.partition} />
      <Box position={[0, height + 0.015, 0]} size={[width, 0.03, 0.08]} material={MAT.metal} />
    </group>
  )
}

/**
 * Pod of workstations: `cols` desks on the front row (facing -Z) and `cols` on the back row,
 * separated by partitions. Footprint ≈ cols*1.7 wide × 1.8 deep (desks) / 3.0 deep incl. chairs.
 */
export function DeskPod({ cols = 2, seed = 0, ...props }) {
  const pitch = 1.7
  const w = cols * pitch
  const xs = Array.from({ length: cols }, (_, i) => (i - (cols - 1) / 2) * pitch)
  return (
    <group {...props}>
      {xs.map((x, i) => (
        <Workstation key={`f${i}`} position={[x, 0, 0.5]} clutter={seed + i} />
      ))}
      {xs.map((x, i) => (
        <Workstation key={`b${i}`} position={[x, 0, -0.5]} rotation={[0, Math.PI, 0]} clutter={seed + i + 1} />
      ))}
      <Partition width={w} position={[0, 0, 0]} />
      {xs.slice(1).map((x, i) => (
        <Partition key={`d${i}`} width={1.8} height={1.1} position={[x - pitch / 2, 0, 0]} rotation={[0, Math.PI / 2, 0]} />
      ))}
      <Partition width={1.8} position={[-w / 2, 0, 0]} rotation={[0, Math.PI / 2, 0]} />
      <Partition width={1.8} position={[w / 2, 0, 0]} rotation={[0, Math.PI / 2, 0]} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Storage                                                             */
/* ------------------------------------------------------------------ */
export function Cabinet({ drawers = 4, ...props }) {
  const dh = 0.33
  const h = drawers * dh
  return (
    <group {...props}>
      <Box position={[0, h / 2, 0]} size={[0.46, h, 0.62]} material={MAT.cabinet} />
      {Array.from({ length: drawers }, (_, i) => (
        <group key={i}>
          <Box position={[0, dh * i + dh * 0.62, 0.315]} size={[0.16, 0.03, 0.02]} material={MAT.metal} shadow={false} />
          {i > 0 && <Box position={[0, dh * i, 0.311]} size={[0.44, 0.01, 0.005]} material={MAT.darkMetal} shadow={false} />}
        </group>
      ))}
    </group>
  )
}

export function Bookshelf({ width = 1.2, height = 1.9, ...props }) {
  const shelves = 4
  const step = (height - 0.1) / shelves
  return (
    <group {...props}>
      <Box position={[0, height / 2, -0.17]} size={[width, height, 0.02]} material={MAT.woodDark} />
      <Box position={[-width / 2 + 0.02, height / 2, 0]} size={[0.04, height, 0.36]} material={MAT.woodDark} />
      <Box position={[width / 2 - 0.02, height / 2, 0]} size={[0.04, height, 0.36]} material={MAT.woodDark} />
      {Array.from({ length: shelves + 1 }, (_, i) => (
        <Box key={i} position={[0, 0.05 + i * step, 0]} size={[width, 0.03, 0.36]} material={MAT.woodDark} />
      ))}
      {Array.from({ length: shelves }, (_, s) =>
        Array.from({ length: 6 }, (_, b) => {
          const bh = 0.2 + ((s * 7 + b * 3) % 5) * 0.025
          return (
            <Box
              key={`${s}-${b}`}
              position={[-width / 2 + 0.14 + b * ((width - 0.3) / 6), 0.065 + s * step + bh / 2, 0]}
              size={[0.1, bh, 0.26]}
              material={BOOK_MATS[(s + b * 2) % BOOK_MATS.length]}
              shadow={false}
            />
          )
        }),
      )}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Tables                                                              */
/* ------------------------------------------------------------------ */
export function MeetingTable({ width = 4.2, depth = 1.5, ...props }) {
  return (
    <group {...props}>
      <Box position={[0, 0.74, 0]} size={[width, 0.06, depth]} material={MAT.woodDark} />
      <Box position={[-width / 3, 0.36, 0]} size={[0.35, 0.7, depth * 0.45]} material={MAT.darkMetal} />
      <Box position={[width / 3, 0.36, 0]} size={[0.35, 0.7, depth * 0.45]} material={MAT.darkMetal} />
    </group>
  )
}

export function RoundTable({ diameter = 1, ...props }) {
  return (
    <group {...props}>
      <Cyl position={[0, 0.74, 0]} size={[diameter, 0.04, diameter]} material={MAT.white} />
      <Cyl position={[0, 0.37, 0]} size={[0.08, 0.72, 0.08]} material={MAT.metal} />
      <Cyl position={[0, 0.02, 0]} size={[0.55, 0.04, 0.55]} material={MAT.darkMetal} />
    </group>
  )
}

export function CoffeeTable({ width = 1.1, depth = 0.55, ...props }) {
  return (
    <group {...props}>
      <Box position={[0, 0.4, 0]} size={[width, 0.05, depth]} material={MAT.woodLight} />
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], i) => (
        <Box key={i} position={[sx * (width / 2 - 0.05), 0.19, sz * (depth / 2 - 0.05)]} size={[0.04, 0.38, 0.04]} material={MAT.woodDark} />
      ))}
      <Box position={[0.2, 0.44, 0]} size={[0.3, 0.02, 0.22]} material={MAT.paper} />
    </group>
  )
}

/** Reception desk with a raised transaction counter on the visitor side (+Z). */
export function ReceptionDesk({ width = 2.6, ...props }) {
  return (
    <group {...props}>
      <Box position={[0, 0.74, 0]} size={[width - 0.2, 0.05, 0.8]} material={MAT.wood} />
      <Box position={[0, 0.56, 0.42]} size={[width, 1.12, 0.06]} material={MAT.woodLight} />
      <Box position={[0, 1.14, 0.5]} size={[width + 0.1, 0.05, 0.32]} material={MAT.woodDark} />
      <Box position={[width / 2 - 0.03, 0.56, 0]} size={[0.06, 1.12, 0.9]} material={MAT.woodLight} />
      <Box position={[-width / 2 + 0.03, 0.56, 0]} size={[0.06, 1.12, 0.9]} material={MAT.woodLight} />
      <Box position={[width / 2 - 0.35, 0.36, -0.02]} size={[0.45, 0.7, 0.7]} material={MAT.cabinet} />
      <Sign text="RECEPTION" size={[1.2, 0.24]} position={[0, 0.82, 0.452]} fg="#ffffff" bg="#1f3a68" />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Break room                                                          */
/* ------------------------------------------------------------------ */
/** Kitchen counter with base cabinets, sink and wall cabinets. Front faces +Z, length along X. */
export function Counter({ width = 3, depth = 0.65, withUpperCabinets = true, ...props }) {
  const doors = Math.max(2, Math.round(width / 0.6))
  return (
    <group {...props}>
      <Box position={[0, 0.43, 0]} size={[width, 0.86, depth]} material={MAT.white} />
      <Box position={[0, 0.89, 0]} size={[width + 0.04, 0.04, depth + 0.04]} material={MAT.counterTop} />
      {Array.from({ length: doors }, (_, i) => {
        const x = -width / 2 + (i + 0.5) * (width / doors)
        return (
          <group key={i}>
            <Box position={[x, 0.45, depth / 2 + 0.005]} size={[width / doors - 0.03, 0.75, 0.01]} material={MAT.fridge} shadow={false} />
            <Box position={[x + width / doors / 2 - 0.08, 0.68, depth / 2 + 0.02]} size={[0.02, 0.12, 0.02]} material={MAT.metal} shadow={false} />
          </group>
        )
      })}
      <Box position={[width * 0.25, 0.905, 0]} size={[0.55, 0.02, 0.4]} material={MAT.metal} shadow={false} />
      <Box position={[width * 0.25, 1.0, -0.22]} size={[0.03, 0.2, 0.03]} material={MAT.metal} />
      <Box position={[width * 0.25, 1.09, -0.15]} size={[0.03, 0.03, 0.16]} material={MAT.metal} />
      {withUpperCabinets && (
        <Box position={[0, 1.9, -depth / 2 + 0.18]} size={[width, 0.7, 0.35]} material={MAT.white} />
      )}
    </group>
  )
}

/** Origin = counter surface. */
export function CoffeeMachine(props) {
  return (
    <group {...props}>
      <Box position={[0, 0.02, 0]} size={[0.32, 0.04, 0.32]} material={MAT.black} />
      <Box position={[0, 0.22, -0.08]} size={[0.32, 0.44, 0.16]} material={MAT.black} />
      <Box position={[0, 0.42, 0.04]} size={[0.32, 0.06, 0.24]} material={MAT.black} />
      <Cyl position={[0, 0.11, 0.07]} size={[0.15, 0.16, 0.15]} material={MAT.coffee} />
      <Box position={[0.1, 0.3, 0.005]} size={[0.04, 0.04, 0.01]} material={MAT.red} shadow={false} />
    </group>
  )
}

/** Origin = counter surface. */
export function Microwave(props) {
  return (
    <group {...props}>
      <Box position={[0, 0.15, 0]} size={[0.5, 0.3, 0.36]} material={MAT.plastic} />
      <Box position={[-0.06, 0.15, 0.181]} size={[0.3, 0.22, 0.005]} material={MAT.screenOff} shadow={false} />
    </group>
  )
}

export function Fridge(props) {
  return (
    <group {...props}>
      <Box position={[0, 0.9, 0]} size={[0.8, 1.8, 0.75]} material={MAT.fridge} />
      <Box position={[0, 1.25, 0.376]} size={[0.78, 0.012, 0.005]} material={MAT.darkMetal} shadow={false} />
      <Box position={[0.32, 1.5, 0.4]} size={[0.03, 0.35, 0.03]} material={MAT.metal} />
      <Box position={[0.32, 0.85, 0.4]} size={[0.03, 0.45, 0.03]} material={MAT.metal} />
    </group>
  )
}

export function VendingMachine({ material = MAT.vending, ...props }) {
  const items = [MAT.yellow, MAT.red, MAT.noteBlue, MAT.noteGreen]
  return (
    <group {...props}>
      <Box position={[0, 0.95, 0]} size={[0.95, 1.9, 0.8]} material={material} />
      <Box position={[-0.12, 1.15, 0.401]} size={[0.6, 1.2, 0.01]} material={MAT.screenOff} shadow={false} />
      {[0, 1, 2, 3].map((r) =>
        [0, 1, 2, 3].map((c) => (
          <Box key={`${r}${c}`} position={[-0.33 + c * 0.14, 0.7 + r * 0.28, 0.38]} size={[0.1, 0.14, 0.04]} material={items[(r + c) % 4]} shadow={false} />
        )),
      )}
      <Box position={[0.33, 1.3, 0.405]} size={[0.16, 0.4, 0.01]} material={MAT.black} shadow={false} />
      <Box position={[0, 0.35, 0.405]} size={[0.6, 0.18, 0.01]} material={MAT.black} shadow={false} />
    </group>
  )
}

export function WaterCooler(props) {
  return (
    <group {...props}>
      <Box position={[0, 0.5, 0]} size={[0.36, 1.0, 0.36]} material={MAT.white} />
      <Cyl position={[0, 1.24, 0]} size={[0.3, 0.46, 0.3]} material={MAT.waterBlue} shadow={false} />
      <Box position={[0, 0.85, 0.19]} size={[0.06, 0.06, 0.04]} material={MAT.vendingBlue} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Office equipment & decor                                            */
/* ------------------------------------------------------------------ */
export function Copier(props) {
  return (
    <group {...props}>
      <Box position={[0, 0.5, 0]} size={[1.0, 1.0, 0.65]} material={MAT.plastic} />
      <Box position={[0, 1.05, 0]} size={[1.0, 0.1, 0.65]} material={MAT.white} />
      <Box position={[0.3, 1.12, 0.2]} size={[0.3, 0.04, 0.2]} material={MAT.black} />
      {[0.2, 0.45, 0.7].map((y) => (
        <Box key={y} position={[0, y, 0.326]} size={[0.9, 0.01, 0.005]} material={MAT.darkMetal} shadow={false} />
      ))}
      <Box position={[0.6, 0.78, 0]} size={[0.22, 0.03, 0.4]} material={MAT.plastic} />
    </group>
  )
}

/** Stack of copy-paper boxes. */
export function PaperBoxes({ count = 3, ...props }) {
  return (
    <group {...props}>
      {Array.from({ length: count }, (_, i) => (
        <group key={i} position={[0, i * 0.27, 0]} rotation={[0, (i % 2) * 0.15, 0]}>
          <Box position={[0, 0.13, 0]} size={[0.45, 0.26, 0.3]} material={MAT.paperBox} />
          <Box position={[0, 0.13, 0.151]} size={[0.3, 0.08, 0.005]} material={MAT.wallAccent} shadow={false} />
        </group>
      ))}
    </group>
  )
}

export function Plant({ scale = 1, ...props }) {
  return (
    <group scale={scale} {...props}>
      <Cyl position={[0, 0.2, 0]} size={[0.4, 0.4, 0.4]} material={MAT.pot} />
      <mesh geometry={GEO.sphere} material={MAT.foliage} position={[0, 0.75, 0]} scale={[0.7, 0.8, 0.7]} castShadow />
      <mesh geometry={GEO.sphere} material={MAT.foliageDark} position={[0.12, 1.05, 0.05]} scale={[0.45, 0.5, 0.45]} castShadow />
    </group>
  )
}

export function TrashBin(props) {
  return <Cyl size={[0.3, 0.36, 0.3]} position={[0, 0.18, 0]} material={MAT.darkMetal} {...props} />
}

/** Origin = surface. */
export function Mug({ material = MAT.white, ...props }) {
  return (
    <group {...props}>
      <Cyl position={[0, 0.05, 0]} size={[0.08, 0.1, 0.08]} material={material} />
      <Box position={[0.05, 0.05, 0]} size={[0.02, 0.06, 0.02]} material={material} />
    </group>
  )
}

/** Wall-mounted, faces +Z. Origin = wall surface at floor level. */
export function Whiteboard({ width = 2.4, height = 1.2, centerY = 1.5, ...props }) {
  return (
    <group {...props}>
      <Box position={[0, centerY, 0.015]} size={[width + 0.06, height + 0.06, 0.03]} material={MAT.metal} />
      <Box position={[0, centerY, 0.032]} size={[width, height, 0.005]} material={MAT.paper} shadow={false} />
      <Box position={[-0.4, centerY + 0.3, 0.036]} size={[0.9, 0.025, 0.002]} material={MAT.vendingBlue} shadow={false} />
      <Box position={[-0.55, centerY + 0.15, 0.036]} size={[0.6, 0.02, 0.002]} material={MAT.black} shadow={false} />
      <Box position={[-0.5, centerY, 0.036]} size={[0.7, 0.02, 0.002]} material={MAT.black} shadow={false} />
      <Box position={[0.55, centerY - 0.05, 0.036]} size={[0.6, 0.4, 0.002]} material={MAT.noteYellow} shadow={false} />
      <Box position={[0.3, centerY - 0.3, 0.036]} size={[0.9, 0.02, 0.002]} material={MAT.red} shadow={false} />
      <Box position={[0, centerY - height / 2 - 0.04, 0.06]} size={[width * 0.6, 0.03, 0.08]} material={MAT.metal} />
    </group>
  )
}

/** Wall-mounted pull-down projector screen with a "slide". Faces +Z. */
export function ProjectorScreen({ width = 2.6, title = 'DUNDER MIFFLIN\nQuarterly Sales Review', ...props }) {
  return (
    <group {...props}>
      <Box position={[0, 2.5, 0.07]} size={[width + 0.15, 0.1, 0.1]} material={MAT.darkMetal} />
      <Box position={[0, 1.7, 0.05]} size={[width, 1.5, 0.01]} material={MAT.paper} shadow={false} />
      <Sign text={title} size={[width * 0.8, width * 0.8 * 0.4]} position={[0, 1.75, 0.056]} fg="#1f3a68" bg="#eef3fb" />
    </group>
  )
}

/** Table-top projector, lens towards +Z. Origin = table surface. */
export function Projector(props) {
  return (
    <group {...props}>
      <Box position={[0, 0.05, 0]} size={[0.3, 0.1, 0.25]} material={MAT.plastic} />
      <Cyl position={[0.07, 0.05, 0.13]} rotation={[Math.PI / 2, 0, 0]} size={[0.07, 0.03, 0.07]} material={MAT.black} />
    </group>
  )
}

/** Wall clock, faces +Z. Origin = clock centre on the wall. */
export function WallClock(props) {
  return (
    <group {...props}>
      <Cyl rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.02]} size={[0.38, 0.04, 0.38]} material={MAT.black} />
      <Cyl rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.041]} size={[0.33, 0.005, 0.33]} material={MAT.paper} shadow={false} />
      <Box position={[0, 0.05, 0.046]} size={[0.015, 0.1, 0.004]} material={MAT.black} shadow={false} />
      <Box position={[0.06, 0, 0.046]} size={[0.12, 0.012, 0.004]} material={MAT.black} shadow={false} />
    </group>
  )
}

/** Framed picture, faces +Z. Origin = picture centre on the wall. */
export function Picture({ size = [0.7, 0.5], material = MAT.noteBlue, ...props }) {
  return (
    <group {...props}>
      <Box position={[0, 0, 0.015]} size={[size[0], size[1], 0.03]} material={MAT.woodDark} />
      <Box position={[0, 0, 0.032]} size={[size[0] - 0.08, size[1] - 0.08, 0.004]} material={material} shadow={false} />
    </group>
  )
}
