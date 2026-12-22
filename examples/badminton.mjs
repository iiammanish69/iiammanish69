/**
 * Score one 21-point badminton game, with a two-point lead or a 30-point cap.
 * Returns 'A', 'B', or null while the game is in progress.
 * Throws RangeError for impossible scores, including points after game end.
 *
 *   gameWinner(21, 20) // null
 *   gameWinner(20, 22) // 'B'
 *   gameWinner(30, 29) // 'A'
 */
export function gameWinner(a, b) {
  if (![a, b].every(n => Number.isInteger(n) && n >= 0 && n <= 30)) {
    throw new RangeError('Scores must be integers from 0 to 30')
  }

  const high = Math.max(a, b)
  const low = Math.min(a, b)
  // The losing score fixes the first point at which the leader could win.
  const target = Math.min(30, Math.max(21, low + 2))
  if (high > target || low === 30) {
    throw new RangeError('Game already ended before this score')
  }
  if (high < target) return null
  return a > b ? 'A' : 'B'
}
