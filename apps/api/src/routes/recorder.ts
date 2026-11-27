import { type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { URL } from "url";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import {
  createRecorderSession,
  captureScreenshot,
  performAction,
  getRecordedSteps,
  destroyRecorderSession,
  getSession,
} from "../services/recorder.js";

export function setupRecorderWebSocket(server: Server) {
  const wss = new WebSocketServer({ server, path: "/ws/recorder" });

  wss.on("connection", async (ws: WebSocket, req) => {
    const url = new URL(req.url || "/", `http://${req.headers.host}`);
    const token = url.searchParams.get("token");

    if (!token) {
      ws.close(4001, "Missing token");
      return;
    }

    try {
      jwt.verify(token, env.JWT_SECRET);
    } catch {
      ws.close(4001, "Invalid token");
      return;
    }

    const targetUrl = url.searchParams.get("url");
    if (!targetUrl) {
      ws.close(4002, "Missing target URL");
      return;
    }

    const sessionId = crypto.randomUUID();
    let streamInterval: ReturnType<typeof setInterval> | undefined;

    try {
      await createRecorderSession(sessionId, targetUrl);

      send(ws, { type: "session_created", sessionId });

      streamInterval = setInterval(async () => {
        try {
          const session = getSession(sessionId);
          if (!session) {
            if (streamInterval) clearInterval(streamInterval);
            return;
          }
          const screenshot = await captureScreenshot(sessionId);
          const pageUrl = session.page.url();
          const pageTitle = await session.page.title().catch(() => "");
          send(ws, {
            type: "frame",
            image: screenshot.toString("base64"),
            url: pageUrl,
            title: pageTitle,
          });
        } catch {
          // ignore frame errors
        }
      }, 300);

      ws.on("message", async (data) => {
        try {
          const msg = JSON.parse(data.toString());

          switch (msg.type) {
            case "action": {
              const step = await performAction(sessionId, msg.action, msg.payload || {});
              if (step) {
                send(ws, { type: "step_recorded", step });
              }
              break;
            }
            case "get_steps": {
              const steps = getRecordedSteps(sessionId);
              send(ws, { type: "steps", steps });
              break;
            }
            case "navigate": {
              const step = await performAction(sessionId, "navigate", { url: msg.url });
              if (step) {
                send(ws, { type: "step_recorded", step });
              }
              break;
            }
            case "stop": {
              const steps = await destroyRecorderSession(sessionId);
              if (streamInterval) clearInterval(streamInterval);
              send(ws, { type: "session_ended", steps });
              ws.close(1000, "Session ended");
              break;
            }
          }
        } catch (err: any) {
          send(ws, { type: "error", message: err.message });
        }
      });

      ws.on("close", async () => {
        if (streamInterval) clearInterval(streamInterval);
        await destroyRecorderSession(sessionId).catch(() => {});
      });
    } catch (err: any) {
      send(ws, { type: "error", message: err.message });
      ws.close(4003, "Session creation failed");
    }
  });

  console.log("Recorder WebSocket server initialized at /ws/recorder");
}

function send(ws: WebSocket, data: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}
