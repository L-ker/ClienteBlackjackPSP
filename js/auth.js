(function authModule() {
  const { AppState, BlackjackSocket } = window;
  let lastFocusedElement = null;
  let delayedLogoutTimer = null;

  function el(id) {
    return document.getElementById(id);
  }

  function getAuthControls() {
    return [el("openLoginModalBtn"), el("openRegisterModalBtn")].filter(Boolean);
  }

  function closeAuthModal() {
    const overlay = el("authOverlay");
    const loginModal = el("loginModal");
    const registerModal = el("registerModal");
    if (!overlay || !loginModal || !registerModal) {
      return;
    }

    overlay.classList.add("hidden");
    overlay.setAttribute("aria-hidden", "true");
    loginModal.classList.add("hidden");
    registerModal.classList.add("hidden");
    document.body.classList.remove("modal-open");

    if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
      lastFocusedElement.focus();
    }
    lastFocusedElement = null;
  }

  function openAuthModal(type) {
    const overlay = el("authOverlay");
    const loginModal = el("loginModal");
    const registerModal = el("registerModal");
    if (!overlay || !loginModal || !registerModal) {
      return;
    }

    lastFocusedElement = document.activeElement;
    overlay.classList.remove("hidden");
    overlay.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    loginModal.classList.toggle("hidden", type !== "login");
    registerModal.classList.toggle("hidden", type !== "register");

    const firstInput =
      type === "login" ? el("loginUsername") : el("registerUsername");
    if (firstInput) {
      firstInput.focus();
    }
  }

  function setLoggedInUI(isLoggedIn) {
    el("gamePanel").classList.toggle("hidden", !isLoggedIn);
    el("historyPanel").classList.toggle("hidden", !isLoggedIn);
    getAuthControls().forEach((button) =>
      button.classList.toggle("hidden", isLoggedIn)
    );
    if (isLoggedIn) {
      closeAuthModal();
    }
  }

  function setSessionInfo() {
    const sessionText = AppState.sessionId
      ? `Sesion: ${AppState.sessionId} | Usuario: ${AppState.username || "-"}`
      : "Sesion: -";
    el("sessionInfo").textContent = sessionText;
  }

  function logoutClientState() {
    BlackjackSocket.clearSession();
    setSessionInfo();
    setLoggedInUI(false);
  }

  el("openLoginModalBtn").addEventListener("click", () => {
    openAuthModal("login");
  });

  el("openRegisterModalBtn").addEventListener("click", () => {
    openAuthModal("register");
  });

  el("authOverlay").addEventListener("click", (event) => {
    if (event.target === el("authOverlay")) {
      closeAuthModal();
    }
  });

  document.querySelectorAll("[data-close-modal='true']").forEach((button) => {
    button.addEventListener("click", closeAuthModal);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !el("authOverlay").classList.contains("hidden")) {
      closeAuthModal();
    }
  });

  el("registerForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const username = el("registerUsername").value.trim();
    const password = el("registerPassword").value;

    BlackjackSocket.send(
      "REGISTER",
      {
        username,
        password,
      },
      false
    );
  });

  el("loginForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const username = el("loginUsername").value.trim();
    const password = el("loginPassword").value;

    BlackjackSocket.send(
      "LOGIN",
      {
        username,
        password,
      },
      false
    );
  });

  BlackjackSocket.registerHandler("REGISTER", (message) => {
    BlackjackSocket.setStatusMessage(
      message.payload?.message || "Registro completado correctamente."
    );
    closeAuthModal();
  });

  BlackjackSocket.registerHandler("AUTH_ERROR", (message) => {
    BlackjackSocket.setStatusMessage(
      message.payload?.message || "Error de autenticacion."
    );
  });

  BlackjackSocket.registerHandler("LOGIN_SUCCESS", (message) => {
    if (delayedLogoutTimer) {
      clearTimeout(delayedLogoutTimer);
      delayedLogoutTimer = null;
    }

    AppState.sessionId = message.sessionId || null;
    AppState.username = message.payload?.username || null;

    setSessionInfo();
    setLoggedInUI(Boolean(AppState.sessionId));
    BlackjackSocket.setStatusMessage("Inicio de sesion correcto.");
  });

  BlackjackSocket.registerHandler("GAME_FINISHED", () => {
    BlackjackSocket.setStatusMessage(
      "Partida finalizada. La sesion se cerrara en 5 segundos..."
    );

    if (delayedLogoutTimer) {
      clearTimeout(delayedLogoutTimer);
    }

    delayedLogoutTimer = setTimeout(() => {
      delayedLogoutTimer = null;
      logoutClientState();
      BlackjackSocket.setStatusMessage(
        "La sesion se cerro. Vuelve a iniciar sesion."
      );
    }, 5000);
  });

  BlackjackSocket.registerHandler("GAME_ABORTED", () => {
    if (delayedLogoutTimer) {
      clearTimeout(delayedLogoutTimer);
      delayedLogoutTimer = null;
    }
    logoutClientState();
  });

  closeAuthModal();
  setLoggedInUI(false);
})();
