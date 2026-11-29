import { useState, useEffect, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  AlertTriangle,
  Monitor,
  Timer,
  SkipForward,
  Square,
  Play,
} from "lucide-react";

interface TestResult {
  id: string;
  title: string;
  status: string;
  durationMs: number | null;
  errorMessage: string | null;
  errorStack: string | null;
}

interface ExecutionLog {
  id: string;
  level: string;
  message: string;
  timestamp: string;
}

interface TestRun {
  id: string;
  status: string;
  browser: string;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  skippedTests: number;
  durationMs: number | null;
  errorMessage: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  suite: { id: string; name: string; projectId: string };
  project: { name: string; projectCode: string };
  environment: { name: string; type: string } | null;
  testResults: TestResult[];
  logs: ExecutionLog[];
}

const STATUS_ICONS: Record<string, React.ReactNode> = {
  PASSED: <CheckCircle2 className="h-4 w-4 text-green-500" />,
  FAILED: <XCircle className="h-4 w-4 text-red-500" />,
  SKIPPED: <SkipForward className="h-4 w-4 text-yellow-500" />,
  RUNNING: <Loader2 className="h-4 w-4 animate-spin text-blue-500" />,
  PENDING: <Clock className="h-4 w-4 text-muted-foreground" />,
  CANCELLED: <Square className="h-4 w-4 text-muted-foreground" />,
};

