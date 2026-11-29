import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { toCodegenStep, useWorkflowStore } from "@/stores/workflow";

type Engine = "chromium" | "firefox" | "webkit";

interface MatrixItem {
  id: string;
  browser: string;
  os: string;
  viewport: string;
  engine?: Engine;
  status: string;
  checked: boolean;
}

const MATRIX: MatrixItem[] = [
  {
    id: "chrome",
    browser: "Chromium (Chrome engine)",
    os: "Local server, headless",
    viewport: "1280 × 720",
    engine: "chromium",
    status: "Available now",
    checked: true,
  },
  {
    id: "webkit",
    browser: "WebKit (Safari engine)",
    os: "Local server, headless",
    viewport: "1280 × 720",
    engine: "webkit",
    status: "Available now",
    checked: false,
  },
  {
    id: "firefox",
    browser: "Firefox",
    os: "Local server, headless",
    viewport: "1280 × 720",
    engine: "firefox",
    status: "Available now",
    checked: false,
  },
  {
    id: "pixel7",
    browser: "Chrome mobile",
    os: "Pixel 7 (Android 14)",
    viewport: "412 × 915",
    status: "Not available yet",
    checked: false,
  },
  {
    id: "iphone15",
    browser: "Safari mobile",
    os: "iPhone 15 (iOS 17)",
    viewport: "393 × 852",
    status: "Not available yet",
    checked: false,
  },
  {
    id: "edge",
    browser: "Edge",
    os: "Windows",
    viewport: "1366 × 768",
    status: "Not available yet",
    checked: false,
  },
];

