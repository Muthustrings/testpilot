import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "@/lib/api";
import { toCodegenStep, useWorkflowStore, type TestStep } from "@/stores/workflow";

interface TestResult {
  id: string;
  title: string;
  status: string;
  durationMs: number | null;
  errorMessage: string | null;
}

interface ExecutionLog {
  id: string;
  level: string;
  message: string;
  timestamp: string;
}

interface TestRun {
  id: string;
  suiteId: string;
  browser: string;
  status: string;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  skippedTests: number;
  durationMs: number | null;
  errorMessage: string | null;
  testResults: TestResult[];
  logs: ExecutionLog[];
}

interface GeneratedStep {
  action: string;
  target?: string;
  value?: string;
  description: string;
}

interface StepChange {
  index: number;
  before: string;
  after: string;
}

interface RepairProposal {
  summary: string;
  rationale: string;
  confidence: "low" | "medium" | "high";
  steps: GeneratedStep[];
  changes: StepChange[];
}

const ACTIVE_STATUSES = ["PENDING", "RUNNING"];

const STATUS_LABEL: Record<string, string> = {
  PENDING: "Queued",
  RUNNING: "Running",
  PASSED: "Passed",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
};

const CONFIDENCE_CLASS: Record<string, string> = {
  high: "bg-[#E7F6EE] text-[#1A7F4B]",
  medium: "bg-[#FFF6E5] text-[#9A5B00]",
  low: "bg-[#FDECEC] text-[#B42318]",
};

function formatMs(ms: number | null | undefined) {
  if (ms == null) return "—";
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}

