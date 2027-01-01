/**
 * Build the FFmpeg -filter_complex argument for a reel from one source.
 * Pass the same ordered [startMs, endMs) cuts to scoreCaptions and here.
 * Input streams should start together at zero. Align cuts to video frames
 * for precise sync, since trim can only retain whole frames.
 *
 *   const cuts = highlightRanges([5000, 18000], 25000)
 *   const args = ['-i', 'match.mp4', '-filter_complex', highlightFilter(cuts),
 *     '-map', '[video]', '-map', '[audio]', 'reel.mp4']
 *   // Pass args to spawn('ffmpeg', args). For silent footage, set
 *   // { audio: false } and omit the '-map', '[audio]' pair.
 *
 * Returns a string without running FFmpeg. Throws TypeError for a non-array
 * or non-boolean audio flag and RangeError for empty or invalid cuts.
 * The caller must keep the cuts within the source duration.
 */
export function highlightFilter(cuts, { audio = true } = {}) {
  if (!Array.isArray(cuts)) throw new TypeError('Expected a list of cuts')
  if (typeof audio !== 'boolean') throw new TypeError('Expected a boolean audio flag')
  if (!cuts.length) throw new RangeError('Select at least one highlight')

  const filters = []
  const inputs = []
  let previousEnd = 0
  for (const [i, cut] of cuts.entries()) {
    const { startMs, endMs } = cut ?? {}
    if (!Number.isSafeInteger(startMs) || !Number.isSafeInteger(endMs) ||
        startMs < previousEnd || endMs <= startMs) {
      throw new RangeError('Expected ordered, non-overlapping cuts in whole milliseconds')
    }
    previousEnd = endMs

    // Each segment must start at zero for concat. Interleave video and
    // audio labels by segment, in the order expected by the filter.
    const range = `start=${startMs}ms:end=${endMs}ms`
    filters.push(`[0:v:0]trim=${range},setpts=PTS-STARTPTS[v${i}]`)
    inputs.push(`[v${i}]`)
    if (audio) {
      filters.push(`[0:a:0]atrim=${range},asetpts=PTS-STARTPTS[a${i}]`)
      inputs.push(`[a${i}]`)
    }
  }
  const outputs = audio ? 'a=1[video][audio]' : 'a=0[video]'
  filters.push(`${inputs.join('')}concat=n=${cuts.length}:v=1:${outputs}`)
  return filters.join(';')
}
