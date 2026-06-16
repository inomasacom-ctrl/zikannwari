/* =========================================================
   cloud.js  —  端末間どうき（Firebase Firestore）
   FIREBASE_CONFIG が設定されているときだけ Firebase SDK を
   CDN から読み込みます。未設定ならローカルのみで動作。
   ========================================================= */
(function () {
  const SDK = "https://www.gstatic.com/firebasejs/12.14.0";
  let db = null, unsub = null, ref = null;
  let pushTimer = null, lastJSON = null, code = null;
  let onRemote = () => {}, onStatus = () => {};
  const fb = {};

  function configured() {
    const c = window.FIREBASE_CONFIG || {};
    return !!(c.apiKey && c.projectId);
  }

  async function ensureDb() {
    if (db) return db;
    const appMod = await import(`${SDK}/firebase-app.js`);
    const fsMod  = await import(`${SDK}/firebase-firestore.js`);
    fb.doc = fsMod.doc; fb.onSnapshot = fsMod.onSnapshot; fb.setDoc = fsMod.setDoc;
    const app = appMod.initializeApp(window.FIREBASE_CONFIG);
    db = fsMod.getFirestore(app);
    return db;
  }

  async function connect(familyCode, opts) {
    opts = opts || {};
    if (opts.onRemote) onRemote = opts.onRemote;
    if (opts.onStatus) onStatus = opts.onStatus;
    code = (familyCode || "").trim();
    if (!configured()) { onStatus({ state: "unconfigured" }); return false; }
    if (!code) { onStatus({ state: "local" }); return false; }
    try {
      onStatus({ state: "connecting", code });
      await ensureDb();
      if (unsub) { unsub(); unsub = null; }
      ref = fb.doc(db, "schedules", code);
      unsub = fb.onSnapshot(ref, (snap) => {
        if (snap.metadata && snap.metadata.hasPendingWrites) return; // 自分の書き込みは無視
        if (!snap.exists()) {                                        // まだ無ければ手元の内容で作成
          if (opts.seed) push(opts.seed());
          onStatus({ state: "connected", code });
          return;
        }
        const data = snap.data();
        lastJSON = JSON.stringify({ goal: data.goal, days: data.days });
        onRemote(data);
        onStatus({ state: "connected", code });
      }, (err) => onStatus({ state: "error", message: err.message }));
      return true;
    } catch (e) {
      onStatus({ state: "error", message: e.message });
      return false;
    }
  }

  function push(state) {
    if (!configured() || !db || !ref) return;
    const json = JSON.stringify({ goal: state.goal, days: state.days });
    if (json === lastJSON) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(async () => {
      try {
        lastJSON = json;
        await fb.setDoc(ref, { goal: state.goal, days: state.days, updatedAt: Date.now() });
      } catch (e) { onStatus({ state: "error", message: e.message }); }
    }, 600);
  }

  function disconnect() {
    if (unsub) { unsub(); unsub = null; }
    ref = null; code = null;
    onStatus({ state: "local" });
  }

  window.Cloud = { configured, connect, push, disconnect };
})();
