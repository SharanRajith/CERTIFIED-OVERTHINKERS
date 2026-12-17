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
  taper: new THREE.CylinderGeometry(0.5, 0.42, 1, 14), // wider at the top (bins)
}

/* ------------------------------------------------------------------ */
/* Procedural textures (generated once on canvases, no image assets)   */
/* ------------------------------------------------------------------ */
// Detail textures are greyscale (≈0.8–1.0) stored as linear data, so ONE texture can be
// shared by many materials and tinted by each material's colour. Total ≈ 2.5 MB of GPU memory.
const HAS_DOM = typeof document !== 'undefined'

function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Tileable value noise: returns n(x, y) in [0,1] for pixel coords, wrapping every `size` px. */
function makeNoise(size, cells, seed) {
  const r = rng(seed)
  const grid = Array.from({ length: cells * cells }, r)
  const at = (i, j) => grid[((j + cells) % cells) * cells + ((i + cells) % cells)]
  const s = (t) => t * t * (3 - 2 * t)
  return (x, y) => {
    const fx = (x / size) * cells
    const fy = (y / size) * cells
    const i = Math.floor(fx)
    const j = Math.floor(fy)
    const u = s(fx - i)
    const v = s(fy - j)
    const a = at(i, j) + (at(i + 1, j) - at(i, j)) * u
    const b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u
    return a + (b - a) * v
  }
}

/** Builds a greyscale texture from fn(x, y) → value in [0,1]. */
function greyTexture(size, fn, repeat = [1, 1]) {
  if (!HAS_DOM) return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const v = Math.max(0, Math.min(255, fn(x, y) * 255))
      const k = (y * size + x) * 4
      img.data[k] = img.data[k + 1] = img.data[k + 2] = v
      img.data[k + 3] = 255
    }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.NoColorSpace
  tex.anisotropy = 8
  tex.repeat.set(repeat[0], repeat[1])
  return tex
}

function buildTextures() {
  // wood grain: bands run along U (the long side of desk tops / panels)
  const wn = makeNoise(256, 8, 11)
  const wf = makeNoise(256, 64, 12)
  const wood = greyTexture(256, (x, y) => {
    const t = (y / 256) * 9 + wn(x, y) * 1.3 + 0.25 * Math.sin((x / 256) * Math.PI * 4)
    const ring = 0.5 + 0.5 * Math.sin(t * Math.PI * 2)
    const fibre = wf(x * 0.25, y * 4) // long thin streaks
    const line = ring < 0.06 ? -0.12 : 0
    return 0.64 + 0.24 * ring * ring + 0.12 * fibre + line
  })

  // woven fabric (cubicle panels, chairs, sofas)
  const fn = makeNoise(128, 16, 21)
  const fabric = greyTexture(
    128,
    (x, y) => 0.74 + ((x + (y % 2)) % 2 ? 0.1 : 0) + ((y >> 1) % 2 ? 0.04 : 0) + fn(x, y) * 0.12,
    [3, 3],
  )

  // carpet: fine speckle + mottling + faint carpet-tile seams (texture = 1 m, tiles 0.5 m)
  const cr = rng(31)
  const cn = makeNoise(256, 8, 32)
  const carpet = greyTexture(256, (x, y) => {
    const seam = x % 128 < 2 || y % 128 < 2 ? -0.1 : 0
    const turn = ((x >> 7) + (y >> 7)) % 2 ? 0.05 : 0 // alternating carpet-tile pile direction
    return 0.72 + cr() * 0.16 + cn(x, y) * 0.08 + seam + turn
  })

  // floor tiles: 2 × 2 tiles with grout (texture = 1.2 m → 0.6 m tiles)
  const tr = rng(41)
  const tn = makeNoise(256, 4, 42)
  const tile = greyTexture(256, (x, y) => {
    const gx = x % 128
    const gy = y % 128
    if (gx < 2 || gy < 2) return 0.6
    const shade = ((x >> 7) + (y >> 7)) % 2 ? 0.02 : 0
    return 0.93 + tn(x, y) * 0.05 + cr() * 0.015 - shade + (gx < 4 || gy < 4 ? 0.03 : 0) - tr() * 0.005
  })

  // painted wall: very subtle roller mottling (texture = 2 m)
  const pn = makeNoise(256, 6, 51)
  const pr = rng(52)
  const paint = greyTexture(256, (x, y) => 0.92 + pn(x, y) * 0.065 + pr() * 0.018)

  // leather: soft grain + creases
  const ln = makeNoise(128, 32, 61)
  const lc = makeNoise(128, 6, 62)
  const leather = greyTexture(128, (x, y) => 0.82 + ln(x, y) * 0.1 + Math.abs(lc(x, y) - 0.5) * 0.16, [2, 2])

  // brushed metal: horizontal streaks
  const mr = rng(71)
  const rows = Array.from({ length: 128 }, mr)
  const mn = makeNoise(128, 32, 72)
  const brushed = greyTexture(128, (x, y) => 0.86 + rows[y] * 0.08 + mn(x * 0.1, y) * 0.06)

  // speckle (granite counter tops, asphalt, concrete)
  const sr = rng(81)
  const sn = makeNoise(256, 16, 82)
  const speckle = greyTexture(256, (x, y) => {
    const r = sr()
    return 0.78 + sn(x, y) * 0.12 + (r > 0.97 ? 0.18 : r < 0.03 ? -0.15 : r * 0.06)
  })

  // window view: sky gradient, clouds, distant tree line and parking lot (colour texture)
  let sky = null
  if (HAS_DOM) {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 192
    const g = c.getContext('2d')
    const grad = g.createLinearGradient(0, 0, 0, 192)
    grad.addColorStop(0, '#7fb6e6')
    grad.addColorStop(0.62, '#d6ecfb')
    g.fillStyle = grad
    g.fillRect(0, 0, 256, 192)
    const r = rng(91)
    g.fillStyle = 'rgba(255,255,255,0.75)'
    for (let i = 0; i < 7; i++) {
      const x = r() * 256
      const y = 20 + r() * 60
      g.beginPath()
      g.ellipse(x, y, 25 + r() * 30, 7 + r() * 6, 0, 0, Math.PI * 2)
      g.fill()
    }
    g.fillStyle = '#4f6b45'
    for (let x = -10; x < 270; x += 14) {
      g.beginPath()
      g.arc(x, 128 + r() * 6, 12 + r() * 8, 0, Math.PI * 2)
      g.fill()
    }
    g.fillStyle = '#7a7f86'
    g.fillRect(0, 140, 256, 52)
    g.fillStyle = '#e8e8e0'
    for (let x = 8; x < 256; x += 36) g.fillRect(x, 150, 3, 30)
    sky = new THREE.CanvasTexture(c)
    sky.colorSpace = THREE.SRGBColorSpace
  }

  return { wood, fabric, carpet, tile, paint, leather, brushed, speckle, sky }
}

