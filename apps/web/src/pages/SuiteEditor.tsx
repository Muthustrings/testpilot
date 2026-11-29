import { useState, useEffect, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import Editor from "@monaco-editor/react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  Save,
  Play,
  Loader2,
  CheckCircle2,
  FileCode2,
  Globe,
  ChevronDown,
  MousePointer,
  Code2,
  Eye,
  Video,
  Monitor,
} from "lucide-react";
import { NoCodeBuilder, type TestStep } from "@/components/NoCodeBuilder";
import { BrowserRecorder } from "@/components/BrowserRecorder";

const DEFAULT_TEST_TEMPLATE = `// TestPilot Cloud — Playwright Test
// Use page, context, and expect in your tests.
// Each test() block runs independently.

test('Homepage loads successfully', async ({ page }) => {
  await page.goto('https://example.com');
  const title = await page.title();
  expect(title).toContain('Example');
});

test('Page has heading', async ({ page }) => {
  await page.goto('https://example.com');
  const heading = await page.locator('h1').textContent();
  expect(heading).toContain('Example Domain');
});
`;

interface Suite {
  id: string;
  name: string;
  description: string | null;
  testMode: string;
  fileContent: string | null;
  testSteps: string | null;
  projectId: string;
  createdAt: string;
  updatedAt: string;
  _count: { testCases: number; testRuns: number };
  testRuns: Array<{
    id: string;
    status: string;
    browser: string;
    createdAt: string;
    passedTests: number;
    failedTests: number;
  }>;
}

