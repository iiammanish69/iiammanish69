import { pointChances, recordRally } from './badminton.mjs'

/**
 * Find rally end times for a highlight reel, starting from 0–0.
 * Supply [timeMs, winningSide] pairs in the same order as scoreCaptions.
 * Include game and match points whether converted or saved. At 29–29
 * both sides have a chance, but the rally produces only one marker.
 * Set matchOnly to keep just rallies that could decide the match.
 *
 *   const markers = pointMarkers(rallies, { matchOnly: true })
 *   const cuts = highlightRanges(markers, durationMs)
 *   const vtt = cuts.length ? scoreCaptions(rallies, durationMs, { cuts }) : null
 *
 * An empty or ongoing log may yield no markers. Malformed entries and
 * sides throw TypeError. Times must be strictly increasing nonnegative
 * whole milliseconds. Invalid times or play after the match throw RangeError.
 */
export function pointMarkers(rallies, { matchOnly = false } = {}) {
  if (!Array.isArray(rallies)) throw new TypeError('Expected a list of rallies')
  if (typeof matchOnly !== 'boolean') throw new TypeError('Expected a boolean matchOnly')

  let games = []
  let previous = -1
  const markers = []
  for (const entry of rallies) {
    if (!Array.isArray(entry) || entry.length !== 2) {
      throw new TypeError('Expected a [timeMs, side] pair')
    }
    const [time, side] = entry
    if (!Number.isSafeInteger(time) || time <= previous) {
      throw new RangeError('Rally times must increase from zero or later')
    }

    // Check before awarding the point so a save that restores deuce is kept.
    const { A, B } = pointChances(games)
    const matchPoint = A === 'match' || B === 'match'
    if (matchPoint || (!matchOnly && (A || B))) markers.push(time)
    games = recordRally(games, side)
    previous = time
  }
  return markers
}
