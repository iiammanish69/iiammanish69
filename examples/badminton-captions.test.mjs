// Run with node --test examples/*.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { highlightRanges } from './highlight-ranges.mjs'
import { scoreCaptions } from './badminton-captions.mjs'

test('score changes exactly at each rally and stays until the clip ends', () => {
  assert.equal(scoreCaptions([[1200, 'B'], [3500, 'A']], 5000), `WEBVTT

00:00:00.000 --> 00:00:01.200
Game 1 | A 0–0 B

00:00:01.200 --> 00:00:03.500
Game 1 | A 0–1 B

00:00:03.500 --> 00:00:05.000
Game 1 | A 1–1 B
`)
})

test('empty log and a rally at zero each produce one nonempty cue', () => {
  assert.equal(scoreCaptions([], 1),
    'WEBVTT\n\n00:00:00.000 --> 00:00:00.001\nGame 1 | A 0–0 B\n')
  assert.equal(scoreCaptions([[0, 'A']], 3600123),
    'WEBVTT\n\n00:00:00.000 --> 01:00:00.123\nGame 1 | A 1–0 B\n')
})

test('hold the result between games and mark a 30–29 match win', () => {
  const sides = 'A'.repeat(21) + 'BA'.repeat(29) + 'A'
  const rallies = [...sides].map((side, i) => [(i + 1) * 1000, side])
  const vtt = scoreCaptions(rallies, 90000)
  assert.ok(vtt.includes('00:00:21.000 --> 00:00:22.000\nGame 1 | A 21–0 B | A wins game'))
  assert.ok(vtt.includes('00:00:22.000 --> 00:00:23.000\nGame 2 | A 0–1 B'))
  assert.ok(vtt.endsWith('00:01:20.000 --> 00:01:30.000\nGame 2 | A 30–29 B | A wins match\n'))
  assert.throws(() => scoreCaptions([...rallies, [81000, 'B']], 90000), RangeError)
})

test('reject invalid durations, out-of-range times and ambiguous cue boundaries', () => {
  for (const ms of [0, -1, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => scoreCaptions([], ms), RangeError)
  }
  for (const time of [-1, 1.5, '2', NaN, 10, 11]) {
    assert.throws(() => scoreCaptions([[time, 'A']], 10), RangeError)
  }
  for (const [first, second] of [[0, 0], [4, 4], [4, 3]]) {
    assert.throws(() => scoreCaptions([[first, 'A'], [second, 'B']], 10), RangeError)
  }
})

test('reject malformed logs, incomplete entries and unknown sides', () => {
  for (const rallies of [null, [null], [[1]], [[1, 'A', 'B']], [[1, 'C']]]) {
    assert.throws(() => scoreCaptions(rallies, 10), TypeError)
  }
})

test('trim a highlight without losing the opening score or source timing', () => {
  const rallies = [[1200, 'B'], [3500, 'A'], [4500, 'B']]
  assert.equal(scoreCaptions(rallies, 5000, { startMs: 2000, endMs: 4000 }), `WEBVTT

00:00:00.000 --> 00:00:01.500
Game 1 | A 0–1 B

00:00:01.500 --> 00:00:02.000
Game 1 | A 1–1 B
`)
})

test('include a rally at the cut-in and exclude one at the cut-out', () => {
  const rallies = [[100, 'A'], [200, 'B']]
  assert.equal(scoreCaptions(rallies, 300, { startMs: 100, endMs: 200 }),
    'WEBVTT\n\n00:00:00.000 --> 00:00:00.100\nGame 1 | A 1–0 B\n')
  assert.equal(scoreCaptions(rallies, 300, { endMs: 100 }), scoreCaptions([], 100))
})

test('a clip starting after the last rally holds the match result', () => {
  const rallies = Array.from({ length: 42 }, (_, i) => [i * 1000, 'B'])
  assert.equal(scoreCaptions(rallies, 45000, { startMs: 42500 }),
    'WEBVTT\n\n00:00:00.000 --> 00:00:02.500\nGame 2 | A 0–21 B | B wins match\n')
})