export function ResultsAiRepairPage() {
  const navigate = useNavigate();
  const { runId: routeRunId } = useParams<{ runId: string }>();
  const { currentTestTitle, lastRunId, setLastRun } = useWorkflowStore();
  const runId = routeRunId || lastRunId;

  const [run, setRun] = useState<TestRun | null>(null);
  const [error, setError] = useState("");
  const [rerunning, setRerunning] = useState(false);
  const [proposal, setProposal] = useState<RepairProposal | null>(null);
  const [proposing, setProposing] = useState(false);
  const [proposalError, setProposalError] = useState("");

  const loadRun = useCallback(async (id: string) => {
    const res = await api.get<{ data: TestRun }>(`/test-runs/${id}`);
    return res.data;
  }, []);

  useEffect(() => {
    if (!runId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      try {
        const data = await loadRun(runId);
        if (cancelled) return;
        setRun(data);
        setError("");
        const active = ACTIVE_STATUSES.includes(data.status);
        setLastRun(data.id, active ? "RUNNING" : data.status === "PASSED" ? "PASSED" : "FAILED");
        if (active) timer = setTimeout(poll, 2000);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load this run.");
      }
    };

    setRun(null);
    setProposal(null);
    setProposalError("");
    poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [runId, loadRun, setLastRun]);

  const handlePropose = async () => {
    if (!run) return;
    setProposing(true);
    setProposalError("");
    try {
      const res = await api.post<{ data: RepairProposal }>("/ai/repair-proposal", { runId: run.id });
      setProposal(res.data);
    } catch (err) {
      setProposalError(err instanceof Error ? err.message : "Could not generate a proposal.");
    } finally {
      setProposing(false);
    }
  };

  const handleApplyAndRerun = async () => {
    if (!run || !proposal) return;
    setRerunning(true);
    setProposalError("");
    try {
      const testSteps: TestStep[] = proposal.steps.map((step, i) => ({
        id: `repair-${i}`,
        num: i + 1,
        title: step.description,
        desc: step.description,
        action: step.action,
        kind: step.action,
        target: step.target,
        value: step.value,
      }));
      const codeRes = await api.post<{ data: { code: string } }>("/suites/generate-code", {
        steps: testSteps.map(toCodegenStep),
        suiteName: currentTestTitle,
      });
      await api.put(`/suites/${run.suiteId}`, {
        testMode: "nocode",
        testSteps: testSteps.map(toCodegenStep),
        fileContent: codeRes.data.code,
      });
      const res = await api.post<{ data: { id: string } }>("/test-runs", {
        suiteId: run.suiteId,
        browser: run.browser,
      });
      setLastRun(res.data.id, "RUNNING");
      navigate(`/test-runs/${res.data.id}`);
    } catch (err) {
      setProposalError(err instanceof Error ? err.message : "Could not apply the repair.");
    } finally {
      setRerunning(false);
    }
  };

  if (!runId) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-45px)] gap-3 text-sm text-[#5B6472]">
        <p>No run yet. Record a test and run it to see results here.</p>
        <Link to="/author" className="text-[#2F5BEA] font-medium underline">
          Go to test authoring
        </Link>
      </div>
    );
  }

  const active = run ? ACTIVE_STATUSES.includes(run.status) : true;
  const pillLabel = !run
    ? "Loading"
    : run.status === "FAILED"
      ? `${run.failedTests} of ${run.totalTests} failed`
      : STATUS_LABEL[run.status] || run.status;
  const pillClass = !run || active
    ? "bg-[#FFF6E5] text-[#9A5B00]"
    : run.status === "PASSED"
      ? "bg-[#E7F6EE] text-[#1A7F4B]"
      : "bg-[#FDECEC] text-[#B42318]";

  return (
    <div className="flex flex-col h-[calc(100vh-45px)] w-full font-sans bg-[#F5F6F8] text-[#111827] overflow-hidden">
      <header className="h-[56px] shrink-0 bg-white border-b border-[#E3E6EB] flex items-center gap-3 px-5 box-border">
        <Link to="/" className="text-[13px] text-[#5B6472] hover:text-[#111827] font-medium">
          &larr; Home
        </Link>
        <span className="text-[#D5DAE1]">/</span>
        <span className="text-sm font-semibold truncate max-w-[480px]">
          Run {runId.slice(0, 8)} &middot; {currentTestTitle}
        </span>
        <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${pillClass}`}>{pillLabel}</span>
        <div className="flex-1" />
        <button
          onClick={handleApplyAndRerun}
          disabled={!run || active || rerunning || !proposal}
          className="h-8 px-3 border-0 bg-[#2F5BEA] hover:bg-[#1D3FBF] text-white rounded-lg text-[13px] font-semibold cursor-pointer transition-colors shadow-xs disabled:opacity-50"
        >
          {rerunning ? "Applying..." : "Apply and rerun"}
        </button>
      </header>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <section className="flex-1 min-w-0 overflow-auto p-[20px_24px] box-border flex flex-col gap-3.5">
          {error && (
            <div role="alert" className="bg-[#FDECEC] border border-[#F4B9B4] rounded-xl p-3 text-[13px] text-[#B42318]">
              {error}
            </div>
          )}

          {!run && !error && <p className="text-sm text-[#5B6472]">Loading run...</p>}

          {run && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[13px]">
                <div className="bg-white border border-[#E3E6EB] rounded-xl p-[10px_12px] shadow-xs">
                  <div className="text-[#5B6472] text-xs">Passed</div>
                  <div className="text-[22px] font-bold text-[#1A7F4B]">{run.passedTests}</div>
                </div>
                <div className="bg-white border border-[#E3E6EB] rounded-xl p-[10px_12px] shadow-xs">
                  <div className="text-[#5B6472] text-xs">Failed</div>
                  <div className="text-[22px] font-bold text-[#B42318]">{run.failedTests}</div>
                </div>
                <div className="bg-white border border-[#E3E6EB] rounded-xl p-[10px_12px] shadow-xs">
                  <div className="text-[#5B6472] text-xs">Skipped</div>
                  <div className="text-[22px] font-bold text-[#5B6472]">{run.skippedTests}</div>
                </div>
                <div className="bg-white border border-[#E3E6EB] rounded-xl p-[10px_12px] shadow-xs">
                  <div className="text-[#5B6472] text-xs">Duration · {run.browser}</div>
                  <div className="text-[22px] font-bold text-[#111827]">{formatMs(run.durationMs)}</div>
                </div>
              </div>

              {run.errorMessage && (
                <div className="bg-[#FDECEC] border border-[#F4B9B4] rounded-xl p-3 text-[13px] text-[#B42318]">
                  <strong>Run error:</strong> {run.errorMessage}
                </div>
              )}

              <section className="bg-white border border-[#E3E6EB] rounded-xl p-[14px_16px] shadow-xs">
                <h2 className="m-0 mb-2.5 text-[15px] font-bold">Test results</h2>
                {run.testResults.length === 0 ? (
                  <p className="text-[13px] text-[#5B6472]">
                    {active ? "Waiting for results..." : "No test results were recorded."}
                  </p>
                ) : (
                  <ol className="list-none m-0 p-0 text-[13px] flex flex-col gap-2">
                    {run.testResults.map((result) => (
                      <li
                        key={result.id}
                        className={`flex flex-col gap-1 py-1 px-1.5 rounded-lg ${
                          result.status === "FAILED" ? "bg-[#FDECEC]" : ""
                        }`}
                      >
                        <div className="flex gap-2.5">
                          <span
                            className={`w-[70px] font-semibold shrink-0 ${
                              result.status === "PASSED"
                                ? "text-[#1A7F4B]"
                                : result.status === "FAILED"
                                  ? "text-[#B42318]"
                                  : "text-[#5B6472]"
                            }`}
                          >
                            {result.status === "PASSED" ? "Passed" : result.status === "FAILED" ? "Failed" : "Skipped"}
                          </span>
                          <span className="flex-1">{result.title}</span>
                          <span className="text-[#5B6472]">{formatMs(result.durationMs)}</span>
                        </div>
                        {result.errorMessage && (
                          <code className="ml-[80px] text-xs font-mono text-[#B42318] break-all">
                            {result.errorMessage}
                          </code>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </section>

              <details className="bg-white border border-[#E3E6EB] rounded-xl p-[12px_16px] text-[13px] shadow-xs">
                <summary className="cursor-pointer font-semibold text-[#111827] text-xs">
                  Execution log ({run.logs.length})
                </summary>
                <div className="mt-2 text-[#5B6472] font-mono text-xs bg-gray-50 p-2 rounded-lg border border-[#E3E6EB] max-h-[320px] overflow-auto">
                  {run.logs.length === 0
                    ? "No log entries yet."
                    : run.logs.map((log) => (
                        <div key={log.id}>
                          <span className="text-[#9AA3B2]">{new Date(log.timestamp).toLocaleTimeString()}</span>{" "}
                          <span className={log.level === "ERROR" ? "text-[#B42318]" : ""}>{log.message}</span>
                        </div>
                      ))}
                </div>
              </details>
            </>
          )}
        </section>

        <aside className="w-[380px] shrink-0 bg-white border-l border-[#E3E6EB] p-[18px] box-border overflow-auto flex flex-col gap-3">
          <div>
            <h2 className="m-0 text-base font-bold">AI proposed repair</h2>
            <p className="mt-1 text-xs text-[#5B6472]">Proposal only. Review the changes before they are applied.</p>
          </div>

          {run && run.status !== "FAILED" && !active && (
            <p className="text-[13px] text-[#5B6472]">AI repair is available for failed runs.</p>
          )}

          {run && active && <p className="text-[13px] text-[#5B6472]">Wait for the run to finish.</p>}

          {run && run.status === "FAILED" && !proposal && (
            <div className="flex flex-col gap-2">
              <button
                onClick={handlePropose}
                disabled={proposing}
                className="h-10 border-0 bg-[#2F5BEA] hover:bg-[#1D3FBF] text-white rounded-xl font-semibold text-[13px] cursor-pointer transition-colors shadow-xs disabled:opacity-50"
              >
                {proposing ? "Analyzing failure..." : "Generate repair proposal"}
              </button>
            </div>
          )}

          {proposalError && (
            <div role="alert" className="text-[13px] bg-[#FDECEC] border border-[#F4B9B4] rounded-lg p-2.5 text-[#B42318]">
              {proposalError}
            </div>
          )}

          {proposal && (
            <>
              <div className="flex items-center gap-2">
                <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${CONFIDENCE_CLASS[proposal.confidence]}`}>
                  {proposal.confidence} confidence
                </span>
              </div>
              <p className="m-0 text-[13px] font-semibold text-[#111827]">{proposal.summary}</p>
              <p className="m-0 text-[13px] text-[#374151] leading-relaxed">{proposal.rationale}</p>

              {proposal.changes.length === 0 ? (
                <div className="text-[13px] bg-[#F5F8FF] border border-[#E0E7FF] rounded-lg p-2.5 text-[#374151]">
                  No step changes were proposed. Review the rationale before rerunning.
                </div>
              ) : (
                <div className="border border-[#E3E6EB] rounded-xl overflow-hidden font-mono text-xs">
                  {proposal.changes.map((change) => (
                    <div key={change.index} className="border-b border-[#E3E6EB] last:border-b-0">
                      <div className="bg-[#FAFBFC] px-2.5 py-1.5 text-[#5B6472] font-sans font-medium">
                        Step {change.index + 1}
                      </div>
                      {change.before && <div className="p-2 bg-[#FDECEC] text-[#B42318] break-all">- {change.before}</div>}
                      {change.after && <div className="p-2 bg-[#E7F6EE] text-[#1A7F4B] break-all">+ {change.after}</div>}
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-auto flex gap-2">
                <button
                  onClick={handleApplyAndRerun}
                  disabled={rerunning}
                  className="flex-1 h-10 border-0 bg-[#2F5BEA] hover:bg-[#1D3FBF] text-white rounded-xl font-semibold text-[13px] cursor-pointer transition-colors shadow-xs disabled:opacity-50"
                >
                  {rerunning ? "Applying..." : "Apply and rerun"}
                </button>
                <button
                  onClick={() => setProposal(null)}
                  className="flex-1 h-10 border border-[#D5DAE1] bg-white hover:bg-gray-50 rounded-xl text-[13px] cursor-pointer font-medium"
                >
                  Reject
                </button>
              </div>
            </>
          )}

          <Link to="/run-setup" className="text-[13px] text-[#2F5BEA] font-medium underline mt-auto">
            Back to run setup
          </Link>
        </aside>
      </div>
    </div>
  );
}
