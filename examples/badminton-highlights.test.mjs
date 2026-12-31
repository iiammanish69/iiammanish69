// Run with node --test examples/*.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { pointMarkers } from './badminton-highlights.mjs'
import { highlightRanges } from './highlight-ranges.mjs'
import { scoreCaptions } from './badminton-captions.mjs'

const log = sides => [...sides].map((side, i) => [i * 1000, side])
const matchOnly = { matchOnly: true }

test('mark the save at 20–19 and the winning rally at 20–21, skipping deuce', () => {
  const rallies = log('AB'.repeat(19) + 'ABBB')
  assert.deepEqual(pointMarkers(rallies), [39000, 41000])
  assert.deepEqual(pointMarkers(rallies, matchOnly), [])
  assert.deepEqual(pointMarkers([]), [])
  assert.deepEqual(pointMarkers(log('A'.repeat(20))), [])
})

test('keep a saved match point and the eventual win in a captioned reel', () => {
  const rallies = log('B'.repeat(21) + 'BA'.repeat(19) + 'BABB')
  const markers = pointMarkers(rallies, matchOnly)
  assert.deepEqual(markers, [60000, 62000])
  const cuts = highlightRanges(markers, 64000, { beforeMs: 500, afterMs: 500 })
  const track = scoreCaptions(rallies, 64000, { cuts })
  assert.ok(track.includes('00:00:00.500 --> 00:00:01.000\nGame 2 | A 20–20 B'))
  assert.ok(track.endsWith('00:00:01.500 --> 00:00:02.000\nGame 2 | A 20–22 B | B wins match\n'))
})

test('at 29–29 a game win can also save match point, with no duplicate marker', () => {
  const rallies = log('A'.repeat(21) + 'AB'.repeat(29) + 'B')
  for (const options of [{}, matchOnly]) {
    const markers = pointMarkers(rallies, options)
    assert.deepEqual(markers.filter(t => t === 79000), [79000])
  }
})

test('reject invalid logs, out-of-order times and rallies after match end', () => {
  for (const bad of [null, [null], [[0]], [[0, 'X']]]) {
    assert.throws(() => pointMarkers(bad), TypeError)
  }
  assert.throws(() => pointMarkers([], { matchOnly: 'false' }), TypeError)
  for (const t of [-1, 0, 1, 1.5, NaN, '2', Infinity]) {
    assert.throws(() => pointMarkers([[1, 'A'], [t, 'B']]), RangeError)
  }
  assert.throws(() => pointMarkers(log('A'.repeat(43))), RangeError)
})
