/**
 * Minimal deterministic QR Code generator (Byte mode, Version 1–6 auto, ECC Level M)
 * for Mentor Studio Share Cards — zero external runtime dependencies.
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x
    GF_LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i += 1) GF_EXP[i] = GF_EXP[i - 255]
})()

function gfMul(a: number, b: number) {
  if (a === 0 || b === 0) return 0
  return GF_EXP[GF_LOG[a] + GF_LOG[b]]
}

function polyMul(a: number[], b: number[]): number[] {
  const out = Array.from({ length: a.length + b.length - 1 }, () => 0)
  for (let i = 0; i < a.length; i += 1) {
    for (let j = 0; j < b.length; j += 1) out[i + j] ^= gfMul(a[i], b[j])
  }
  return out
}

function generatorPoly(deg: number): number[] {
  let p = [1]
  for (let i = 0; i < deg; i += 1) p = polyMul(p, [1, GF_EXP[i]])
  return p
}

function rsEncode(data: number[], ecCount: number): number[] {
  const gen = generatorPoly(ecCount)
  const buf = [...data, ...Array.from({ length: ecCount }, () => 0)]
  for (let i = 0; i < data.length; i += 1) {
    const coef = buf[i]
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j += 1) buf[i + j] ^= gfMul(gen[j], coef)
    }
  }
  return buf.slice(data.length)
}

const VERSIONS_M = [
  { ver: 2, totalData: 28, ecPerBlock: 16, blocks: 1, align: [6, 18] },
  { ver: 3, totalData: 44, ecPerBlock: 26, blocks: 1, align: [6, 22] },
  { ver: 4, totalData: 64, ecPerBlock: 18, blocks: 2, align: [6, 26] },
  { ver: 5, totalData: 86, ecPerBlock: 24, blocks: 2, align: [6, 30] },
  { ver: 6, totalData: 108, ecPerBlock: 16, blocks: 4, align: [6, 34] },
] as const

function pushBits(bits: number[], val: number, len: number) {
  for (let i = len - 1; i >= 0; i -= 1) bits.push((val >>> i) & 1)
}

function placeFinder(grid: number[][], reserved: boolean[][], r: number, c: number) {
  for (let dr = -1; dr <= 7; dr += 1) {
    for (let dc = -1; dc <= 7; dc += 1) {
      const nr = r + dr
      const nc = c + dc
      if (nr < 0 || nc < 0 || nr >= grid.length || nc >= grid.length) continue
      const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6
      const dark =
        inBox && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4))
      grid[nr][nc] = dark ? 1 : 0
      reserved[nr][nc] = true
    }
  }
}

function placeAlign(grid: number[][], reserved: boolean[][], r: number, c: number) {
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      if (reserved[r + dr][c + dc]) return
    }
  }
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1
      grid[r + dr][c + dc] = dark ? 1 : 0
      reserved[r + dr][c + dc] = true
    }
  }
}

export function buildQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text)
  const spec = VERSIONS_M.find(v => bytes.length + 2 <= v.totalData) || VERSIONS_M[VERSIONS_M.length - 1]
  const usable = bytes.slice(0, spec.totalData - 2)
  const size = 17 + spec.ver * 4

  const bits: number[] = []
  pushBits(bits, 0b0100, 4)
  pushBits(bits, usable.length, 8)
  for (const b of usable) pushBits(bits, b, 8)
  const maxBits = spec.totalData * 8
  pushBits(bits, 0, Math.min(4, maxBits - bits.length))
  while (bits.length % 8 !== 0) bits.push(0)
  let padIdx = 0
  while (bits.length < maxBits) {
    pushBits(bits, padIdx % 2 === 0 ? 0xec : 0x11, 8)
    padIdx += 1
  }

  const dataBytes: number[] = []
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0
    for (let j = 0; j < 8; j += 1) v = (v << 1) | bits[i + j]
    dataBytes.push(v)
  }

  const perBlock = Math.floor(spec.totalData / spec.blocks)
  const dataBlocks: number[][] = []
  const ecBlocks: number[][] = []
  for (let b = 0; b < spec.blocks; b += 1) {
    const slice = dataBytes.slice(b * perBlock, (b + 1) * perBlock)
    dataBlocks.push(slice)
    ecBlocks.push(rsEncode(slice, spec.ecPerBlock))
  }

  const finalBytes: number[] = []
  for (let i = 0; i < perBlock; i += 1) for (const bl of dataBlocks) finalBytes.push(bl[i])
  for (let i = 0; i < spec.ecPerBlock; i += 1) for (const ec of ecBlocks) finalBytes.push(ec[i])

  const stream: number[] = []
  for (const b of finalBytes) pushBits(stream, b, 8)
  while (stream.length < size * size) stream.push(0)

  const grid = Array.from({ length: size }, () => Array<number>(size).fill(0))
  const reserved = Array.from({ length: size }, () => Array<boolean>(size).fill(false))

  placeFinder(grid, reserved, 0, 0)
  placeFinder(grid, reserved, 0, size - 7)
  placeFinder(grid, reserved, size - 7, 0)

  for (let i = 8; i < size - 8; i += 1) {
    grid[6][i] = i % 2 === 0 ? 1 : 0
    grid[i][6] = i % 2 === 0 ? 1 : 0
    reserved[6][i] = true
    reserved[i][6] = true
  }

  for (const ar of spec.align) {
    for (const ac of spec.align) placeAlign(grid, reserved, ar, ac)
  }

  grid[size - 8][8] = 1
  reserved[size - 8][8] = true

  for (let i = 0; i < 9; i += 1) {
    if (i !== 6) {
      reserved[8][i] = true
      reserved[i][8] = true
    }
  }
  for (let i = 0; i < 8; i += 1) {
    reserved[8][size - 1 - i] = true
    reserved[size - 1 - i][8] = true
  }

  let bitIdx = 0
  let dir = -1
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col -= 1
    for (let step = 0; step < size; step += 1) {
      const row = dir === -1 ? size - 1 - step : step
      for (let dc = 0; dc < 2; dc += 1) {
        const c = col - dc
        if (!reserved[row][c]) {
          const bit = stream[bitIdx] || 0
          const masked = (row + c) % 2 === 0 ? bit ^ 1 : bit
          grid[row][c] = masked
          bitIdx += 1
        }
      }
    }
    dir = -dir
  }

  // Format bits for ECC M (00) + Mask 0 (000) -> BCH + 0x5412 mask -> 0x5412
  const fmt = 0b101010000010010
  for (let i = 0; i < 15; i += 1) {
    const bit = (fmt >>> i) & 1
    if (i < 6) grid[8][i] = bit
    else if (i < 8) grid[8][i + 1] = bit
    else grid[8][size - 15 + i] = bit

    if (i < 8) grid[size - 1 - i][8] = bit
    else if (i < 9) grid[7][8] = bit
    else grid[14 - i][8] = bit
  }

  return grid.map(row => row.map(cell => cell === 1))
}
