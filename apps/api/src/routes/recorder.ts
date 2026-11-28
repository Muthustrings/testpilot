import { type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { URL } from "url";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import {
  createRecorderSession,
  captureScreenshot,
  performAction,
  inspectElementAtPoint,
  highlightElement,
  clearHighlight,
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
      const session = await createRecorderSession(sessionId, targetUrl);

      send(ws, {
        type: "session_created",
        sessionId,
        initialSteps: session.steps,
      });

      // Stream frames to UI
      streamInterval = setInterval(async () => {
        try {
          const currentSession = getSession(sessionId);
          if (!currentSession) {
            if (streamInterval) clearInterval(streamInterval);
            return;
          }
          const screenshot = await captureScreenshot(sessionId);
          const pageUrl = currentSession.page.url();
          const pageTitle = await currentSession.page.title().catch(() => "");
          send(ws, {
            type: "frame",
            image: screenshot.toString("base64"),
            url: pageUrl,
            title: pageTitle,
          });
        } catch {
          // ignore frame errors during navigation
        }
      }, 250);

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

            case "inspect": {
              if (msg.x !== undefined && msg.y !== undefined) {
                const elementInfo = await inspectElementAtPoint(sessionId, msg.x, msg.y);
                send(ws, { type: "element_inspected", element: elementInfo });
              }
              break;
            }

            case "highlight": {
              if (msg.x !== undefined && msg.y !== undefined) {
                const res = await highlightElement(sessionId, msg.x, msg.y);
                send(ws, { type: "element_highlighted", ...res });
              }
              break;
            }

            case "clear_highlight": {
              await clearHighlight(sessionId);
              send(ws, { type: "highlight_cleared" });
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
