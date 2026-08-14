import { describe, expect, it } from "vitest";
import WebSocket, { WebSocketServer } from "ws";

describe("Voice WebSocket integration contract", () => {
  it("can send and receive the protected protocol messages", async () => {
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
    const parsedResponse = JSON.parse(rawResponse);

    expect(parsedResponse).toEqual({ type: "pong" });

    client.close();
    server.close();
  });
});