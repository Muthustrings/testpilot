import { useEffect, useState } from "react";
import {
  FolderKanban,
  TestTubes,
  FileCheck,
  Play,
  CheckCircle2,
  XCircle,
  SkipForward,
  Timer,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/api";
import { formatDuration, formatDate } from "@/lib/utils";

interface DashboardOverview {
  totalProjects: number;
  totalSuites: number;
  totalTestCases: number;
  totalExecutions: number;
  passedTests: number;
  failedTests: number;
  skippedTests: number;
  avgDurationMs: number;
  browserDistribution: Record<string, number>;
  recentRuns: Array<{
    id: string;
    suiteName: string;
    browser: string;
    status: string;
    totalTests: number;
    passedTests: number;
    failedTests: number;
    durationMs: number | null;
    createdAt: string;
  }>;
}

function StatCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: number | string;
  color: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 p-5">
        <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${color}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-2xl font-bold">{value}</p>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get<{ success: boolean; data: DashboardOverview }>("/dashboard/overview")
      .then((res) => setData(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2">
        <XCircle className="h-8 w-8 text-destructive" />
        <p className="text-sm text-muted-foreground">{error}</p>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Overview of your testing activity</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={FolderKanban} label="Projects" value={data.totalProjects} color="bg-primary/15 text-primary" />
        <StatCard icon={TestTubes} label="Test Suites" value={data.totalSuites} color="bg-chart-5/15 text-chart-5" />
        <StatCard icon={FileCheck} label="Test Cases" value={data.totalTestCases} color="bg-chart-2/15 text-chart-2" />
        <StatCard icon={Play} label="Executions" value={data.totalExecutions} color="bg-chart-3/15 text-chart-3" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={CheckCircle2} label="Passed" value={data.passedTests} color="bg-green-500/15 text-green-400" />
        <StatCard icon={XCircle} label="Failed" value={data.failedTests} color="bg-red-500/15 text-red-400" />
        <StatCard
          icon={SkipForward}
          label="Skipped"
          value={data.skippedTests}
          color="bg-gray-500/15 text-gray-400"
        />
        <StatCard
          icon={Timer}
          label="Avg Duration"
          value={formatDuration(data.avgDurationMs)}
          color="bg-yellow-500/15 text-yellow-400"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Executions</CardTitle>
          </CardHeader>
          <CardContent>
            {data.recentRuns.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No executions yet. Create a test suite and run your first test.
              </p>
            ) : (
              <div className="space-y-3">
                {data.recentRuns.map((run) => (
                  <div key={run.id} className="flex items-center justify-between rounded-md border border-border p-3">
                    <div className="flex items-center gap-3">
                      <Badge
                        variant={
                          run.status === "PASSED" ? "success" : run.status === "FAILED" ? "destructive" : "secondary"
                        }
                      >
                        {run.status}
                      </Badge>
                      <div>
                        <p className="text-sm font-medium">{run.suiteName}</p>
                        <p className="text-xs text-muted-foreground">
                          {run.browser} &middot; {formatDate(run.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right text-xs text-muted-foreground">
                      <p>
                        {run.passedTests}/{run.totalTests} passed
                      </p>
                      <p>{formatDuration(run.durationMs)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Browser Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {Object.keys(data.browserDistribution).length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No browser data yet</p>
            ) : (
              <div className="space-y-4">
                {Object.entries(data.browserDistribution).map(([browser, count]) => {
                  const total = Object.values(data.browserDistribution).reduce((a: number, b: number) => a + b, 0);
                  const pct = total > 0 ? ((count as number) / total) * 100 : 0;
                  return (
                    <div key={browser} className="space-y-1.5">
                      <div className="flex justify-between text-sm">
                        <span>{browser}</span>
                        <span className="text-muted-foreground">
                          {count} runs ({pct.toFixed(0)}%)
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
