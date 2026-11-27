import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  Play,
  Square,
  SkipForward,
  Search,
  Filter,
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
  batchId: string | null;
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

export function TestHistoryPage() {
  const [runs, setRuns] = useState<TestRunSummary[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [browserFilter, setBrowserFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    loadRuns();
  }, [page, statusFilter, browserFilter]);

  async function loadRuns() {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "25" });
      if (statusFilter) params.set("status", statusFilter);
      if (browserFilter) params.set("browser", browserFilter);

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

  const filteredRuns = searchQuery
    ? runs.filter(
        (r) =>
          r.suite.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          r.project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          r.project.projectCode.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : runs;

  const statuses = ["", "PASSED", "FAILED", "RUNNING", "PENDING", "CANCELLED"];
  const browsers = ["", "chromium", "firefox", "webkit"];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Test History</h1>
        <p className="text-sm text-muted-foreground">
          Complete test execution history with filtering
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by suite or project..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex items-center gap-1">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <span className="text-xs text-muted-foreground mr-1">Status:</span>
          {statuses.map((s) => (
            <button
              key={s}
              onClick={() => { setStatusFilter(s); setPage(1); }}
              className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                statusFilter === s
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {s || "All"}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <span className="text-xs text-muted-foreground mr-1">Browser:</span>
          {browsers.map((b) => (
            <button
              key={b}
              onClick={() => { setBrowserFilter(b); setPage(1); }}
              className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                browserFilter === b
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {b || "All"}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="flex h-32 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : filteredRuns.length === 0 ? (
        <Card className="py-12 text-center">
          <CardContent>
            <Play className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50" />
            <h3 className="text-lg font-medium text-muted-foreground">No test runs found</h3>
            <p className="mt-1 text-sm text-muted-foreground/70">
              {searchQuery || statusFilter || browserFilter
                ? "Try adjusting your filters"
                : "Create a test suite and run it to see results here"}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="pb-3 pr-3 font-medium">Status</th>
                <th className="pb-3 px-3 font-medium">Suite</th>
                <th className="pb-3 px-3 font-medium">Project</th>
                <th className="pb-3 px-3 font-medium">Browser</th>
                <th className="pb-3 px-3 text-center font-medium">Results</th>
                <th className="pb-3 px-3 text-right font-medium">Duration</th>
                <th className="pb-3 pl-3 text-right font-medium">Date</th>
              </tr>
            </thead>
            <tbody>
              {filteredRuns.map((run) => (
                <tr key={run.id} className="border-b border-border/50 hover:bg-muted/30">
                  <td className="py-3 pr-3">
                    <Link to={run.batchId ? `/test-runs/batch/${run.batchId}` : `/test-runs/${run.id}`} className="flex items-center gap-2">
                      {STATUS_ICONS[run.status]}
                      <Badge
                        variant={
                          run.status === "PASSED" ? "success" : run.status === "FAILED" ? "destructive" : "secondary"
                        }
                        className="text-xs"
                      >
                        {run.status}
                      </Badge>
                    </Link>
                  </td>
                  <td className="px-3 py-3">
                    <Link to={`/test-runs/${run.id}`} className="font-medium hover:text-primary">
                      {run.suite.name}
                    </Link>
                  </td>
                  <td className="px-3 py-3">
                    <Badge variant="outline" className="text-xs">{run.project.projectCode}</Badge>
                  </td>
                  <td className="px-3 py-3 capitalize text-muted-foreground">{run.browser}</td>
                  <td className="px-3 py-3 text-center">
                    {run.totalTests > 0 ? (
                      <span>
                        <span className="text-green-500">{run.passedTests}</span>
                        {run.failedTests > 0 && <span className="text-red-500"> / {run.failedTests}</span>}
                        <span className="text-muted-foreground"> of {run.totalTests}</span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right text-muted-foreground">
                    {run.durationMs ? `${(run.durationMs / 1000).toFixed(1)}s` : "—"}
                  </td>
                  <td className="py-3 pl-3 text-right text-muted-foreground">
                    {new Date(run.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            Showing {(page - 1) * 25 + 1}–{Math.min(page * 25, pagination.total)} of {pagination.total}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(page - 1)} disabled={page <= 1}>
              Previous
            </Button>
            <span className="text-sm text-muted-foreground">
              Page {page} of {pagination.totalPages}
            </span>
            <Button variant="outline" size="sm" onClick={() => setPage(page + 1)} disabled={page >= pagination.totalPages}>
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