export function TestRunDetailPage() {
  const { runId } = useParams<{ runId: string }>();
  const navigate = useNavigate();
  const [run, setRun] = useState<TestRun | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"results" | "logs">("results");
  const [expandedResult, setExpandedResult] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [rerunning, setRerunning] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval>>(undefined);

  useEffect(() => {
    loadRun();
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [runId]);

  useEffect(() => {
    if (run && ["PENDING", "RUNNING", "QUEUED"].includes(run.status)) {
      pollRef.current = setInterval(loadRun, 1000);
    } else if (pollRef.current) {
      clearInterval(pollRef.current);
    }
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [run?.status]);

  async function loadRun() {
    try {
      const res = await api.get<{ data: TestRun }>(`/test-runs/${runId}`);
      setRun(res.data);
    } catch (err) {
      console.error("Failed to load run:", err);
    } finally {
      setLoading(false);
    }
  }

  async function handleCancel() {
    setCancelling(true);
    try {
      await api.post(`/test-runs/${runId}/cancel`);
      loadRun();
    } catch (err) {
      console.error("Failed to cancel:", err);
    } finally {
      setCancelling(false);
    }
  }

  async function handleRerunLive() {
    if (!run) return;
    setRerunning(true);
    try {
      const res = await api.post<{ data: { id: string } }>("/test-runs", {
        suiteId: run.suite.id,
        browser: run.browser || "chromium",
        config: {
          headless: false,
          slowMo: 900,
        },
      });
      navigate(`/test-runs/${res.data.id}`);
    } catch (err) {
      console.error("Failed to rerun live:", err);
    } finally {
      setRerunning(false);
    }
  }

  if (loading || !run) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const isActive = ["PENDING", "RUNNING", "QUEUED"].includes(run.status);
  const statusColor =
    run.status === "PASSED"
      ? "text-green-500"
      : run.status === "FAILED"
        ? "text-red-500"
        : run.status === "RUNNING"
          ? "text-blue-500"
          : "text-muted-foreground";

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link to={`/projects/${run.suite.projectId}/suites`}>
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-1 h-4 w-4" />
            Back
          </Button>
        </Link>
        <div className="h-6 w-px bg-border" />
        <div>
          <h1 className="text-2xl font-bold">Test Run</h1>
          <p className="text-sm text-muted-foreground">
            {run.project.projectCode} / {run.suite.name}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <Button
            variant="default"
            size="sm"
            onClick={handleRerunLive}
            disabled={isActive || rerunning}
            className="gap-2 shadow-sm cursor-pointer"
          >
            {rerunning ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            Run Live in Browser
          </Button>
          {isActive && (
            <Button
              variant="destructive"
              size="sm"
              onClick={handleCancel}
              disabled={cancelling}
            >
              {cancelling ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Square className="mr-2 h-4 w-4" />
              )}
              Cancel
            </Button>
          )}
          <Badge
            variant={
              run.status === "PASSED"
                ? "success"
                : run.status === "FAILED"
                  ? "destructive"
                  : "default"
            }
            className="text-sm"
          >
            {STATUS_ICONS[run.status]}
            <span className="ml-1">{run.status}</span>
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <Monitor className="h-5 w-5 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Browser</p>
              <p className="font-medium capitalize">{run.browser}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <Timer className="h-5 w-5 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Duration</p>
              <p className="font-medium">
                {run.durationMs ? `${(run.durationMs / 1000).toFixed(1)}s` : isActive ? "Running..." : "—"}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <CheckCircle2 className="h-5 w-5 text-green-500" />
            <div>
              <p className="text-xs text-muted-foreground">Passed</p>
              <p className="font-medium text-green-500">{run.passedTests}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <XCircle className="h-5 w-5 text-red-500" />
            <div>
              <p className="text-xs text-muted-foreground">Failed</p>
              <p className="font-medium text-red-500">{run.failedTests}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {isActive && (
        <Card className="border-blue-500/30 bg-blue-500/5 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
              <div>
                <p className="font-semibold text-sm text-foreground">Live Automation in Progress (Headed Browser)</p>
                <p className="text-xs text-primary mt-1 font-mono">
                  {run.logs.filter((l) => l.message.startsWith("Step:")).slice(-1)[0]?.message || "Initializing browser..."}
                </p>
              </div>
            </div>
            <Badge variant="outline" className="border-blue-500/40 text-blue-400 bg-blue-500/10 text-xs">
              ⚡ Live Window Active
            </Badge>
          </div>
        </Card>
      )}

      <div>
        <div className="flex gap-1 border-b border-border">
          <button
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === "results"
                ? "border-b-2 border-primary text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => setActiveTab("results")}
          >
            Results ({run.testResults.length})
          </button>
          <button
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === "logs"
                ? "border-b-2 border-primary text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => setActiveTab("logs")}
          >
            Logs ({run.logs.length})
          </button>
        </div>

        {activeTab === "results" && (
          <div className="mt-4 space-y-2">
            {run.testResults.length === 0 ? (
              <Card className="py-8 text-center">
                <CardContent>
                  {isActive ? (
                    <div className="flex flex-col items-center gap-2">
                      <Loader2 className="h-6 w-6 animate-spin text-primary" />
                      <p className="text-sm text-muted-foreground">
                        Tests are running...
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No test results recorded
                    </p>
                  )}
                </CardContent>
              </Card>
            ) : (
              run.testResults.map((result) => (
                <Card
                  key={result.id}
                  className="cursor-pointer transition-colors hover:bg-muted/30"
                  onClick={() =>
                    setExpandedResult(
                      expandedResult === result.id ? null : result.id,
                    )
                  }
                >
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      {STATUS_ICONS[result.status]}
                      <span className="flex-1 font-medium">
                        {result.title}
                      </span>
                      {result.durationMs !== null && (
                        <span className="text-xs text-muted-foreground">
                          {result.durationMs}ms
                        </span>
                      )}
                      <Badge
                        variant={
                          result.status === "PASSED"
                            ? "success"
                            : result.status === "FAILED"
                              ? "destructive"
                              : "default"
                        }
                        className="text-xs"
                      >
                        {result.status}
                      </Badge>
                    </div>
                    {expandedResult === result.id && result.errorMessage && (
                      <div className="mt-3 rounded-md bg-red-500/10 p-3">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-red-500">
                              {result.errorMessage}
                            </p>
                            {result.errorStack && (
                              <pre className="mt-2 overflow-x-auto text-xs text-muted-foreground">
                                {result.errorStack}
                              </pre>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        )}

        {activeTab === "logs" && (
          <div className="mt-4 rounded-lg border border-border bg-black/30 p-4">
            {run.logs.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {isActive ? "Waiting for logs..." : "No logs recorded"}
              </p>
            ) : (
              <div className="space-y-1 font-mono text-xs">
                {run.logs.map((log) => (
                  <div key={log.id} className="flex gap-2">
                    <span className="shrink-0 text-muted-foreground">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </span>
                    <span
                      className={`shrink-0 ${
                        log.level === "ERROR"
                          ? "text-red-500"
                          : log.level === "WARN"
                            ? "text-yellow-500"
                            : "text-blue-400"
                      }`}
                    >
                      [{log.level}]
                    </span>
                    <span className="text-foreground">{log.message}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
