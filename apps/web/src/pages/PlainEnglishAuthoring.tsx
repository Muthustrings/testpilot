import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { useWorkflowStore, type TestStep } from "@/stores/workflow";

interface GeneratedStep {
  action: string;
  target?: string;
  value?: string;
  description: string;
}

const ACTION_LABELS: Record<string, string> = {
  navigate: "Open page",
  click: "Click",
  type: "Type text",
  select: "Select",
  hover: "Hover",
  press_key: "Press key",
  scroll: "Scroll",
  wait: "Wait",
  assert_text: "Assert",
  assert_visible: "Assert",
  assert_title: "Assert",
  assert_url: "Assert",
};

export function PlainEnglishAuthoringPage() {
  const navigate = useNavigate();
  const storedUrl = useWorkflowStore((s) => s.websiteUrl);
  const setTestInfo = useWorkflowStore((s) => s.setTestInfo);

  const [goal, setGoal] = useState(
    "Check that a shopper can search for a product, add it to the cart, and see the correct total.",
  );
  const [url, setUrl] = useState(storedUrl);
  const [refineText, setRefineText] = useState("");
  const [steps, setSteps] = useState<GeneratedStep[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState("");

  const generate = async (extraInstruction?: string) => {
    setIsGenerating(true);
    setError("");
    try {
      const fullGoal = extraInstruction ? `${goal}\nAdditional instruction: ${extraInstruction}` : goal;
      const res = await api.post<{ data: { steps: GeneratedStep[] } }>("/ai/author-steps", { goal: fullGoal, url });
      setSteps(res.data.steps);
      if (res.data.steps.length === 0) {
        setError("No steps were generated. Try a more specific request.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate steps.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRefine = () => {
    if (!refineText.trim()) return;
    generate(refineText.trim());
    setRefineText("");
  };

  const handleAccept = () => {
    const testSteps: TestStep[] = steps.map((step, i) => ({
      id: `ai-${i}`,
      num: i + 1,
      title: step.description,
      desc: step.description,
      action: ACTION_LABELS[step.action] || step.action,
      kind: step.action,
      target: step.target,
      value: step.value,
    }));
    setTestInfo({
      title: goal.slice(0, 80),
      url,
      steps: testSteps,
      assertions: steps.filter((s) => s.action.startsWith("assert_")).map((s) => s.description),
    });
    navigate("/run-setup");
  };

  return (
    <div className="flex flex-col h-[calc(100vh-45px)] w-full font-sans bg-[#F5F6F8] text-[#111827] overflow-hidden">
      <header className="h-[56px] shrink-0 bg-white border-b border-[#E3E6EB] flex items-center gap-3 px-5 box-border">
        <Link to="/" className="text-[13px] text-[#5B6472] hover:text-[#111827] font-medium">
          &larr; Home
        </Link>
        <span className="text-[#D5DAE1]">/</span>
        <span className="text-sm font-semibold">New test with AI</span>
        <span className="text-xs bg-[#EAF0FF] text-[#1D3FBF] px-2 py-0.5 rounded-full font-medium">Draft, not saved</span>
        <div className="flex-1" />
        <Link
          to="/recorder"
          className="h-8 inline-flex items-center px-3 border border-[#D5DAE1] bg-white rounded-lg text-[13px] text-[#111827] hover:bg-gray-50 font-medium"
        >
          Record instead
        </Link>
      </header>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <section className="w-[380px] shrink-0 bg-white border-r border-[#E3E6EB] p-5 box-border flex flex-col gap-3.5 overflow-auto">
          <div>
            <h1 className="m-0 text-xl font-bold tracking-tight">Describe what to test</h1>
            <p className="mt-1 text-[13px] text-[#5B6472]">
              Write it the way you would explain it to a teammate. No code needed.
            </p>
          </div>

          <div>
            <label htmlFor="prompt" className="text-[13px] font-semibold text-[#111827]">
              Plain-language request
            </label>
            <textarea
              id="prompt"
              rows={5}
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              className="w-full box-border mt-1.5 border border-[#2F5BEA] shadow-[0_0_0_3px_#EAF0FF] rounded-xl p-2.5 text-sm font-sans resize-y outline-none"
            />
          </div>

          <div className="text-[13px]">
            <label htmlFor="url" className="font-semibold text-[#111827]">
              Website URL
            </label>
            <input
              id="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full box-border mt-1 h-9 border border-[#D5DAE1] rounded-lg px-2.5 font-sans outline-none focus:border-[#2F5BEA]"
            />
          </div>

          <button
            onClick={() => generate()}
            disabled={isGenerating || !goal.trim() || !url.trim()}
            className="h-[42px] border-0 rounded-xl bg-[#2F5BEA] hover:bg-[#1D3FBF] text-white font-semibold text-[15px] cursor-pointer transition-colors shadow-xs disabled:opacity-50"
          >
            {isGenerating ? "Generating steps with AI..." : "Generate test"}
          </button>
          <p className="m-0 text-xs text-[#5B6472]">
            Generated steps are a proposal. Nothing runs until you accept them.
          </p>
        </section>

        <section className="flex-1 min-w-0 p-[20px_24px] box-border overflow-auto flex flex-col gap-3.5">
          <h2 className="m-0 text-[17px] font-bold">
            {steps.length > 0 ? `Generated steps (${steps.length})` : "Generated steps"}
          </h2>

          {error && (
            <div role="alert" className="bg-[#FDECEC] border border-[#F4B9B4] rounded-xl p-3 text-[13px] text-[#B42318]">
              {error}
            </div>
          )}

          {steps.length === 0 && !error && (
            <p className="text-sm text-[#5B6472]">Describe the test and click Generate test to see proposed steps.</p>
          )}

          <ol className="list-none m-0 p-0 flex flex-col gap-2">
            {steps.map((step, i) => (
              <li key={i} className="bg-white border border-[#E3E6EB] rounded-xl p-3 flex gap-3 items-center shadow-xs">
                <span className="w-6 h-6 rounded-full bg-[#EAF0FF] text-[#1D3FBF] text-xs font-bold flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm">{step.description}</div>
                  {(step.target || step.value) && (
                    <code className="block text-xs text-[#5B6472] font-mono truncate mt-0.5">
                      {[step.target, step.value].filter(Boolean).join(" · ")}
                    </code>
                  )}
                </div>
                <span className="text-xs text-[#5B6472] bg-gray-100 px-2 py-0.5 rounded font-medium">
                  {ACTION_LABELS[step.action] || step.action}
                </span>
              </li>
            ))}
          </ol>
        </section>

        <aside className="w-[300px] shrink-0 bg-white border-l border-[#E3E6EB] p-5 box-border overflow-auto flex flex-col gap-3.5">
          <div>
            <label htmlFor="refine" className="text-[13px] font-semibold text-[#111827]">
              Refine the test
            </label>
            <input
              id="refine"
              value={refineText}
              onChange={(e) => setRefineText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleRefine()}
              placeholder="e.g. also check the mobile layout"
              className="w-full box-border mt-1.5 h-9 border border-[#D5DAE1] rounded-lg px-2.5 font-sans text-[13px] outline-none focus:border-[#2F5BEA]"
            />
            <button
              onClick={handleRefine}
              disabled={isGenerating || !refineText.trim() || steps.length === 0}
              className="mt-2 h-9 w-full border border-[#D5DAE1] bg-white rounded-xl text-[13px] cursor-pointer hover:bg-gray-50 font-medium disabled:opacity-50"
            >
              Regenerate with this
            </button>
          </div>

          <div className="text-xs text-[#5B6472] leading-relaxed">
            The AI is told not to click payment or order buttons. Review every step before running.
          </div>

          <div className="mt-auto flex flex-col gap-2">
            <button
              onClick={handleAccept}
              disabled={steps.length === 0}
              className="h-10 flex items-center justify-center rounded-xl bg-[#2F5BEA] hover:bg-[#1D3FBF] text-white font-semibold text-sm transition-colors cursor-pointer shadow-xs disabled:opacity-50"
            >
              Accept and continue to run setup
            </button>
            <button
              onClick={() => navigate("/recorder")}
              className="h-9 border border-[#D5DAE1] bg-white rounded-xl text-[13px] cursor-pointer hover:bg-gray-50 font-medium"
            >
              Edit in visual editor
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