test('reject invalid highlight ranges and validate rallies beyond the cut', () => {
  for (const [startMs, endMs] of [[-1, 9], [2, 2], [6, 3], [0, 11], [0.5, 2], [0, '5']]) {
    assert.throws(() => scoreCaptions([], 10, { startMs, endMs }), RangeError)
  }
  assert.throws(() => scoreCaptions([[8, 'C']], 10, { endMs: 5 }), TypeError)
})

test('SRT numbers only visible cues and preserves the score at the cut', () => {
  const rallies = [[0, 'A'], [500, 'B'], [1200, 'B'], [1550, 'A'], [1800, 'B']]
  const options = { format: 'srt', startMs: 1200, endMs: 1800 }
  assert.equal(scoreCaptions(rallies, 2000, options), `1
00:00:00,000 --> 00:00:00,350
Game 1 | A 1–2 B

2
00:00:00,350 --> 00:00:00,600
Game 1 | A 2–2 B

`)
})

test('SRT handles an empty log and millisecond precision across an hour', () => {
  assert.equal(scoreCaptions([], 3600001, { format: 'srt' }),
    '1\n00:00:00,000 --> 01:00:00,001\nGame 1 | A 0–0 B\n\n')
})

test('explicit WebVTT matches the default and unsupported formats fail', () => {
  const rallies = [[0, 'B']]
  assert.equal(scoreCaptions(rallies, 100, { format: 'vtt' }), scoreCaptions(rallies, 100))
  for (const format of ['ass', '', null, 1]) {
    assert.throws(() => scoreCaptions(rallies, 100, { format }), RangeError)
  }
})

test('join highlights without time gaps and count rallies in the removed footage', () => {
  const cuts = highlightRanges([100, 900], 1000, { beforeMs: 100, afterMs: 100 })
  const rallies = [[100, 'B'], [200, 'A'], [500, 'A'], [800, 'B'], [950, 'A']]
  assert.equal(scoreCaptions(rallies, 1000, { cuts, format: 'srt' }), `1
00:00:00,000 --> 00:00:00,100
Game 1 | A 0–0 B

2
00:00:00,100 --> 00:00:00,200
Game 1 | A 0–1 B

3
00:00:00,200 --> 00:00:00,350
Game 1 | A 2–2 B

4
00:00:00,350 --> 00:00:00,400
Game 1 | A 3–2 B

`)
})

test('a single score spans multiple cuts and touching cuts share a boundary', () => {
  const cuts = [{ startMs: 5, endMs: 10 }, { startMs: 20, endMs: 25 }, { startMs: 25, endMs: 35 }]
  assert.equal(scoreCaptions([[0, 'A'], [25, 'B']], 40, { cuts }), `WEBVTT

00:00:00.000 --> 00:00:00.005
Game 1 | A 1–0 B

00:00:00.005 --> 00:00:00.010
Game 1 | A 1–0 B

00:00:00.010 --> 00:00:00.020
Game 1 | A 1–1 B
`)
  assert.throws(() => scoreCaptions([[38, 'X']], 40, { cuts }), TypeError)
})

test('reject ambiguous, empty, unsorted, overlapping and out-of-bounds cuts', () => {
  const a = { startMs: 0, endMs: 10 }
  const b = { startMs: 9, endMs: 16 }
  for (const cuts of [[], [a, b], [b, a], [null], [a, { startMs: 11, endMs: 21 }]]) {
    assert.throws(() => scoreCaptions([], 20, { cuts }), RangeError)
  }
  assert.throws(() => scoreCaptions([], 20, { cuts: a }), TypeError)
  assert.throws(() => scoreCaptions([], 20, { cuts: [a], startMs: 0 }), TypeError)
})
