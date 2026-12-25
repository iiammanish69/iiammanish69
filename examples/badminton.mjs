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

/**
 * Determine the winner of a best-of-three match from chronological [A, B]
 * scores. Keep the same team order even when players switch ends.
 * Returns 'A', 'B', or null for an empty or ongoing match.
 * Only the last game can be unfinished. No game may follow a second win.
 * Throws TypeError for malformed arrays and RangeError for invalid play.
 *
 *   matchWinner([[21, 18], [20, 21]])           // null
 *   matchWinner([[21, 18], [20, 22], [29, 30]]) // 'B'
 */
export function matchWinner(games) {
  if (!Array.isArray(games)) throw new TypeError('Expected an array of games')

  const wins = { A: 0, B: 0 }
  for (const [index, score] of games.entries()) {
    if (!Array.isArray(score) || score.length !== 2) {
      throw new TypeError('Each game requires a pair of scores')
    }

    const winner = gameWinner(score[0], score[1])
    const last = index === games.length - 1
    if (winner === null) {
      if (!last) throw new RangeError('A new game cannot follow an unfinished game')
      return null
    }

    wins[winner]++
    if (wins[winner] === 2) {
      if (!last) throw new RangeError('Match already ended after two wins')
      return winner
    }
  }
  return null
}

/**
 * Record one rally for 'A' or 'B' in a best-of-three match.
 * Start with [] and keep the previous array for undo. No input is mutated.
 * The first rally after a completed game starts the next game automatically.
 * Validates the history with matchWinner. An unknown side throws TypeError,
 * and a rally after match point has been won throws RangeError.
 *
 *   const before = [[21, 19], [20, 20]]
 *   const after = recordRally(before, 'B') // [[21, 19], [20, 21]]
 */
export function recordRally(games, side) {
  if (side !== 'A' && side !== 'B') throw new TypeError('Expected side A or B')
  if (matchWinner(games) !== null) throw new RangeError('Match already ended')

  const next = games.map(([a, b]) => [a, b])
  if (!next.length || gameWinner(...next.at(-1)) !== null) {
    next.push([0, 0])
  }
  const current = next.at(-1)
  current[side === 'A' ? 0 : 1]++
  return next
}

/**
 * Label the next rally for each side on a live scoreboard. A value of
 * 'match' takes precedence over 'game'. Null means neither is at stake
 * for that side. Both sides can have a chance at 29-all.
 *
 * Pass chronological [A, B] pairs as for matchWinner. Invalid histories
 * throw the same errors. Empty and completed matches have no chances.
 *
 *   pointChances([[20, 19]])           // { A: 'game', B: null }
 *   pointChances([[21, 16], [29, 29]]) // { A: 'match', B: 'game' }
 */
export function pointChances(games) {
  const chances = { A: null, B: null }
  if (matchWinner(games) !== null || games.length === 0) return chances

  // Simulate both outcomes with the existing rules, keeping the score intact.
  for (const side of ['A', 'B']) {
    const next = recordRally(games, side)
    if (matchWinner(next) === side) chances[side] = 'match'
    else if (gameWinner(...next.at(-1)) === side) chances[side] = 'game'
  }
  return chances
}
