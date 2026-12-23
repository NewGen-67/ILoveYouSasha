const { sendStartMessage } = require("../lib/telegram");

function readJson(req) {
  if (typeof req.body === "string") {
    return JSON.parse(req.body);
  }
  return req.body || {};
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const body = readJson(req);
    const page = body.page;
    if (!["index.html", "text.html"].includes(page)) {
      return res.status(400).json({ error: "Invalid page" });
    }

    const now = Date.now();
    const state = {
      started_at: now,
      ended_at: null,
      page_times: {
        "index.html": 0,
        "text.html": 0,
      },
      current_page: page,
      page_started_at: now,
      message_id: null,
    };

    state.message_id = await sendStartMessage(state);
    return res.status(200).json({
      message_id: state.message_id,
      started_at: state.started_at,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Telegram API unavailable" });
  }
};
