import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  Timer,
} from "lucide-react";

interface TestResult {
  id: string;
  title: string;
  status: string;
  durationMs: number | null;
  errorMessage: string | null;
  errorStack: string | null;
}

interface BatchRun {
  id: string;
  browser: string;
  status: string;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  skippedTests: number;
  durationMs: number | null;
  startedAt: string | null;
  completedAt: string | null;
  errorMessage: string | null;
  testResults: TestResult[];
  suite: { name: string };
  project: { name: string; projectCode: string };
}

interface BatchData {
  batchId: string;
  status: string;
  runs: BatchRun[];
}

const statusColor = (s: string) =>
  s === "PASSED" ? "success" : s === "FAILED" ? "destructive" : s === "RUNNING" ? "default" : "secondary";

export function BatchRunDetailPage() {
  const { batchId } = useParams<{ batchId: string }>();
  const [batch, setBatch] = useState<BatchData | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedTest, setExpandedTest] = useState<string | null>(null);

  useEffect(() => {
    loadBatch();
    const interval = setInterval(() => {
      loadBatch();
    }, 2000);
    return () => clearInterval(interval);
  }, [batchId]);

  useEffect(() => {
    if (batch && ["PASSED", "FAILED"].includes(batch.status)) {
      // stop polling handled by conditional in interval
    }
  }, [batch]);

  async function loadBatch() {
    try {
      const res = await api.get<{ data: BatchData }>(`/test-runs/batch/${batchId}`);
      setBatch(res.data);
    } catch (err) {
      console.error("Failed to load batch:", err);
    } finally {
      setLoading(false);
    }
  }

  if (loading || !batch) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const allTests = new Map<string, Map<string, TestResult>>();
  for (const run of batch.runs) {
    for (const result of run.testResults) {
      if (!allTests.has(result.title)) allTests.set(result.title, new Map());
      allTests.get(result.title)!.set(run.browser, result);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/automation">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-1 h-4 w-4" />
            Automation
          </Button>
        </Link>
        <div className="h-6 w-px bg-border" />
        <div>
          <h1 className="text-xl font-bold">
            Cross-Browser Run — {batch.runs[0]?.suite?.name || "Unknown Suite"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {batch.runs[0]?.project?.projectCode} — Batch {batchId?.slice(0, 8)}
          </p>
        </div>
        <Badge variant={statusColor(batch.status)} className="ml-auto text-sm">
          {batch.status}
        </Badge>
      </div>

      {/* Per-browser summary cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {batch.runs.map((run) => (
          <Card key={run.id} className="relative overflow-hidden">
            <div
              className={`absolute left-0 top-0 h-1 w-full ${
                run.status === "PASSED"
                  ? "bg-green-500"
                  : run.status === "FAILED"
                    ? "bg-red-500"
                    : run.status === "RUNNING"
                      ? "bg-blue-500 animate-pulse"
                      : "bg-muted"
              }`}
            />
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base capitalize">{run.browser}</CardTitle>
                <Badge variant={statusColor(run.status)} className="text-xs">
                  {run.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-2 text-center text-sm">
                <div>
                  <div className="text-lg font-bold text-green-500">{run.passedTests}</div>
                  <div className="text-xs text-muted-foreground">Passed</div>
                </div>
                <div>
                  <div className="text-lg font-bold text-red-500">{run.failedTests}</div>
                  <div className="text-xs text-muted-foreground">Failed</div>
                </div>
                <div>
                  <div className="text-lg font-bold text-muted-foreground">{run.totalTests}</div>
                  <div className="text-xs text-muted-foreground">Total</div>
                </div>
              </div>
              {run.durationMs != null && (
                <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                  <Timer className="h-3 w-3" />
                  {(run.durationMs / 1000).toFixed(1)}s
                </div>
              )}
              {run.errorMessage && (
                <p className="mt-2 text-xs text-destructive">{run.errorMessage}</p>
              )}
              <Link to={`/test-runs/${run.id}`} className="mt-2 block text-xs text-primary hover:underline">
                View full details
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Comparison table */}
      {allTests.size > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Test Comparison</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="pb-2 pr-4 text-left font-medium">Test Name</th>
                    {batch.runs.map((run) => (
                      <th key={run.id} className="pb-2 px-3 text-center font-medium capitalize">
                        {run.browser}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Array.from(allTests.entries()).map(([testTitle, browserResults]) => (
                    <tr
                      key={testTitle}
                      className="border-b border-border/50 cursor-pointer hover:bg-muted/50"
                      onClick={() => setExpandedTest(expandedTest === testTitle ? null : testTitle)}
                    >
                      <td className="py-2 pr-4">{testTitle}</td>
                      {batch.runs.map((run) => {
                        const result = browserResults.get(run.browser);
                        return (
                          <td key={run.id} className="px-3 py-2 text-center">
                            {result ? (
                              <span className="inline-flex items-center gap-1">
                                {result.status === "PASSED" ? (
                                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                                ) : result.status === "FAILED" ? (
                                  <XCircle className="h-4 w-4 text-red-500" />
                                ) : (
                                  <Clock className="h-4 w-4 text-muted-foreground" />
                                )}
                                {result.durationMs != null && (
                                  <span className="text-xs text-muted-foreground">
                                    {result.durationMs}ms
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
