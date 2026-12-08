import { describe, expect, it } from 'vitest'
import { generateBigSample } from '../../src/lib/bigSample'
import { BUNDLED_SAMPLES, SAMPLES } from '../../src/lib/samples'

describe('the generated large sample', () => {
  it('writes a header and exactly the requested rows, in date order, with consistent revenue', async () => {
    const seen: number[] = []
    const text = await (await generateBigSample(120_000, (f) => seen.push(f))).text()
    const lines = text.trimEnd().split('\n')
    expect(lines[0]).toBe('order_date,region,product,customer_id,units,unit_price,revenue,returned')
    expect(lines).toHaveLength(120_001)
    expect(lines[1].slice(0, 10)).toBe('2019-01-01')
    expect(lines.at(-1)!.slice(0, 10)).toBe('2024-12-31')
    let prev = ''
    for (const line of lines.slice(1)) {
      const c = line.split(',')
      expect(c).toHaveLength(8)
      expect(c[0] >= prev).toBe(true)
      prev = c[0]
      expect(Math.abs(Number(c[4]) * Number(c[5]) - Number(c[6]))).toBeLessThan(0.006)
      expect(c[7] === 'true' || c[7] === 'false').toBe(true)
    }
    // progress is reported per piece and ends at 1
    expect(seen.length).toBeGreaterThan(1)
    expect(seen.at(-1)).toBe(1)
  })
  it('is the same text every time', async () => {
    const a = await (await generateBigSample(5_000)).text(), b = await (await generateBigSample(5_000)).text()
    expect(a).toBe(b)
  })
  it('is listed as a sample without a bundled file', () => {
    expect(SAMPLES.filter((s) => s.generated).map((s) => s.rows)).toEqual(['1,000,000'])
    expect(BUNDLED_SAMPLES).toHaveLength(SAMPLES.length - 1)
  })
})
