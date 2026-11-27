import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Loader2,
  Image as ImageIcon,
  CheckCircle2,
  XCircle,
  Eye,
  Star,
  GitCompare,
  ArrowLeftRight,
} from "lucide-react";

interface Screenshot {
  id: string;
  filename: string;
  url: string | null;
  browser: string | null;
  width: number | null;
  height: number | null;
  fileSize: number | null;
  isBaseline: boolean;
  createdAt: string;
  project: { name: string; projectCode: string };
  testResult: { title: string; status: string } | null;
}

interface Comparison {
  id: string;
  diffPercentage: number | null;
  threshold: number;
  status: string;
  reviewedAt: string | null;
  createdAt: string;
  baseline: {
    id: string;
    filename: string;
    url: string | null;
    browser: string | null;
    width: number | null;
    height: number | null;
    project: { name: string; projectCode: string };
  };
  current: {
    id: string;
    filename: string;
    url: string | null;
    browser: string | null;
    width: number | null;
    height: number | null;
  };
}

type Tab = "screenshots" | "comparisons";

export function VisualTestingPage() {
  const [tab, setTab] = useState<Tab>("screenshots");
  const [screenshots, setScreenshots] = useState<Screenshot[]>([]);
  const [comparisons, setComparisons] = useState<Comparison[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedScreenshot, setSelectedScreenshot] = useState<string | null>(null);
  const [compareFrom, setCompareFrom] = useState<string | null>(null);
  const [comparing, setComparing] = useState(false);

  useEffect(() => {
    if (tab === "screenshots") loadScreenshots();
    else loadComparisons();
  }, [tab]);

  async function loadScreenshots() {
    setLoading(true);
    try {
      const res = await api.get<{ data: Screenshot[] }>("/visual/screenshots");
      setScreenshots(res.data);
    } catch (err) {
      console.error("Failed to load screenshots:", err);
    } finally {
      setLoading(false);
    }
  }

  async function loadComparisons() {
    setLoading(true);
    try {
      const res = await api.get<{ data: Comparison[] }>("/visual/comparisons");
      setComparisons(res.data);
    } catch (err) {
      console.error("Failed to load comparisons:", err);
    } finally {
      setLoading(false);
    }
  }

  async function handleSetBaseline(id: string) {
    try {
      await api.post(`/visual/screenshots/${id}/baseline`);
      await loadScreenshots();
    } catch (err) {
      console.error("Failed to set baseline:", err);
    }
  }

  async function handleCompare(currentId: string) {
    if (!compareFrom) return;
    setComparing(true);
    try {
      await api.post("/visual/compare", { baselineId: compareFrom, currentId });
      setCompareFrom(null);
      setTab("comparisons");
      await loadComparisons();
    } catch (err) {
      console.error("Failed to compare:", err);
    } finally {
      setComparing(false);
    }
  }

  async function handleReview(id: string, status: "approved" | "rejected") {
    try {
      await api.post(`/visual/comparisons/${id}/review`, { status });
      await loadComparisons();
    } catch (err) {
      console.error("Failed to review:", err);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Visual Testing</h1>
          <p className="text-sm text-muted-foreground">
            Screenshot comparison and visual regression detection
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 rounded-lg border border-border p-1 w-fit">
        <button
          onClick={() => setTab("screenshots")}
          className={`flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors ${
            tab === "screenshots" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <ImageIcon className="h-4 w-4" />
          Screenshots
          {screenshots.length > 0 && (
            <Badge variant="secondary" className="text-xs">{screenshots.length}</Badge>
          )}
        </button>
        <button
          onClick={() => setTab("comparisons")}
          className={`flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors ${
            tab === "comparisons" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <GitCompare className="h-4 w-4" />
          Comparisons
          {comparisons.filter((c) => c.status === "pending").length > 0 && (
            <Badge variant="destructive" className="text-xs">
              {comparisons.filter((c) => c.status === "pending").length}
            </Badge>
          )}
        </button>
      </div>

      {compareFrom && (
        <div className="rounded-md border border-primary/50 bg-primary/5 p-3 text-sm">
          <ArrowLeftRight className="mr-2 inline h-4 w-4" />
          Select another screenshot to compare against the baseline.
          <Button variant="ghost" size="sm" className="ml-2" onClick={() => setCompareFrom(null)}>
            Cancel
          </Button>
        </div>
      )}

      {loading ? (
        <div className="flex h-32 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : tab === "screenshots" ? (
        <ScreenshotGrid
          screenshots={screenshots}
          selectedScreenshot={selectedScreenshot}
          onSelect={setSelectedScreenshot}
          onSetBaseline={handleSetBaseline}
          compareFrom={compareFrom}
          onStartCompare={setCompareFrom}
          onCompare={handleCompare}
          comparing={comparing}
        />
      ) : (
        <ComparisonList
          comparisons={comparisons}
          onReview={handleReview}
        />
      )}
    </div>
  );
}

function ScreenshotGrid({
  screenshots,
  selectedScreenshot,
  onSelect,
  onSetBaseline,
  compareFrom,
  onStartCompare,
  onCompare,
  comparing,
}: {
  screenshots: Screenshot[];
  selectedScreenshot: string | null;
  onSelect: (id: string | null) => void;
  onSetBaseline: (id: string) => void;
  compareFrom: string | null;
  onStartCompare: (id: string) => void;
  onCompare: (currentId: string) => void;
  comparing: boolean;
}) {
  if (screenshots.length === 0) {
    return (
      <Card className="py-12 text-center">
        <CardContent>
          <ImageIcon className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50" />
          <h3 className="text-lg font-medium text-muted-foreground">No screenshots yet</h3>
          <p className="mt-1 text-sm text-muted-foreground/70">
            Run tests to automatically capture screenshots
          </p>
        </CardContent>
      </Card>
    );
  }

  const baselines = screenshots.filter((s) => s.isBaseline);
  const others = screenshots.filter((s) => !s.isBaseline);

  return (
    <div className="space-y-6">
      {baselines.length > 0 && (
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-medium">
            <Star className="h-4 w-4 text-yellow-500" />
            Baselines ({baselines.length})
          </h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {baselines.map((s) => (
              <ScreenshotCard
                key={s.id}
                screenshot={s}
                isSelected={selectedScreenshot === s.id}
                onSelect={onSelect}
                onSetBaseline={onSetBaseline}
                compareFrom={compareFrom}
                onStartCompare={onStartCompare}
                onCompare={onCompare}
                comparing={comparing}
              />
            ))}
          </div>
        </div>
      )}

      <div>
        <h3 className="mb-3 text-sm font-medium">
          All Screenshots ({others.length})
        </h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {others.map((s) => (
            <ScreenshotCard
              key={s.id}
              screenshot={s}
              isSelected={selectedScreenshot === s.id}
              onSelect={onSelect}
              onSetBaseline={onSetBaseline}
              compareFrom={compareFrom}
              onStartCompare={onStartCompare}
              onCompare={onCompare}
              comparing={comparing}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function ScreenshotCard({
  screenshot: s,
  isSelected,
  onSelect,
  onSetBaseline,
  compareFrom,
  onStartCompare,
  onCompare,
  comparing,
}: {
  screenshot: Screenshot;
  isSelected: boolean;
  onSelect: (id: string | null) => void;
  onSetBaseline: (id: string) => void;
  compareFrom: string | null;
  onStartCompare: (id: string) => void;
  onCompare: (currentId: string) => void;
  comparing: boolean;
}) {
  const token = localStorage.getItem("tpc_token");
  const imgSrc = `/api/visual/screenshots/${s.id}/image?token=${token}`;

  return (
    <Card
      className={`overflow-hidden transition-all ${isSelected ? "ring-2 ring-primary" : ""} ${s.isBaseline ? "border-yellow-500/50" : ""}`}
    >
      <div
        className="relative aspect-video cursor-pointer bg-muted"
        onClick={() => onSelect(isSelected ? null : s.id)}
      >
        <img
          src={imgSrc}
          alt={s.filename}
          className="h-full w-full object-cover object-top"
          loading="lazy"
        />
        {s.isBaseline && (
          <Badge className="absolute left-2 top-2 bg-yellow-500 text-xs text-black">
            Baseline
          </Badge>
        )}
      </div>
      <CardContent className="p-3">
        <p className="truncate text-xs font-medium" title={s.filename}>
          {s.url || s.filename}
        </p>
        <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
          {s.browser && <span className="capitalize">{s.browser}</span>}
          {s.width && s.height && <span>{s.width}x{s.height}</span>}
          <span className="ml-auto">{new Date(s.createdAt).toLocaleDateString()}</span>
        </div>
        {isSelected && (
          <div className="mt-2 flex gap-1">
            {!s.isBaseline && (
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => onSetBaseline(s.id)}>
                <Star className="mr-1 h-3 w-3" />
                Set Baseline
              </Button>
            )}
            {compareFrom && compareFrom !== s.id ? (
              <Button size="sm" className="h-7 text-xs" onClick={() => onCompare(s.id)} disabled={comparing}>
                {comparing ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <GitCompare className="mr-1 h-3 w-3" />}
                Compare
              </Button>
            ) : !compareFrom ? (
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => onStartCompare(s.id)}>
                <ArrowLeftRight className="mr-1 h-3 w-3" />
                Compare...
              </Button>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ComparisonList({
  comparisons,
  onReview,
}: {
  comparisons: Comparison[];
  onReview: (id: string, status: "approved" | "rejected") => void;
}) {
  if (comparisons.length === 0) {
    return (
      <Card className="py-12 text-center">
        <CardContent>
          <GitCompare className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50" />
          <h3 className="text-lg font-medium text-muted-foreground">No comparisons yet</h3>
          <p className="mt-1 text-sm text-muted-foreground/70">
            Set a baseline screenshot and compare new captures against it
          </p>
        </CardContent>
      </Card>
    );
  }

  const token = localStorage.getItem("tpc_token");

  return (
    <div className="space-y-4">
      {comparisons.map((c) => (
        <Card key={c.id} className={c.status === "pending" ? "border-yellow-500/50" : ""}>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">
                  {c.baseline.url || c.baseline.filename}
                </CardTitle>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {c.baseline.project.projectCode} · {c.baseline.browser} · {new Date(c.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {c.diffPercentage != null && (
                  <Badge variant={c.diffPercentage > 0 ? "destructive" : "success"} className="text-sm">
                    {c.diffPercentage.toFixed(2)}% diff
                  </Badge>
                )}
                <Badge
                  variant={
                    c.status === "passed" || c.status === "approved"
                      ? "success"
                      : c.status === "rejected"
                        ? "destructive"
                        : "default"
                  }
                >
                  {c.status}
                </Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">Baseline</p>
                <div className="aspect-video overflow-hidden rounded-md border border-border bg-muted">
                  <img
                    src={`/api/visual/screenshots/${c.baseline.id}/image?token=${token}`}
                    alt="Baseline"
                    className="h-full w-full object-cover object-top"
                    loading="lazy"
                  />
                </div>
              </div>
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">Current</p>
                <div className="aspect-video overflow-hidden rounded-md border border-border bg-muted">
                  <img
                    src={`/api/visual/screenshots/${c.current.id}/image?token=${token}`}
                    alt="Current"
                    className="h-full w-full object-cover object-top"
                    loading="lazy"
                  />
                </div>
              </div>
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">Diff</p>
                <div className="aspect-video overflow-hidden rounded-md border border-border bg-muted">
                  <img
                    src={`/api/visual/comparisons/${c.id}/diff?token=${token}`}
                    alt="Diff"
                    className="h-full w-full object-cover object-top"
                    loading="lazy"
                  />
                </div>
              </div>
            </div>
            {c.status === "pending" && (
              <div className="mt-3 flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Review this change:</span>
                <Button size="sm" variant="outline" className="border-green-500/50 text-green-500 hover:bg-green-500/10" onClick={() => onReview(c.id, "approved")}>
                  <CheckCircle2 className="mr-1 h-4 w-4" />
                  Approve
                </Button>
                <Button size="sm" variant="outline" className="border-red-500/50 text-red-500 hover:bg-red-500/10" onClick={() => onReview(c.id, "rejected")}>
                  <XCircle className="mr-1 h-4 w-4" />
                  Reject
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
