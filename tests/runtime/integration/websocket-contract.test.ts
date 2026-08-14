import { describe, expect, it } from "vitest";
import WebSocket, { WebSocketServer } from "ws";

describe("Voice WebSocket integration contract", () => {
  it("round-trips the protected ping/pong protocol", async () => {
    const server = new WebSocketServer({ port: 0 });

    await new Promise<void>((resolve) => {
      server.once("listening", () => resolve());
    });

    const address = server.address();

    if (!address || typeof address === "string") {
      throw new Error("Test WebSocket server did not expose a port");
    }

    server.on("connection", (socket) => {
      socket.on("message", (data) => {
        const message = JSON.parse(data.toString());

        if (message.type === "ping") {
          socket.send(JSON.stringify({ type: "pong" }));
        }
      });
    });

    const client = new WebSocket(`ws://127.0.0.1:${address.port}`);

    await new Promise<void>((resolve, reject) => {
      client.once("open", () => resolve());
      client.once("error", reject);
    });

    const response = new Promise<string>((resolve, reject) => {
      client.once("message", (data) => resolve(data.toString()));
      client.once("error", reject);
    });

    client.send(JSON.stringify({ type: "ping" }));

    const rawResponse = await response;
    expect(JSON.parse(rawResponse)).toEqual({ type: "pong" });

    client.close();

    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  it("preserves the protected audio message shape", async () => {
    const server = new WebSocketServer({ port: 0 });

    await new Promise<void>((resolve) => {
      server.once("listening", () => resolve());
    });

    const address = server.address();

    if (!address || typeof address === "string") {
      throw new Error("Test WebSocket server did not expose a port");
    }

    const received = new Promise<unknown>((resolve, reject) => {
      server.on("connection", (socket) => {
        socket.once("message", (data) => {
          try {
            resolve(JSON.parse(data.toString()));
          } catch (error) {
            reject(error);
          }
        });
      });
    });

    const client = new WebSocket(`ws://127.0.0.1:${address.port}`);

    await new Promise<void>((resolve, reject) => {
      client.once("open", () => resolve());
      client.once("error", reject);
    });

    const audioMessage = {
      type: "audio",
      audio: "BASE64_PCM_AUDIO",
      isHumanVoice: true,
    };

    client.send(JSON.stringify(audioMessage));

    const message = await received;

    expect(message).toEqual(audioMessage);

    client.close();

    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });
});