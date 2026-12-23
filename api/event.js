const { editMessage } = require("../lib/telegram");

function readJson(req) {
  if (typeof req.body === "string") {
    return JSON.parse(req.body);
  }
  return req.body || {};
}

function validateState(state) {
  return (
    state &&
    Number.isFinite(state.started_at) &&
    Number.isFinite(state.message_id) &&
    state.page_times &&
    Number.isFinite(state.page_times["index.html"]) &&
    Number.isFinite(state.page_times["text.html"])
  );
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const body = readJson(req);
    const state = body.state;
    const action = body.action;
    const page = body.page;

    if (
      !validateState(state) ||
      !["switch", "heartbeat", "end"].includes(action) ||
      !["index.html", "text.html", "continue"].includes(page)
    ) {
      return res.status(400).json({ error: "Invalid tracking data" });
    }

    const finished = action === "end" && page !== "continue";
    if (finished) {
      state.ended_at = Date.now();
    }

    await editMessage(state, finished);
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Telegram API unavailable" });
  }
};
