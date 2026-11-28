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
  CheckSquare,
  Eye,
  FileText,
  Link2,
  ChevronDown,
  Crosshair,
  Sparkles,
  Layers,
  Code,
  ShieldCheck,
  RefreshCw,
  Clock,
  ArrowDown,
  Camera,
} from "lucide-react";
import type { TestStep } from "./NoCodeBuilder";

export interface LocatorOption {
  type: string;
  value: string;
  playwright: string;
}

export interface ElementInfo {
  tagName: string;
  id?: string;
  name?: string;
  type?: string;
  text?: string;
  placeholder?: string;
  ariaLabel?: string;
  testId?: string;
  role?: string;
  className?: string;
  value?: string;
  isInput: boolean;
  isClickable: boolean;
  bestSelector: string;
  xpath: string;
  locators: LocatorOption[];
  boundingBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface RecordedStep {
  id: string;
  action: string;
  target?: string;
  value?: string;
  description?: string;
  timestamp: number;
  elementInfo?: Partial<ElementInfo>;
}

interface BrowserRecorderProps {
  onStepsRecorded: (steps: TestStep[]) => void;
  onClose: () => void;
  initialUrl?: string;
}

type ConnectionStatus = "disconnected" | "connecting" | "connected" | "error";
type InteractionMode = "record" | "inspect" | "assert";

export function BrowserRecorder({ onStepsRecorded, onClose, initialUrl }: BrowserRecorderProps) {
  const [targetUrl, setTargetUrl] = useState(initialUrl || "https://example.com");
  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const [errorMessage, setErrorMessage] = useState("");
  const [mode, setInteractionMode] = useState<InteractionMode>("record");
  const [frame, setFrame] = useState<string | null>(null);
  const [pageUrl, setPageUrl] = useState("");
  const [pageTitle, setPageTitle] = useState("");
  const [steps, setSteps] = useState<RecordedStep[]>([]);
  const [navUrl, setNavUrl] = useState("");

  // Inspect & Element capture states (LambdaTest / TestSigma style)
  const [hoveredElement, setHoveredElement] = useState<ElementInfo | null>(null);
  const [selectedElement, setSelectedElement] = useState<ElementInfo | null>(null);

  // Quick actions
  const [showTypingInput, setShowTypingInput] = useState(false);
  const [typingText, setTypingText] = useState("");
  const [typingSelector, setTypingSelector] = useState("");

  // Assertions
  const [showAssertPanel, setShowAssertPanel] = useState(false);
  const [assertType, setAssertType] = useState<"assert_text" | "assert_visible" | "assert_title" | "assert_url">("assert_text");
  const [assertValue, setAssertValue] = useState("");
  const [assertSelector, setAssertSelector] = useState("");

  const [copied, setCopied] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const inspectThrottleRef = useRef<number>(0);

  const startRecording = useCallback(() => {
    if (!targetUrl) return;

    setStatus("connecting");
    setErrorMessage("");
    setSteps([]);
    setFrame(null);
    setSelectedElement(null);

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
      try {
        const msg = JSON.parse(event.data);

        switch (msg.type) {
          case "session_created":
            if (msg.initialSteps && Array.isArray(msg.initialSteps)) {
              setSteps(msg.initialSteps);
            }
            break;
          case "frame":
            setFrame(msg.image);
            if (msg.url) setPageUrl(msg.url);
            if (msg.title) setPageTitle(msg.title);
            break;
          case "step_recorded":
            setSteps((prev) => [...prev, msg.step]);
            break;
          case "element_highlighted":
            if (msg.element) {
              setHoveredElement(msg.element);
            }
            break;
          case "element_inspected":
            if (msg.element) {
              setSelectedElement(msg.element);
              setTypingSelector(msg.element.bestSelector);
              setAssertSelector(msg.element.bestSelector);
              if (msg.element.text) setAssertValue(msg.element.text);
            }
            break;
          case "steps":
            setSteps(msg.steps);
            break;
          case "session_ended":
            setSteps(msg.steps);
            setStatus("disconnected");
            break;
          case "error":
            setErrorMessage(msg.message);
            break;
        }
      } catch (err) {
        console.error("Parse WS message error:", err);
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

  // Viewport coordinates translator
  const getCoordinates = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!viewportRef.current) return { x: 0, y: 0 };
    const rect = viewportRef.current.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    const x = Math.round((e.clientX - rect.left) * scaleX);
    const y = Math.round((e.clientY - rect.top) * scaleY);
    return { x: Math.max(0, Math.min(1280, x)), y: Math.max(0, Math.min(720, y)) };
  }, []);

  // Hover inspector (LambdaTest / TestSigma style)
  const handleViewportMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (status !== "connected") return;
      if (mode !== "inspect" && mode !== "assert") return;

      const now = Date.now();
      if (now - inspectThrottleRef.current < 150) return;
      inspectThrottleRef.current = now;

      const { x, y } = getCoordinates(e);
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: "highlight", x, y }));
      }
    },
    [status, mode, getCoordinates],
  );

  const handleViewportMouseLeave = useCallback(() => {
    if (status !== "connected") return;
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "clear_highlight" }));
    }
    setHoveredElement(null);
  }, [status]);

  // Viewport Click
  const handleViewportClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (status !== "connected") return;
      const { x, y } = getCoordinates(e);

      if (mode === "inspect") {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: "inspect", x, y }));
        }
        return;
      }

      if (mode === "assert") {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: "inspect", x, y }));
        }
        setShowAssertPanel(true);
        return;
      }

      // Default: Live Record Click
      sendAction("click", { x, y });
    },
    [status, mode, getCoordinates, sendAction],
  );

  const handleNavigate = useCallback(() => {
    if (!navUrl) return;
    sendAction("navigate", { url: navUrl });
    setNavUrl("");
  }, [navUrl, sendAction]);

  const handleType = useCallback(() => {
    if (!typingText) return;
    sendAction("type", { value: typingText, selector: typingSelector || undefined });
    setTypingText("");
    setTypingSelector("");
    setShowTypingInput(false);
  }, [typingText, typingSelector, sendAction]);

  const handleAssert = useCallback(() => {
    if (assertType === "assert_text" && !assertValue) return;
    if (assertType === "assert_visible" && !assertSelector) return;
    if (assertType === "assert_title" && !assertValue) return;
    if (assertType === "assert_url" && !assertValue) return;

    sendAction(assertType, {
      value: assertValue || undefined,
      selector: assertSelector || undefined,
    });
    setAssertValue("");
    setAssertSelector("");
    setShowAssertPanel(false);
  }, [assertType, assertValue, assertSelector, sendAction]);

  const handleAddWait = useCallback(() => {
    sendAction("wait", { value: "2000" });
  }, [sendAction]);

  const handleAddScreenshot = useCallback(() => {
    sendAction("screenshot", {});
  }, [sendAction]);

  const handleApplySteps = useCallback(() => {
    const testSteps: TestStep[] = steps.map((s) => ({
      id: s.id,
      action: s.action,
      target: s.target,
      value: s.value,
      description: s.description,
    }));
    onStepsRecorded(testSteps);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
    <div className="flex min-h-0 h-full w-full flex-col gap-3 p-4 overflow-hidden bg-background">
      {/* Top Bar */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <Video className="h-5 w-5 text-red-500 animate-pulse" />
          <h2 className="text-lg font-bold tracking-tight">Interactive Smart Recorder</h2>
          <Badge variant="outline" className="text-xs bg-muted">
            Playwright &amp; LambdaTest Engine
          </Badge>
        </div>

        <Badge
          variant={
            status === "connected"
              ? "default"
              : status === "connecting"
                ? "secondary"
                : status === "error"
                  ? "destructive"
                  : "outline"
          }
        >
          {status === "connected" && "● Recording Live"}
          {status === "connecting" && "Initializing Browser..."}
          {status === "error" && "Connection Error"}
          {status === "disconnected" && "Ready to Record"}
        </Badge>

        <div className="ml-auto flex items-center gap-2">
          {steps.length > 0 && (
            <Button variant="default" size="sm" onClick={handleApplySteps} className="shadow-sm">
              {copied ? <CheckCircle2 className="mr-1.5 h-4 w-4" /> : <Copy className="mr-1.5 h-4 w-4" />}
              Apply {steps.length} Steps
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>

      {/* URL Launch Bar */}
      {status === "disconnected" && (
        <Card className="border-dashed">
          <CardContent className="p-4 flex gap-3 items-center">
            <Globe className="h-5 w-5 text-muted-foreground shrink-0" />
            <Input
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="Enter target URL (e.g. https://google.com, http://localhost:5174)"
              className="flex-1 font-mono text-sm"
              onKeyDown={(e) => e.key === "Enter" && startRecording()}
            />
            <Button onClick={startRecording} disabled={!targetUrl} className="shrink-0 gap-2">
              <Video className="h-4 w-4 text-red-400" />
              Start Recording
            </Button>
          </CardContent>
          {errorMessage && (
            <p className="px-4 pb-4 text-sm text-red-400">{errorMessage}</p>
          )}
        </Card>
      )}

      {/* Loading state */}
      {status === "connecting" && (
        <div className="flex h-72 items-center justify-center rounded-lg border border-border bg-muted/20">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm font-medium">Launching isolated browser session...</p>
            <p className="text-xs text-muted-foreground font-mono">{targetUrl}</p>
          </div>
        </div>
      )}

      {/* Active Recording Workspace */}
      {(status === "connected" || (status === "disconnected" && frame)) && (
        <div className="flex min-h-0 flex-1 gap-4 overflow-hidden">
          {/* Main Browser Canvas Container */}
          <div className="flex min-h-0 flex-1 flex-col rounded-lg border border-border overflow-hidden bg-card shadow-sm">
            {/* Browser Chrome Header */}
            <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-3 py-2">
              <div className="flex gap-1.5">
                <div className="h-3 w-3 rounded-full bg-red-400/80" />
                <div className="h-3 w-3 rounded-full bg-yellow-400/80" />
                <div className="h-3 w-3 rounded-full bg-green-400/80" />
              </div>

              {/* Mode Switcher */}
              {status === "connected" && (
                <div className="flex items-center bg-background/80 rounded-md border p-0.5 text-xs ml-2">
                  <button
                    onClick={() => setInteractionMode("record")}
                    className={`px-2 py-1 rounded font-medium flex items-center gap-1 transition-colors ${
                      mode === "record" ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <MousePointer className="h-3 w-3" />
                    Record Clicks
                  </button>
                  <button
                    onClick={() => setInteractionMode("inspect")}
                    className={`px-2 py-1 rounded font-medium flex items-center gap-1 transition-colors ${
                      mode === "inspect" ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Crosshair className="h-3 w-3" />
                    Inspect Element
                  </button>
                  <button
                    onClick={() => setInteractionMode("assert")}
                    className={`px-2 py-1 rounded font-medium flex items-center gap-1 transition-colors ${
                      mode === "assert" ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <ShieldCheck className="h-3 w-3" />
                    Add Assertions
                  </button>
                </div>
              )}

              {/* URL Address Bar */}
              <div className="flex flex-1 items-center gap-2 rounded-md border border-border bg-background px-3 py-1 text-xs text-muted-foreground font-mono">
                <Globe className="h-3.5 w-3.5 text-primary shrink-0" />
                <span className="truncate">{pageUrl || targetUrl}</span>
              </div>

              {status === "connected" && (
                <Button variant="destructive" size="sm" onClick={stopRecording} className="h-7 text-xs">
                  <Square className="mr-1 h-3 w-3" />
                  Stop Recording
                </Button>
              )}
            </div>

            {/* Quick Navigate Bar */}
            {status === "connected" && (
              <div className="flex items-center gap-2 border-b border-border bg-muted/10 px-3 py-1.5">
                <Input
                  value={navUrl}
                  onChange={(e) => setNavUrl(e.target.value)}
                  placeholder="Navigate to another URL..."
                  className="h-7 flex-1 text-xs font-mono"
                  onKeyDown={(e) => e.key === "Enter" && handleNavigate()}
                />
                <Button variant="ghost" size="sm" className="h-7 px-2" onClick={handleNavigate}>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}

            {/* Canvas Viewport */}
            <div
              ref={viewportRef}
              className={`relative min-h-0 flex-1 overflow-hidden bg-white select-none ${
                mode === "inspect" ? "cursor-crosshair" : mode === "assert" ? "cursor-help" : "cursor-pointer"
              }`}
              onClick={handleViewportClick}
              onMouseMove={handleViewportMouseMove}
              onMouseLeave={handleViewportMouseLeave}
            >
              {frame ? (
                <img
                  src={`data:image/jpeg;base64,${frame}`}
                  alt="Browser Viewport"
                  className="h-full w-full object-contain pointer-events-none"
                  draggable={false}
                />
              ) : (
                <div className="flex h-full items-center justify-center text-muted-foreground text-sm">
                  Waiting for browser viewport frame...
                </div>
              )}

              {/* Mode indicator pill */}
              {status === "connected" && (
                <div className="absolute top-2 left-2 flex items-center gap-1.5 rounded-full bg-black/75 px-3 py-1 text-[11px] font-medium text-white shadow-md backdrop-blur-xs">
                  <div className="h-2 w-2 rounded-full bg-red-500 animate-ping" />
                  <span>
                    {mode === "record" && "Clicking elements records interactions directly"}
                    {mode === "inspect" && "Hovering inspects elements • Click to select locators"}
                    {mode === "assert" && "Click element to attach assertion"}
                  </span>
                </div>
              )}

              {/* Hover Element Tooltip (TestSigma / LambdaTest Inspector) */}
              {hoveredElement && (
                <div className="absolute bottom-2 right-2 max-w-sm rounded-md bg-card/95 border border-border p-2.5 text-xs shadow-lg backdrop-blur-xs pointer-events-none">
                  <div className="flex items-center gap-1.5 font-bold text-primary">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>&lt;{hoveredElement.tagName}&gt;</span>
                    {hoveredElement.type && <span className="text-muted-foreground font-normal">({hoveredElement.type})</span>}
                  </div>
                  {hoveredElement.text && (
                    <p className="mt-1 text-muted-foreground truncate italic">
                      "{hoveredElement.text}"
                    </p>
                  )}
                  <p className="mt-1 font-mono text-[11px] text-blue-500 truncate">
                    {hoveredElement.bestSelector}
                  </p>
                </div>
              )}
            </div>

            {/* Action Bar (Type / Assert / Keys / Waits) */}
            {status === "connected" && (
              <div className="border-t border-border bg-muted/20">
                <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-xs">
                  <Button
                    variant={showTypingInput ? "default" : "outline"}
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => {
                      setShowTypingInput(!showTypingInput);
                      setShowAssertPanel(false);
                    }}
                  >
                    <Type className="mr-1 h-3.5 w-3.5 text-purple-400" />
                    Type / Fill
                  </Button>

                  <Button
                    variant={showAssertPanel ? "default" : "outline"}
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => {
                      setShowAssertPanel(!showAssertPanel);
                      setShowTypingInput(false);
                    }}
                  >
                    <CheckSquare className="mr-1 h-3.5 w-3.5 text-yellow-400" />
                    Assertion
                  </Button>

                  <div className="h-4 w-px bg-border" />

                  <Button variant="outline" size="sm" className="h-7 text-xs" onClick={handleAddWait}>
                    <Clock className="mr-1 h-3.5 w-3.5 text-blue-400" />
                    Wait 2s
                  </Button>

                  <Button variant="outline" size="sm" className="h-7 text-xs" onClick={handleAddScreenshot}>
                    <Camera className="mr-1 h-3.5 w-3.5 text-green-400" />
                    Screenshot
                  </Button>

                  <div className="h-4 w-px bg-border" />

                  <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => sendAction("scroll", { y: 300 })}>
                    <ArrowDown className="mr-1 h-3 w-3" />
                    Scroll
                  </Button>

                  <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => sendAction("press_key", { key: "Enter" })}>
                    Enter
                  </Button>

                  <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => sendAction("press_key", { key: "Tab" })}>
                    Tab
                  </Button>

                  {pageTitle && (
                    <span className="ml-auto text-xs text-muted-foreground truncate max-w-44">
                      {pageTitle}
                    </span>
                  )}
                </div>

                {/* Inline Type Panel */}
                {showTypingInput && (
                  <div className="flex items-center gap-2 border-t border-border bg-muted/30 px-3 py-2">
                    <Type className="h-4 w-4 text-purple-400 shrink-0" />
                    <Input
                      value={typingSelector}
                      onChange={(e) => setTypingSelector(e.target.value)}
                      placeholder="Target Selector (optional or picked from inspector)"
                      className="h-7 w-56 text-xs font-mono"
                    />
                    <Input
                      value={typingText}
                      onChange={(e) => setTypingText(e.target.value)}
                      placeholder="Text to type / fill..."
                      className="h-7 flex-1 text-xs"
                      autoFocus
                      onKeyDown={(e) => e.key === "Enter" && handleType()}
                    />
                    <Button variant="default" size="sm" className="h-7 text-xs" onClick={handleType} disabled={!typingText}>
                      Send Input
                    </Button>
                  </div>
                )}

                {/* Inline Assert Panel */}
                {showAssertPanel && (
                  <div className="flex items-center gap-2 border-t border-border bg-muted/30 px-3 py-2">
                    <CheckSquare className="h-4 w-4 text-yellow-400 shrink-0" />
                    <div className="relative">
                      <select
                        value={assertType}
                        onChange={(e) => setAssertType(e.target.value as typeof assertType)}
                        className="h-7 appearance-none rounded-md border border-border bg-background pl-2 pr-7 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                      >
                        <option value="assert_text">Assert Text</option>
                        <option value="assert_visible">Assert Element Visible</option>
                        <option value="assert_title">Assert Page Title</option>
                        <option value="assert_url">Assert Page URL</option>
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-1.5 top-1.5 h-3.5 w-3.5 text-muted-foreground" />
                    </div>

                    {(assertType === "assert_text" || assertType === "assert_visible") && (
                      <Input
                        value={assertSelector}
                        onChange={(e) => setAssertSelector(e.target.value)}
                        placeholder="Selector (e.g. #login-btn, [data-testid=...])"
                        className="h-7 w-52 text-xs font-mono"
                      />
                    )}

                    {assertType !== "assert_visible" && (
                      <Input
                        value={assertValue}
                        onChange={(e) => setAssertValue(e.target.value)}
                        placeholder={
                          assertType === "assert_text"
                            ? "Expected text to be contained..."
                            : assertType === "assert_title"
                              ? "Expected title substring..."
                              : "Expected URL substring..."
                        }
                        className="h-7 flex-1 text-xs"
                        autoFocus
                        onKeyDown={(e) => e.key === "Enter" && handleAssert()}
                      />
                    )}

                    <Button variant="default" size="sm" className="h-7 text-xs" onClick={handleAssert}>
                      Add Assertion
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Sidebar: Element Inspector Details & Recorded Steps */}
          <div className="w-88 flex flex-col gap-3 min-h-0 overflow-y-auto">
            {/* Inspector Card (LambdaTest / TestSigma locator generator panel) */}
            {selectedElement && (
              <Card className="border-primary/40 bg-card">
                <CardHeader className="py-2.5 px-3 border-b border-border/50">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                      <Crosshair className="h-3.5 w-3.5" />
                      <span>Captured Element Locators</span>
                    </div>
                    <Badge variant="secondary" className="text-[10px]">
                      &lt;{selectedElement.tagName}&gt;
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="p-3 space-y-2 text-xs">
                  {selectedElement.text && (
                    <div className="text-muted-foreground">
                      <span className="font-semibold text-foreground">Text: </span>
                      <span className="italic truncate">"{selectedElement.text}"</span>
                    </div>
                  )}

                  <div className="space-y-1.5 pt-1">
                    <span className="font-semibold text-[11px] text-muted-foreground uppercase tracking-wider">
                      Available Locators:
                    </span>
                    {selectedElement.locators.map((loc, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-1 p-1.5 rounded bg-muted/40 hover:bg-muted/70 text-[11px] font-mono group"
                      >
                        <span className="text-xs font-sans text-primary font-medium shrink-0">
                          {loc.type}:
                        </span>
                        <span className="truncate flex-1 text-foreground" title={loc.value}>
                          {loc.value}
                        </span>
                        <button
                          onClick={() => {
                            sendAction("click", { selector: loc.value });
                          }}
                          className="px-1.5 py-0.5 rounded bg-primary/10 hover:bg-primary/20 text-primary shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                          title="Click with this locator"
                        >
                          Click
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-2 pt-2 border-t border-border">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 h-7 text-xs"
                      onClick={() => {
                        setTypingSelector(selectedElement.bestSelector);
                        setShowTypingInput(true);
                      }}
                    >
                      Fill Element
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 h-7 text-xs"
                      onClick={() => {
                        setAssertSelector(selectedElement.bestSelector);
                        if (selectedElement.text) setAssertValue(selectedElement.text);
                        setShowAssertPanel(true);
                      }}
                    >
                      Assert Element
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Recorded Steps List */}
            <Card className="flex-1 flex flex-col min-h-0">
              <CardHeader className="py-2.5 px-3 border-b border-border">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                    <Layers className="h-4 w-4 text-primary" />
                    Recorded Steps Flow
                  </CardTitle>
                  <Badge variant="outline" className="text-xs font-mono">
                    {steps.length} {steps.length === 1 ? "step" : "steps"}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="p-3 flex-1 overflow-y-auto space-y-2">
                {steps.length === 0 ? (
                  <div className="py-12 text-center text-xs text-muted-foreground space-y-2">
                    <MousePointer className="h-6 w-6 mx-auto text-muted-foreground/60" />
                    <p>Click elements in the live browser or use the top actions to record tests.</p>
                  </div>
                ) : (
                  steps.map((step, i) => (
                    <div
                      key={step.id}
                      className="group flex items-start gap-2 rounded-md border border-border/80 p-2 text-xs transition-colors hover:bg-muted/30 bg-card/60"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <StepIcon action={step.action} />
                          <span className="font-semibold capitalize text-foreground">
                            {step.action.replace("_", " ")}
                          </span>
                        </div>
                        {step.description && (
                          <p className="mt-0.5 text-muted-foreground font-sans line-clamp-2">
                            {step.description}
                          </p>
                        )}
                        {step.target && (
                          <p className="mt-0.5 truncate font-mono text-[11px] text-primary/80">
                            {step.target}
                          </p>
                        )}
                        {step.value && (
                          <p className="mt-0.5 truncate font-mono text-[11px] text-foreground/80">
                            = "{step.value}"
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => removeStep(step.id)}
                        className="shrink-0 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity"
                        title="Delete step"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </CardContent>

              {steps.length > 0 && (
                <div className="p-3 border-t border-border bg-muted/10">
                  <Button className="w-full gap-2 shadow-sm" onClick={handleApplySteps}>
                    {copied ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    Export to Test Suite ({steps.length})
                  </Button>
                </div>
              )}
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
      return <MousePointer className="h-3.5 w-3.5 text-green-500" />;
    case "type":
    case "fill":
      return <Type className="h-3.5 w-3.5 text-purple-500" />;
    case "navigate":
      return <Globe className="h-3.5 w-3.5 text-blue-500" />;
    case "assert_text":
      return <CheckSquare className="h-3.5 w-3.5 text-yellow-500" />;
    case "assert_visible":
      return <Eye className="h-3.5 w-3.5 text-pink-500" />;
    case "assert_title":
      return <FileText className="h-3.5 w-3.5 text-amber-500" />;
    case "assert_url":
      return <Link2 className="h-3.5 w-3.5 text-indigo-500" />;
    case "wait":
      return <Clock className="h-3.5 w-3.5 text-blue-400" />;
    case "screenshot":
      return <Camera className="h-3.5 w-3.5 text-emerald-400" />;
    default:
      return <MousePointer className="h-3.5 w-3.5 text-muted-foreground" />;
  }
}
