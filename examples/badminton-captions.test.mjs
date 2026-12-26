// Run with node --test examples/*.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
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
