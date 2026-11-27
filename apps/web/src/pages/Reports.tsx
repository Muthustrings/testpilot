import { useState, useEffect } from "react";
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
  AreaChart,
  Area,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/api";
import { formatDuration } from "@/lib/utils";
import {
  Loader2,
  Download,
  TrendingUp,
  Target,
  Clock,
  Activity,
  CheckCircle2,
  XCircle,
} from "lucide-react";

interface ReportSummary {
  period: { days: number; since: string };
  totalRuns: number;
  passedRuns: number;
  failedRuns: number;
  cancelledRuns: number;
  passRate: number;
  avgDurationMs: number;
  totalTests: number;
  testPassRate: number;
}

interface TrendDay {
  date: string;
  passed: number;
  failed: number;
  total: number;
  passRate: number;
  avgDuration: number;
}

interface SuiteStat {
  id: string;
  name: string;
  projectName: string;
  projectCode: string;
  totalRuns: number;
  passedRuns: number;
  failedRuns: number;
  passRate: number;
  totalTests: number;
  passedTests: number;
  avgDurationMs: number;
}

const PERIODS = [
  { label: "7 days", value: 7 },
  { label: "30 days", value: 30 },
  { label: "90 days", value: 90 },
];

export function ReportsPage() {
  const [days, setDays] = useState(30);
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [trends, setTrends] = useState<TrendDay[]>([]);
  const [suites, setSuites] = useState<SuiteStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    loadData();
  }, [days]);

  async function loadData() {
    setLoading(true);
    try {
      const [summaryRes, trendsRes, suitesRes] = await Promise.all([
        api.get<{ data: ReportSummary }>(`/reports/summary?days=${days}`),
        api.get<{ data: TrendDay[] }>(`/reports/trends?days=${days}`),
        api.get<{ data: SuiteStat[] }>(`/reports/suites?days=${days}`),
      ]);
      setSummary(summaryRes.data);
      setTrends(trendsRes.data);
      setSuites(suitesRes.data);
    } catch (err) {
      console.error("Failed to load reports:", err);
    } finally {
      setLoading(false);
    }
  }

  async function handleExport() {
    setExporting(true);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`/api/reports/export/csv?days=${days}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `testpilot-report-${days}d.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export failed:", err);
    } finally {
      setExporting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!summary) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Reports</h1>
          <p className="text-sm text-muted-foreground">
            Testing analytics and insights
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex rounded-lg border border-border">
            {PERIODS.map((p) => (
              <button
                key={p.value}
                onClick={() => setDays(p.value)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors first:rounded-l-lg last:rounded-r-lg ${
                  days === p.value
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={handleExport} disabled={exporting}>
            {exporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
            Export CSV
          </Button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold">{summary.totalRuns}</p>
              <p className="text-xs text-muted-foreground">Total Runs</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-500/15 text-green-400">
              <Target className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold">{summary.passRate}%</p>
              <p className="text-xs text-muted-foreground">Run Pass Rate</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-400">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold">{summary.testPassRate}%</p>
              <p className="text-xs text-muted-foreground">Test Pass Rate</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-yellow-500/15 text-yellow-400">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold">{formatDuration(summary.avgDurationMs)}</p>
              <p className="text-xs text-muted-foreground">Avg Duration</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Trend charts */}
      {trends.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Pass / Fail Trend</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={trends}>
                  <defs>
                    <linearGradient id="gPassed" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gFailed" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v: string) => v.slice(5)} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--foreground))" }} />
                  <Area type="monotone" dataKey="passed" stroke="#22c55e" fill="url(#gPassed)" strokeWidth={2} name="Passed" />
                  <Area type="monotone" dataKey="failed" stroke="#ef4444" fill="url(#gFailed)" strokeWidth={2} name="Failed" />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Avg Duration Trend</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={trends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v: string) => v.slice(5)} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}s`} />
                  <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--foreground))" }} formatter={(v: number) => [`${(v / 1000).toFixed(1)}s`, "Avg Duration"]} />
                  <Line type="monotone" dataKey="avgDuration" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Suite breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Suite Performance</CardTitle>
        </CardHeader>
        <CardContent>
          {suites.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No suite data for this period</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left">
                    <th className="pb-3 pr-4 font-medium">Suite</th>
                    <th className="pb-3 px-3 font-medium">Project</th>
                    <th className="pb-3 px-3 text-center font-medium">Runs</th>
                    <th className="pb-3 px-3 text-center font-medium">Pass Rate</th>
                    <th className="pb-3 px-3 text-center font-medium">Tests</th>
                    <th className="pb-3 px-3 text-center font-medium">Avg Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {suites
                    .filter((s) => s.totalRuns > 0)
                    .sort((a, b) => b.totalRuns - a.totalRuns)
                    .map((suite) => (
                      <tr key={suite.id} className="border-b border-border/50">
                        <td className="py-3 pr-4 font-medium">{suite.name}</td>
                        <td className="px-3 py-3">
                          <Badge variant="outline" className="text-xs">{suite.projectCode}</Badge>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span className="text-green-500">{suite.passedRuns}</span>
                          {" / "}
                          <span className="text-red-500">{suite.failedRuns}</span>
                          <span className="text-muted-foreground"> ({suite.totalRuns})</span>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <div className="h-2 w-16 overflow-hidden rounded-full bg-muted">
                              <div
                                className={`h-full rounded-full ${suite.passRate >= 80 ? "bg-green-500" : suite.passRate >= 50 ? "bg-yellow-500" : "bg-red-500"}`}
                                style={{ width: `${suite.passRate}%` }}
                              />
                            </div>
                            <span className="text-xs">{suite.passRate}%</span>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center text-muted-foreground">
                          {suite.passedTests}/{suite.totalTests}
                        </td>
                        <td className="px-3 py-3 text-center text-muted-foreground">
                          {formatDuration(suite.avgDurationMs)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Run status breakdown */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="border-green-500/30">
          <CardContent className="flex items-center gap-3 p-4">
            <CheckCircle2 className="h-5 w-5 text-green-500" />
            <div>
              <p className="text-lg font-bold">{summary.passedRuns}</p>
              <p className="text-xs text-muted-foreground">Passed Runs</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-red-500/30">
          <CardContent className="flex items-center gap-3 p-4">
            <XCircle className="h-5 w-5 text-red-500" />
            <div>
              <p className="text-lg font-bold">{summary.failedRuns}</p>
              <p className="text-xs text-muted-foreground">Failed Runs</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-muted">
          <CardContent className="flex items-center gap-3 p-4">
            <Activity className="h-5 w-5 text-muted-foreground" />
            <div>
              <p className="text-lg font-bold">{summary.totalTests}</p>
              <p className="text-xs text-muted-foreground">Total Test Cases Executed</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
