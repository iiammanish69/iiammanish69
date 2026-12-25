// Run with node --test examples/badminton.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { gameWinner, matchWinner, recordRally, pointChances } from './badminton.mjs'

test('ordinary play, deuce, and sudden death', () => {
  for (const [a, b] of [[0, 0], [20, 0], [20, 20], [21, 20], [28, 29], [29, 29]]) {
    assert.equal(gameWinner(a, b), null)
  }
  for (const [a, b] of [[21, 0], [21, 19], [22, 20], [29, 27], [30, 28], [30, 29]]) {
    assert.equal(gameWinner(a, b), 'A')
    assert.equal(gameWinner(b, a), 'B')
  }
})

test('reject malformed scores on either side', () => {
  for (const n of [-1, 1.5, 31, NaN, Infinity, '4', null, undefined]) {
    assert.throws(() => gameWinner(n, 0), RangeError)
    assert.throws(() => gameWinner(0, n), RangeError)
  }
})

test('check all 961 pairs against reachable scores from rally-by-rally play', () => {
  const states = new Map()
  function visit(a, b) {
    const key = a + ':' + b
    if (states.has(key)) return
    const finished = a === 30 || b === 30 ||
      ((a >= 21 || b >= 21) && Math.abs(a - b) >= 2)
    if (finished) {
      states.set(key, a > b ? 'A' : 'B')
      return
    }
    states.set(key, null)
    visit(a + 1, b)
    visit(a, b + 1)
  }
  visit(0, 0)

  for (let a = 0; a <= 30; a++) {
    for (let b = 0; b <= 30; b++) {
      const key = a + ':' + b
      if (states.has(key)) assert.equal(gameWinner(a, b), states.get(key), key)
      else assert.throws(() => gameWinner(a, b), RangeError, key)
    }
  }
})

test('an empty, split, or live match has no winner', () => {
  assert.equal(matchWinner([]), null)
  assert.equal(matchWinner([[0, 0]]), null)
  assert.equal(matchWinner([[21, 18]]), null)
  assert.equal(matchWinner([[21, 18], [20, 21]]), null)
  assert.equal(matchWinner([[21, 18], [20, 22]]), null)
  assert.equal(matchWinner([[21, 18], [20, 22], [29, 29]]), null)
})

test('both sides can win in straight games or in a decider', () => {
  const a = [21, 18]
  const b = [20, 22]
  assert.equal(matchWinner([a, a]), 'A')
  assert.equal(matchWinner([b, b]), 'B')
  assert.equal(matchWinner([a, b, [29, 30]]), 'B')
  assert.equal(matchWinner([b, a, [30, 28]]), 'A')
})

test('reject impossible game histories and scores', () => {
  const a = [21, 12]
  const b = [15, 21]
  for (const games of [
    [[20, 20], a], [a, [21, 20], b], [a, a, [0, 0]],
    [b, b, a], [a, b, a, b], [a, [30, 27]], [[21, '9']]
  ]) {
    assert.throws(() => matchWinner(games), RangeError)
  }
})

test('require a list of score pairs', () => {
  for (const games of [null, '21-18', [21, 18], [null], [[21]], [[21, 18, 0]]]) {
    assert.throws(() => matchWinner(games), TypeError)
  }
})

test('record rallies from an empty scoreboard through a straight-games win', () => {
  let games = []
  for (let i = 0; i < 21; i++) games = recordRally(games, 'B')
  assert.deepEqual(games, [[0, 21]])
  games = recordRally(games, 'A')
  assert.deepEqual(games, [[0, 21], [1, 0]])
  for (let i = 0; i < 21; i++) games = recordRally(games, 'B')
  assert.equal(matchWinner(games), 'B')
  assert.throws(() => recordRally(games, 'A'), RangeError)
})

test('deuce stays live and either side can win a deciding game at 29-all', () => {
  const deuce = [[21, 19], [18, 21], [20, 20]]
  const lead = recordRally(deuce, 'A')
  assert.equal(matchWinner(lead), null)
  assert.equal(matchWinner(recordRally(lead, 'A')), 'A')
  assert.deepEqual(recordRally(lead, 'B').at(-1), [21, 21])

  const tied = [[21, 19], [18, 21], [29, 29]]
  for (const side of ['A', 'B']) {
    const final = recordRally(tied, side)
    assert.equal(matchWinner(final), side)
    assert.throws(() => recordRally(final, side), RangeError)
  }
})

test('undo snapshots remain independent even if later scores are edited', () => {
  const before = [[21, 18], [4, 6]]
  const after = recordRally(before, 'B')
  assert.deepEqual(after, [[21, 18], [4, 7]])
  after[0][1] = 17
  after[1][1] = 5
  assert.deepEqual(before, [[21, 18], [4, 6]])
})

test('reject unknown rally winners and inconsistent histories', () => {
  for (const side of ['a', 'C', 0, null, undefined]) {
    assert.throws(() => recordRally([], side), TypeError)
  }
  assert.throws(() => recordRally([[20, 20], [0, 0]], 'A'), RangeError)
  assert.throws(() => recordRally([[30, 27]], 'B'), RangeError)
  assert.throws(() => recordRally([[1]], 'B'), TypeError)
})

test('game point disappears at deuce and can switch sides', () => {
  const score = [[20, 19]]
  assert.deepEqual(pointChances(score), { A: 'game', B: null })
  const deuce = recordRally(score, 'B')
  assert.deepEqual(pointChances(deuce), { A: null, B: null })
  assert.deepEqual(pointChances(recordRally(deuce, 'B')), { A: null, B: 'game' })
})

test('at 29-all each side can have a different stake in the next rally', () => {
  const a = Object.freeze([21, 16])
  const b = Object.freeze([17, 21])
  const tied = Object.freeze([29, 29])
  assert.deepEqual(pointChances([tied]), { A: 'game', B: 'game' })
  assert.deepEqual(pointChances(Object.freeze([a, tied])), { A: 'match', B: 'game' })
  assert.deepEqual(pointChances([b, tied]), { A: 'game', B: 'match' })
  assert.deepEqual(pointChances([a, b, tied]), { A: 'match', B: 'match' })
})

test('clear match point after victory and show no alerts between games', () => {
  const none = { A: null, B: null }
  assert.deepEqual(pointChances([]), none)
  assert.deepEqual(pointChances([[21, 19]]), none)
  const live = [[18, 21], [27, 28]]
  assert.deepEqual(pointChances(live), { A: null, B: 'match' })
  assert.deepEqual(pointChances(recordRally(live, 'B')), none)
})

test('validate the full score history before reporting point chances', () => {
  assert.throws(() => pointChances(null), TypeError)
  assert.throws(() => pointChances([[20]]), TypeError)
  assert.throws(() => pointChances([[20, 20], [29, 29]]), RangeError)
  assert.throws(() => pointChances([[21, 0], [21, 0], [0, 0]]), RangeError)
})