export const TEX = buildTextures()

/* ------------------------------------------------------------------ */
/* Shared materials                                                    */
/* ------------------------------------------------------------------ */
const std = (color, opts = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...opts })

export const MAT = {
  wood: std('#9a6438', { roughness: 0.55, map: TEX.wood }),
  woodLight: std('#cc9a66', { roughness: 0.55, map: TEX.wood }),
  woodDark: std('#6a432a', { roughness: 0.5, map: TEX.wood }),
  metal: std('#b8bec5', { roughness: 0.35, metalness: 0.7, map: TEX.brushed }),
  darkMetal: std('#4e535b', { roughness: 0.45, metalness: 0.55, map: TEX.brushed }),
  black: std('#1c1d20', { roughness: 0.5 }),
  plastic: std('#c8cbcf', { roughness: 0.6 }),
  white: std('#f2f1ec'),
  cabinet: std('#8d939b', { roughness: 0.55, metalness: 0.2, map: TEX.brushed }),
  chair: std('#30363f', { roughness: 0.95, map: TEX.fabric }),
  chairBlue: std('#3a5068', { roughness: 0.95, map: TEX.fabric }),
  chairRed: std('#86333a', { roughness: 0.95, map: TEX.fabric }),
  partition: std('#9099a5', { roughness: 1, map: TEX.fabric }),
  screen: std('#4f8fd6', { emissive: '#4f8fd6', emissiveIntensity: 0.9, roughness: 0.15 }),
  screenOff: std('#111316', { roughness: 0.12 }),
  glass: new THREE.MeshPhysicalMaterial({
    color: '#d4ecfa', transparent: true, opacity: 0.22, roughness: 0.03, metalness: 0,
    clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6, depthWrite: false,
  }),
  sky: std('#ffffff', {
    map: TEX.sky, emissive: '#ffffff', emissiveMap: TEX.sky, emissiveIntensity: 0.55, roughness: 0.06, envMapIntensity: 0.6,
  }),
  wall: std('#f4eee2', { roughness: 0.92, map: TEX.paint }),
  wallInterior: std('#efe9da', { roughness: 0.92, map: TEX.paint }),
  wallAccent: std('#1f3a68', { roughness: 0.9 }),
  baseboard: std('#6b5a48'),
  carpet: std('#76838f', { roughness: 1, map: TEX.carpet }),
  carpetConference: std('#5e6e84', { roughness: 1, map: TEX.carpet }),
  carpetManager: std('#857868', { roughness: 1, map: TEX.carpet }),
  tile: std('#e6e0d2', { roughness: 0.45, map: TEX.tile }),
  tileBreak: std('#d8e0da', { roughness: 0.45, map: TEX.tile }),
  ground: std('#5c6066', { roughness: 1, map: TEX.speckle }),
  concrete: std('#c3c3bd', { roughness: 0.95, map: TEX.speckle }),
  mat: std('#2b2f36', { roughness: 1, map: TEX.carpet }),
  rug: std('#27406b', { roughness: 1, map: TEX.fabric }),
  door: std('#b47c44', { roughness: 0.55, map: TEX.wood }),
  ledStrip: new THREE.MeshBasicMaterial({ color: '#ffe7b8', toneMapped: false }),
  wallWasher: new THREE.MeshBasicMaterial({ color: '#fff3d6', transparent: true, opacity: 0.55, depthWrite: false }),
  red: std('#b23a3a'),
  yellow: std('#e5b93a'),
  foliage: std('#3f7a3c', { roughness: 0.9 }),
  foliageDark: std('#2f5f2e', { roughness: 0.9 }),
  pot: std('#9a5b34'),
  cork: std('#cf9c6c', { roughness: 1, map: TEX.speckle }),
  paperBox: std('#d8c7a3'),
  paper: std('#fbfbf8'),
  fridge: std('#ecece9', { roughness: 0.3, metalness: 0.2 }),
  counterTop: std('#45484d', { roughness: 0.25, map: TEX.speckle }),
  sofa: std('#52647a', { roughness: 0.95, map: TEX.fabric }),
  leather: std('#6a4430', { roughness: 0.45, map: TEX.leather }),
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

/**
 * Box whose UVs are in world units (1 UV = `tile` metres) so textures keep a real-world scale
 * on large surfaces (floors, walls) instead of stretching. Geometries are cached by size.
 */
const worldGeoCache = new Map()
export function worldBoxGeometry(w, h, d, tile = 1) {
  const key = `${w}|${h}|${d}|${tile}`
  if (worldGeoCache.has(key)) return worldGeoCache.get(key)
  const g = new THREE.BoxGeometry(w, h, d)
  const uv = g.attributes.uv
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z (4 vertices each)
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]
  for (let f = 0; f < 6; f++)
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i
      uv.setXY(k, (uv.getX(k) * dims[f][0]) / tile, (uv.getY(k) * dims[f][1]) / tile)
    }
  worldGeoCache.set(key, g)
  return g
}

