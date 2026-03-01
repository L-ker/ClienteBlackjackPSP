(function gameModule() {
  const { AppState, BlackjackSocket } = window;
  const suitMap = {
    hearts: "\u2665",
    diamonds: "\u2666",
    clubs: "\u2663",
    spades: "\u2660",
    h: "\u2665",
    d: "\u2666",
    c: "\u2663",
    s: "\u2660",
  };

  function el(id) {
    return document.getElementById(id);
  }

  function nowTime() {
    return new Date().toLocaleTimeString("es-ES", { hour12: false });
  }

  function appendLog(text, logClass = "") {
    const item = document.createElement("li");
    item.textContent = text;
    if (logClass) {
      item.classList.add(logClass);
    }
    el("gameLog").prepend(item);
  }

  function normalizeSuit(suit) {
    if (typeof suit !== "string") {
      return "";
    }

    const normalized = suit.trim().toLowerCase();
    if (suitMap[normalized]) {
      return suitMap[normalized];
    }

    return suitMap[normalized.charAt(0)] || "";
  }

  function isRedSuit(suitSymbol) {
    return suitSymbol === "\u2665" || suitSymbol === "\u2666";
  }

  function createHiddenCard() {
    const card = document.createElement("article");
    card.className = "card-item hidden-card";
    card.setAttribute("aria-label", "Carta oculta");
    return card;
  }

  function createCardFace(cardData) {
    const rawRank = cardData?.rank ?? "";
    const rank = String(rawRank || "").toUpperCase() || "?";
    const suitSymbol = normalizeSuit(cardData?.suit);
    const card = document.createElement("article");
    card.className = `card-item ${isRedSuit(suitSymbol) ? "red" : "black"}`;
    card.setAttribute(
      "aria-label",
      `Carta ${rank}${suitSymbol ? ` de ${suitSymbol}` : ""}`
    );

    const corner = document.createElement("div");
    corner.className = "corner";

    const rankEl = document.createElement("span");
    rankEl.className = "rank";
    rankEl.textContent = rank;
    corner.appendChild(rankEl);

    const suitEl = document.createElement("span");
    suitEl.className = "suit";
    suitEl.textContent = suitSymbol || "\u2022";
    corner.appendChild(suitEl);

    const centerSuit = document.createElement("span");
    centerSuit.className = "center-suit";
    centerSuit.textContent = suitSymbol || "\u2022";

    card.appendChild(corner);
    card.appendChild(centerSuit);
    return card;
  }

  function renderCards(containerId, cards) {
    const container = el(containerId);
    container.innerHTML = "";

    if (!Array.isArray(cards) || cards.length === 0) {
      const empty = document.createElement("p");
      empty.className = "card-empty";
      empty.textContent = "Sin cartas";
      container.appendChild(empty);
      return;
    }

    cards.forEach((cardData) => {
      if (cardData?.hidden) {
        container.appendChild(createHiddenCard());
        return;
      }
      container.appendChild(createCardFace(cardData));
    });
  }

  function setTurnText(text) {
    const turn = el("turnValue");
    if (turn) {
      turn.textContent = text;
    }
  }

  function formatMoney(value) {
    if (value === null || value === undefined || value === "-") {
      return "-";
    }
    return `${value}`;
  }

  function resultToSpanish(result) {
    const normalized = String(result || "").trim().toUpperCase();
    if (!normalized) {
      return "Resultado no disponible";
    }

    const translations = {
      WIN: "Ganaste",
      LOSE: "Perdiste",
      LOSS: "Perdiste",
      PUSH: "Empate",
      TIE: "Empate",
      PLAYER_WIN: "Has ganado",
      DEALER_WIN: "Gana el dealer",
      BLACKJACK: "Blackjack",
      BUST: "Te pasaste",
    };

    return translations[normalized] || result;
  }

  function getRoundResultView(result) {
    const normalized = String(result || "").trim().toUpperCase();

    if (normalized === "PLAYER_WIN" || normalized === "WIN") {
      return { text: "Has ganado", logClass: "log-result-player-win" };
    }

    if (normalized === "DEALER_WIN") {
      return { text: "Gana el dealer", logClass: "log-result-dealer-win" };
    }

    return { text: resultToSpanish(result), logClass: "" };
  }

  function updateRoundInfo(payload) {
    const round = payload?.round ?? "-";
    const money = payload?.money ?? "-";
    const bet = payload?.bet ?? "-";
    el("roundInfo").textContent = `Ronda: ${round} | Dinero: ${money} | Apuesta: ${bet}`;
    el("roundValue").textContent = `${round}`;
    el("moneyValue").textContent = formatMoney(money);
    el("betValue").textContent = `${bet}`;
  }

  function setActionButtons(canAct) {
    el("hitBtn").disabled = !canAct;
    el("standBtn").disabled = !canAct;
    setTurnText(canAct ? "Tu turno" : "Esperando jugada");
  }

  function resetBoard() {
    renderCards("playerCards", []);
    renderCards("dealerCards", []);
    el("playerValue").textContent = "Valor: -";
    el("dealerValue").textContent = "Valor: -";
    updateRoundInfo(null);
    setActionButtons(false);
    setTurnText("-");
  }

  function renderRoundState(payload) {
    updateRoundInfo(payload);
    renderCards("playerCards", payload.playerHand || []);
    renderCards("dealerCards", payload.dealerHand || []);
    el("playerValue").textContent = `Valor: ${payload.playerValue ?? "-"}`;
    el("dealerValue").textContent = `Valor: ${payload.dealerValue ?? "-"}`;
    setActionButtons(Boolean(payload.canAct));
  }

  el("startGameBtn").addEventListener("click", () => {
    if (!AppState.sessionId) {
      BlackjackSocket.setStatusMessage(
        "Debes iniciar sesion antes de empezar la partida."
      );
      return;
    }

    resetBoard();
    BlackjackSocket.send("START_GAME", {});
    BlackjackSocket.setStatusMessage(
      "Partida iniciada. Esperando solicitud de apuesta."
    );
    appendLog("Solicitud para empezar partida enviada.");
  });

  el("betForm").addEventListener("submit", (event) => {
    event.preventDefault();

    if (!AppState.sessionId) {
      BlackjackSocket.setStatusMessage("Debes iniciar sesion antes de apostar.");
      return;
    }

    const amount = Number(el("betAmount").value);
    BlackjackSocket.send("PLACE_BET", { amount });
    appendLog(`Apuesta enviada: ${amount}`);
  });

  el("hitBtn").addEventListener("click", () => {
    BlackjackSocket.send("PLAYER_ACTION", { action: "HIT" });
    appendLog("Accion enviada: pedir carta.");
  });

  el("standBtn").addEventListener("click", () => {
    BlackjackSocket.send("PLAYER_ACTION", { action: "STAND" });
    appendLog("Accion enviada: plantarse.");
  });

  BlackjackSocket.registerHandler("REQUEST_BET", (message) => {
    updateRoundInfo({
      round: message.payload?.round,
      money: message.payload?.money,
      bet: "-",
    });
    setActionButtons(false);
    BlackjackSocket.setStatusMessage(
      `Ronda ${message.payload?.round}: indica tu apuesta.`
    );
    appendLog(`Nueva ronda. Saldo disponible: ${message.payload?.money}.`);
  });

  BlackjackSocket.registerHandler("BET_ACCEPTED", (message) => {
    updateRoundInfo(message.payload || {});
    BlackjackSocket.setStatusMessage("Apuesta aceptada.");
    appendLog(`Apuesta aceptada: ${message.payload?.bet}.`);
  });

  BlackjackSocket.registerHandler("BET_REJECTED", (message) => {
    BlackjackSocket.setStatusMessage(
      message.payload?.reason || "Apuesta rechazada."
    );
    appendLog(
      `Apuesta rechazada: ${message.payload?.reason || "sin detalle adicional"}.`
    );
  });

  BlackjackSocket.registerHandler("ROUND_STATE", (message) => {
    renderRoundState(message.payload || {});
  });

  BlackjackSocket.registerHandler("ROUND_RESULT", (message) => {
    const payload = message.payload || {};
    const roundResultView = getRoundResultView(payload.result);
    appendLog(
      `Resultado ronda ${payload.round}: ${roundResultView.text}. Jugador: ${payload.playerValue}, Dealer: ${payload.dealerValue}, saldo: ${payload.moneyAfterRound}.`,
      roundResultView.logClass
    );
    if (payload.moneyAfterRound !== undefined) {
      el("moneyValue").textContent = formatMoney(payload.moneyAfterRound);
    }
  });

  BlackjackSocket.registerHandler("GAME_FINISHED", (message) => {
    setActionButtons(false);
    setTurnText("Partida terminada");
    appendLog(
      `Partida finalizada. Saldo final: ${message.payload?.finalMoney}, rondas jugadas: ${message.payload?.roundsPlayed}.`
    );
  });

  BlackjackSocket.registerHandler("GAME_ABORTED", (message) => {
    setActionButtons(false);
    setTurnText("Partida interrumpida");
    appendLog(`Partida interrumpida: ${message.payload?.reason || "sin detalle"}.`);
  });

  resetBoard();
})();
