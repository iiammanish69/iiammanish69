// Run with node --test examples/*.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { highlightRanges } from './highlight-ranges.mjs'
import { scoreCaptions } from './badminton-captions.mjs'

test('sort a copy and clamp both ends of the video', () => {
  const markers = Object.freeze([9200, 500, 9500])
  assert.deepEqual(highlightRanges(markers, 10000, { beforeMs: 1000, afterMs: 800 }), [
    { startMs: 0, endMs: 1300 },
    { startMs: 8200, endMs: 10000 }
  ])
  assert.deepEqual(highlightRanges([], 10000), [])
  assert.deepEqual(highlightRanges([0], 1), [{ startMs: 0, endMs: 1 }])
})

test('merge duplicates, overlap chains and touching cuts but keep a 1 ms gap', () => {
  const markers = [6000, 6000, 9000, 16000, 23001]
  assert.deepEqual(highlightRanges(markers, 30000), [
    { startMs: 1000, endMs: 18000 },
    { startMs: 18001, endMs: 25001 }
  ])
})

test('a cut feeds the score exporter with the opening and closing boundaries intact', () => {
  const rallies = [[100, 'B'], [500, 'A'], [650, 'B'], [850, 'A']]
  const [cut] = highlightRanges([500, 650], 1000, { beforeMs: 0, afterMs: 200 })
  assert.equal(scoreCaptions(rallies, 1000, cut), `WEBVTT

00:00:00.000 --> 00:00:00.150
Game 1 | A 1–1 B

00:00:00.150 --> 00:00:00.350
Game 1 | A 1–2 B
`)
})

test('reject invalid markers and windows even for empty footage selections', () => {
  assert.throws(() => highlightRanges(null, 10), TypeError)
  for (const time of [-1, 10, 0.5, NaN, Infinity, '2', undefined]) {
    assert.throws(() => highlightRanges([time], 10), RangeError)
  }
  for (const duration of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => highlightRanges([], duration), RangeError)
  }
  for (const options of [{ beforeMs: -1 }, { beforeMs: 0.1 }, { afterMs: 0 }, { afterMs: NaN }]) {
    assert.throws(() => highlightRanges([], 10, options), RangeError)
  }
})
