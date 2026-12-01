'use strict';

function minimumRouteSquares(board, width, pairs, upperBound) {
  const blocked = Uint8Array.from(board, cell => cell === null ? 0 : 1);
  const neighbors = board.map((_, cell) => [
    cell - width, cell + width,
    cell % width ? cell - 1 : -1,
    cell % width < width - 1 ? cell + 1 : -1
  ].filter(index => index >= 0 && index < board.length));
  const queue = new Int16Array(board.length);

  function distances(target) {
    const distance = new Int16Array(board.length).fill(-1);
    let tail = 1;
    queue[0] = target;
    distance[target] = 0;
    for (let head = 0; head < tail; head++) {
      const current = queue[head];
      for (const cell of neighbors[current]) {
        if (distance[cell] !== -1) continue;
        distance[cell] = distance[current] + 1;
        if (!blocked[cell]) queue[tail++] = cell;
      }
    }
    return distance;
  }

  function bounds(remaining) {
    return remaining.map(([start, target]) => {
      const distance = distances(target);
      const shortest = distance[start];
      // Routes require at least five edges, with parity fixed by the endpoints.
      const edges = shortest < 0 ? Infinity : Math.max(shortest, shortest % 2 ? 5 : 6);
      return { start, target, distance, squares: edges + 1 };
    });
  }

  function fits(remaining, budget) {
    if (!remaining.length) return true;
    const options = bounds(remaining);
    const lowerBound = options.reduce((total, pair) => total + pair.squares, 0);
    if (lowerBound > budget) return false;
    const chosen = options.reduce((best, pair) => pair.squares > best.squares ? pair : best);
    const { start, target, distance, squares } = chosen;
    const rest = remaining.filter(([cell]) => cell !== start);
    const maxLength = budget - lowerBound + squares;

    function walk(cell, length) {
      if (cell === target) return length >= 6 && fits(rest, budget - length);
      if (distance[cell] < 0 || length + distance[cell] > maxLength) return false;
      for (const next of neighbors[cell]) {
        if (next === target) {
          if (length + 1 >= 6 && length + 1 <= maxLength && walk(next, length + 1)) return true;
        } else if (!blocked[next]) {
          blocked[next] = 1;
          const found = walk(next, length + 1);
          blocked[next] = 0;
          if (found) return true;
        }
      }
      return false;
    }

    return walk(start, 1);
  }

  const minimum = bounds(pairs).reduce((total, pair) => total + pair.squares, 0);
  // A completed player route provides a feasible upper bound. Only certify a
  // smaller total after checking all lower totals of the correct parity.
  for (let budget = minimum; budget < upperBound; budget += 2) {
    if (fits(pairs, budget)) return budget;
  }
  return upperBound;
}

self.onmessage = ({ data: { board, width, pairs, upperBound } }) => {
  const squares = minimumRouteSquares(board, width, pairs, upperBound);
  self.postMessage({ undos: 0, moves: squares - pairs.length, squares });
};
