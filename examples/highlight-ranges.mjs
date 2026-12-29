/**
 * Turn event times into non-overlapping video cuts, in whole milliseconds.
 * Each cut includes its start and excludes its end. Pass it directly to
 * scoreCaptions(rallies, durationMs, cut) to retime a badminton score track.
 *
 *   highlightRanges([9200, 500, 9500], 10000, { beforeMs: 1000, afterMs: 800 })
 *   // [{ startMs: 0, endMs: 1300 }, { startMs: 8200, endMs: 10000 }]
 *
 * Markers may be unordered or repeated. Empty input gives no cuts. Windows
 * that touch or overlap merge so the same footage is never played twice.
 * Throws TypeError for a non-array and RangeError for invalid times. A marker
 * must fall in [0, durationMs). Allow at least 1 ms after it to include it.
 */
export function highlightRanges(markers, durationMs, { beforeMs = 5000, afterMs = 2000 } = {}) {
  if (!Array.isArray(markers)) throw new TypeError('Expected an array of event times')
  if (!Number.isSafeInteger(durationMs) || durationMs <= 0) {
    throw new RangeError('Duration must be a positive whole number of milliseconds')
  }
  if (!Number.isSafeInteger(beforeMs) || beforeMs < 0 ||
      !Number.isSafeInteger(afterMs) || afterMs < 1) {
    throw new RangeError('Use whole milliseconds with beforeMs >= 0 and afterMs >= 1')
  }

  const times = [...markers]
  for (const time of times) {
    if (!Number.isSafeInteger(time) || time < 0 || time >= durationMs) {
      throw new RangeError('Each marker must be a whole millisecond inside the video')
    }
  }

  const cuts = []
  for (const time of times.sort((a, b) => a - b)) {
    const startMs = Math.max(0, time - beforeMs)
    const endMs = Math.min(durationMs, time + afterMs)
    const previous = cuts.at(-1)
    if (previous && startMs <= previous.endMs) {
      previous.endMs = endMs
    } else {
      cuts.push({ startMs, endMs })
    }
  }
  return cuts
}
