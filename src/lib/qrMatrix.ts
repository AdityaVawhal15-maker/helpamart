// Compact deterministic Byte-mode QR Code matrix generator (Versions 2-6, Error Correction M)
// Produces real scannable ISO/IEC 18004 QR matrices for Helpamart share cards without external packages.

const GF_EXP = new Uint8Array(512)
const GF_LOG = new Uint8Array(256)
{
  let x = 1
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x
    GF_LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]
}

function gfMul(a: number, b: number): number {
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]
}

function rsGenerator(degree: number): number[] {
  let poly = [1]
  for (let i = 0; i < degree; i++) {
    const next = Array.from({ length: poly.length + 1 }, () => 0)
    const factor = GF_EXP[i]
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j]
      next[j + 1] ^= gfMul(poly[j], factor)
    }
    poly = next
  }
  return poly
}

function rsRemainder(data: number[], ecLen: number): number[] {
  const gen = rsGenerator(ecLen)
  const buf = [...data, ...Array.from({ length: ecLen }, () => 0)]
  for (let i = 0; i < data.length; i++) {
    const coef = buf[i]
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        buf[i + j] ^= gfMul(gen[j], coef)
      }
    }
  }
  return buf.slice(data.length)
}

interface VersionSpec {
  ver: number
  size: number
  totalBytes: number
  ecPerBlock: number
  blocks: number
  align: number[]
}

const VERSIONS: VersionSpec[] = [
  { ver: 2, size: 25, totalBytes: 28, ecPerBlock: 16, blocks: 1, align: [6, 18] },
  { ver: 3, size: 29, totalBytes: 44, ecPerBlock: 26, blocks: 1, align: [6, 22] },
  { ver: 4, size: 33, totalBytes: 64, ecPerBlock: 18, blocks: 2, align: [6, 26] },
  { ver: 5, size: 37, totalBytes: 86, ecPerBlock: 24, blocks: 2, align: [6, 30] },
  { ver: 6, size: 41, totalBytes: 108, ecPerBlock: 16, blocks: 4, align: [6, 34] },
]

function addFinder(grid: number[][], fixed: boolean[][], r0: number, c0: number) {
  for (let r = -1; r <= 7; r++) {
    for (let c = -1; c <= 7; c++) {
      const rr = r0 + r
      const cc = c0 + c
      if (rr < 0 || cc < 0 || rr >= grid.length || cc >= grid.length) continue
      const inBox = r >= 0 && r <= 6 && c >= 0 && c <= 6
      const dark =
        inBox &&
        (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4))
      grid[rr][cc] = dark ? 1 : 0
      fixed[rr][cc] = true
    }
  }
}

function addAlignment(grid: number[][], fixed: boolean[][], cr: number, cc: number) {
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const rr = cr + r
      const cc2 = cc + c
      if (fixed[rr][cc2]) return
    }
  }
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const dark = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0)
      grid[cr + r][cc + c] = dark ? 1 : 0
      fixed[cr + r][cc + c] = true
    }
  }
}

function formatBits(mask: number): number {
  const data = (0b00 << 3) | mask // EC level M = 00
  let rem = data << 10
  for (let i = 4; i >= 0; i--) {
    if (rem & (1 << (i + 10))) rem ^= 0b10100110111 << i
  }
  return ((data << 10) | rem) ^ 0b101010000010010
}

