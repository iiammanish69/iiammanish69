// Run with node --test examples/*.test.mjs. No FFmpeg installation required.
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const cli = fileURLToPath(new URL('./plan-badminton-reel.mjs', import.meta.url))
const match = {
  durationMs: 45000,
  rallies: Array.from({ length: 42 }, (_, i) => [(i + 1) * 1000, 'A'])
}

function run(input) {
  return spawnSync(process.execPath, [cli], { input, encoding: 'utf8' })
}

function plan(input) {
  const result = run(JSON.stringify(input))
  assert.equal(result.status, 0, result.stderr)
  return JSON.parse(result.stdout)
}

test('one plan aligns the video, audio and captions across two games', () => {
  const result = plan(match)
  assert.deepEqual(result.cuts, [
    { startMs: 16000, endMs: 23000 },
    { startMs: 37000, endMs: 44000 }
  ])
  assert.equal(result.reelMs, 14000)
  assert.deepEqual(result.ffmpegArgs.slice(2), ['-map', '[video]', '-map', '[audio]'])
  assert.match(result.ffmpegArgs[1], /concat=n=2:v=1:a=1/)
  assert.ok(result.captions.startsWith('WEBVTT\n'))
  assert.ok(result.captions.includes('00:00:07.000 --> 00:00:08.000\nGame 2 | A 16–0 B'))
  assert.ok(result.captions.endsWith('00:00:12.000 --> 00:00:14.000\nGame 2 | A 21–0 B | A wins match\n'))
})

test('select only match points for a silent SRT clip', () => {
  const result = plan({ ...match, audio: false, matchOnly: true, format: 'srt', beforeMs: 0, afterMs: 500 })
  assert.deepEqual(result.cuts, [{ startMs: 42000, endMs: 42500 }])
  assert.equal(result.reelMs, 500)
  assert.equal(result.format, 'srt')
  assert.deepEqual(result.ffmpegArgs.slice(2), ['-map', '[video]'])
  assert.doesNotMatch(result.ffmpegArgs[1], /atrim/)
  assert.equal(result.captions, '1\n00:00:00,000 --> 00:00:00,500\nGame 2 | A 21–0 B | A wins match\n\n')
})

test('no deciding rallies produces an explicit empty plan', () => {
  assert.deepEqual(plan({ rallies: [[0, 'A']], durationMs: 1000 }), {
    cuts: [], reelMs: 0, ffmpegArgs: [], format: 'vtt', captions: null
  })
})

test('bad JSON, invalid options or impossible rally logs never emit partial plans', () => {
  const base = { durationMs: 1000, rallies: [] }
  for (const input of ['{', JSON.stringify({ ...base, audio: 1 }),
    JSON.stringify({ ...base, format: 'txt' }),
    JSON.stringify({ ...base, rallies: [[1000, 'B']] }),
    JSON.stringify({ ...match, rallies: [...match.rallies, [43000, 'B']] })]) {
    const result = run(input)
    assert.equal(result.status, 1)
    assert.equal(result.stdout, '')
    assert.match(result.stderr, /Cannot plan reel/)
  }
})
