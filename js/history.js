(function historyModule() {
  const { AppState, BlackjackSocket } = window;

  function el(id) {
    return document.getElementById(id);
  }

  function formatDate(value) {
    if (!value) {
      return "-";
    }

    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return String(value);
    }

    return parsed.toLocaleString("es-ES", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function renderHistory(games) {
    const tbody = el("historyBody");
    tbody.innerHTML = "";

    if (!Array.isArray(games) || games.length === 0) {
      const row = document.createElement("tr");
      row.innerHTML =
        "<td colspan='5'>No hay partidas registradas para este usuario.</td>";
      tbody.appendChild(row);
      return;
    }

    for (const game of games) {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${game.id}</td>
        <td>${game.initial_money}</td>
        <td>${game.final_money}</td>
        <td>${game.rounds_played}</td>
        <td>${formatDate(game.created_at)}</td>
      `;
      tbody.appendChild(row);
    }
  }

  el("loadHistoryBtn").addEventListener("click", () => {
    if (!AppState.sessionId) {
      BlackjackSocket.setStatusMessage(
        "Debes iniciar sesion para consultar el historial."
      );
      return;
    }

    BlackjackSocket.send("GET_HISTORY", {});
  });

  BlackjackSocket.registerHandler("HISTORY_RESULT", (message) => {
    renderHistory(message.payload?.games || []);
    BlackjackSocket.setStatusMessage("Historial de partidas actualizado.");
  });
})();
