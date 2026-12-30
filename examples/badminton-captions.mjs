import { gameWinner, matchWinner, recordRally } from './badminton.mjs'

function timestamp(ms, format) {
  const pad = (value, width = 2) => String(value).padStart(width, '0')
  const hours = Math.floor(ms / 3600000)
  const minutes = Math.floor(ms / 60000) % 60
  const seconds = Math.floor(ms / 1000) % 60
  const separator = format === 'srt' ? ',' : '.'
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}${separator}${pad(ms % 1000, 3)}`
}

function scoreLabel(games) {
  const [a, b] = games.at(-1) ?? [0, 0]
  const score = `Game ${games.length || 1} | A ${a}–${b} B`
  const match = matchWinner(games)
  if (match) return `${score} | ${match} wins match`
  const game = gameWinner(a, b)
  return game ? `${score} | ${game} wins game` : score
}

/**
 * Build WebVTT or SubRip (SRT) subtitles for a badminton video starting at 0–0.
 * Each [timeMs, side] marks when a rally ends. Times must be increasing
 * whole milliseconds in [0, durationMs). A rally at zero updates immediately.
 * Hold a finished game's score until the next rally, and the last score
 * until the video ends. Empty logs show 0–0 for the entire video.
 *
 *   const vtt = scoreCaptions([[1200, 'B'], [3500, 'A']], 5000)
 *   // Save vtt as a UTF-8 .vtt file or use a Blob with type 'text/vtt'.
 *
 * The default format is 'vtt'. To import a UTF-8 .srt file into an editor,
 * use 'srt' for numbered cues and comma-separated milliseconds. Numbering
 * starts at 1 even when trimming a highlight. Other formats throw RangeError.
 *
 *   const srt = scoreCaptions([[1200, 'B']], 5000, { format: 'srt' })
 *
 * For a highlight, keep the full rally log and original video duration.
 * The optional range [startMs, endMs) defaults to the entire video. Earlier
 * rallies determine the opening score. A rally at the start counts immediately,
 * one at the end is excluded, and caption times are relative to the clip.
 *
 *   scoreCaptions([[1200, 'B'], [3500, 'A']], 5000, { startMs: 2000, endMs: 4000 })
 *   // Opens at 0–1 and changes to 1–1 after 1.5 seconds.
 *
 * For a reel with straight cuts, pass the nonempty result of highlightRanges
 * instead of startMs/endMs. Cuts must be chronological and cannot overlap.
 * Scores include skipped rallies, but timestamps count only retained footage.
 *
 *   const cuts = [{ startMs: 0, endMs: 500 }, { startMs: 3000, endMs: 5000 }]
 *   scoreCaptions([[1200, 'B']], 5000, { cuts, format: 'srt' })
 *   // The score jumps to 0–1 at 500 ms in the joined video.
 *
 * The full log is validated even outside the clip. Throws TypeError for
 * malformed entries or sides and RangeError for invalid times, empty or
 * out-of-bounds ranges, nonpositive duration, or play after match end.
 */
export function scoreCaptions(rallies, durationMs, options = {}) {
  const { startMs = 0, endMs = durationMs, format = 'vtt', cuts } = options
  if (format !== 'vtt' && format !== 'srt') {
    throw new RangeError("Expected format 'vtt' or 'srt'")
  }
  if (!Array.isArray(rallies)) throw new TypeError('Expected a list of rallies')
  if (!Number.isSafeInteger(durationMs) || durationMs <= 0) {
    throw new RangeError('Duration must be a positive integer in milliseconds')
  }

  if (cuts !== undefined && (options.startMs !== undefined || options.endMs !== undefined)) {
    throw new TypeError('Use cuts or a single clip range, not both')
  }
  const clips = cuts === undefined ? [{ startMs, endMs }] : cuts
  if (!Array.isArray(clips)) throw new TypeError('Expected an array of cuts')
  if (!clips.length) throw new RangeError('Expected at least one cut')
  let previousEnd = 0
  for (const clip of clips) {
    if (!Number.isSafeInteger(clip?.startMs) || !Number.isSafeInteger(clip?.endMs) ||
        clip.startMs < previousEnd || clip.startMs >= clip.endMs || clip.endMs > durationMs) {
      throw new RangeError('Expected ordered, non-overlapping cuts within the video in whole milliseconds')
    }
    previousEnd = clip.endMs
  }

  let games = []
  let start = 0
  let cutIndex = 0
  let offset = 0
  const cues = []
  function appendCues(end) {
    // One score can span multiple cuts, and one cut can span multiple scores.
    while (cutIndex < clips.length) {
      const clip = clips[cutIndex]
      if (clip.startMs >= end) break
      const from = Math.max(start, clip.startMs)
      const to = Math.min(end, clip.endMs)
      if (from < to) {
        const index = format === 'srt' ? `${cues.length + 1}\n` : ''
        const begin = offset + (from - clip.startMs)
        const finish = offset + (to - clip.startMs)
        const timing = `${timestamp(begin, format)} --> ${timestamp(finish, format)}`
        cues.push(`${index}${timing}\n${scoreLabel(games)}`)
      }
      if (clip.endMs > end) break
      offset += clip.endMs - clip.startMs
      cutIndex++
    }
  }

  for (const entry of rallies) {
    if (!Array.isArray(entry) || entry.length !== 2) {
      throw new TypeError('Expected a [timeMs, side] pair')
    }
    const [time, side] = entry
    if (!Number.isSafeInteger(time) || time < 0 || time >= durationMs ||
        (games.length > 0 && time <= start)) {
      throw new RangeError('Rally times must increase within the video')
    }
    appendCues(time)
    games = recordRally(games, side)
    start = time
  }
  appendCues(durationMs)
  const body = cues.join('\n\n')
  return format === 'srt' ? body + '\n\n' : 'WEBVTT\n\n' + body + '\n'
}
