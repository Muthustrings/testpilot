import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Plus,
  FileCode2,
  Play,
  Pencil,
  Trash2,
  ArrowLeft,
  FlaskConical,
  Loader2,
} from "lucide-react";

interface TestSuite {
  id: string;
  name: string;
  description: string | null;
  fileContent: string | null;
  createdAt: string;
  updatedAt: string;
  _count: { testCases: number; testRuns: number };
}

interface Project {
  id: string;
  name: string;
  projectCode: string;
}

export function TestSuitesPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const [suites, setSuites] = useState<TestSuite[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [creating, setCreating] = useState(false);
  const [runningSuiteId, setRunningSuiteId] = useState<string | null>(null);

  async function handleRunLive(suiteId: string) {
    setRunningSuiteId(suiteId);
    try {
      const res = await api.post<{ data: { id: string } }>("/test-runs", {
        suiteId,
        browser: "chromium",
        config: {
          headless: false,
          slowMo: 900,
        },
      });
      navigate(`/test-runs/${res.data.id}`);
    } catch (err) {
      console.error("Failed to run suite live:", err);
    } finally {
      setRunningSuiteId(null);
    }
  }

  useEffect(() => {
    loadData();
  }, [projectId]);

  async function loadData() {
    setLoading(true);
    try {
      const [projRes, suitesRes] = await Promise.all([
        api.get<{ data: Project }>(`/projects/${projectId}`),
        api.get<{ data: TestSuite[] }>(`/projects/${projectId}/suites`),
      ]);
      setProject(projRes.data);
      setSuites(suitesRes.data);
    } catch (err) {
      console.error("Failed to load data:", err);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate() {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      await api.post(`/projects/${projectId}/suites`, {
        name: newName,
        description: newDesc || undefined,
      });
      setNewName("");
      setNewDesc("");
      setShowCreate(false);
      loadData();
    } catch (err) {
      console.error("Failed to create suite:", err);
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(suiteId: string) {
    try {
      await api.delete(`/suites/${suiteId}`);
      loadData();
    } catch (err) {
      console.error("Failed to delete suite:", err);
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
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/projects">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-1 h-4 w-4" />
            Projects
          </Button>
        </Link>
        <div className="h-6 w-px bg-border" />
        <div>
          <h1 className="text-2xl font-bold">{project?.name}</h1>
          <p className="text-sm text-muted-foreground">
            {project?.projectCode} — Test Suites
          </p>
        </div>
        <div className="ml-auto">
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="mr-2 h-4 w-4" />
            New Suite
          </Button>
        </div>
      </div>

      {showCreate && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Create Test Suite</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              placeholder="Suite name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <Input
              placeholder="Description (optional)"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
            />
            <div className="flex gap-2">
              <Button onClick={handleCreate} disabled={creating || !newName.trim()}>
                {creating ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                Create
              </Button>
              <Button variant="outline" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {suites.length === 0 && !showCreate ? (
        <Card className="py-16 text-center">
          <CardContent>
            <FlaskConical className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50" />
            <h3 className="text-lg font-medium text-muted-foreground">
              No test suites yet
            </h3>
            <p className="mt-1 text-sm text-muted-foreground/70">
              Create your first test suite to start writing tests
            </p>
            <Button className="mt-4" onClick={() => setShowCreate(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create Test Suite
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {suites.map((suite) => (
            <Card key={suite.id} className="transition-colors hover:bg-muted/30">
              <CardContent className="flex items-center gap-4 p-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                  <FileCode2 className="h-5 w-5 text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <Link
                    to={`/projects/${projectId}/suites/${suite.id}`}
                    className="font-medium hover:text-primary"
                  >
                    {suite.name}
                  </Link>
                  {suite.description && (
                    <p className="truncate text-sm text-muted-foreground">
                      {suite.description}
                    </p>
                  )}
                  <div className="mt-1 flex gap-3 text-xs text-muted-foreground">
                    <span>{suite._count.testRuns} runs</span>
                    <span>
                      Updated{" "}
                      {new Date(suite.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <Badge
                  variant={suite.fileContent ? "default" : "outline"}
                  className="shrink-0"
                >
                  {suite.fileContent ? "Has tests" : "Empty"}
                </Badge>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={() => handleRunLive(suite.id)}
                    disabled={runningSuiteId === suite.id || !suite.fileContent}
                    className="gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shadow-xs"
                    title="Open live Chrome browser window and step through test"
                  >
                    {runningSuiteId === suite.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Play className="h-4 w-4 fill-white" />
                    )}
                    <span>Run Live</span>
                  </Button>
                  <Link to={`/projects/${projectId}/suites/${suite.id}`}>
                    <Button variant="outline" size="sm" title="Edit suite code and steps">
                      <Pencil className="h-4 w-4 mr-1" />
                      Edit
                    </Button>
                  </Link>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(suite.id)}
                    title="Delete suite"
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
