(function () {
  "use strict";

  const STORAGE_KEY = "robo-arena-live-match-v1";
  const DEFAULT_STATE = {
    eventTitle: "ROBO ARENA / 2026",
    sport: "ROBOWARS",
    roundLabel: "ROUND 01",
    status: "READY",
    teams: { red: "TEAM TITAN", blue: "NOVA CIRCUIT" },
    scores: { red: 0, blue: 0 },
    timer: { durationSeconds: 180, remainingSeconds: 180, endsAt: null, isRunning: false },
    updatedAt: null
  };

  const config = window.ROBO_FIREBASE_CONFIG || {};
  const configReady = ["apiKey", "authDomain", "databaseURL", "projectId", "appId"].every(function (key) {
    const value = String(config[key] || "");
    return value.length > 0 && !value.includes("PASTE_");
  });

  let database = null;
  let auth = null;
  let cloudError = "";
  let databaseReadable = false;

  if (configReady && window.firebase) {
    try {
      const app = window.firebase.apps.length ? window.firebase.app() : window.firebase.initializeApp(config);
      database = app.database();
      auth = app.auth();
    } catch (error) {
      cloudError = error && error.message ? error.message : "Firebase could not be initialized.";
    }
  } else if (configReady) {
    cloudError = "Firebase SDK did not load. Check your internet connection.";
  }

  function normalize(raw) {
    const value = raw || {};
    const timer = value.timer || {};
    return {
      eventTitle: cleanText(value.eventTitle, DEFAULT_STATE.eventTitle, 50),
      sport: value.sport === "ROBOSOCCER" ? "ROBOSOCCER" : "ROBOWARS",
      roundLabel: cleanText(value.roundLabel, DEFAULT_STATE.roundLabel, 30),
      status: cleanText(value.status, DEFAULT_STATE.status, 20),
      teams: {
        red: cleanText(value.teams && value.teams.red, DEFAULT_STATE.teams.red, 24),
        blue: cleanText(value.teams && value.teams.blue, DEFAULT_STATE.teams.blue, 24)
      },
      scores: {
        red: safeScore(value.scores && value.scores.red),
        blue: safeScore(value.scores && value.scores.blue)
      },
      timer: {
        durationSeconds: safeSeconds(timer.durationSeconds, DEFAULT_STATE.timer.durationSeconds),
        remainingSeconds: safeSeconds(timer.remainingSeconds, DEFAULT_STATE.timer.remainingSeconds),
        endsAt: Number.isFinite(Number(timer.endsAt)) ? Number(timer.endsAt) : null,
        isRunning: timer.isRunning === true
      },
      updatedAt: Number.isFinite(Number(value.updatedAt)) ? Number(value.updatedAt) : null
    };
  }

  function cleanText(value, fallback, maxLength) {
    if (typeof value !== "string") return fallback;
    const trimmed = value.trim().slice(0, maxLength);
    return trimmed || fallback;
  }

  function safeScore(value) {
    const parsed = Number.parseInt(value, 10);
    return Number.isFinite(parsed) ? Math.max(-999, Math.min(parsed, 999)) || 0 : 0;
  }

  function safeSeconds(value, fallback) {
    const parsed = Number.parseInt(value, 10);
    return Number.isFinite(parsed) ? Math.max(0, Math.min(parsed, 5999)) : fallback;
  }

  function readLocal() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? normalize(JSON.parse(raw)) : normalize(DEFAULT_STATE);
    } catch (error) {
      return normalize(DEFAULT_STATE);
    }
  }

  function subscribe(callback) {
    if (database) {
      const ref = database.ref("live/current");
      const listener = ref.on("value", function (snapshot) {
        databaseReadable = true;
        cloudError = "";
        callback(snapshot.exists() ? normalize(snapshot.val()) : normalize(DEFAULT_STATE));
      }, function (error) {
        databaseReadable = false;
        cloudError = error && error.message ? error.message : "Could not read live match data.";
        callback(readLocal());
      });
      return function () { ref.off("value", listener); };
    }

    callback(readLocal());
    function onStorage(event) {
      if (event.key === STORAGE_KEY) callback(readLocal());
    }
    function onLocalChange() { callback(readLocal()); }
    window.addEventListener("storage", onStorage);
    window.addEventListener("robo-score-local-change", onLocalChange);
    return function () {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("robo-score-local-change", onLocalChange);
    };
  }

  function save(nextState) {
    const next = normalize(Object.assign({}, nextState, { updatedAt: Date.now() }));
    if (database) {
      return database.ref("live/current").set(next).then(function () { return next; });
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event("robo-score-local-change"));
      return Promise.resolve(next);
    } catch (error) {
      return Promise.reject(error);
    }
  }

  function signIn(id, password) {
    if (!auth) return Promise.reject(new Error(cloudError || "Firebase is not configured yet."));
    const normalizedId = String(id || "").trim().toLowerCase();
    const expectedId = String(window.ROBO_SCOREKEEPER_ID || "").toLowerCase();
    const authEmail = String(window.ROBO_SCOREKEEPER_AUTH_EMAIL || "").toLowerCase();
    if (!normalizedId || normalizedId !== expectedId || !authEmail) {
      return Promise.reject(new Error("Check the admin ID and try again."));
    }
    return auth.signInWithEmailAndPassword(authEmail, password);
  }

  function signOut() {
    return auth ? auth.signOut() : Promise.resolve();
  }

  function onAuthStateChanged(callback) {
    if (!auth) {
      callback(null);
      return function () {};
    }
    return auth.onAuthStateChanged(callback);
  }

  window.ScoreStore = {
    defaults: normalize(DEFAULT_STATE),
    subscribe: subscribe,
    save: save,
    signIn: signIn,
    signOut: signOut,
    onAuthStateChanged: onAuthStateChanged,
    isConfigured: function () { return Boolean(database && auth); },
    mode: function () {
      if (!database) return "LOCAL";
      if (databaseReadable) return "LIVE";
      return cloudError ? "OFFLINE" : "CONNECTING";
    },
    setupMessage: function () { return cloudError; },
    scorekeeperId: String(window.ROBO_SCOREKEEPER_ID || "").toLowerCase(),
    scorekeeperEmail: String(window.ROBO_SCOREKEEPER_AUTH_EMAIL || "").toLowerCase()
  };
})();
