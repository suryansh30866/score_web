(function () {
  "use strict";

  const els = {
    event: document.getElementById("event-title"),
    round: document.getElementById("round-label"),
    status: document.getElementById("match-status"),
    redName: document.getElementById("red-name"),
    blueName: document.getElementById("blue-name"),
    redScore: document.getElementById("red-score"),
    blueScore: document.getElementById("blue-score"),
    clock: document.getElementById("match-clock"),
    clockState: document.getElementById("clock-state"),
    updated: document.getElementById("updated-label"),
    connection: document.getElementById("connection-label"),
    connectionBadge: document.getElementById("connection-badge")
  };

  let currentState = ScoreStore.defaults;

  function remainingSeconds(state) {
    if (state.timer.isRunning && state.timer.endsAt) {
      return Math.max(0, Math.ceil((state.timer.endsAt - Date.now()) / 1000));
    }
    return Math.max(0, state.timer.remainingSeconds);
  }

  function clockText(totalSeconds) {
    const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
    const seconds = (totalSeconds % 60).toString().padStart(2, "0");
    return minutes + ":" + seconds;
  }

  function scoreText(value) {
    const num = Number(value) || 0;
    const digits = String(Math.abs(num)).padStart(2, "0");
    return num < 0 ? "-" + digits : digits;
  }

  function render() {
    const state = currentState;
    els.event.textContent = state.sport || state.eventTitle;
    els.round.textContent = state.roundLabel;
    els.status.textContent = state.status;
    els.redName.textContent = state.teams.red;
    els.blueName.textContent = state.teams.blue;
    els.redScore.textContent = scoreText(state.scores.red);
    els.blueScore.textContent = scoreText(state.scores.blue);
    els.clock.textContent = clockText(remainingSeconds(state));
    els.clockState.textContent = state.timer.isRunning ? "IN PROGRESS" : (remainingSeconds(state) === 0 ? "TIME" : "STANDING BY");
    els.connection.textContent = ScoreStore.mode();
    els.connectionBadge.classList.toggle("is-live", ScoreStore.mode() === "LIVE");
    els.updated.textContent = state.updatedAt ? "UPDATED " + new Date(state.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
  }

  ScoreStore.subscribe(function (state) {
    currentState = state;
    render();
  });
  window.setInterval(render, 250);
})();
