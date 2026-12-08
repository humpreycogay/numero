// The million-row sample is generated in the browser instead of being shipped: the CSV is about 52 MB,
// too large to bundle or cache offline. The text is the same on every device (seeded), and it goes through
// the normal import path, so opening it shows what a real file of that size does.

export const BIG_SAMPLE_FILE = 'retail-orders-1m.csv'
export const BIG_SAMPLE_ROWS = 1_000_000

const HEADER = 'order_date,region,product,customer_id,units,unit_price,revenue,returned'
const REGIONS: [string, number][] = [['North', 0.26], ['South', 0.2], ['East', 0.22], ['West', 0.19], ['Central', 0.13]]
/** name, share of orders, base price, return rate */
const PRODUCTS: [string, number, number, number][] = [
  ['Alpha', 0.22, 12.5, 0.03], ['Beta', 0.18, 24, 0.04], ['Gamma', 0.15, 8.75, 0.02], ['Delta', 0.13, 49, 0.07],
  ['Epsilon', 0.11, 18.25, 0.04], ['Zeta', 0.09, 95, 0.09], ['Eta', 0.07, 32.5, 0.05], ['Theta', 0.05, 149, 0.11],
]
/** units per order rise towards the end of the year */
const SEASON = [0.9, 0.85, 0.95, 1, 1.05, 1, 0.95, 1, 1.05, 1.1, 1.3, 1.5]
const DAYS = 2192 // 2019-01-01 … 2024-12-31
const START = Date.UTC(2019, 0, 1)
const CHUNK_ROWS = 50_000

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** index into cumulative weights */
function pick(cum: number[], r: number) {
  let i = 0
  while (i < cum.length - 1 && r >= cum[i]) i++
  return i
}

const cumulative = (weights: number[]) => { let s = 0; return weights.map((w) => (s += w)) }

/**
 * A synthetic order log as CSV text, in date order, with volume growing over the six years.
 * Built in pieces with a pause between them so the page keeps answering while it runs.
 */
export async function generateBigSample(rows = BIG_SAMPLE_ROWS, onProgress?: (fraction: number) => void): Promise<Blob> {
  const rand = mulberry32(20190101)
  const dates: string[] = [], months: number[] = []
  for (let d = 0; d < DAYS; d++) {
    const dt = new Date(START + d * 864e5)
    dates.push(dt.toISOString().slice(0, 10))
    months.push(dt.getUTCMonth())
  }
  const regionCum = cumulative(REGIONS.map((r) => r[1])), productCum = cumulative(PRODUCTS.map((p) => p[1]))
  const parts: string[] = []
  for (let from = 0; from < rows; from += CHUNK_ROWS) {
    const to = Math.min(rows, from + CHUNK_ROWS)
    let out = from === 0 ? HEADER + '\n' : ''
    for (let i = from; i < to; i++) {
      // later days hold more rows: order volume grows
      const day = Math.min(DAYS - 1, Math.floor(DAYS * Math.pow(i / rows, 0.75)))
      const region = REGIONS[pick(regionCum, rand())][0]
      const [product, , base, returnRate] = PRODUCTS[pick(productCum, rand())]
      const units = 1 + Math.floor(rand() * rand() * 12 * SEASON[months[day]])
      // prices drift up about 3% a year, with a per-order discount of up to 15%
      const price = Math.round(base * (1 + 0.03 * (day / 365)) * (1 - 0.15 * rand()) * 100) / 100
      // a long tail of repeat customers
      const customer = 100000 + Math.floor(Math.pow(rand(), 2) * 50000)
      out += `${dates[day]},${region},${product},C${customer},${units},${price.toFixed(2)},${(units * price).toFixed(2)},${rand() < returnRate}\n`
    }
    parts.push(out)
    onProgress?.(to / rows)
    if (to < rows) await new Promise((r) => setTimeout(r))
  }
  return new Blob(parts, { type: 'text/csv' })
}
