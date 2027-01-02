/**
 * Plan a captioned highlight reel without opening or modifying any footage.
 * Run from the repository root with Node and a UTF-8 JSON file:
 *
 *   node examples/plan-badminton-reel.mjs < match.json > plan.json
 *
 * Input: { "durationMs": 30000, "rallies": [[1000, "A"], [2400, "B"]] }
 * Use the full chronological log from 0–0. Each pair is the time a rally
 * ended in the source video and its winner. This short example has no
 * game points yet, so it returns empty cuts, no FFmpeg args and null captions.
 *
 * Optional JSON fields: matchOnly (default false), beforeMs (5000),
 * afterMs (2000), format ("vtt" or "srt") and audio (false for silent video).
 * For a nonempty plan, save captions as UTF-8 with the indicated extension.
 * To render separately, pass the arguments directly to Node's spawn:
 *
 *   spawn('ffmpeg', ['-n', '-i', 'match.mp4', ...plan.ffmpegArgs, 'reel.mp4'])
 *
 * The planned duration assumes straight cuts. Use frame-aligned times for
 * precise sync. Invalid input exits with status 1 and no partial JSON.
 */
import { readFileSync } from 'node:fs'
import { pointMarkers } from './badminton-highlights.mjs'
import { highlightRanges } from './highlight-ranges.mjs'
import { scoreCaptions } from './badminton-captions.mjs'
import { highlightFilter } from './highlight-filter.mjs'

function planReel(input) {
  const { rallies, durationMs, matchOnly, beforeMs, afterMs, format = 'vtt', audio = true } = input
  if (typeof audio !== 'boolean') throw new TypeError('Expected a boolean audio flag')
  if (format !== 'vtt' && format !== 'srt') throw new RangeError('Choose vtt or srt')

  const markers = pointMarkers(rallies, { matchOnly })
  const cuts = highlightRanges(markers, durationMs, { beforeMs, afterMs })
  // Even rallies that did not produce a marker must fit the source video.
  if (rallies.length && rallies.at(-1)[0] >= durationMs) {
    throw new RangeError('Rally time falls outside the source video')
  }
  if (!cuts.length) {
    return { cuts, reelMs: 0, ffmpegArgs: [], format, captions: null }
  }

  const reelMs = cuts.reduce((sum, cut) => sum + (cut.endMs - cut.startMs), 0)
  const ffmpegArgs = ['-filter_complex', highlightFilter(cuts, { audio }), '-map', '[video]']
  if (audio) ffmpegArgs.push('-map', '[audio]')
  const captions = scoreCaptions(rallies, durationMs, { cuts, format })
  return { cuts, reelMs, ffmpegArgs, format, captions }
}

try {
  const input = JSON.parse(readFileSync(0, 'utf8'))
  console.log(JSON.stringify(planReel(input), null, 2))
} catch (error) {
  console.error('Cannot plan reel:', error.message)
  process.exitCode = 1
}
