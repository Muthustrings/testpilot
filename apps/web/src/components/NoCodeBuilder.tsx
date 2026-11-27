import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Plus,
  Trash2,
  GripVertical,
  Globe,
  MousePointer,
  Type,
  CheckSquare,
  Clock,
  Camera,
  Eye,
  Link2,
  FileText,
  ChevronDown,
  ChevronUp,
  ArrowDown,
  Pointer,
  Keyboard,
} from "lucide-react";

export interface TestStep {
  id: string;
  action: string;
  target?: string;
  value?: string;
  description?: string;
}

const ACTION_CATEGORIES = [
  {
    label: "Navigation",
    actions: [
      { id: "navigate", label: "Go to URL", icon: Globe, color: "text-blue-400", description: "Navigate to a web page" },
    ],
  },
  {
    label: "Interactions",
    actions: [
      { id: "click", label: "Click", icon: MousePointer, color: "text-green-400", description: "Click an element" },
      { id: "type", label: "Type Text", icon: Type, color: "text-purple-400", description: "Type into an input field" },
      { id: "hover", label: "Hover", icon: Pointer, color: "text-cyan-400", description: "Hover over an element" },
      { id: "select", label: "Select Option", icon: ChevronDown, color: "text-teal-400", description: "Select from a dropdown" },
      { id: "press_key", label: "Press Key", icon: Keyboard, color: "text-orange-400", description: "Press a keyboard key" },
      { id: "scroll", label: "Scroll", icon: ArrowDown, color: "text-gray-400", description: "Scroll the page" },
    ],
  },
  {
    label: "Assertions",
    actions: [
      { id: "assert_text", label: "Check Text", icon: CheckSquare, color: "text-yellow-400", description: "Verify text content" },
      { id: "assert_visible", label: "Check Visible", icon: Eye, color: "text-pink-400", description: "Verify element is visible" },
      { id: "assert_title", label: "Check Title", icon: FileText, color: "text-amber-400", description: "Verify page title" },
      { id: "assert_url", label: "Check URL", icon: Link2, color: "text-indigo-400", description: "Verify page URL" },
    ],
  },
  {
    label: "Utilities",
    actions: [
      { id: "wait", label: "Wait", icon: Clock, color: "text-red-400", description: "Pause for milliseconds" },
      { id: "screenshot", label: "Screenshot", icon: Camera, color: "text-emerald-400", description: "Capture a screenshot" },
    ],
  },
];

const ALL_ACTIONS = ACTION_CATEGORIES.flatMap((c) => c.actions);

function getActionMeta(actionId: string) {
  return ALL_ACTIONS.find((a) => a.id === actionId);
}

interface Props {
  steps: TestStep[];
  onChange: (steps: TestStep[]) => void;
}

export function NoCodeBuilder({ steps, onChange }: Props) {
  const [showActionPicker, setShowActionPicker] = useState(false);
  const [insertIndex, setInsertIndex] = useState<number | null>(null);

  function addStep(actionId: string) {
    const newStep: TestStep = {
      id: crypto.randomUUID(),
      action: actionId,
      target: "",
      value: "",
      description: "",
    };
    if (actionId === "navigate") newStep.value = "https://";
    if (actionId === "wait") newStep.value = "1000";
    if (actionId === "scroll") newStep.value = "500";
    if (actionId === "press_key") newStep.value = "Enter";

    const idx = insertIndex !== null ? insertIndex : steps.length;
    const updated = [...steps];
    updated.splice(idx, 0, newStep);
    onChange(updated);
    setShowActionPicker(false);
    setInsertIndex(null);
  }

  function updateStep(id: string, field: keyof TestStep, value: string) {
    onChange(steps.map((s) => (s.id === id ? { ...s, [field]: value } : s)));
  }

  function removeStep(id: string) {
    onChange(steps.filter((s) => s.id !== id));
  }

  function moveStep(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= steps.length) return;
    const updated = [...steps];
    [updated[index], updated[target]] = [updated[target], updated[index]];
    onChange(updated);
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto p-4">
        {steps.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center rounded-lg border-2 border-dashed border-border p-8 text-center">
            <MousePointer className="mb-3 h-10 w-10 text-muted-foreground/40" />
            <h3 className="text-lg font-medium text-muted-foreground">No test steps yet</h3>
            <p className="mt-1 text-sm text-muted-foreground/70">
              Click "Add Step" to start building your test
            </p>
            <Button
              className="mt-4"
              onClick={() => { setInsertIndex(null); setShowActionPicker(true); }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add First Step
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            {steps.map((step, index) => (
              <StepCard
                key={step.id}
                step={step}
                index={index}
                totalSteps={steps.length}
                onUpdate={(field, value) => updateStep(step.id, field, value)}
                onRemove={() => removeStep(step.id)}
                onMove={(dir) => moveStep(index, dir)}
                onInsertAfter={() => { setInsertIndex(index + 1); setShowActionPicker(true); }}
              />
            ))}
          </div>
        )}
      </div>

      {steps.length > 0 && (
        <div className="border-t border-border p-3">
          <Button
            variant="outline"
            className="w-full"
            onClick={() => { setInsertIndex(null); setShowActionPicker(true); }}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Step
          </Button>
        </div>
      )}

      {showActionPicker && (
        <ActionPicker
          onSelect={addStep}
          onClose={() => { setShowActionPicker(false); setInsertIndex(null); }}
        />
      )}
    </div>
  );
}

