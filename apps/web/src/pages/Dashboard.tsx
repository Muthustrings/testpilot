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
  TrendingUp,
  TrendingDown,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from "recharts";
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

interface TrendDay {
  date: string;
  passed: number;
  failed: number;
  total: number;
  passRate: number;
  avgDuration: number;
}

const CHART_COLORS = ["#22c55e", "#ef4444", "#f59e0b", "#6366f1"];

export function DashboardPage() {
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [trends, setTrends] = useState<TrendDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      api.get<{ success: boolean; data: DashboardOverview }>("/dashboard/overview"),
      api.get<{ success: boolean; data: TrendDay[] }>("/reports/trends?days=30").catch(() => ({ data: [] })),
    ])
      .then(([overview, trendsRes]) => {
        setData(overview.data);
        setTrends(trendsRes.data);
      })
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

      {trends.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Execution Trends (30 days)</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={trends} barGap={0}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v: string) => v.slice(5)} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--foreground))" }} />
                  <Bar dataKey="passed" fill="#22c55e" radius={[2, 2, 0, 0]} name="Passed" />
                  <Bar dataKey="failed" fill="#ef4444" radius={[2, 2, 0, 0]} name="Failed" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Pass Rate Trend</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={trends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v: string) => v.slice(5)} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v: number) => `${v}%`} />
                  <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--foreground))" }} formatter={(v: number) => [`${v}%`, "Pass Rate"]} />
                  <Line type="monotone" dataKey="passRate" stroke="#6366f1" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}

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
              <div className="flex items-center gap-6">
                <ResponsiveContainer width={140} height={140}>
                  <PieChart>
                    <Pie
                      data={Object.entries(data.browserDistribution).map(([name, value]) => ({ name, value }))}
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={65}
                      dataKey="value"
                      strokeWidth={0}
                    >
                      {Object.keys(data.browserDistribution).map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex-1 space-y-3">
                  {Object.entries(data.browserDistribution).map(([browser, count], i) => {
                    const total = Object.values(data.browserDistribution).reduce((a: number, b: number) => a + b, 0);
                    const pct = total > 0 ? ((count as number) / total) * 100 : 0;
                    return (
                      <div key={browser} className="flex items-center gap-2 text-sm">
                        <div className="h-3 w-3 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                        <span className="capitalize">{browser}</span>
                        <span className="ml-auto text-muted-foreground">{count} ({pct.toFixed(0)}%)</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
