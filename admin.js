(function () {
  "use strict";

  const $ = function (id) { return document.getElementById(id); };
  const loginPanel = $("login-panel");
  const controlPanel = $("control-panel");
  const loginForm = $("login-form");
  const loginButton = $("login-button");
  const loginMessage = $("login-message");
  const setupNote = $("setup-note");
  const controlMessage = $("control-message");
  let currentState = ScoreStore.defaults;
  let previousState = null;
  let timerFinishedFor = null;

  function clone(value) { return JSON.parse(JSON.stringify(value)); }

  function displayMessage(element, message, isError) {
    element.textContent = message;
    element.classList.toggle("message-error", Boolean(isError));
  }

  function friendlyAuthError(error) {
    const code = error && error.code;
    if (["auth/invalid-credential", "auth/user-not-found", "auth/wrong-password"].includes(code)) {
      return "No matching Firebase account was found for this admin ID, or the password does not match. Check the scorekeeper user in Firebase Authentication.";
    }
    if (code === "auth/operation-not-allowed") {
      return "Email/Password sign-in is disabled for this Firebase project.";
    }
    return error && error.message ? error.message : "Sign-in failed. Check the Firebase account and connection.";
  }
  function formatClock(seconds) {
    const total = Math.max(0, Number(seconds) || 0);
    return Math.floor(total / 60).toString().padStart(2, "0") + ":" + (total % 60).toString().padStart(2, "0");
  }

  function remainingSeconds(state) {
    if (state.timer.isRunning && state.timer.endsAt) return Math.max(0, Math.ceil((state.timer.endsAt - Date.now()) / 1000));
    return Math.max(0, state.timer.remainingSeconds);
  }

  const formFields = {
    "sport-select": function (state) { return state.sport; },
    "round-input": function (state) { return state.roundLabel; },
    "event-input": function (state) { return state.eventTitle; },
    "red-team-input": function (state) { return state.teams.red; },
    "blue-team-input": function (state) { return state.teams.blue; },
    "duration-input": function (state) { return formatClock(state.timer.durationSeconds); }
  };
  const dirtyFields = new Set();

  Object.keys(formFields).forEach(function (id) {
    const el = $(id);
    const markDirty = function () { dirtyFields.add(id); };
    el.addEventListener("input", markDirty);
    el.addEventListener("change", markDirty);
  });

  function renderClock() {
    const remaining = remainingSeconds(currentState);
    $("admin-clock").textContent = formatClock(remaining);
    $("admin-clock-state").textContent = currentState.timer.isRunning ? "IN PROGRESS" : (remaining === 0 ? "TIME" : "STANDING BY");
    $("timer-toggle").textContent = currentState.timer.isRunning ? "PAUSE CLOCK" : "START CLOCK";
  }

  function render() {
    Object.keys(formFields).forEach(function (id) {
      if (id === "duration-input" && currentState.timer.isRunning) return;
      const el = $(id);
      if (dirtyFields.has(id) || document.activeElement === el) return;
      el.value = formFields[id](currentState);
    });
    $("admin-red-score").textContent = currentState.scores.red;
    $("admin-blue-score").textContent = currentState.scores.blue;
    renderClock();
    $("undo-change").disabled = !previousState;
  }

  function commit(nextState, successMessage, clearedFields) {
    previousState = clone(currentState);
    return ScoreStore.save(nextState).then(function (saved) {
      if (Array.isArray(clearedFields)) {
        clearedFields.forEach(function (id) { dirtyFields.delete(id); });
      }
      currentState = saved;
      render();
      if (successMessage) displayMessage(controlMessage, successMessage, false);
    }).catch(function (error) {
      displayMessage(controlMessage, error && error.message ? error.message : "Update failed. Check Firebase rules and connection.", true);
    });
  }

  function parseClock(value) {
    const match = String(value || "").trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return null;
    const minutes = Number(match[1]);
    const seconds = Number(match[2]);
    if (seconds > 59) return null;
    return Math.min(5999, minutes * 60 + seconds);
  }

  function updateAuth(user) {
    const authorizedId = ScoreStore.scorekeeperId;
    if (user && user.email && user.email.toLowerCase() === ScoreStore.scorekeeperEmail && authorizedId) {
      loginPanel.hidden = true;
      controlPanel.hidden = false;
      displayMessage(controlMessage, "Changes sync to the public scoreboard.", false);
      return;
    }
    if (user) {
      ScoreStore.signOut();
      displayMessage(loginMessage, "This account is not the configured scorekeeper ID.", true);
    }
    loginPanel.hidden = false;
    controlPanel.hidden = true;
  }

  if (!ScoreStore.isConfigured()) {
    loginButton.disabled = true;
    $("admin-id").disabled = true;
    $("admin-password").disabled = true;
    setupNote.hidden = false;
    displayMessage(loginMessage, ScoreStore.setupMessage() || "Add your Firebase project settings to firebase-config.js to activate sign-in.", false);
  } else {
    setupNote.hidden = false;
      displayMessage(loginMessage, "Sign in with the configured admin ID and password.", false);
  }

  loginForm.addEventListener("submit", function (event) {
    event.preventDefault();
    if (!ScoreStore.isConfigured()) return;
    const id = $("admin-id").value.trim();
    const password = $("admin-password").value;
    loginButton.disabled = true;
    displayMessage(loginMessage, "Signing in…", false);
    ScoreStore.signIn(id, password).then(function () {
      displayMessage(loginMessage, "Signed in.", false);
    }).catch(function (error) {
      displayMessage(loginMessage, friendlyAuthError(error), true);
    }).finally(function () {
      loginButton.disabled = false;
    });
  });

  $("sign-out-button").addEventListener("click", function () {
    ScoreStore.signOut();
  });

  ScoreStore.onAuthStateChanged(updateAuth);
  ScoreStore.subscribe(function (state) {
    currentState = state;
    render();
  });

  document.querySelectorAll("[data-team][data-delta]").forEach(function (button) {
    button.addEventListener("click", function () {
      const team = button.dataset.team;
      const delta = Number(button.dataset.delta);
      const next = clone(currentState);
      next.scores[team] = Math.max(-999, Math.min(999, next.scores[team] + delta));
      commit(next, team === "red" ? "Red corner score updated." : "Blue corner score updated.");
    });
  });

  $("save-details").addEventListener("click", function () {
    const next = clone(currentState);
    next.sport = $("sport-select").value;
    next.roundLabel = $("round-input").value.trim() || "ROUND 01";
    next.eventTitle = $("event-input").value.trim() || "ROBO ARENA";
    next.teams.red = $("red-team-input").value.trim() || "RED CORNER";
    next.teams.blue = $("blue-team-input").value.trim() || "BLUE CORNER";
    const length = parseClock($("duration-input").value);
    if (length === null) {
      displayMessage(controlMessage, "Enter match length as minutes:seconds, for example 03:00.", true);
      return;
    }
    const savedFields = ["sport-select", "round-input", "event-input", "red-team-input", "blue-team-input"];
    if (!next.timer.isRunning) {
      next.timer.durationSeconds = length;
      next.timer.remainingSeconds = length;
      next.timer.endsAt = null;
      savedFields.push("duration-input");
    }
    next.status = "READY";
    commit(next, "Match details saved.", savedFields);
  });

  $("timer-toggle").addEventListener("click", function () {
    const next = clone(currentState);
    if (next.timer.isRunning) {
      next.timer.remainingSeconds = remainingSeconds(currentState);
      next.timer.endsAt = null;
      next.timer.isRunning = false;
      next.status = "PAUSED";
      commit(next, "Clock paused.");
      return;
    }
    const requestedLength = parseClock($("duration-input").value);
    if (requestedLength === null) {
      displayMessage(controlMessage, "Enter match length as minutes:seconds, for example 03:00.", true);
      return;
    }
    const amount = next.timer.remainingSeconds > 0 ? next.timer.remainingSeconds : requestedLength;
    next.timer.durationSeconds = requestedLength;
    next.timer.remainingSeconds = amount;
    next.timer.endsAt = Date.now() + amount * 1000;
    next.timer.isRunning = true;
    next.status = "LIVE";
    timerFinishedFor = null;
    commit(next, "Clock started.", ["duration-input"]);
  });

  $("timer-reset").addEventListener("click", function () {
    const next = clone(currentState);
    const length = parseClock($("duration-input").value);
    if (length === null) {
      displayMessage(controlMessage, "Enter match length as minutes:seconds, for example 03:00.", true);
      return;
    }
    next.timer.durationSeconds = length;
    next.timer.remainingSeconds = length;
    next.timer.endsAt = null;
    next.timer.isRunning = false;
    if (next.status === "LIVE" || next.status === "PAUSED") next.status = "READY";
    timerFinishedFor = null;
    commit(next, "Clock reset.", ["duration-input"]);
  });

  $("reset-match").addEventListener("click", function () {
    if (!window.confirm("Reset both scores and the match clock?")) return;
    const next = clone(currentState);
    next.scores = { red: 0, blue: 0 };
    next.timer.remainingSeconds = next.timer.durationSeconds;
    next.timer.endsAt = null;
    next.timer.isRunning = false;
    next.status = "READY";
    timerFinishedFor = null;
    commit(next, "Scores and clock reset.");
  });

  $("undo-change").addEventListener("click", function () {
    if (!previousState) return;
    const target = clone(previousState);
    previousState = clone(currentState);
    commit(target, "Last change undone.", Object.keys(formFields));
  });

  window.setInterval(function () {
    if (currentState.timer.isRunning && remainingSeconds(currentState) === 0 && timerFinishedFor !== currentState.timer.endsAt) {
      timerFinishedFor = currentState.timer.endsAt;
      const next = clone(currentState);
      next.timer.remainingSeconds = 0;
      next.timer.endsAt = null;
      next.timer.isRunning = false;
      next.status = "TIME";
      commit(next, "Time is up.");
    } else {
      renderClock();
    }
  }, 250);
})();