function StepCard({
  step,
  index,
  totalSteps,
  onUpdate,
  onRemove,
  onMove,
  onInsertAfter,
}: {
  step: TestStep;
  index: number;
  totalSteps: number;
  onUpdate: (field: keyof TestStep, value: string) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
  onInsertAfter: () => void;
}) {
  const meta = getActionMeta(step.action);
  const Icon = meta?.icon || Globe;

  return (
    <Card className="group relative transition-all hover:border-primary/30">
      <CardContent className="flex items-start gap-3 p-3">
        <div className="flex flex-col items-center gap-1 pt-1">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-[10px] font-bold text-muted-foreground">
            {index + 1}
          </span>
          <GripVertical className="h-4 w-4 text-muted-foreground/30" />
        </div>

        <div className="flex-1 space-y-2">
          <div className="flex items-center gap-2">
            <Icon className={`h-4 w-4 ${meta?.color || "text-muted-foreground"}`} />
            <span className="text-sm font-medium">{meta?.label || step.action}</span>
            <span className="text-xs text-muted-foreground">
              {meta?.description}
            </span>
          </div>

          <div className="grid gap-2">
            {needsTarget(step.action) && (
              <div className="flex items-center gap-2">
                <label className="w-16 text-xs text-muted-foreground">Selector</label>
                <Input
                  value={step.target || ""}
                  onChange={(e) => onUpdate("target", e.target.value)}
                  placeholder={getTargetPlaceholder(step.action)}
                  className="h-8 flex-1 text-sm font-mono"
                />
              </div>
            )}
            {needsValue(step.action) && (
              <div className="flex items-center gap-2">
                <label className="w-16 text-xs text-muted-foreground">
                  {getValueLabel(step.action)}
                </label>
                <Input
                  value={step.value || ""}
                  onChange={(e) => onUpdate("value", e.target.value)}
                  placeholder={getValuePlaceholder(step.action)}
                  className="h-8 flex-1 text-sm"
                />
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onMove(-1)} disabled={index === 0}>
            <ChevronUp className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onMove(1)} disabled={index === totalSteps - 1}>
            <ChevronDown className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={onRemove}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardContent>

      <button
        onClick={onInsertAfter}
        className="absolute -bottom-3.5 left-1/2 z-10 hidden -translate-x-1/2 rounded-full border border-border bg-background p-0.5 text-muted-foreground shadow-sm hover:bg-muted hover:text-foreground group-hover:block"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </Card>
  );
}

function ActionPicker({ onSelect, onClose }: { onSelect: (id: string) => void; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div className="w-[480px] max-h-[80vh] overflow-y-auto rounded-xl border border-border bg-card p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <h3 className="mb-4 text-lg font-semibold">Add Test Step</h3>
        <div className="space-y-4">
          {ACTION_CATEGORIES.map((cat) => (
            <div key={cat.label}>
              <h4 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {cat.label}
              </h4>
              <div className="grid grid-cols-2 gap-2">
                {cat.actions.map((action) => {
                  const Icon = action.icon;
                  return (
                    <button
                      key={action.id}
                      onClick={() => onSelect(action.id)}
                      className="flex items-center gap-3 rounded-lg border border-border p-3 text-left transition-colors hover:border-primary/50 hover:bg-muted"
                    >
                      <Icon className={`h-5 w-5 shrink-0 ${action.color}`} />
                      <div>
                        <p className="text-sm font-medium">{action.label}</p>
                        <p className="text-xs text-muted-foreground">{action.description}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-end">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
        </div>
      </div>
    </div>
  );
}

function needsTarget(action: string): boolean {
  return ["click", "type", "assert_text", "assert_visible", "hover", "select"].includes(action);
}

function needsValue(action: string): boolean {
  return ["navigate", "type", "assert_text", "assert_title", "assert_url", "wait", "select", "press_key", "scroll"].includes(action);
}

function getTargetPlaceholder(action: string): string {
  switch (action) {
    case "click": return "#submit-btn or text=Sign In";
    case "type": return "#email or input[name='email']";
    case "assert_text": return "h1 or .message (optional)";
    case "assert_visible": return "#modal or .success-banner";
    case "hover": return ".dropdown-trigger";
    case "select": return "select#country";
    default: return "CSS selector";
  }
}

function getValueLabel(action: string): string {
  switch (action) {
    case "navigate": return "URL";
    case "type": return "Text";
    case "assert_text": return "Contains";
    case "assert_title": return "Contains";
    case "assert_url": return "Contains";
    case "wait": return "Ms";
    case "select": return "Option";
    case "press_key": return "Key";
    case "scroll": return "Pixels";
    default: return "Value";
  }
}

function getValuePlaceholder(action: string): string {
  switch (action) {
    case "navigate": return "https://example.com";
    case "type": return "user@example.com";
    case "assert_text": return "Welcome back";
    case "assert_title": return "Dashboard";
    case "assert_url": return "/dashboard";
    case "wait": return "1000";
    case "select": return "United States";
    case "press_key": return "Enter";
    case "scroll": return "500";
    default: return "";
  }
}
