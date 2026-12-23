const pathname = location.pathname.replace(/\/+$/, "");
const TRACKING_PAGE =
  pathname === "/text" || pathname.endsWith("/text.html")
    ? "text.html"
    : "index.html";

const STORAGE_KEY = "telegramTrackingState";
let state = loadState();
let trackingEnded = false;

function loadState() {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

function saveState() {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function trackingRequest(action, page, beacon = false) {
  if (!state) return;

  const body = JSON.stringify({
    state,
    action,
    page,
  });

  if (beacon) {
    navigator.sendBeacon(
      "/api/event",
      new Blob([body], { type: "application/json" })
    );
    return;
  }

  fetch("/api/event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch((error) => console.error("Tracking error:", error));
}

function accumulateCurrentPage() {
  if (!state || !state.current_page || !state.page_started_at) return;

  const now = Date.now();
  state.page_times[state.current_page] +=
    now - state.page_started_at;
  state.page_started_at = now;
  saveState();
}

async function startTracking() {
  if (state) {
    state.current_page = TRACKING_PAGE;
    state.page_started_at = Date.now();
    saveState();
    trackingRequest("switch", TRACKING_PAGE);
    return;
  }

  try {
    const response = await fetch("/api/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ page: TRACKING_PAGE }),
    });
    if (!response.ok) throw new Error("HTTP " + response.status);

    const data = await response.json();
    state = {
      started_at: data.started_at,
      ended_at: null,
      page_times: {
        "index.html": 0,
        "text.html": 0,
      },
      current_page: TRACKING_PAGE,
      page_started_at: Date.now(),
      message_id: data.message_id,
    };
    saveState();
  } catch (error) {
    console.error("Tracking start error:", error);
  }
}

function heartbeat() {
  if (!state || trackingEnded) return;
  accumulateCurrentPage();
  trackingRequest("heartbeat", TRACKING_PAGE);
}

function finishTracking() {
  if (!state || trackingEnded) return;

  trackingEnded = true;
  accumulateCurrentPage();

  const continueSession =
    sessionStorage.getItem("trackingContinue") === "true";

  trackingRequest(
    "end",
    continueSession ? "continue" : TRACKING_PAGE,
    true
  );

  if (!continueSession) {
    sessionStorage.removeItem(STORAGE_KEY);
  }
}

sessionStorage.removeItem("trackingContinue");

document.getElementById("finalSlide")?.addEventListener("click", () => {
  sessionStorage.setItem("trackingContinue", "true");
});

startTracking();
window.setInterval(heartbeat, 5000);

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") heartbeat();
});

window.addEventListener("pagehide", finishTracking);
