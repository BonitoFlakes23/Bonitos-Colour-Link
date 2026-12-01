'use strict';

globalThis.ColourLink = (() => {
  const size = 9;
  const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWZ'];
  const animals = { fox: '🦊', cat: '🐱', panda: '🐼', frog: '🐸', koala: '🐨', rabbit: '🐰' };
  const walls = [
    [],
    [20,21,22,23,24,29,33,38,40,42,47,51,56,57,58,59,60],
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
  const placementTime = 120000;
  const linkTime = 180000;

  function makeMatch(preset, avatars, now = Date.now(), previousLayout = -1) {
    const choices = walls.map((_, index) => index).filter(index => index !== previousLayout);
    const layout = choices[Math.floor(Math.random() * choices.length)];
    const game = {
      phase: 'place', board: Array(81).fill(null), pairs: {}, routes: {}, player: 1,
      pairIndex: 0, pending: null, active: null, winner: null, result: '',
      layout, avatars: { ...avatars }, deadline: now + placementTime, linkRecord: 0
    };
    walls[layout].forEach(index => { game.board[index] = '#'; });
    if (preset === 'xy') {
      // Choose two disjoint straight routes on open squares.
      const options = [];
      for (let first = 0; first < 81; first++) {
        for (const step of [1, 9]) {
          const route = [];
          for (let index = first; index < 81 && game.board[index] === null &&
               (step === 9 || Math.floor(first / 9) === Math.floor(index / 9)); index += step) {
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

  function adjacent(a, b) {
    return Math.abs(Math.floor(a / size) - Math.floor(b / size))
      + Math.abs(a % size - b % size) === 1;
  }

  function complete(game, letter) {
    const path = game.routes[letter];
    return path?.length >= 6 && game.pairs[letter].includes(path.at(-1));
  }

  function finish(game, winner, result) {
    Object.assign(game, { phase: 'over', winner, result, deadline: null });
  }

  function linkLetters(game) {
    return Object.keys(game.pairs).filter(letter => game.pairs[letter].length === 2);
  }

  function canChallenge(game) {
    return game.phase === 'place' && game.pairIndex > 0 && game.pending === null && linkLetters(game).length > 0;
  }

  function challenge(game, now) {
    game.phase = 'solve';
    game.player = 3 - game.player;
    game.deadline = now + linkTime;
  }

  function place(game, index, letter, now) {
    if (game.board[index] !== null) return 'Choose an empty square.';
    if (!letters.includes(letter) || game.pairs[letter]?.length === 2) return 'Choose a letter with an open slot.';
    game.board[index] = letter;
    (game.pairs[letter] ??= []).push(index);
    if (game.pending === null) {
      game.pending = index;
      return;
    }
    game.pending = null;
    game.pairIndex++;
    game.player = 3 - game.player;
    game.deadline = now + placementTime;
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
    if (!adjacent(path.at(-1), index)) return 'Choose a square next to the end of the route.';
    if (Object.entries(game.routes).some(([key, route]) => key !== letter && route.includes(index))) {
      return 'That square belongs to another route.';
    }
    if (token && path.length + 1 < 6) return 'A route needs at least 6 squares, including both letters.';
    path.push(index);
    if (!complete(game, letter)) return;
    const links = linkLetters(game);
    const connected = links.filter(key => complete(game, key)).length;
    if (connected === links.length) {
      finish(game, game.player, 'Every pair is connected.');
    } else if (connected > game.linkRecord) {
      game.linkRecord = connected;
      game.deadline = now + linkTime;
    }
  }

  function validIndex(i) {
    return Number.isInteger(i) && i >= 0 && i < 81;
  }

  function act(room, player, action, now = Date.now()) {
    const game = room.match;
    if (action.type === 'restart' && game.phase === 'over' && player === 1) {
      room.match = makeMatch(action.preset, game.avatars, now, game.layout);
      return;
    }
    if (game.phase === 'over') return 'The match has ended.';
    if (game.deadline !== null && now >= game.deadline) {
      if (action.type !== 'expire') return 'Time is up.';
      return finish(game, 3 - game.player, 'Player ' + game.player + ' ran out of time.');
    }
    if (game.player !== player) return 'Wait for your turn.';
    if (action.type === 'cell' && validIndex(action.index)) {
      return game.phase === 'place'
        ? place(game, action.index, action.letter, now)
        : trace(game, action.index, now);
    }
    if (game.phase === 'place') {
      if (action.type === 'challenge' && canChallenge(game)) return challenge(game, now);
      if (action.type === 'undo' && game.pending !== null) {
        const letter = game.board[game.pending];
        game.pairs[letter].pop();
        if (!game.pairs[letter].length) delete game.pairs[letter];
        game.board[game.pending] = game.pending = null;
        return;
      }
    } else {
      if (action.type === 'stroke' && Array.isArray(action.cells) && action.cells.length <= 160 &&
          action.cells.length > 0 && action.cells.every(validIndex)) {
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
        game.routes[game.active] = [game.routes[game.active][0]];
        return;
      }
      if (action.type === 'concede') return finish(game, 3 - player, 'Player ' + player + ' conceded the challenge.');
    }
    return 'That action is unavailable.';
  }

  return { size, letters, animals, adjacent, complete, linkLetters, canChallenge, makeMatch, act, placementTime };
})();