export function generateQrMatrix(text: string): boolean[][] {
  const bytes = Array.from(new TextEncoder().encode(text))
  const spec = VERSIONS.find(v => bytes.length + 2 <= v.totalBytes) || VERSIONS[VERSIONS.length - 1]
  const usable = bytes.slice(0, spec.totalBytes - 2)

  // Bit stream: Byte mode (0100), 8-bit length, payload, terminator, pad bytes
  const bits: number[] = []
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1)
  }
  pushBits(0b0100, 4)
  pushBits(usable.length, 8)
  for (const b of usable) pushBits(b, 8)
  pushBits(0, Math.min(4, spec.totalBytes * 8 - bits.length))
  while (bits.length % 8 !== 0) bits.push(0)
  const padBytes = [0xec, 0x11]
  let padIdx = 0
  while (bits.length < spec.totalBytes * 8) {
    pushBits(padBytes[padIdx++ % 2], 8)
  }

  const codewords: number[] = []
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0
    for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j]
    codewords.push(val)
  }

  // Split blocks & append RS EC codewords
  const dataPerBlock = Math.floor(spec.totalBytes / spec.blocks)
  const dataBlocks: number[][] = []
  const ecBlocks: number[][] = []
  let offset = 0
  for (let b = 0; b < spec.blocks; b++) {
    const len = dataPerBlock + (b >= spec.blocks - (spec.totalBytes % spec.blocks) ? 1 : 0)
    const slice = codewords.slice(offset, offset + len)
    offset += len
    dataBlocks.push(slice)
    ecBlocks.push(rsRemainder(slice, spec.ecPerBlock))
  }

  const interleaved: number[] = []
  const maxData = Math.max(...dataBlocks.map(b => b.length))
  for (let i = 0; i < maxData; i++) {
    for (const blk of dataBlocks) if (i < blk.length) interleaved.push(blk[i])
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const blk of ecBlocks) if (i < blk.length) interleaved.push(blk[i])
  }

  const finalBits: number[] = []
  for (const cw of interleaved) {
    for (let i = 7; i >= 0; i--) finalBits.push((cw >> i) & 1)
  }

  const n = spec.size
  const grid = Array.from({ length: n }, () => Array.from({ length: n }, () => 0))
  const fixed = Array.from({ length: n }, () => Array.from({ length: n }, () => false))

  addFinder(grid, fixed, 0, 0)
  addFinder(grid, fixed, 0, n - 7)
  addFinder(grid, fixed, n - 7, 0)

  for (let i = 8; i < n - 8; i++) {
    grid[6][i] = i % 2 === 0 ? 1 : 0
    grid[i][6] = i % 2 === 0 ? 1 : 0
    fixed[6][i] = true
    fixed[i][6] = true
  }
  for (const r of spec.align) {
    for (const c of spec.align) addAlignment(grid, fixed, r, c)
  }
  grid[n - 8][8] = 1
  fixed[n - 8][8] = true

  // Reserve format info cells
  for (let i = 0; i < 9; i++) {
    if (!fixed[8][i]) fixed[8][i] = true
    if (!fixed[i][8]) fixed[i][8] = true
  }
  for (let i = 0; i < 8; i++) {
    fixed[8][n - 1 - i] = true
    fixed[n - 1 - i][8] = true
  }

  // Place data zig-zag bottom-up / top-down
  let bitIdx = 0
  let dir = -1
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col--
    for (let i = 0; i < n; i++) {
      const r = dir === -1 ? n - 1 - i : i
      for (const c of [col, col - 1]) {
        if (!fixed[r][c]) {
          const bit = bitIdx < finalBits.length ? finalBits[bitIdx++] : 0
          // Mask 0: (r + c) % 2 === 0
          grid[r][c] = bit ^ ((r + c) % 2 === 0 ? 1 : 0)
        }
      }
    }
    dir *= -1
  }

  // Write format info (EC level M, mask 0)
  const fmt = formatBits(0)
  for (let i = 0; i <= 5; i++) {
    const bit = (fmt >> i) & 1
    grid[8][i] = bit
    grid[n - 1 - i][8] = bit
  }
  grid[8][7] = (fmt >> 6) & 1
  grid[n - 7][8] = (fmt >> 6) & 1
  grid[8][8] = (fmt >> 7) & 1
  grid[8][n - 8] = (fmt >> 7) & 1
  grid[7][8] = (fmt >> 8) & 1
  grid[8][n - 7] = (fmt >> 8) & 1
  for (let i = 9; i < 15; i++) {
    const bit = (fmt >> i) & 1
    grid[14 - i][8] = bit
    grid[8][n - 15 + i] = bit
  }

  return grid.map(row => row.map(v => v === 1))
}
