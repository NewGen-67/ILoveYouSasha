const CHAT_ID = "8895197690";

function getBotToken() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    throw new Error("TELEGRAM_BOT_TOKEN is not configured");
  }
  return token;
}

async function telegramRequest(method, payload) {
  const response = await fetch(
    `https://api.telegram.org/bot${getBotToken()}/${method}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }
  );

  const result = await response.json();
  if (!response.ok || !result.ok) {
    throw new Error(`Telegram API error: ${JSON.stringify(result)}`);
  }
  return result.result;
}

function formatDuration(milliseconds) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  return [hours, minutes, rest]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

function moscowTime(timestamp) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Moscow",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(new Date(timestamp));
}

function formatMessage(state, finished) {
  const exitText = finished
    ? `вышла в ${moscowTime(state.ended_at)} по МСК`
    : "вышла — ещё на сайте";

  return [
    "Она зашла на сайт!",
    `Зашла в ${moscowTime(state.started_at)} по МСК`,
    `Index.html ${formatDuration(state.page_times["index.html"])}`,
    `text.html ${formatDuration(state.page_times["text.html"])}`,
    exitText,
  ].join("\n");
}

async function sendStartMessage(state) {
  const result = await telegramRequest("sendMessage", {
    chat_id: CHAT_ID,
    text: formatMessage(state, false),
  });
  return result.message_id;
}

async function editMessage(state, finished) {
  await telegramRequest("editMessageText", {
    chat_id: CHAT_ID,
    message_id: state.message_id,
    text: formatMessage(state, finished),
  });
}

module.exports = {
  editMessage,
  sendStartMessage,
};
