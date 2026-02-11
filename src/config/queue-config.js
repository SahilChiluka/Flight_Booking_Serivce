const amqp = require("amqplib");
const { RABBIT_MQ } = require("./server-config");

let connection;
let channel;
const queue = RABBIT_MQ;
const RABBITMQ_URL = process.env.RABBITMQ_URL || "amqp://localhost";

async function connectQueue(retry = 0) {
  try {
    connection = await amqp.connect(RABBITMQ_URL);
    console.log("Queue connection established");

    connection.on("error", (err) => {
      console.warn("RabbitMQ connection error:", err && err.message ? err.message : err);
    });

    connection.on("close", () => {
      console.warn("RabbitMQ connection closed. Reconnecting...");
      setTimeout(() => connectQueue(0), 1000);
    });

    channel = await connection.createChannel();
    await channel.assertQueue(queue);
  } catch (error) {
    const backoff = Math.min(30000, 1000 * 2 ** retry);
    console.warn(`RabbitMQ connect failed (${error && error.code ? error.code : error}). retrying in ${backoff}ms`);
    setTimeout(() => connectQueue(retry + 1), backoff);
  }
}

function sendMessageToQueue(data) {
  if (!channel) {
    console.warn("RabbitMQ channel not available — message dropped");
    return false;
  }
  const payload = typeof data === "string" ? data : JSON.stringify(data);
  return channel.sendToQueue(queue, Buffer.from(payload));
}

module.exports = {
  connectQueue,
  sendMessageToQueue,
};
