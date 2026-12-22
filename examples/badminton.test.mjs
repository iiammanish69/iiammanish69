// Run with node --test examples/badminton.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { gameWinner } from './badminton.mjs'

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
