import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  Play,
  Square,
  SkipForward,
} from "lucide-react";

interface TestRunSummary {
  id: string;
  status: string;
  browser: string;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  skippedTests: number;
  durationMs: number | null;
  createdAt: string;
  suite: { name: string };
  project: { name: string; projectCode: string };
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const STATUS_ICONS: Record<string, React.ReactNode> = {
  PASSED: <CheckCircle2 className="h-4 w-4 text-green-500" />,
  FAILED: <XCircle className="h-4 w-4 text-red-500" />,
  SKIPPED: <SkipForward className="h-4 w-4 text-yellow-500" />,
  RUNNING: <Loader2 className="h-4 w-4 animate-spin text-blue-500" />,
  PENDING: <Clock className="h-4 w-4 text-muted-foreground" />,
  QUEUED: <Clock className="h-4 w-4 text-muted-foreground" />,
  CANCELLED: <Square className="h-4 w-4 text-muted-foreground" />,
};

export function AutomationPage() {
  const [runs, setRuns] = useState<TestRunSummary[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    loadRuns();
  }, [page, statusFilter]);

  async function loadRuns() {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (statusFilter) params.set("status", statusFilter);

      const res = await api.get<{ data: TestRunSummary[]; pagination: Pagination }>(
        `/test-runs?${params}`,
      );
      setRuns(res.data);
      setPagination(res.pagination);
    } catch (err) {
      console.error("Failed to load runs:", err);
    } finally {
      setLoading(false);
    }
  }

  const statuses = ["", "PENDING", "RUNNING", "PASSED", "FAILED", "CANCELLED"];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Automation</h1>
        <p className="text-sm text-muted-foreground">
          Test execution history across all projects
        </p>
      </div>

      <div className="flex gap-2">
        {statuses.map((s) => (
          <button
            key={s}
            onClick={() => {
              setStatusFilter(s);
              setPage(1);
            }}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              statusFilter === s
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            {s || "All"}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex h-32 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : runs.length === 0 ? (
        <Card className="py-12 text-center">
          <CardContent>
            <Play className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50" />
            <h3 className="text-lg font-medium text-muted-foreground">
              No test runs yet
            </h3>
            <p className="mt-1 text-sm text-muted-foreground/70">
              Create a test suite and run it to see results here
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {runs.map((run) => (
            <Link key={run.id} to={`/test-runs/${run.id}`}>
              <Card className="transition-colors hover:bg-muted/30">
                <CardContent className="flex items-center gap-4 p-4">
                  {STATUS_ICONS[run.status]}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{run.suite.name}</span>
                      <Badge variant="outline" className="text-xs">
                        {run.project.projectCode}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {run.browser} · {new Date(run.createdAt).toLocaleString()}
                    </p>
                  </div>
                  {run.totalTests > 0 && (
                    <div className="flex gap-3 text-xs">
                      <span className="text-green-500">
                        {run.passedTests} passed
                      </span>
                      {run.failedTests > 0 && (
                        <span className="text-red-500">
                          {run.failedTests} failed
                        </span>
                      )}
                      {run.skippedTests > 0 && (
                        <span className="text-yellow-500">
                          {run.skippedTests} skipped
                        </span>
                      )}
                    </div>
                  )}
                  {run.durationMs && (
                    <span className="text-xs text-muted-foreground">
                      {(run.durationMs / 1000).toFixed(1)}s
                    </span>
                  )}
                  <Badge
                    variant={
                      run.status === "PASSED"
                        ? "success"
                        : run.status === "FAILED"
                          ? "destructive"
                          : "default"
                    }
                    className="text-xs"
                  >
                    {run.status}
                  </Badge>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setPage(page - 1)}
            disabled={page <= 1}
            className="rounded-md px-3 py-1 text-sm transition-colors hover:bg-muted disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {pagination.totalPages}
          </span>
          <button
            onClick={() => setPage(page + 1)}
            disabled={page >= pagination.totalPages}
            className="rounded-md px-3 py-1 text-sm transition-colors hover:bg-muted disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