export function SuiteEditorPage() {
  const { projectId, suiteId } = useParams<{ projectId: string; suiteId: string }>();
  const navigate = useNavigate();
  const [suite, setSuite] = useState<Suite | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [code, setCode] = useState(DEFAULT_TEST_TEMPLATE);
  const [testMode, setTestMode] = useState<"code" | "nocode">("code");
  const [testSteps, setTestSteps] = useState<TestStep[]>([]);
  const [generatedCode, setGeneratedCode] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [showRecorder, setShowRecorder] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [running, setRunning] = useState(false);
  const [headedMode, setHeadedMode] = useState(true);
  const [selectedBrowsers, setSelectedBrowsers] = useState<string[]>(["chromium"]);
  const [showBrowserMenu, setShowBrowserMenu] = useState(false);
  const savedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const BROWSERS = [
    { id: "chromium", label: "Chromium", icon: "🌐" },
    { id: "firefox", label: "Firefox", icon: "🦊" },
    { id: "webkit", label: "WebKit", icon: "🧭" },
  ];

  function toggleBrowser(id: string) {
    setSelectedBrowsers((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((b) => b !== id) : prev) : [...prev, id],
    );
  }

  useEffect(() => {
    loadSuite();
  }, [suiteId]);

  async function loadSuite() {
    setLoading(true);
    try {
      const res = await api.get<{ data: Suite }>(`/suites/${suiteId}`);
      setSuite(res.data);
      setName(res.data.name);
      setDescription(res.data.description || "");
      setCode(res.data.fileContent || DEFAULT_TEST_TEMPLATE);
      if (res.data.testMode === "nocode") {
        setTestMode("nocode");
        try {
          setTestSteps(res.data.testSteps ? JSON.parse(res.data.testSteps) : []);
        } catch { setTestSteps([]); }
      }
    } catch (err) {
      console.error("Failed to load suite:", err);
    } finally {
      setLoading(false);
    }
  }

  async function generatePreview() {
    if (testSteps.length === 0) return;
    try {
      const res = await api.post<{ data: { code: string } }>("/suites/generate-code", {
        steps: testSteps,
        suiteName: name,
      });
      setGeneratedCode(res.data.code);
      setShowPreview(true);
    } catch (err) {
      console.error("Failed to generate code:", err);
    }
  }

  async function handleSave() {
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        name,
        description: description || undefined,
        testMode,
      };
      if (testMode === "nocode") {
        payload.testSteps = testSteps;
        const res = await api.post<{ data: { code: string } }>("/suites/generate-code", {
          steps: testSteps,
          suiteName: name,
        });
        payload.fileContent = res.data.code;
      } else {
        payload.fileContent = code;
      }
      await api.put(`/suites/${suiteId}`, payload);
      setSaved(true);
      if (savedTimer.current) clearTimeout(savedTimer.current);
      savedTimer.current = setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error("Failed to save suite:", err);
    } finally {
      setSaving(false);
    }
  }

  async function handleRun() {
    await handleSave();
    setRunning(true);
    try {
      const runConfig = {
        headless: !headedMode,
        slowMo: headedMode ? 800 : 0,
      };

      if (selectedBrowsers.length === 1) {
        const res = await api.post<{ data: { id: string } }>("/test-runs", {
          suiteId,
          browser: selectedBrowsers[0],
          config: runConfig,
        });
        navigate(`/test-runs/${res.data.id}`);
      } else {
        const res = await api.post<{ data: { batchId: string } }>("/test-runs/batch", {
          suiteId,
          browsers: selectedBrowsers,
          config: runConfig,
        });
        navigate(`/test-runs/batch/${res.data.batchId}`);
      }
    } catch (err) {
      console.error("Failed to start run:", err);
      setRunning(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col gap-4">
      <div className="flex items-center gap-3">
        <Link to={`/projects/${projectId}/suites`}>
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-1 h-4 w-4" />
            Suites
          </Button>
        </Link>
        <div className="h-6 w-px bg-border" />
        <div className="flex items-center gap-2">
          {testMode === "code" ? (
            <FileCode2 className="h-5 w-5 text-primary" />
          ) : (
            <MousePointer className="h-5 w-5 text-primary" />
          )}
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-8 w-64 border-transparent bg-transparent text-lg font-semibold hover:border-border focus:border-border"
          />
        </div>

        {/* Mode toggle */}
        <div className="flex gap-0.5 rounded-lg border border-border bg-muted/30 p-0.5">
          <button
            onClick={() => setTestMode("code")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              testMode === "code" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            Code
          </button>
          <button
            onClick={() => setTestMode("nocode")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              testMode === "nocode" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <MousePointer className="h-3.5 w-3.5" />
            No-Code
          </button>
        </div>

        <div className="ml-auto flex gap-2">
          {testMode === "nocode" && (
            <>
              <Button
                variant={showRecorder ? "destructive" : "outline"}
                onClick={() => setShowRecorder(!showRecorder)}
              >
                <Video className="mr-2 h-4 w-4" />
                {showRecorder ? "Close Recorder" : "Record"}
              </Button>
              <Button variant="outline" onClick={generatePreview} disabled={testSteps.length === 0}>
                <Eye className="mr-2 h-4 w-4" />
                Preview Code
              </Button>
            </>
          )}
          <Button variant="outline" onClick={handleSave} disabled={saving}>
            {saving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : saved ? (
              <CheckCircle2 className="mr-2 h-4 w-4 text-green-500" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            {saved ? "Saved" : "Save"}
          </Button>

          {/* Live Headed Mode Toggle */}
          <button
            type="button"
            onClick={() => setHeadedMode(!headedMode)}
            className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
              headedMode
                ? "border-primary/50 bg-primary/10 text-primary shadow-xs"
                : "border-border bg-muted/40 text-muted-foreground hover:text-foreground"
            }`}
            title={headedMode ? "Live Headed Mode: Opens real browser window and steps through visually" : "Headless Mode: Runs silently in the background"}
          >
            <Monitor className="h-3.5 w-3.5" />
            <span>{headedMode ? "Live Headed" : "Headless"}</span>
          </button>
          <div className="relative">
            <div className="flex">
              <Button onClick={handleRun} disabled={running} className="rounded-r-none">
                {running ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Play className="mr-2 h-4 w-4" />
                )}
                Run on {selectedBrowsers.length === 1 ? selectedBrowsers[0] : `${selectedBrowsers.length} browsers`}
              </Button>
              <Button
                variant="default"
                size="icon"
                className="rounded-l-none border-l border-primary-foreground/20"
                onClick={() => setShowBrowserMenu(!showBrowserMenu)}
              >
                <ChevronDown className="h-4 w-4" />
              </Button>
            </div>
            {showBrowserMenu && (
              <div className="absolute right-0 top-full z-50 mt-1 w-48 rounded-md border border-border bg-popover p-1 shadow-lg">
                {BROWSERS.map((b) => (
                  <label
                    key={b.id}
                    className="flex cursor-pointer items-center gap-2 rounded px-3 py-2 text-sm hover:bg-muted"
                  >
                    <input
                      type="checkbox"
                      checked={selectedBrowsers.includes(b.id)}
                      onChange={() => toggleBrowser(b.id)}
                      className="h-4 w-4 rounded border-border"
                    />
                    <span>{b.icon}</span>
                    <span>{b.label}</span>
                  </label>
                ))}
                <div className="my-1 border-t border-border" />
                <button
                  className="w-full rounded px-3 py-2 text-left text-sm text-primary hover:bg-muted"
                  onClick={() => {
                    setSelectedBrowsers(BROWSERS.map((b) => b.id));
                    setShowBrowserMenu(false);
                  }}
                >
                  Select All
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {showRecorder && testMode === "nocode" && (
        <div className="min-h-0 flex-1 overflow-hidden rounded-lg border border-border">
          <BrowserRecorder
            onStepsRecorded={(recorded) => {
              setTestSteps((prev) => [...prev, ...recorded]);
              setShowRecorder(false);
            }}
            onClose={() => setShowRecorder(false)}
          />
        </div>
      )}

      <div className={`flex min-h-0 flex-1 gap-4 ${showRecorder ? "hidden" : ""}`}>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border">
          {testMode === "code" ? (
            <>
              <div className="flex items-center justify-between border-b border-border bg-muted/30 px-4 py-2">
                <span className="text-sm font-medium">test.spec.ts</span>
                <Badge variant="outline" className="text-xs">
                  TypeScript
                </Badge>
              </div>
              <div className="min-h-0 flex-1">
                <Editor
                  height="100%"
                  language="typescript"
                  theme="vs-dark"
                  value={code}
                  onChange={(value) => setCode(value || "")}
                  options={{
                    minimap: { enabled: false },
                    fontSize: 14,
                    lineNumbers: "on",
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                    tabSize: 2,
                    wordWrap: "on",
                    padding: { top: 12 },
                  }}
                />
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-border bg-muted/30 px-4 py-2">
                <div className="flex items-center gap-2">
                  <MousePointer className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium">No-Code Test Builder</span>
                </div>
                <Badge variant="outline" className="text-xs">
                  {testSteps.length} step{testSteps.length !== 1 ? "s" : ""}
                </Badge>
              </div>
              <div className="min-h-0 flex-1">
                <NoCodeBuilder steps={testSteps} onChange={setTestSteps} />
              </div>
            </>
          )}
        </div>

        {/* Code preview panel for no-code mode */}
        {testMode === "nocode" && showPreview && generatedCode && (
          <div className="flex w-96 min-h-0 flex-col overflow-hidden rounded-lg border border-border">
            <div className="flex items-center justify-between border-b border-border bg-muted/30 px-4 py-2">
              <span className="text-sm font-medium">Generated Code</span>
              <button onClick={() => setShowPreview(false)} className="text-xs text-muted-foreground hover:text-foreground">
                Close
              </button>
            </div>
            <div className="min-h-0 flex-1">
              <Editor
                height="100%"
                language="typescript"
                theme="vs-dark"
                value={generatedCode}
                options={{
                  readOnly: true,
                  minimap: { enabled: false },
                  fontSize: 13,
                  lineNumbers: "on",
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  tabSize: 2,
                  wordWrap: "on",
                  padding: { top: 12 },
                }}
              />
            </div>
          </div>
        )}

        <div className="w-72 space-y-4 overflow-y-auto">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Description</CardTitle>
            </CardHeader>
            <CardContent>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What does this test suite cover?"
                className="h-20 w-full resize-none rounded-md border border-border bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Recent Runs</CardTitle>
            </CardHeader>
            <CardContent>
              {suite?.testRuns && suite.testRuns.length > 0 ? (
                <div className="space-y-2">
                  {suite.testRuns.map((run) => (
                    <Link
                      key={run.id}
                      to={`/test-runs/${run.id}`}
                      className="flex items-center gap-2 rounded-md p-2 text-xs transition-colors hover:bg-muted"
                    >
                      <Badge
                        variant={
                          run.status === "PASSED"
                            ? "success"
                            : run.status === "FAILED"
                              ? "destructive"
                              : "default"
                        }
                        className="text-[10px]"
                      >
                        {run.status}
                      </Badge>
                      <span className="text-muted-foreground">
                        {run.browser}
                      </span>
                      <span className="ml-auto text-muted-foreground">
                        {new Date(run.createdAt).toLocaleDateString()}
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  No runs yet. Click "Run Tests" to execute.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Quick Help</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground space-y-2">
              <p>
                Write Playwright tests using the <code>test()</code> function.
                Each test receives <code>page</code> and <code>context</code>.
              </p>
              <p>
                Use <code>expect()</code> for assertions:
                <code>toBe</code>, <code>toContain</code>,{" "}
                <code>toBeTruthy</code>.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