export function WorldBox({ size = [1, 1, 1], tile = 1, material = MAT.plastic, shadow = true, ...props }) {
  const geometry = worldBoxGeometry(size[0], size[1], size[2], tile)
  return <mesh geometry={geometry} material={material} castShadow={shadow} receiveShadow {...props} />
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

/** High-resolution branded company sign (navy panel, letter-spaced wordmark). Faces +Z. */
let logoTexture = null
function getLogoTexture() {
  if (logoTexture || !HAS_DOM) return logoTexture
  const W = 1024
  const H = 288
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  const bg = g.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#24467d')
  bg.addColorStop(1, '#172f57')
  g.fillStyle = bg
  g.fillRect(0, 0, W, H)
  g.strokeStyle = 'rgba(255,255,255,0.55)'
  g.lineWidth = 3
  g.strokeRect(14, 14, W - 28, H - 28)
  g.fillStyle = '#ffffff'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  let fs = 104
  g.font = `bold ${fs}px Georgia, "Times New Roman", serif`
  if ('letterSpacing' in g) g.letterSpacing = '6px'
  while (g.measureText('DUNDER MIFFLIN').width > W - 110 && fs > 40) {
    fs -= 4
    g.font = `bold ${fs}px Georgia, "Times New Roman", serif`
  }
  g.fillText('DUNDER MIFFLIN', W / 2, 112)
  if ('letterSpacing' in g) g.letterSpacing = '10px'
  g.fillRect(W / 2 - 300, 172, 600, 3)
  g.font = '38px Arial, Helvetica, sans-serif'
  g.fillText('PAPER COMPANY, INC.', W / 2, 212)
  g.font = 'italic 28px Georgia, serif'
  if ('letterSpacing' in g) g.letterSpacing = '2px'
  g.fillStyle = '#cfdcf0'
  g.fillText('Scranton Branch', W / 2, 252)
  logoTexture = new THREE.CanvasTexture(c)
  logoTexture.colorSpace = THREE.SRGBColorSpace
  logoTexture.anisotropy = 8
  return logoTexture
}

export function LogoSign({ width = 3.9, ...props }) {
  const material = useMemo(() => new THREE.MeshBasicMaterial({ map: getLogoTexture(), toneMapped: false }), [])
  const h = (width * 288) / 1024
  return (
    <group {...props}>
      <Box position={[0, 0, 0.02]} size={[width + 0.12, h + 0.12, 0.04]} material={MAT.metal} />
      <mesh geometry={GEO.plane} material={material} position={[0, 0, 0.042]} scale={[width, h, 1]} />
    </group>
  )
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

/** Chair offset from the desk centre (sitter on the +Z side, facing -Z). */
export const WORKSTATION_CHAIR_OFFSET = 0.7

/** Desk + computer + office chair. Sitter sits on +Z side facing -Z (toward the monitor). */
export function Workstation({ chairMaterial = MAT.chair, deskWidth = 1.6, clutter = 0, ...props }) {
  return (
    <group {...props}>
      <Desk width={deskWidth} />
      <Computer position={[0, DESK_HEIGHT, -0.12]} rotation={[0, 0, 0]} />
      <OfficeChair position={[0, 0, WORKSTATION_CHAIR_OFFSET]} rotation={[0, Math.PI, 0]} material={chairMaterial} />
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
export const DESK_POD_PITCH = 1.7 // desk-to-desk spacing along X
export const DESK_POD_ROW_OFFSET = 0.5 // desk centre distance from the central partition

/**
 * Pod-local seat of one workstation in a DeskPod (same maths DeskPod renders with).
 * row "front" = +Z side (sitter faces -Z), "back" = -Z side (sitter faces +Z).
 * Returns { desk, chair, aisle } where aisle is a free standing spot behind the chair.
 */
export function deskPodSeat({ cols = 2, col = 0, row = 'front' } = {}) {
  const x = (col - (cols - 1) / 2) * DESK_POD_PITCH
  const s = row === 'front' ? 1 : -1
  return {
    desk: [x, 0, s * DESK_POD_ROW_OFFSET],
    chair: [x, 0, s * (DESK_POD_ROW_OFFSET + WORKSTATION_CHAIR_OFFSET)],
    aisle: [x, 0, s * (DESK_POD_ROW_OFFSET + WORKSTATION_CHAIR_OFFSET + 0.8)],
  }
}

export function DeskPod({ cols = 2, seed = 0, ...props }) {
  const pitch = DESK_POD_PITCH
  const w = cols * pitch
  const xs = Array.from({ length: cols }, (_, i) => (i - (cols - 1) / 2) * pitch)
  return (
    <group {...props}>
      {xs.map((x, i) => (
        <Workstation key={`f${i}`} position={[x, 0, DESK_POD_ROW_OFFSET]} clutter={seed + i} />
      ))}
      {xs.map((x, i) => (
        <Workstation key={`b${i}`} position={[x, 0, -DESK_POD_ROW_OFFSET]} rotation={[0, Math.PI, 0]} clutter={seed + i + 1} />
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
      <Box position={[0, 1.14, 0.5]} size={[width + 0.1, 0.05, 0.32]} material={MAT.counterTop} />
      {/* warm LED strip under the counter lip + brushed-metal kick plate + navy accent band */}
      <Box position={[0, 1.108, 0.63]} size={[width + 0.06, 0.015, 0.02]} material={MAT.ledStrip} shadow={false} />
      <Box position={[0, 0.06, 0.456]} size={[width, 0.12, 0.012]} material={MAT.metal} shadow={false} />
      <Box position={[0, 0.82, 0.452]} size={[width, 0.34, 0.008]} material={MAT.wallAccent} shadow={false} />
      <Box position={[width / 2 - 0.03, 0.56, 0]} size={[0.06, 1.12, 0.9]} material={MAT.woodLight} />
      <Box position={[-width / 2 + 0.03, 0.56, 0]} size={[0.06, 1.12, 0.9]} material={MAT.woodLight} />
      <Box position={[width / 2 - 0.35, 0.36, -0.02]} size={[0.45, 0.7, 0.7]} material={MAT.cabinet} />
      <Sign text="RECEPTION" size={[1.2, 0.24]} position={[0, 0.82, 0.458]} fg="#ffffff" bg="#1f3a68" />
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

/** Office wastebasket: tapered metal body, white liner folded over the rim, open top. Origin = floor. */
export function TrashBin(props) {
  return (
    <group {...props}>
      <mesh geometry={GEO.taper} material={MAT.darkMetal} position={[0, 0.17, 0]} scale={[0.3, 0.34, 0.3]} castShadow receiveShadow />
      <Cyl position={[0, 0.335, 0]} size={[0.312, 0.05, 0.312]} material={MAT.paper} />
      <Cyl position={[0, 0.362, 0]} size={[0.26, 0.004, 0.26]} material={MAT.black} shadow={false} />
      <mesh geometry={GEO.sphere} material={MAT.paper} position={[0.04, 0.37, -0.03]} scale={0.08} castShadow />
    </group>
  )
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

/**
 * Low-poly AI Colleague NPC with role nameplate & glowing station ring.
 * Origin = floor (y = 0), faces +Z.
 */
export function AIColleague({
  name = 'Assistant',
  role = 'AI Colleague',
  shirtColor = '#34495e',
  hairColor = '#2c221e',
  skinColor = '#f1c29b',
  badgeColor = '#19c2b0',
  ...props
}) {
  const mats = useMemo(
    () => ({
      shirt: new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.65 }),
      hair: new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.85 }),
      skin: new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.6 }),
      badge: new THREE.MeshStandardMaterial({
        color: badgeColor,
        emissive: badgeColor,
        emissiveIntensity: 0.7,
        roughness: 0.3,
      }),
      ring: new THREE.MeshBasicMaterial({
        color: badgeColor,
        transparent: true,
        opacity: 0.65,
      }),
    }),
    [shirtColor, hairColor, skinColor, badgeColor],
  )

  return (
    <group name={`npc:${name.toLowerCase()}`} {...props}>
      {/* Floor presence ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0]} material={mats.ring}>
        <ringGeometry args={[0.38, 0.48, 28]} />
      </mesh>

      {/* Legs */}
      <Box position={[-0.1, 0.28, 0]} size={[0.14, 0.56, 0.16]} material={MAT.black} />
      <Box position={[0.1, 0.28, 0]} size={[0.14, 0.56, 0.16]} material={MAT.black} />

      {/* Torso + collar + glowing AI badge */}
      <Box position={[0, 0.86, 0]} size={[0.44, 0.6, 0.24]} material={mats.shirt} />
      <Box position={[0, 1.07, 0.125]} size={[0.16, 0.14, 0.015]} material={MAT.white} shadow={false} />
      <Box position={[0.12, 0.96, 0.128]} size={[0.09, 0.11, 0.016]} material={mats.badge} shadow={false} />

      {/* Arms */}
      <Box position={[-0.29, 0.85, 0]} size={[0.12, 0.48, 0.14]} material={mats.shirt} />
      <Box position={[0.29, 0.85, 0]} size={[0.12, 0.48, 0.14]} material={mats.shirt} />

      {/* Head + Hair */}
      <mesh geometry={GEO.sphere} material={mats.skin} position={[0, 1.38, 0]} scale={[0.38, 0.4, 0.38]} castShadow />
      <Box position={[0, 1.53, -0.02]} size={[0.34, 0.14, 0.34]} material={mats.hair} />

      {/* Double-sided Station Nameplate */}
      <Box position={[0, 2.02, 0]} size={[1.18, 0.38, 0.03]} material={MAT.darkMetal} shadow={false} />
      <Sign
        text={`${name.toUpperCase()}\n${role}`}
        size={[1.12, 0.34]}
        position={[0, 2.02, 0.018]}
        fg="#ffffff"
        bg="#10203d"
      />
      <Sign
        text={`${name.toUpperCase()}\n${role}`}
        size={[1.12, 0.34]}
        position={[0, 2.02, -0.018]}
        rotation={[0, Math.PI, 0]}
        fg="#ffffff"
        bg="#10203d"
      />
    </group>
  )
}
