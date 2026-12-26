import { gameWinner, matchWinner, recordRally } from './badminton.mjs'

function timestamp(ms) {
  const pad = (value, width = 2) => String(value).padStart(width, '0')
  const hours = Math.floor(ms / 3600000)
  const minutes = Math.floor(ms / 60000) % 60
  const seconds = Math.floor(ms / 1000) % 60
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}.${pad(ms % 1000, 3)}`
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
 * Build a WebVTT subtitle track for a badminton video starting at 0–0.
 * Each [timeMs, side] marks when a rally ends. Times must be increasing
 * whole milliseconds in [0, durationMs). A rally at zero updates immediately.
 * Hold a finished game's score until the next rally, and the last score
 * until the video ends. Empty logs show 0–0 for the entire video.
 *
 *   const vtt = scoreCaptions([[1200, 'B'], [3500, 'A']], 5000)
 *   // Save vtt as a UTF-8 .vtt file or use a Blob with type 'text/vtt'.
 *
 * Throws TypeError for malformed entries or sides and RangeError for invalid
 * times, nonpositive duration, or rallies after a match has ended.
 */
export function scoreCaptions(rallies, durationMs) {
  if (!Array.isArray(rallies)) throw new TypeError('Expected a list of rallies')
  if (!Number.isSafeInteger(durationMs) || durationMs <= 0) {
    throw new RangeError('Duration must be a positive integer in milliseconds')
  }

  let games = []
  let start = 0
  const cues = ['WEBVTT']
  function appendCue(end) {
    cues.push(`${timestamp(start)} --> ${timestamp(end)}\n${scoreLabel(games)}`)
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
    if (time > start) appendCue(time)
    games = recordRally(games, side)
    start = time
  }
  appendCue(durationMs)
  return cues.join('\n\n') + '\n'
}
