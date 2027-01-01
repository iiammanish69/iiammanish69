// Run with node --test examples/*.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { highlightRanges } from './highlight-ranges.mjs'
import { highlightFilter } from './highlight-filter.mjs'

test('use merged highlights and reset both streams for every cut', () => {
  const cuts = highlightRanges([2100, 200, 300], 2400, { beforeMs: 100, afterMs: 200 })
  assert.equal(highlightFilter(cuts), [
    '[0:v:0]trim=start=100ms:end=500ms,setpts=PTS-STARTPTS[v0]',
    '[0:a:0]atrim=start=100ms:end=500ms,asetpts=PTS-STARTPTS[a0]',
    '[0:v:0]trim=start=2000ms:end=2300ms,setpts=PTS-STARTPTS[v1]',
    '[0:a:0]atrim=start=2000ms:end=2300ms,asetpts=PTS-STARTPTS[a1]',
    '[v0][a0][v1][a1]concat=n=2:v=1:a=1[video][audio]'
  ].join(';'))
})

test('a silent clip needs no audio stream and keeps millisecond precision', () => {
  const cuts = [{ startMs: 0, endMs: 1001 }]
  assert.equal(highlightFilter(cuts, { audio: false }),
    '[0:v:0]trim=start=0ms:end=1001ms,setpts=PTS-STARTPTS[v0];[v0]concat=n=1:v=1:a=0[video]')
})

test('accept touching cuts but reject overlapping or reversed cuts', () => {
  const first = Object.freeze({ startMs: 0, endMs: 100 })
  const second = Object.freeze({ startMs: 100, endMs: 200 })
  assert.match(highlightFilter(Object.freeze([first, second])), /concat=n=2/)
  assert.throws(() => highlightFilter([first, first]), RangeError)
  assert.throws(() => highlightFilter([second, first]), RangeError)
})

test('reject missing cuts, invalid times and ambiguous audio flags', () => {
  assert.throws(() => highlightFilter(null), TypeError)
  assert.throws(() => highlightFilter([], { audio: 'false' }), TypeError)
  assert.throws(() => highlightFilter([]), RangeError)
  assert.throws(() => highlightFilter([null]), RangeError)
  for (const [startMs, endMs] of [[-1, 1], [1, 1], [2, 1], [0.5, 2], [0, Infinity], ['0', 1]]) {
    assert.throws(() => highlightFilter([{ startMs, endMs }]), RangeError)
  }
})
