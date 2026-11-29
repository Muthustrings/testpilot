import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useWorkflowStore } from "@/stores/workflow";
import type { ElementInfo, RecordedStep } from "@/components/BrowserRecorder";

type Status = "connecting" | "connected" | "ended" | "error";
type Mode = "record" | "inspect";

const ACTION_LABELS: Record<string, string> = {
  navigate: "Open page",
  click: "Click",
  type: "Type text",
  press_key: "Press key",
  scroll: "Scroll",
  hover: "Hover",
  select: "Select",
  clear: "Clear",
  assert_text: "Assert",
  assert_visible: "Assert",
  assert_title: "Assert",
  assert_url: "Assert",
};

const LOCATOR_LABELS: Record<string, string> = {
  testId: "Test ID",
  id: "ID",
  name: "Name",
  role: "Role and name",
  placeholder: "Placeholder",
  text: "Visible text",
  css: "CSS",
  xpath: "XPath",
};

const VIEWPORT_WIDTH = 1280;
const VIEWPORT_HEIGHT = 720;

export function RecorderLocatorPickerPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setTestInfo = useWorkflowStore((s) => s.setTestInfo);
  const defaultUrl = useWorkflowStore((s) => s.websiteUrl);
  const targetUrl = searchParams.get("url") || defaultUrl;

  const wsRef = useRef<WebSocket | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>("connecting");
  const [error, setError] = useState("");
  const [mode, setMode] = useState<Mode>("record");
  const [frame, setFrame] = useState<string | null>(null);
  const [pageUrl, setPageUrl] = useState("");
  const [steps, setSteps] = useState<RecordedStep[]>([]);
  const [selected, setSelected] = useState<ElementInfo | null>(null);
  const [chosenLocator, setChosenLocator] = useState(0);
  const [applyToStep, setApplyToStep] = useState<number | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("tpc_token");
    if (!token) {
      setStatus("error");
      setError("Sign in again to start recording.");
      return;
    }

    setError("");
    const ws = new WebSocket(
      `ws://localhost:3001/ws/recorder?token=${encodeURIComponent(token)}&url=${encodeURIComponent(targetUrl)}`,
    );
    wsRef.current = ws;

    ws.onopen = () => setStatus("connected");
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      switch (msg.type) {
        case "session_created":
          if (Array.isArray(msg.initialSteps)) setSteps(msg.initialSteps);
          break;
        case "frame":
          setFrame(msg.image);
          if (msg.url) setPageUrl(msg.url);
          break;
        case "step_recorded":
          setSteps((prev) => [...prev, msg.step]);
          break;
        case "element_inspected":
          if (msg.element) {
            setSelected(msg.element);
            setChosenLocator(0);
          }
          break;
        case "session_ended":
          setSteps(msg.steps);
          setStatus("ended");
          break;
        case "error":
          setError(msg.message);
          break;
      }
    };
    ws.onerror = () => {
      setStatus("error");
      setError((prev) => prev || "Could not reach the recorder service.");
    };
    ws.onclose = () => {
      wsRef.current = null;
      setStatus((prev) => (prev === "connected" ? "ended" : prev));
    };

    return () => {
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      ws.close();
    };
  }, [targetUrl]);

  const send = useCallback((data: object) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data));
    }
  }, []);

  const handleViewportClick = (e: MouseEvent<HTMLDivElement>) => {
    if (status !== "connected" || !viewportRef.current) return;
    const rect = viewportRef.current.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEWPORT_WIDTH, rect.height / VIEWPORT_HEIGHT);
    const offsetX = (rect.width - VIEWPORT_WIDTH * scale) / 2;
    const offsetY = (rect.height - VIEWPORT_HEIGHT * scale) / 2;
    const x = Math.round((e.clientX - rect.left - offsetX) / scale);
    const y = Math.round((e.clientY - rect.top - offsetY) / scale);
    if (x < 0 || y < 0 || x > VIEWPORT_WIDTH || y > VIEWPORT_HEIGHT) return;
    if (mode === "inspect") {
      send({ type: "inspect", x, y });
    } else {
      send({ type: "action", action: "click", payload: { x, y } });
    }
  };

  const targetableSteps = steps
    .map((step, index) => ({ step, index }))
    .filter(({ step }) => step.action !== "navigate" && step.action !== "press_key");
  const effectiveApplyTo = applyToStep ?? targetableSteps[targetableSteps.length - 1]?.index ?? null;

  const applyLocator = () => {
    const locator = selected?.locators?.[chosenLocator];
    if (!locator || effectiveApplyTo === null) return;
    setSteps((prev) =>
      prev.map((step, i) => (i === effectiveApplyTo ? { ...step, target: locator.value } : step)),
    );
  };

  const handleFinish = () => {
    send({ type: "stop" });
    const testSteps = steps.map((step, i) => ({
      id: step.id,
      num: i + 1,
      title: step.description || ACTION_LABELS[step.action] || step.action,
      desc: step.description || "",
      action: ACTION_LABELS[step.action] || step.action,
      kind: step.action,
      target: step.target,
      value: step.value,
    }));
    setTestInfo({
      title: `Recorded flow: ${pageUrl || targetUrl}`,
      url: targetUrl,
      steps: testSteps,
      assertions: steps
        .filter((step) => step.action.startsWith("assert_"))
        .map((step) => step.description || step.action),
    });
    navigate("/run-setup");
  };

  const statusPill = {
    connecting: { label: "Starting", className: "bg-[#FFF6E5] text-[#9A5B00]" },
    connected: { label: "Recording", className: "bg-[#FDECEC] text-[#B42318]" },
    ended: { label: "Stopped", className: "bg-[#F3F5F8] text-[#5B6472]" },
    error: { label: "Error", className: "bg-[#FDECEC] text-[#B42318]" },
  }[status];

  const selectedLocator = selected?.locators?.[chosenLocator];
  const buttonClass =
    "h-8 px-2.5 border border-[#D5DAE1] bg-white rounded-lg text-[13px] hover:bg-gray-50 cursor-pointer disabled:opacity-50";

  return (
    <div className="flex flex-col h-[calc(100vh-45px)] w-full font-sans bg-[#F5F6F8] text-[#111827] overflow-hidden">
      <header className="h-[56px] shrink-0 bg-white border-b border-[#E3E6EB] flex items-center gap-3 px-5 box-border">
        <Link to="/" className="text-[13px] text-[#5B6472] hover:text-[#111827] font-medium">
          &larr; Home
        </Link>
        <span className="text-[#D5DAE1]">/</span>
        <span className="text-sm font-semibold">Record a test</span>
        <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-0.5 rounded-full font-semibold ${statusPill.className}`}>
          {status === "connected" && <span className="w-2 h-2 rounded-full bg-[#D92D20] animate-pulse" />}
          {statusPill.label}
        </span>
        <div className="flex-1" />
        <button
          onClick={() => setMode(mode === "record" ? "inspect" : "record")}
          className={buttonClass}
          disabled={status !== "connected"}
        >
          {mode === "record" ? "Switch to inspect" : "Switch to record"}
        </button>
        <button
          onClick={handleFinish}
          disabled={steps.length === 0}
          className="h-8 inline-flex items-center px-3 rounded-lg bg-[#2F5BEA] hover:bg-[#1D3FBF] text-white font-semibold text-[13px] cursor-pointer transition-colors shadow-xs disabled:opacity-50"
        >
          Finish and save
        </button>
      </header>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <section
          aria-labelledby="cs-h"
          className="w-[330px] shrink-0 bg-white border-r border-[#E3E6EB] p-4 box-border overflow-auto flex flex-col gap-2.5"
        >
          <div className="flex items-center">
            <h1 id="cs-h" className="m-0 text-base font-bold flex-1">
              Captured steps
            </h1>
            <span className="text-xs text-[#5B6472]">
              {steps.length} step{steps.length === 1 ? "" : "s"}
            </span>
          </div>

          {steps.length === 0 ? (
            <p className="text-[13px] text-[#5B6472]">
              {status === "connected"
                ? "Click the page to record steps. They appear here."
                : "No steps yet."}
            </p>
          ) : (
            <ol className="list-none m-0 p-0 flex flex-col gap-2 text-[13px]">
              {steps.map((step, i) => (
                <li key={step.id} className="border border-[#E3E6EB] rounded-xl p-2.5 flex gap-2">
                  <span className="text-[#5B6472] font-semibold">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div>
                      <strong>{ACTION_LABELS[step.action] || step.action}</strong>
                      {step.description && <span> &middot; {step.description}</span>}
                    </div>
                    {step.target && (
                      <code className="block text-xs text-[#1D3FBF] font-mono truncate mt-0.5">{step.target}</code>
                    )}
                    {step.value && <div className="text-xs text-[#5B6472] mt-0.5">Value: {step.value}</div>}
                  </div>
                </li>
              ))}
            </ol>
          )}

          {error && (
            <div className="border border-[#F5C2C0] rounded-xl p-2.5 text-xs text-[#B42318] bg-[#FDECEC]">{error}</div>
          )}
        </section>

        <section aria-label="Recorded page" className="flex-1 min-w-0 p-4 box-border flex flex-col gap-2.5 overflow-hidden">
          <div className="flex items-center gap-2 bg-white border border-[#E3E6EB] rounded-xl p-2 shrink-0">
            <div className="flex-1 text-[13px] bg-[#F3F5F8] rounded-lg px-2.5 py-1.5 text-[#374151] font-mono truncate">
              {pageUrl || targetUrl}
            </div>
          </div>

          <div className="flex-1 min-h-0 bg-white border border-[#E3E6EB] rounded-xl overflow-hidden flex flex-col relative shadow-sm">
            <div
              ref={viewportRef}
              onClick={handleViewportClick}
              className={`flex-1 min-h-0 bg-white ${mode === "inspect" ? "cursor-crosshair" : "cursor-pointer"}`}
            >
              {frame ? (
                <img
                  src={`data:image/jpeg;base64,${frame}`}
                  alt="Recorded page"
                  className="h-full w-full object-contain select-none"
                  draggable={false}
                />
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-[#5B6472]">
                  {status === "error" ? "Browser did not start." : "Starting browser..."}
                </div>
              )}
            </div>
          </div>

          <div className="text-xs text-[#5B6472] px-1 shrink-0">
            {mode === "inspect"
              ? "Inspect mode: click an element to see its locators."
              : "Record mode: clicks are saved as test steps."}
          </div>
        </section>

        <aside
          aria-labelledby="ep-h"
          className="w-[360px] shrink-0 bg-white border-l border-[#E3E6EB] p-4 box-border overflow-auto flex flex-col gap-3"
        >
          <div>
            <h2 id="ep-h" className="m-0 text-base font-bold">
              Selected element
            </h2>
            {selected ? (
              <div className="text-[13px] text-[#5B6472] mt-1">
                {selected.tagName}
                {selected.role ? ` · ${selected.role}` : ""}
              </div>
            ) : (
              <div className="text-[13px] text-[#5B6472] mt-1">No element selected yet.</div>
            )}
          </div>

          {selected && (
            <>
              <dl className="m-0 text-[13px] grid grid-cols-[110px_1fr] gap-x-2.5 gap-y-1.5 border-b border-[#E3E6EB] pb-3">
                <dt className="text-[#5B6472]">Accessible name</dt>
                <dd className="m-0 font-medium break-words">
                  {selected.ariaLabel || selected.text || selected.placeholder || "(none)"}
                </dd>
                <dt className="text-[#5B6472]">Visible text</dt>
                <dd className="m-0 font-medium break-words">{selected.text || "(none)"}</dd>
              </dl>

              <h3 className="m-0 text-sm font-semibold">Locator options</h3>
              <div role="radiogroup" aria-label="Locator options" className="flex flex-col gap-2">
                {selected.locators.map((locator, i) => (
                  <button
                    key={`${locator.type}-${i}`}
                    onClick={() => setChosenLocator(i)}
                    aria-pressed={chosenLocator === i}
                    className={`text-left box-border cursor-pointer rounded-xl p-2.5 flex flex-col gap-1 transition-all border ${
                      chosenLocator === i
                        ? "border-[#2F5BEA] bg-[#F5F8FF] ring-1 ring-[#2F5BEA]"
                        : "border-[#D5DAE1] bg-white hover:bg-gray-50"
                    }`}
                  >
                    <span className="text-[13px] font-semibold">
                      {i + 1}. {LOCATOR_LABELS[locator.type] || locator.type}
                      {i === 0 && locator.type !== "xpath" && (
                        <span className="text-[11px] text-[#1A7F4B]"> (recommended)</span>
                      )}
                    </span>
                    <code className="text-xs text-[#1D3FBF] font-mono break-all">{locator.value}</code>
                  </button>
                ))}
              </div>

              {selectedLocator && (
                <div className="border border-[#E3E6EB] rounded-xl p-2.5 text-xs text-[#374151] bg-gray-50/60">
                  <div className="font-semibold mb-1">Playwright code</div>
                  <code className="font-mono break-all">{selectedLocator.playwright}</code>
                </div>
              )}

              {targetableSteps.length > 0 && (
                <div className="flex flex-col gap-2">
                  <label className="text-[13px] font-semibold" htmlFor="apply-step">
                    Use this locator for step
                  </label>
                  <div className="flex gap-2">
                    <select
                      id="apply-step"
                      value={effectiveApplyTo ?? ""}
                      onChange={(e) => setApplyToStep(Number(e.target.value))}
                      className="flex-1 h-8 border border-[#C7CED8] rounded-lg px-2 text-[13px] bg-white"
                    >
                      {targetableSteps.map(({ step, index }) => (
                        <option key={step.id} value={index}>
                          {index + 1}. {ACTION_LABELS[step.action] || step.action}
                        </option>
                      ))}
                    </select>
                    <button onClick={applyLocator} className={buttonClass}>
                      Apply
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