export function RunSetupPage() {
  const navigate = useNavigate();
  const { currentTestTitle, websiteUrl, environment, steps, assertions, suiteId, setSuiteId, setLastRun } =
    useWorkflowStore();

  const [matrix, setMatrix] = useState<MatrixItem[]>(MATRIX);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState("");

  const toggleRow = (id: string) => {
    setMatrix((prev) => prev.map((row) => (row.id === id && row.engine ? { ...row, checked: !row.checked } : row)));
  };

  const engines = matrix.filter((row) => row.checked && row.engine).map((row) => row.engine as Engine);

  const saveSuite = async (): Promise<string> => {
    const testSteps = steps.map(toCodegenStep);
    const codeRes = await api.post<{ data: { code: string } }>("/suites/generate-code", {
      steps: testSteps,
      suiteName: currentTestTitle,
    });
    const fileContent = codeRes.data.code;

    if (suiteId) {
      await api.put(`/suites/${suiteId}`, { testMode: "nocode", testSteps, fileContent });
      return suiteId;
    }

    const projects = await api.get<{ data: Array<{ id: string }> }>("/projects");
    const projectId = projects.data[0]?.id;
    if (!projectId) {
      throw new Error("Create a project before running a test.");
    }

    const stamp = new Date().toISOString().slice(0, 19).replace("T", " ");
    const created = await api.post<{ data: { id: string } }>(`/projects/${projectId}/suites`, {
      name: `${currentTestTitle.slice(0, 60)} ${stamp}`,
      fileContent,
    });
    await api.put(`/suites/${created.data.id}`, { testMode: "nocode", testSteps, fileContent });
    setSuiteId(created.data.id);
    return created.data.id;
  };

  const handleRunTest = async () => {
    if (steps.length === 0) {
      setError("Record or add steps before running.");
      return;
    }
    if (engines.length === 0) {
      setError("Select at least one browser.");
      return;
    }

    setIsRunning(true);
    setError("");
    try {
      const id = await saveSuite();
      if (engines.length === 1) {
        const res = await api.post<{ data: { id: string } }>("/test-runs", { suiteId: id, browser: engines[0] });
        setLastRun(res.data.id, "RUNNING");
        navigate(`/test-runs/${res.data.id}`);
      } else {
        const res = await api.post<{ data: { batchId: string } }>("/test-runs/batch", {
          suiteId: id,
          browsers: engines,
        });
        navigate(`/test-runs/batch/${res.data.batchId}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the run.");
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-45px)] w-full font-sans bg-[#F5F6F8] text-[#111827] overflow-hidden">
      <header className="h-[56px] shrink-0 bg-white border-b border-[#E3E6EB] flex items-center gap-3 px-5 box-border">
        <Link to="/author" className="text-[13px] text-[#5B6472] hover:text-[#111827] font-medium">
          &larr; Test
        </Link>
        <span className="text-[#D5DAE1]">/</span>
        <span className="text-sm font-semibold truncate max-w-[480px]">Run setup: {currentTestTitle}</span>
        <div className="flex-1" />
        <button
          onClick={handleRunTest}
          disabled={isRunning || steps.length === 0}
          className="h-9 inline-flex items-center px-4 rounded-lg bg-[#2F5BEA] hover:bg-[#1D3FBF] text-white font-semibold text-sm transition-colors shadow-xs cursor-pointer ml-2 disabled:opacity-50"
        >
          {isRunning ? "Starting run..." : `Run on ${engines.length} browser${engines.length === 1 ? "" : "s"}`}
        </button>
      </header>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <div className="flex-1 min-w-0 overflow-auto p-[22px_24px] box-border flex flex-col gap-4">
          <section aria-labelledby="env-h" className="bg-white border border-[#E3E6EB] rounded-xl p-4 shadow-xs">
            <h1 id="env-h" className="m-0 mb-3 text-base font-bold">
              1. Target
            </h1>
            <dl className="m-0 text-[13px] grid grid-cols-[120px_1fr] gap-x-2.5 gap-y-2">
              <dt className="text-[#5B6472]">Start URL</dt>
              <dd className="m-0 font-mono break-all">{websiteUrl}</dd>
              <dt className="text-[#5B6472]">Environment</dt>
              <dd className="m-0 font-medium">{environment}</dd>
            </dl>
          </section>

          <section aria-labelledby="mx-h" className="bg-white border border-[#E3E6EB] rounded-xl p-4 shadow-xs">
            <div className="flex items-center gap-2.5 mb-2.5">
              <h2 id="mx-h" className="m-0 text-base font-bold flex-1">
                2. Browsers
              </h2>
              <span className="text-xs text-[#5B6472]">{engines.length} selected</span>
            </div>

            <table className="w-full border-collapse text-[13px]">
              <thead>
                <tr className="text-left text-[#5B6472] bg-[#FAFBFC]">
                  <th scope="col" className="p-[8px_10px] w-10">
                    <span className="sr-only">Include</span>
                  </th>
                  <th scope="col" className="font-medium">
                    Browser
                  </th>
                  <th scope="col" className="font-medium">
                    Where it runs
                  </th>
                  <th scope="col" className="font-medium">
                    Viewport
                  </th>
                  <th scope="col" className="font-medium">
                    Availability
                  </th>
                </tr>
              </thead>
              <tbody>
                {matrix.map((row) => {
                  const disabled = !row.engine;
                  return (
                    <tr key={row.id} className="border-t border-[#EEF1F4] hover:bg-gray-50/60">
                      <td className="p-[8px_10px]">
                        <input
                          type="checkbox"
                          checked={row.checked}
                          disabled={disabled}
                          onChange={() => toggleRow(row.id)}
                          className="rounded cursor-pointer"
                        />
                      </td>
                      <td className="font-medium">{row.browser}</td>
                      <td className="text-[#374151]">{row.os}</td>
                      <td className="text-[#5B6472]">{row.viewport}</td>
                      <td>
                        <span className={`font-medium ${disabled ? "text-[#5B6472]" : "text-[#1A7F4B]"}`}>
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="m-0 mt-2.5 text-xs text-[#5B6472]">
              Mobile and Edge runs are not available yet. Each selected browser runs the same steps.
            </p>
          </section>
        </div>

        <aside
          aria-labelledby="sum-h"
          className="w-[320px] shrink-0 bg-white border-l border-[#E3E6EB] p-5 box-border flex flex-col gap-3.5 overflow-auto"
        >
          <h2 id="sum-h" className="m-0 text-base font-bold">
            Run summary
          </h2>
          <dl className="m-0 text-[13px] grid grid-cols-[120px_1fr] gap-x-2.5 gap-y-2 border-b border-[#E3E6EB] pb-3">
            <dt className="text-[#5B6472]">Test</dt>
            <dd className="m-0 font-medium truncate">{currentTestTitle}</dd>
            <dt className="text-[#5B6472]">Steps</dt>
            <dd className="m-0 font-medium">
              {steps.length} steps, {assertions.length} assertions
            </dd>
            <dt className="text-[#5B6472]">Browsers</dt>
            <dd className="m-0 font-medium">{engines.length} selected</dd>
            <dt className="text-[#5B6472]">Trigger</dt>
            <dd className="m-0 font-medium">Manual</dd>
          </dl>

          {error && (
            <div role="alert" className="text-xs bg-[#FDECEC] border border-[#F4B9B4] rounded-xl p-2.5 text-[#B42318]">
              {error}
            </div>
          )}

          <div className="mt-auto flex flex-col gap-2">
            <button
              onClick={handleRunTest}
              disabled={isRunning || steps.length === 0}
              className="h-[42px] flex items-center justify-center rounded-xl bg-[#2F5BEA] hover:bg-[#1D3FBF] text-white font-semibold text-[15px] transition-colors cursor-pointer shadow-xs disabled:opacity-50"
            >
              {isRunning ? "Starting run..." : `Run test on ${engines.length} browser${engines.length === 1 ? "" : "s"}`}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
