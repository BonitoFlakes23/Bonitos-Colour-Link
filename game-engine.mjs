const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWZ';
const presets = [['X', 10, 56], ['Y', 15, 28]];

export function makeMatch(preset) {
  const match = {
    phase: 'place', board: Array(81).fill(null), pairs: {}, routes: {},
    player: 1, pairIndex: 0, pending: null, active: null, winner: null, result: ''
  };
  if (preset === 'xy') {
    for (const [letter, a, b] of presets) {
      match.board[a] = match.board[b] = letter;
      match.pairs[letter] = [a, b];
    }
  }
  return match;
}

function adjacent(a, b) {
  return Math.abs(Math.floor(a / 9) - Math.floor(b / 9)) + Math.abs(a % 9 - b % 9) === 1;
}

function complete(match, letter) {
  const path = match.routes[letter];
  return path?.length >= 6 && match.pairs[letter].includes(path.at(-1));
}

function challenge(match) {
  match.phase = 'solve';
  match.player = 3 - match.player;
}

function finish(match, winner, result) {
  Object.assign(match, { phase: 'over', winner, result });
}

function place(match, index) {
  if (match.board[index]) return 'Choose an empty square.';
  const i = match.pairIndex;
  const letter = alphabet[i] ?? 'A' + alphabet[i - alphabet.length];
  match.board[index] = letter;
  if (match.pending === null) {
    match.pending = index;
    return;
  }
  match.pairs[letter] = [match.pending, index];
  match.pending = null;
  match.pairIndex++;
  match.player = 3 - match.player;
  if (match.board.filter(value => value === null).length < 2) challenge(match);
}

function trace(match, index) {
  const letter = match.active;
  const token = match.board[index];
  const path = match.routes[letter];
  const previous = path?.indexOf(index) ?? -1;
  if (previous >= 0 && previous < path.length - 1) {
    path.splice(previous + 1);
    return;
  }
  if (token && token !== letter) {
    match.active = token;
    match.routes[token] ??= [index];
    return;
  }
  if (!path) return 'Select a letter to start its route.';
  if (complete(match, letter)) return 'Select another letter, backtrack, or clear this route.';
  if (!adjacent(path.at(-1), index)) return 'Choose a square next to the end of the route.';
  if (Object.entries(match.routes).some(([key, route]) => key !== letter && route.includes(index))) {
    return 'That square belongs to another route.';
  }
  if (token && path.length + 1 < 6) return 'A route needs at least 6 squares, including both letters.';
  path.push(index);
  if (Object.keys(match.pairs).every(key => complete(match, key))) {
    finish(match, match.player, 'Every pair is connected.');
  }
}

export function act(room, player, action) {
  const match = room.match;
  if (action.type === 'restart' && match.phase === 'over' && player === 1) {
    room.match = makeMatch(action.preset);
    return;
  }
  if (match.phase === 'over' || match.player !== player) return 'Wait for your turn.';
  if (action.type === 'cell' && Number.isInteger(action.index) && action.index >= 0 && action.index < 81) {
    return match.phase === 'place' ? place(match, action.index) : trace(match, action.index);
  }
  if (match.phase === 'place') {
    if (action.type === 'challenge' && match.pairIndex > 0 && match.pending === null) return challenge(match);
    if (action.type === 'undo' && match.pending !== null) {
      match.board[match.pending] = match.pending = null;
      return;
    }
  } else {
    if (action.type === 'clear' && match.active) {
      match.routes[match.active] = [match.routes[match.active][0]];
      return;
    }
    if (action.type === 'concede') {
      return finish(match, 3 - player, 'Player ' + player + ' conceded the challenge.');
    }
  }
  return 'That action is unavailable.';
}

