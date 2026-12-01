'use strict';

globalThis.ColourLink = (() => {
  const size = 9;
  const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWZ'];
  const animals = { fox: '🦊', cat: '🐱', panda: '🐼', frog: '🐸', koala: '🐨', rabbit: '🐰' };
  const walls = [
    [],
    [20,21,23,24,29,33,38,40,42,47,51,56,57,58,59,60],
    [20,29,38,47,56,24,33,42,51,60,39,40,41],
    [20,21,29,30,23,24,32,33,47,48,56,57,50,51,59,60,40],
    [22,30,31,32,38,39,40,41,42,48,49,50,58]
  ];
  const shapes = [
    ['...######','....#####','...######','..#######','.#####.##','#####...#','####.....','###......','###......'],
    ['..#####..','.#######.','#########','#########','#########','#########','#########','.#######.','..#####..'],
    ['..#####..','..#####..','#########','#########','#########','#########','#########','..#####..','..#####..']
  ];
  for (const shape of shapes) {
    walls.push([...shape.join('')].flatMap((cell, index) => cell === '.' ? [index] : []));
  }
  const names = ['Open Square', 'Spiral Court', 'Twin Walls', 'Four Corners',
    'Compass Walls', 'Diagonal Arrow', 'Octagon', 'Cross'];
  const layouts = walls.map((blocked, index) => ({
    name: names[index], size, silhouette: index >= 5, blocked
  }));

  function addLayout(name, width, silhouette, isOpen) {
    const blocked = [];
    const middle = (width - 1) / 2;
    for (let row = 0; row < width; row++) {
      for (let col = 0; col < width; col++) {
        if (!isOpen(row, col, Math.abs(row - middle), Math.abs(col - middle))) {
          blocked.push(row * width + col);
        }
      }
    }
    layouts.push({ name, size: width, silhouette, blocked });
  }

  addLayout('Triangle', 11, true, (r, c, dy, dx) => dx <= Math.floor(r / 2));
  addLayout('Diamond', 11, true, (r, c, dy, dx) => dx + dy <= 5);
  addLayout('Up Arrow', 11, true, (r, c, dy, dx) => r < 5 ? dx <= r : dx <= 2);
  addLayout('Hourglass', 11, true, (r, c, dy, dx) => dx <= Math.min(5, dy + 1));
  addLayout('Labyrinth', 11, false, (r, c) =>
    !((r === 2 || r === 8) && c >= 2 && c <= 8) &&
    !((c === 2 || c === 8) && r >= 3 && r <= 7 && r !== (c === 2 ? 4 : 6)) &&
    !(r === 5 && c >= 4 && c <= 6));
  addLayout('Wide Arena', 13, false, () => true);
  addLayout('Crescent', 13, true, (r, c, dy, dx) =>
    dx * dx + dy * dy <= 40 && (c - 10) ** 2 + dy * dy > 26);
  addLayout('Castle', 13, true, (r, c, dy, dx) =>
    r < 3 ? [1, 2, 5, 6, 7, 10, 11].includes(c) : dx <= (r < 10 ? 5 : 6));
  addLayout('Star', 13, true, (r, c, dy, dx) =>
    dx + dy <= 6 || (dx <= 4 && dy <= 4) || dx === 0 || dy === 0);
  addLayout('Grand Arrow', 15, true, (r, c, dy, dx) => r < 7 ? dx <= r : dx <= 3);
  addLayout('Ring', 15, false, (r, c, dy, dx) =>
    Math.max(dx, dy) >= 3 && (dx + dy <= 12 || Math.max(dx, dy) <= 6));
  addLayout('Garden Maze', 15, false, (r, c) =>
    !([3, 7, 11].includes(r) && !(r === 7 ? [2, 3, 7, 11, 12] : [1, 5, 9, 13]).includes(c)));
  layouts.push(
    { name: 'Open Rectangle', size: 10, height: 11, silhouette: false, blocked: [] },
    { name: 'Twin Barriers (fixed X/Y)', size: 9, height: 11, silhouette: false,
      blocked: [46, 47, 48, 50, 51, 52], seeds: { X: [11, 88], Y: [24, 73] } }
  );

  layouts.push(
    { name: 'Offset Gates', size: 8, height: 12, silhouette: false,
      blocked: [25, 26, 27, 28, 29, 66, 67, 68, 69, 70] },
    { name: 'Split Bridges', size: 12, height: 10, silhouette: false,
      blocked: [16, 20, 28, 32, 44, 52, 56, 64, 68, 76, 88, 92, 100, 104] },
    { name: 'Staggered Steps', size: 7, height: 13, silhouette: false,
      blocked: [21, 22, 23, 24, 45, 46, 47, 48, 63, 64, 65, 66] },
    { name: 'Long Crossing', size: 14, height: 9, silhouette: false,
      blocked: [29, 30, 31, 32, 33, 34, 36, 37, 38, 39, 40, 85, 86, 87, 88, 89, 90, 92, 93, 94, 95, 96] },
    { name: 'Courtyard', size: 10, height: 13, silhouette: false,
      blocked: [32, 34, 35, 36, 37, 42, 47, 52, 57, 62, 67, 72, 77, 82, 87, 92, 93, 94, 95, 97] },
    { name: 'Switchback', size: 11, height: 8, silhouette: false,
      blocked: [2, 8, 13, 19, 24, 27, 30, 35, 38, 41, 46, 49, 52, 57, 60, 63, 71, 82] }
  );

  function dimensions(layout) {
    return layout.size + ' × ' + (layout.height ?? layout.size);
  }

  const timers = {
    quick: { place: 60000, solve: 90000 },
    standard: { place: 120000, solve: 180000 },
    relaxed: { place: 180000, solve: 300000 }
  };

  function seriesOver(game) {
    const winsNeeded = Math.ceil(game.series.length / 2);
    return Math.max(game.series.p1, game.series.p2) >= winsNeeded || game.series.round >= game.series.length;
  }

  function makeMatch(preset, avatars, now = Date.now(), previous = null, selected = null, series = { p1: 0, p2: 0, round: 1, length: 5 }, widthFilter = null, timer = 'standard') {
    const all = layouts.map((_, index) => index);
    const filtered = all.filter(index => dimensions(layouts[index]) === widthFilter || layouts[index].size === widthFilter);
    const ids = filtered.length ? filtered : all;
    const seen = previous?.seenLayouts ?? (previous ? [previous.layout] : []);
    const remaining = ids.filter(index => !seen.includes(index));
    const unused = ids.filter(index => index !== previous?.layout);
    const pool = remaining.length ? remaining : unused.length ? unused : ids;
    const layout = Number.isInteger(selected) && layouts[selected] ? selected : pool[Math.floor(Math.random() * pool.length)];
    const { size: width, height = width, blocked, seeds } = layouts[layout];
    const game = {
      phase: 'place', board: Array(width * height).fill(null), pairs: {}, routes: {}, player: series.round % 2 ? 1 : 2,
      pairIndex: 0, pending: [], active: null, winner: null, result: '',
      layout, seenLayouts: [...new Set([...(remaining.length ? seen : seen.filter(index => !ids.includes(index))), layout])],
      series, passed: false, avatars: { ...avatars }, timer, deadline: null, linkRecord: 0
    };
    blocked.forEach(index => { game.board[index] = '#'; });
    if (seeds) {
      for (const [letter, [a, b]] of Object.entries(seeds)) {
        game.board[a] = game.board[b] = letter;
        game.pairs[letter] = [a, b];
      }
    } else if (preset === 'xy') {
      // Choose two disjoint straight routes on open squares.
      const options = [];
      for (let first = 0; first < game.board.length; first++) {
        for (const step of [1, width]) {
          const route = [];
          for (let index = first; index < game.board.length && game.board[index] === null &&
               (step === width || Math.floor(first / width) === Math.floor(index / width)); index += step) {
            route.push(index);
            if (route.length >= 6) options.push([...route]);
          }
        }
      }
      const eligible = options.filter(a => options.some(b => b.every(index => !a.includes(index))));
      const first = eligible[Math.floor(Math.random() * eligible.length)];
      const remaining = options.filter(route => route.every(index => !first.includes(index)));
      const second = remaining[Math.floor(Math.random() * remaining.length)];
      for (const [letter, route] of [['X', first], ['Y', second]]) {
        const a = route[0];
        const b = route.at(-1);
        game.board[a] = game.board[b] = letter;
        game.pairs[letter] = [a, b];
      }
    }
    return game;
  }

  function dailyDate(now = Date.now()) {
    return new Date(now).toISOString().slice(0, 10);
  }

  function makeDaily(date, avatars) {
    // Derive every choice from the UTC date so the puzzle is shared.
    let seed = 2166136261;
    for (const char of date) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
    function random(bound) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return Math.floor(seed / 4294967296 * bound);
    }

    // Keep already published C-Linkle dates on their original board pool.
    const poolSize = date < '2026-12-02' ? 22 : layouts.length;
    const layout = random(poolSize);
    const game = makeMatch('empty', avatars, 0, null, layout);
    const width = layouts[layout].size;
    const available = game.board.flatMap((cell, index) => cell === null ? [index] : []);
    const reserved = layout === 21
      ? { X: [11,12,13,14,15,16,17,26,35,44,53,62,71,80,89,88],
          Y: [24,23,22,21,20,19,18,27,36,45,54,63,72,73] }
      : {};
    const used = new Set(Object.values(reserved).flat());
    const candidates = [];
    // Sample non-overlapping candidates with bends as well as straight segments.
    for (let attempt = 0; attempt < 720; attempt++) {
      const first = available[random(available.length)];
      if (used.has(first)) continue;
      const path = [first];
      const length = 6 + random(5);
      while (path.length < length) {
        const last = path.at(-1);
        const choices = [last - width, last + width, last - 1, last + 1].filter(index =>
          game.board[index] === null && adjacent(last, index, width) &&
          !used.has(index) && !path.includes(index));
        if (!choices.length) break;
        path.push(choices[random(choices.length)]);
      }
      if (path.length >= 6) candidates.push(path);
    }

    const needed = 4 - Object.keys(reserved).length;
    let best = [];
    for (let attempt = 0; attempt < 32 && best.length < needed; attempt++) {
      const selected = [];
      const occupied = new Set(used);
      for (let i = 0, start = random(candidates.length); i < candidates.length; i++) {
        const path = candidates[(start + i) % candidates.length];
        if (path.some(index => occupied.has(index))) continue;
        selected.push(path);
        path.forEach(index => occupied.add(index));
        if (selected.length === needed) break;
      }
      if (selected.length > best.length) best = selected;
    }

    let routes = reserved;
    if (best.length < needed) {
      // The open board guarantees four separate routes if sampling falls short.
      game.layout = 0;
      game.seenLayouts = [0];
      game.board = Array(size * size).fill(null);
      game.pairs = {};
      routes = {};
      best = [0, 2, 4, 6].map(row => Array.from({ length: 6 }, (_, col) => row * size + col));
    }
    const missing = ['X', 'Y', 'A', 'B'].filter(letter => !routes[letter]);
    best.forEach((path, index) => {
      const letter = missing[index];
      const a = path[0], b = path.at(-1);
      game.pairs[letter] = [a, b];
      game.board[a] = game.board[b] = letter;
    });
    Object.assign(game, { phase: 'solve', practice: true, deadline: null,
      daily: { date, moves: 0, undos: 0 } });
    return game;
  }

  function dailyScore(game) {
    return {
      moves: game.daily.moves,
      undos: game.daily.undos,
      squares: Object.values(game.routes).reduce((total, path) => total + path.length, 0)
    };
  }

  function compareDailyScores(a, b) {
    return a.undos - b.undos || a.moves - b.moves || a.squares - b.squares;
  }

  function adjacent(a, b, width) {
    return Math.abs(Math.floor(a / width) - Math.floor(b / width))
      + Math.abs(a % width - b % width) === 1;
  }

  function complete(game, letter) {
    const path = game.routes[letter];
    return path?.length >= 6 && game.pairs[letter].includes(path.at(-1));
  }

  function finish(game, winner, result) {
    if (winner) game.series['p' + winner]++;
    Object.assign(game, { phase: 'over', winner, result, deadline: null });
  }

  function linkLetters(game) {
    return Object.keys(game.pairs).filter(letter => game.pairs[letter].length === 2);
  }

  function awaitingPlacement(game) {
    return game.phase === 'place' && !game.passed;
  }

  function canChallenge(game) {
    return awaitingPlacement(game) && game.pairIndex > 0 && linkLetters(game).length > 0;
  }

  function challenge(game, now) {
    game.phase = 'solve';
    game.player = 3 - game.player;
    game.deadline = game.practice ? null : now + timers[game.timer].solve;
  }

  function place(game, index, letter) {
    if (awaitingPlacement(game)) return 'Select Pass and place letters to start your clock.';
    if (game.pending.includes(index)) return removePlacement(game, index);
    if (game.pending.length === 2) return 'End your turn or remove one of your placements.';
    if (game.board[index] !== null) return 'Choose an empty square.';
    if (!letters.includes(letter) || game.pairs[letter]?.length === 2) return 'Choose a letter with an open slot.';
    game.board[index] = letter;
    (game.pairs[letter] ??= []).push(index);
    game.pending.push(index);
  }

  function removePlacement(game, index) {
    const letter = game.board[index];
    game.pairs[letter] = game.pairs[letter].filter(cell => cell !== index);
    if (!game.pairs[letter].length) delete game.pairs[letter];
    game.board[index] = null;
    game.pending = game.pending.filter(cell => cell !== index);
  }

  function endTurn(game, now) {
    game.pending = [];
    game.pairIndex++;
    game.player = 3 - game.player;
    game.passed = false;
    game.deadline = null;
    const slots = letters.reduce((total, key) => total + 2 - (game.pairs[key]?.length ?? 0), 0);
    if (slots < 2 || game.board.filter(value => value === null).length < 2) {
      if (linkLetters(game).length) challenge(game, now);
      else finish(game, null, 'Draw. There are no matching pairs to challenge.');
    }
  }

  function trace(game, index, now, dragging = false) {
    const letter = game.active;
    const token = game.board[index];
    const path = game.routes[letter];
    if (token === '#') return 'Routes cannot cross walls.';
    const previous = path?.indexOf(index) ?? -1;
    if (previous >= 0 && previous < path.length - 1) {
      path.splice(previous + 1);
      if (game.daily) { game.daily.moves++; game.daily.undos++; }
      return;
    }
    if (token && token !== letter) {
      if (dragging) return 'Routes cannot pass through another pair.';
      if (game.pairs[token].length !== 2) return 'That letter has no matching partner yet.';
      game.active = token;
      game.routes[token] ??= [index];
      return;
    }
    if (!path) return 'Select a letter to start its route.';
    if (index === path.at(-1)) return;
    if (complete(game, letter)) return 'Select another letter, backtrack, or clear this route.';
    if (!adjacent(path.at(-1), index, layouts[game.layout].size)) return 'Choose a square next to the end of the route.';
    if (Object.entries(game.routes).some(([key, route]) => key !== letter && route.includes(index))) {
      return 'That square belongs to another route.';
    }
    if (token && path.length + 1 < 6) return 'A route needs at least 6 squares, including both letters.';
    path.push(index);
    if (game.daily) game.daily.moves++;
    if (!complete(game, letter)) return;
    const links = linkLetters(game);
    const connected = links.filter(key => complete(game, key)).length;
    if (connected === links.length) {
      finish(game, game.player, 'Every pair is connected.');
    } else if (connected > game.linkRecord) {
      game.linkRecord = connected;
      game.deadline = game.practice ? null : now + timers[game.timer].solve;
    }
  }

  function validIndex(i, game) {
    return Number.isInteger(i) && i >= 0 && i < game.board.length;
  }

  function act(room, player, action, now = Date.now()) {
    const game = room.match;
    if (action.type === 'restart' && game.phase === 'over' && player === 1) {
      const series = seriesOver(game)
        ? { p1: 0, p2: 0, round: 1, length: action.length === 3 || action.length === 5 ? action.length : game.series.length }
        : { ...game.series, round: game.series.round + 1 };
      room.match = makeMatch(action.preset, game.avatars, now, game, action.layout, series, action.width, action.timer && Object.hasOwn(timers, action.timer) ? action.timer : game.timer);
      return;
    }
    if (game.phase === 'over') return 'The match has ended.';
    if (game.deadline !== null && now >= game.deadline) {
      if (action.type !== 'expire') return 'Time is up.';
      const reason = 'Player ' + game.player + ' ran out of time.';
      return finish(game, 3 - game.player, reason);
    }
    if (game.player !== player) return 'Wait for your turn.';
    if (action.type === 'cell' && validIndex(action.index, game)) {
      return game.phase === 'place'
        ? place(game, action.index, action.letter)
        : trace(game, action.index, now);
    }
    if (game.phase === 'place') {
      if (action.type === 'pass' && awaitingPlacement(game)) {
        game.passed = true;
        game.deadline = now + timers[game.timer].place;
        return;
      }
      if (action.type === 'challenge' && canChallenge(game)) return challenge(game, now);
      if (action.type === 'endTurn' && game.pending.length === 2) return endTurn(game, now);
      if (action.type === 'undo' && game.pending.length) return removePlacement(game, game.pending.at(-1));
    } else {
      if (action.type === 'stroke' && Array.isArray(action.cells) && action.cells.length <= game.board.length * 2 &&
          action.cells.length > 0 && action.cells.every(index => validIndex(index, game))) {
        const draft = structuredClone(game);
        for (const [i, index] of action.cells.entries()) {
          if (draft.phase === 'over') return 'The route is already complete.';
          const error = trace(draft, index, now, i > 0);
          if (error) return error;
        }
        room.match = draft;
        return;
      }
      if (action.type === 'clear' && game.active) {
        if (game.daily && game.routes[game.active].length > 1) {
          game.daily.moves++;
          game.daily.undos++;
        }
        game.routes[game.active] = [game.routes[game.active][0]];
        return;
      }
      if (action.type === 'concede') return finish(game, 3 - player, 'Player ' + player + ' conceded the challenge.');
    }
    return 'That action is unavailable.';
  }

  return { size, layouts, dimensions, dailyDate, makeDaily, dailyScore, compareDailyScores, seriesOver, awaitingPlacement, letters, animals, adjacent, complete, linkLetters, canChallenge, makeMatch, act, timers };
})();
