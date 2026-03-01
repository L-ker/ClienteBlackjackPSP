(function socketModule() {
  const handlers = new Map();

  const AppState = {
    ws: null,
    isConnected: false,
    sessionId: null,
    username: null,
  };

  function el(id) {
    return document.getElementById(id);
  }

  function nowTime() {
    return new Date().toLocaleTimeString("es-ES", { hour12: false });
  }

  function normalizeConnectionState(text) {
    const normalized = String(text || "").toLowerCase();
    if (normalized.includes("desconectado")) {
      return "offline";
    }
    if (normalized.includes("conectado")) {
      return "online";
    }
    if (normalized.includes("conectando")) {
      return "connecting";
    }
    return "offline";
  }

  function updateConnectionStatus(text) {
    const statusEl = el("connectionStatus");
    if (!statusEl) {
      return;
    }

    const state = normalizeConnectionState(text);
    statusEl.classList.remove("is-online", "is-offline", "is-connecting");
    statusEl.classList.add(
      state === "online" ? "is-online" : state === "connecting" ? "is-connecting" : "is-offline"
    );

    if (state === "online") {
      statusEl.textContent = "Conectado";
      return;
    }
    if (state === "connecting") {
      statusEl.textContent = "Conectando";
      return;
    }

    statusEl.textContent = "Desconectado";
  }

  function setStatusMessage(message) {
    const statusEl = el("statusMessage");
    if (statusEl) {
      statusEl.textContent = message;
    }
    appendMessageToFeed(message);
  }

  function appendMessageToFeed(message) {
    const list = el("messageFeed");
    if (!list) {
      return;
    }

    const item = document.createElement("li");
    item.textContent = message;
    list.prepend(item);
  }

  function clearSession() {
    AppState.sessionId = null;
    AppState.username = null;
    const sessionInfo = el("sessionInfo");
    if (sessionInfo) {
      sessionInfo.textContent = "Sesion: -";
    }
  }

  function registerHandler(type, callback) {
    if (!handlers.has(type)) {
      handlers.set(type, []);
    }
    handlers.get(type).push(callback);
  }

  function dispatchMessage(message) {
    const listenerList = handlers.get(message.type) || [];
    for (const listener of listenerList) {
      listener(message);
    }

    if (message.type === "ERROR") {
      setStatusMessage(`Error: ${message.payload?.message || "Error desconocido"}`);
    }
  }

  function connect(url) {
    if (AppState.ws && AppState.ws.readyState === WebSocket.OPEN) {
      AppState.ws.close();
    }

    updateConnectionStatus("conectando...");
    setStatusMessage(`Conectando con ${url} ...`);

    const ws = new WebSocket(url);
    AppState.ws = ws;

    ws.onopen = () => {
      AppState.isConnected = true;
      updateConnectionStatus("conectado");
      setStatusMessage("Conexion WSS establecida.");
    };

    ws.onmessage = (event) => {
      let message = null;
      try {
        message = JSON.parse(event.data);
      } catch (error) {
        setStatusMessage("Mensaje invalido recibido del servidor.");
        return;
      }

      dispatchMessage(message);
    };

    ws.onclose = () => {
      AppState.isConnected = false;
      AppState.ws = null;
      clearSession();
      updateConnectionStatus("desconectado");
      setStatusMessage("Conexion cerrada.");
      dispatchMessage({ type: "GAME_ABORTED", payload: { reason: "Socket cerrado." } });
    };

    ws.onerror = () => {
      setStatusMessage("Fallo de red o TLS en la conexion WSS.");
    };
  }

  function send(type, payload = {}, withSession = true) {
    if (!AppState.ws || AppState.ws.readyState !== WebSocket.OPEN) {
      setStatusMessage("No hay conexion activa.");
      return false;
    }

    const message = {
      type,
      payload,
    };

    if (withSession && AppState.sessionId) {
      message.sessionId = AppState.sessionId;
    }

    AppState.ws.send(JSON.stringify(message));
    return true;
  }

  window.AppState = AppState;
  window.BlackjackSocket = {
    connect,
    send,
    registerHandler,
    setStatusMessage,
    clearSession,
    updateConnectionStatus,
  };

  const toggleMessagesBtn = el("toggleMessagesBtn");
  const messagesSidebar = el("messagesSidebar");

  function closeMessagesDrawer() {
    document.body.classList.remove("messages-open");
    if (toggleMessagesBtn) {
      toggleMessagesBtn.setAttribute("aria-expanded", "false");
    }
  }

  if (toggleMessagesBtn) {
    toggleMessagesBtn.addEventListener("click", () => {
      const isOpen = document.body.classList.toggle("messages-open");
      toggleMessagesBtn.setAttribute("aria-expanded", String(isOpen));
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && document.body.classList.contains("messages-open")) {
      closeMessagesDrawer();
    }
  });

  document.addEventListener("click", (event) => {
    if (!document.body.classList.contains("messages-open")) {
      return;
    }

    if (window.matchMedia("(min-width: 1025px)").matches) {
      return;
    }

    const target = event.target;
    if (
      toggleMessagesBtn &&
      (target === toggleMessagesBtn || toggleMessagesBtn.contains(target))
    ) {
      return;
    }
    if (messagesSidebar && messagesSidebar.contains(target)) {
      return;
    }

    closeMessagesDrawer();
  });

  el("connectBtn").addEventListener("click", () => {
    const url = el("serverUrl").value.trim();
    connect(url);
  });

  updateConnectionStatus("desconectado");
})();
