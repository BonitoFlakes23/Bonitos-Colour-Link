import { firebaseConfig } from './firebase-config.mjs';
const { makeMatch, act, timers } = globalThis.ColourLink;

export async function openRooms() {
  if (!firebaseConfig.apiKey || firebaseConfig.apiKey.startsWith('PASTE_')) {
    throw Error('Online rooms need Firebase setup. Follow the included README.');
  }
  const sdk = 'https://www.gstatic.com/firebasejs/11.10.0/';
  const [appApi, authApi, dbApi] = await Promise.all([
    import(sdk + 'firebase-app.js'),
    import(sdk + 'firebase-auth.js'),
    import(sdk + 'firebase-firestore.js')
  ]);
  const app = appApi.getApps()[0] ?? appApi.initializeApp(firebaseConfig);
  const auth = authApi.getAuth(app);
  await authApi.setPersistence(auth, authApi.browserSessionPersistence);
  await auth.authStateReady();
  const user = auth.currentUser ?? (await authApi.signInAnonymously(auth)).user;
  const db = dbApi.getFirestore(app);
  const uid = user.uid;
  const ref = code => dbApi.doc(db, 'colourLinkRoomsV6', code);

  function roomData(snapshot) {
    if (!snapshot.exists()) throw Error('Room not found. Check the code.');
    return snapshot.data();
  }

  return {
    uid,
    async create(preset, avatar, layout, width, length, timer) {
      const code = Array.from(crypto.getRandomValues(new Uint8Array(5)),
        byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
      const data = { host: uid, guest: null, revision: 0, match: { ...makeMatch(preset, { p1: avatar, p2: 'panda' }, Date.now(), null, layout, { p1: 0, p2: 0, round: 1, length: length === 3 ? 3 : 5 }, width, timer), deadline: null } };
      await dbApi.runTransaction(db, async tx => {
        const handle = ref(code);
        if ((await tx.get(handle)).exists()) throw Error('Please try creating the room again.');
        tx.set(handle, data);
      });
      return { code, data };
    },
    async join(code, avatar) {
      const data = await dbApi.runTransaction(db, async tx => {
        const handle = ref(code);
        const room = roomData(await tx.get(handle));
        if (room.host === uid) throw Error('Open a private browser window to join as Player 2.');
        if (room.guest === uid) return room;
        if (room.guest) throw Error('This room already has two players.');
        const match = { ...room.match, deadline: Date.now() + timers[room.match.timer].place,
          avatars: { ...room.match.avatars, p2: avatar } };
        const changes = { guest: uid, match, revision: room.revision + 1 };
        tx.update(handle, changes);
        return { ...room, ...changes };
      });
      return { code, data };
    },
    async load(code) {
      return roomData(await dbApi.getDocFromServer(ref(code)));
    },
    watch(code, next, error) {
      return dbApi.onSnapshot(ref(code), { includeMetadataChanges: true }, snapshot => {
        if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) {
          next(snapshot.exists() ? snapshot.data() : null);
        }
      }, error);
    },
    async move(code, revision, action) {
      return dbApi.runTransaction(db, async tx => {
        const handle = ref(code);
        const room = roomData(await tx.get(handle));
        const player = room.host === uid ? 1 : room.guest === uid ? 2 : 0;
        if (!player || !room.guest) throw Error('Waiting for Player 2.');
        if (room.revision !== revision) throw Error('The board changed. Try that move again.');
        const error = act(room, player, action);
        if (error) throw Error(error);
        const changes = { match: room.match, revision: room.revision + 1 };
        tx.update(handle, changes);
        return { ...room, ...changes };
      });
    },
    async avatar(code, avatar) {
      return dbApi.runTransaction(db, async tx => {
        const handle = ref(code);
        const room = roomData(await tx.get(handle));
        const seat = room.host === uid ? 'p1' : room.guest === uid ? 'p2' : null;
        if (!seat) throw Error('You do not have a seat in this room.');
        const changes = {
          match: { ...room.match, avatars: { ...room.match.avatars, [seat]: avatar } },
          revision: room.revision + 1
        };
        tx.update(handle, changes);
        return { ...room, ...changes };
      });
    },
    watchChat(code, next, error) {
      const messages = dbApi.collection(ref(code), 'messages');
      const latest = dbApi.query(messages, dbApi.orderBy('sent', 'desc'), dbApi.limit(40));
      return dbApi.onSnapshot(latest, snapshot => {
        next(snapshot.docs.map(doc => doc.data()).reverse());
      }, error);
    },
    async chat(code, player, text) {
      await dbApi.addDoc(dbApi.collection(ref(code), 'messages'), {
        player, text, sent: dbApi.serverTimestamp()
      });
    },
    async close(code) {
      await dbApi.deleteDoc(ref(code));
    }
  };
}
