import { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Video,
  Square,
  Globe,
  MousePointer,
  Type,
  Loader2,
  ArrowRight,
  Trash2,
  Copy,
  CheckCircle2,
} from "lucide-react";
import type { TestStep } from "./NoCodeBuilder";

interface RecordedStep {
  id: string;
  action: string;
  target?: string;
  value?: string;
  description?: string;
  timestamp: number;
}

interface BrowserRecorderProps {
  onStepsRecorded: (steps: TestStep[]) => void;
  onClose: () => void;
}

type ConnectionStatus = "disconnected" | "connecting" | "connected" | "error";

export function BrowserRecorder({ onStepsRecorded, onClose }: BrowserRecorderProps) {
  const [targetUrl, setTargetUrl] = useState("https://example.com");
  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const [frame, setFrame] = useState<string | null>(null);
  const [pageUrl, setPageUrl] = useState("");
  const [pageTitle, setPageTitle] = useState("");
  const [steps, setSteps] = useState<RecordedStep[]>([]);
  const [navUrl, setNavUrl] = useState("");
  const [typingText, setTypingText] = useState("");
  const [showTypingInput, setShowTypingInput] = useState(false);
  const [copied, setCopied] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  const startRecording = useCallback(() => {
    if (!targetUrl) return;

    setStatus("connecting");
    setSteps([]);
    setFrame(null);

    const token = localStorage.getItem("tpc_token");
    if (!token) {
      setStatus("error");
      return;
    }

    const wsUrl = `ws://localhost:3001/ws/recorder?token=${encodeURIComponent(token)}&url=${encodeURIComponent(targetUrl)}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setStatus("connected");
    };

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);

      switch (msg.type) {
        case "session_created":
          break;
        case "frame":
          setFrame(msg.image);
          if (msg.url) setPageUrl(msg.url);
          if (msg.title) setPageTitle(msg.title);
          break;
        case "step_recorded":
          setSteps((prev) => [...prev, msg.step]);
          break;
        case "steps":
          setSteps(msg.steps);
          break;
        case "session_ended":
          setSteps(msg.steps);
          setStatus("disconnected");
          break;
        case "error":
          console.error("Recorder error:", msg.message);
          break;
      }
    };

    ws.onerror = () => {
      setStatus("error");
    };

    ws.onclose = () => {
      setStatus("disconnected");
      wsRef.current = null;
    };
  }, [targetUrl]);

  const stopRecording = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "stop" }));
    }
  }, []);

  const sendAction = useCallback((action: string, payload: Record<string, unknown>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "action", action, payload }));
    }
  }, []);

  const handleViewportClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (status !== "connected" || !viewportRef.current) return;

      const rect = viewportRef.current.getBoundingClientRect();
      const scaleX = 1280 / rect.width;
      const scaleY = 720 / rect.height;
      const x = Math.round((e.clientX - rect.left) * scaleX);
      const y = Math.round((e.clientY - rect.top) * scaleY);

      sendAction("click", { x, y });
    },
    [status, sendAction],
  );

  const handleNavigate = useCallback(() => {
    if (!navUrl) return;
    sendAction("navigate", { url: navUrl });
    setNavUrl("");
  }, [navUrl, sendAction]);

  const handleType = useCallback(() => {
    if (!typingText) return;
    sendAction("type", { value: typingText });
    setTypingText("");
    setShowTypingInput(false);
  }, [typingText, sendAction]);

  const handleScroll = useCallback(
    (direction: "up" | "down") => {
      sendAction("scroll", { y: direction === "down" ? 300 : -300 });
    },
    [sendAction],
  );

  const handleKeyPress = useCallback(
    (key: string) => {
      sendAction("press_key", { key });
    },
    [sendAction],
  );

  const handleApplySteps = useCallback(() => {
    const testSteps: TestStep[] = steps.map((s) => ({
      id: s.id,
      action: s.action,
      target: s.target,
      value: s.value,
      description: s.description,
    }));
    onStepsRecorded(testSteps);
  }, [steps, onStepsRecorded]);

  const removeStep = useCallback((id: string) => {
    setSteps((prev) => prev.filter((s) => s.id !== id));
  }, []);

  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  return (
    <div className="flex h-full flex-col gap-4">
      {/* Top bar */}
      <div className="flex items-center gap-3">
        <Video className="h-5 w-5 text-red-400" />
        <h2 className="text-lg font-semibold">Browser Recorder</h2>
        <Badge
          variant={
            status === "connected"
              ? "success"
              : status === "connecting"
                ? "default"
                : status === "error"
                  ? "destructive"
                  : "outline"
          }
        >
          {status === "connected" && "Recording"}
          {status === "connecting" && "Connecting..."}
          {status === "error" && "Error"}
          {status === "disconnected" && "Stopped"}
        </Badge>
        <div className="ml-auto flex gap-2">
          {steps.length > 0 && (
            <Button variant="default" size="sm" onClick={handleApplySteps}>
              <Copy className="mr-2 h-4 w-4" />
              Apply {steps.length} Steps
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>

      {/* URL bar + start/stop */}
      {status === "disconnected" && (
        <div className="flex gap-2">
          <Input
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            placeholder="https://example.com"
            className="flex-1"
            onKeyDown={(e) => e.key === "Enter" && startRecording()}
          />
          <Button onClick={startRecording} disabled={!targetUrl}>
            <Video className="mr-2 h-4 w-4" />
            Start Recording
          </Button>
        </div>
      )}

      {status === "connecting" && (
        <div className="flex h-64 items-center justify-center rounded-lg border border-border bg-muted/30">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Launching browser and loading {targetUrl}...</p>
          </div>
        </div>
      )}

      {(status === "connected" || (status === "disconnected" && frame)) && (
        <div className="flex min-h-0 flex-1 gap-4">
          {/* Browser viewport */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border">
            {/* Browser chrome */}
            <div className="flex items-center gap-2 border-b border-border bg-muted/30 px-3 py-2">
              <div className="flex gap-1.5">
                <div className="h-3 w-3 rounded-full bg-red-400" />
                <div className="h-3 w-3 rounded-full bg-yellow-400" />
                <div className="h-3 w-3 rounded-full bg-green-400" />
              </div>
              <div className="flex flex-1 items-center gap-2 rounded-md border border-border bg-background px-3 py-1 text-xs text-muted-foreground">
                <Globe className="h-3 w-3" />
                <span className="truncate">{pageUrl || targetUrl}</span>
              </div>
              {status === "connected" && (
                <Button variant="destructive" size="sm" onClick={stopRecording}>
                  <Square className="mr-1 h-3 w-3" />
                  Stop
                </Button>
              )}
            </div>

            {/* Navigate bar */}
            {status === "connected" && (
              <div className="flex items-center gap-2 border-b border-border bg-muted/10 px-3 py-1.5">
                <Input
                  value={navUrl}
                  onChange={(e) => setNavUrl(e.target.value)}
                  placeholder="Navigate to URL..."
                  className="h-7 flex-1 text-xs"
                  onKeyDown={(e) => e.key === "Enter" && handleNavigate()}
                />
                <Button variant="ghost" size="sm" className="h-7" onClick={handleNavigate}>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}

            {/* Live viewport */}
            <div
              ref={viewportRef}
              className="relative min-h-0 flex-1 cursor-crosshair overflow-hidden bg-white"
              onClick={handleViewportClick}
            >
              {frame ? (
                <img
                  src={`data:image/jpeg;base64,${frame}`}
                  alt="Browser view"
                  className="h-full w-full object-contain"
                  draggable={false}
                />
              ) : (
                <div className="flex h-full items-center justify-center text-muted-foreground">
                  No frame yet
                </div>
              )}
              {status === "connected" && (
                <div className="absolute bottom-2 left-2 rounded bg-red-500/90 px-2 py-0.5 text-[10px] font-bold text-white animate-pulse">
                  REC
                </div>
              )}
            </div>

            {/* Action toolbar */}
            {status === "connected" && (
              <div className="flex items-center gap-2 border-t border-border bg-muted/30 px-3 py-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowTypingInput(!showTypingInput)}
                >
                  <Type className="mr-1 h-3.5 w-3.5" />
                  Type
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleScroll("down")}>
                  Scroll Down
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleScroll("up")}>
                  Scroll Up
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleKeyPress("Enter")}>
                  Enter
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleKeyPress("Tab")}>
                  Tab
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleKeyPress("Escape")}>
                  Esc
                </Button>

                {showTypingInput && (
                  <div className="ml-2 flex items-center gap-1">
                    <Input
                      value={typingText}
                      onChange={(e) => setTypingText(e.target.value)}
                      placeholder="Text to type..."
                      className="h-7 w-48 text-xs"
                      autoFocus
                      onKeyDown={(e) => e.key === "Enter" && handleType()}
                    />
                    <Button variant="default" size="sm" className="h-7" onClick={handleType}>
                      Send
                    </Button>
                  </div>
                )}

                {pageTitle && (
                  <span className="ml-auto text-xs text-muted-foreground truncate max-w-48">
                    {pageTitle}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Steps panel */}
          <div className="w-80 overflow-y-auto">
            <Card className="h-full">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">Recorded Steps</CardTitle>
                  <Badge variant="outline" className="text-xs">
                    {steps.length}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                {steps.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    Click on elements in the browser to record steps. Actions will appear here.
                  </p>
                ) : (
                  steps.map((step, i) => (
                    <div
                      key={step.id}
                      className="group flex items-start gap-2 rounded-md border border-border p-2 text-xs transition-colors hover:bg-muted/30"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <StepIcon action={step.action} />
                          <span className="font-medium capitalize">{step.action.replace("_", " ")}</span>
                        </div>
                        {step.target && (
                          <p className="mt-0.5 truncate font-mono text-muted-foreground">
                            {step.target}
                          </p>
                        )}
                        {step.value && (
                          <p className="mt-0.5 truncate text-muted-foreground">
                            = {step.value}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => removeStep(step.id)}
                        className="shrink-0 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}

                {steps.length > 0 && status === "disconnected" && (
                  <div className="pt-2">
                    <Button className="w-full" onClick={handleApplySteps}>
                      {copied ? (
                        <CheckCircle2 className="mr-2 h-4 w-4" />
                      ) : (
                        <Copy className="mr-2 h-4 w-4" />
                      )}
                      Apply to No-Code Builder
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

function StepIcon({ action }: { action: string }) {
  switch (action) {
    case "click":
      return <MousePointer className="h-3 w-3 text-green-400" />;
    case "type":
      return <Type className="h-3 w-3 text-purple-400" />;
    case "navigate":
      return <Globe className="h-3 w-3 text-blue-400" />;
    default:
      return <MousePointer className="h-3 w-3 text-muted-foreground" />;
  }
}
