import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Sparkles,
  Plus,
  Trash2,
  Loader2,
  Download,
  FileDown,
  Share2,
  ArrowUp,
  ArrowDown,
  AlertTriangle,
  Wand2,
  FolderOpen,
} from "lucide-react";


import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

import { analyzeStrategy, generateMatrix } from "@/lib/ai.functions";
import { CATEGORIES, ECOM_ANGLES, SKELETONS, TRIGGERS, DARIJA_HOOKS } from "@/lib/seed-data";
import { pacing, findFushaTerms } from "@/lib/linters";
import { briefHTML, downloadFile, openPrintable, scenesToCSV, type Scene } from "@/lib/exports";

export const Route = createFileRoute("/")({
  component: Dashboard,
});

type Project = {
  id: string;
  name: string;
  price: number | null;
  category: string | null;
  raw_input: string | null;
  strategy: Strategy | null;
  created_at: string;
};

type Strategy = {
  avatar: string;
  deep_desire: string;
  objections: string[];
  angles: { name: string; reason: string }[];
  hooks: string[];
  benefits: string[];
};

type Storyboard = {
  id: string;
  project_id: string;
  name: string;
  scenes: Scene[];
  meta: unknown;
  created_at: string;
};

function useProjects() {
  return useQuery({
    queryKey: ["projects"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Project[];
    },
  });
}

function useStoryboards(projectId: string | null) {
  return useQuery({
    queryKey: ["storyboards", projectId],
    enabled: !!projectId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("storyboards")
        .select("*")
        .eq("project_id", projectId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Storyboard[];
    },
  });
}

function Dashboard() {
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeStoryboardId, setActiveStoryboardId] = useState<string | null>(null);
  const [creatingNew, setCreatingNew] = useState(false);

  const projectsQ = useProjects();
  const activeProject = useMemo(
    () => projectsQ.data?.find((p) => p.id === activeProjectId) ?? null,
    [projectsQ.data, activeProjectId],
  );

  const qc = useQueryClient();

  async function del(id: string) {
    if (!confirm("Delete this project and all its storyboards?")) return;
    const { error } = await supabase.from("projects").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Project deleted");
    if (activeProjectId === id) setActiveProjectId(null);
    qc.invalidateQueries({ queryKey: ["projects"] });
  }

  return (
    <div className="min-h-screen flex text-foreground">
      <aside className="w-72 shrink-0 bg-sidebar border-r border-sidebar-border flex flex-col">
        <div className="px-5 py-5 border-b border-sidebar-border">
          <div className="text-base font-bold tracking-tight">CreativeSys</div>
          <div className="text-[11px] text-muted-foreground mt-0.5">
            Creative System Generator
          </div>
        </div>

        <div className="p-3">
          <Button
            className="w-full justify-start"
            variant="default"
            onClick={() => {
              setCreatingNew(true);
              setActiveProjectId(null);
            }}
          >
            <Plus className="w-4 h-4 mr-2" /> New project
          </Button>
        </div>

        <div className="px-3 pb-2 text-[10px] uppercase tracking-wider text-muted-foreground">
          Projects
        </div>
        <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-0.5">
          {projectsQ.isLoading && (
            <div className="text-xs text-muted-foreground px-3 py-2 flex items-center gap-2">
              <Loader2 className="w-3 h-3 animate-spin" /> Loading…
            </div>
          )}
          {projectsQ.data?.length === 0 && !projectsQ.isLoading && (
            <div className="text-xs text-muted-foreground px-3 py-2">
              No projects yet.
            </div>
          )}
          {projectsQ.data?.map((p) => {
            const active = p.id === activeProjectId;
            return (
              <button
                key={p.id}
                onClick={() => {
                  setActiveProjectId(p.id);
                  setCreatingNew(false);
                  setActiveStoryboardId(null);
                }}
                className={cn("side-item", active && "side-item-active")}
              >
                <FolderOpen className="w-4 h-4 shrink-0" />
                <span className="flex-1 truncate">{p.name || "Untitled"}</span>
                {p.strategy && (
                  <span className="text-[9px] text-muted-foreground uppercase">✓</span>
                )}
              </button>
            );
          })}
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto">
        {creatingNew || (!activeProject && !projectsQ.isLoading && (projectsQ.data?.length ?? 0) === 0) ? (
          <div className="p-10 max-w-3xl mx-auto">
            <h1 className="text-2xl font-bold tracking-tight">New project</h1>
            <p className="text-sm text-muted-foreground mt-1 mb-6">
              Give your product a name and paste raw intake material to get started.
            </p>
            <HarvesterTab
              project={null}
              onCreated={(id) => {
                setActiveProjectId(id);
                setCreatingNew(false);
              }}
            />
          </div>
        ) : activeProject ? (
          <div className="max-w-5xl mx-auto p-8 space-y-10">
            <header className="flex items-start justify-between gap-4 pb-4 border-b border-border">
              <div>
                <div className="text-[11px] uppercase tracking-widest text-muted-foreground">
                  Project
                </div>
                <h1 className="text-2xl font-bold tracking-tight">{activeProject.name}</h1>
                <div className="text-xs text-muted-foreground mt-1">
                  {activeProject.category ?? "Uncategorized"}
                  {activeProject.price != null && ` · ${activeProject.price} TND`}
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => del(activeProject.id)}>
                <Trash2 className="w-4 h-4 mr-2" /> Delete
              </Button>
            </header>

            <Section title="Intake" desc="Raw material for this product.">
              <HarvesterTab project={activeProject} onCreated={() => {}} />
            </Section>

            <Section title="Strategy" desc="AI-extracted avatar, desires, angles & hooks.">
              <StrategyTab
                project={activeProject}
                onMatrixReady={(sbId) => setActiveStoryboardId(sbId)}
              />
            </Section>

            <Section title="Storyboards" desc="Editable scene matrix, exports & creator share.">
              <StoryboardTab
                project={activeProject}
                activeStoryboardId={activeStoryboardId}
                setActiveStoryboardId={setActiveStoryboardId}
              />
            </Section>
          </div>
        ) : (
          <div className="p-16 max-w-md mx-auto text-center">
            <div className="mx-auto w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-4">
              <Sparkles className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-semibold">Select a project</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Choose one from the sidebar or create a new project to begin.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

function Section({
  title,
  desc,
  children,
}: {
  title: string;
  desc?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {desc && <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>}
      </div>
      {children}
    </section>
  );
}


// =============================================================
// Harvester tab
// =============================================================
function HarvesterTab({
  project,
  onCreated,
}: {
  project: Project | null;
  onCreated: (id: string) => void;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState(project?.name ?? "");
  const [price, setPrice] = useState(project?.price?.toString() ?? "");
  const [category, setCategory] = useState(project?.category ?? "");
  const [raw, setRaw] = useState(project?.raw_input ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(project?.name ?? "");
    setPrice(project?.price?.toString() ?? "");
    setCategory(project?.category ?? "");
    setRaw(project?.raw_input ?? "");
  }, [project?.id]);

  async function save() {
    if (!name.trim()) return toast.error("Product name is required");
    if (raw.length > 100000) return toast.error("Raw input capped at 100k chars");
    setSaving(true);
    const payload = {
      name: name.trim(),
      price: price ? Number(price) : null,
      category: category || null,
      raw_input: raw,
    };
    if (project) {
      const { error } = await supabase.from("projects").update(payload).eq("id", project.id);
      setSaving(false);
      if (error) return toast.error(error.message);
      toast.success("Intake saved");
      qc.invalidateQueries({ queryKey: ["projects"] });
    } else {
      const { data, error } = await supabase.from("projects").insert(payload).select("id").single();
      setSaving(false);
      if (error) return toast.error(error.message);
      toast.success("Project created");
      qc.invalidateQueries({ queryKey: ["projects"] });
      if (data?.id) onCreated(data.id);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <header>
        <h1 className="text-3xl font-bold hero-text">Input Harvester</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Collect the raw material for one product: metadata plus reviews, specs, and competitor
          copy.
        </p>
      </header>
      <Card className="glass">
        <CardContent className="pt-6 space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="md:col-span-2">
              <Label>Product Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Wireless Cordless Steam Iron" />
            </div>
            <div>
              <Label>Retail Price (TND)</Label>
              <Input type="number" value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Category</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger><SelectValue placeholder="Choose category" /></SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>
              Raw Intake <span className="text-muted-foreground text-xs">({raw.length.toLocaleString()} / 100,000)</span>
            </Label>
            <Textarea
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              rows={16}
              placeholder="Paste customer reviews (Reddit, Amazon, TikTok comments), competitor ad scripts, product spec sheets…"
              className="font-mono text-xs"
            />
          </div>
          <div className="flex justify-end">
            <Button onClick={save} disabled={saving} className="bg-gradient-to-br from-primary to-cyan text-white">
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {project ? "Save Intake" : "Create Project"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// =============================================================
// Strategy tab
// =============================================================
function StrategyTab({
  project,
  onMatrixReady,
}: {
  project: Project | null;
  onMatrixReady: (storyboardId: string) => void;
}) {
  const qc = useQueryClient();
  const analyzeFn = useServerFn(analyzeStrategy);
  const matrixFn = useServerFn(generateMatrix);
  const [running, setRunning] = useState(false);
  const [selectedHooks, setSelectedHooks] = useState<string[]>([]);
  const [skeleton, setSkeleton] = useState("ugc");
  const [triggers, setTriggers] = useState<string[]>(["curiosity"]);
  const [blending, setBlending] = useState(false);

  const strategy = project?.strategy ?? null;

  useEffect(() => {
    setSelectedHooks(strategy?.hooks?.slice(0, 3) ?? []);
  }, [project?.id]);

  if (!project) {
    return <EmptyState msg="Select or create a project first." />;
  }

  async function analyze() {
    if (!project?.raw_input) return toast.error("Add intake material first");
    setRunning(true);
    try {
      const s = await analyzeFn({
        data: {
          name: project.name,
          category: project.category ?? undefined,
          price: project.price ?? undefined,
          raw: project.raw_input,
        },
      });
      const { error } = await supabase.from("projects").update({ strategy: s }).eq("id", project.id);
      if (error) throw error;
      toast.success("Strategy extracted");
      qc.invalidateQueries({ queryKey: ["projects"] });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setRunning(false);
    }
  }

  function toggleHook(h: string) {
    setSelectedHooks((cur) => cur.includes(h) ? cur.filter((x) => x !== h) : [...cur, h]);
  }
  function toggleTrigger(t: string) {
    setTriggers((cur) => cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]);
  }

  async function blend() {
    if (!strategy) return toast.error("Run analysis first");
    if (selectedHooks.length < 1) return toast.error("Select at least one hook");
    setBlending(true);
    try {
      const res = await matrixFn({
        data: {
          projectName: project!.name,
          strategy,
          selectedHooks,
          skeleton,
          triggers,
        },
      });
      // Save the first as the main storyboard; also concatenate as "variants" meta.
      const scenes: Scene[] = (res.variants[0]?.scenes ?? []).map((s, i) => ({
        id: crypto.randomUUID(),
        type: s.type,
        duration: s.duration,
        visual: s.visual,
        camera: s.camera,
        voiceover: s.voiceover,
        overlay: s.overlay,
        _idx: i,
      } as Scene));
      const { data, error } = await supabase
        .from("storyboards")
        .insert({
          project_id: project!.id,
          name: `${project!.name} · Matrix (${new Date().toLocaleString()})`,
          scenes,
          meta: { skeleton, triggers, variants: res.variants },
        })
        .select("id")
        .single();
      if (error) throw error;
      toast.success(`Matrix built · ${res.variants.length} variants`);
      qc.invalidateQueries({ queryKey: ["storyboards", project!.id] });
      if (data?.id) onMatrixReady(data.id);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBlending(false);
    }
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-bold hero-text">Strategy Analyzer</h1>
          <p className="text-muted-foreground text-sm mt-1">
            AI extracts avatar, deep desire, objections, angles & Darija hooks from {project.name}.
          </p>
        </div>
        <Button onClick={analyze} disabled={running} className="bg-gradient-to-br from-primary to-cyan text-white">
          {running ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2" />}
          {strategy ? "Re-run analysis" : "Run analysis"}
        </Button>
      </header>

      {!strategy ? (
        <Card className="glass p-10 text-center text-muted-foreground text-sm">
          No strategy yet — run analysis to extract avatar, desires, objections, angles, hooks, and
          benefits.
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="glass">
            <CardHeader><CardTitle className="text-sm">Avatar</CardTitle></CardHeader>
            <CardContent className="text-sm text-muted-foreground whitespace-pre-wrap">{strategy.avatar}</CardContent>
          </Card>
          <Card className="glass">
            <CardHeader><CardTitle className="text-sm">Deep Desire (Levinger)</CardTitle></CardHeader>
            <CardContent className="text-sm text-muted-foreground whitespace-pre-wrap">{strategy.deep_desire}</CardContent>
          </Card>
          <Card className="glass">
            <CardHeader><CardTitle className="text-sm">Top Objections</CardTitle></CardHeader>
            <CardContent><ul className="text-sm text-muted-foreground list-disc pl-4 space-y-1">
              {strategy.objections.map((o, i) => <li key={i}>{o}</li>)}
            </ul></CardContent>
          </Card>
          <Card className="glass">
            <CardHeader><CardTitle className="text-sm">Best-fit Angles</CardTitle></CardHeader>
            <CardContent><ul className="text-sm space-y-2">
              {strategy.angles.map((a, i) => (
                <li key={i}>
                  <div className="font-medium">{a.name}</div>
                  <div className="text-xs text-muted-foreground">{a.reason}</div>
                </li>
              ))}
            </ul></CardContent>
          </Card>
          <Card className="glass">
            <CardHeader><CardTitle className="text-sm">Benefits</CardTitle></CardHeader>
            <CardContent><ul className="text-sm text-muted-foreground list-disc pl-4 space-y-1">
              {strategy.benefits.map((b, i) => <li key={i}>{b}</li>)}
            </ul></CardContent>
          </Card>
          <Card className="glass md:col-span-2">
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <Wand2 className="w-4 h-4 text-primary" /> Variant Blending
              </CardTitle>
              <CardDescription>
                Pick hooks to A/B test. Only the Hook scene will differ across variants; the
                Demonstration / Trust / CTA scenes stay shared.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <Label className="text-xs uppercase text-muted-foreground">Hooks (Darija)</Label>
                <div className="mt-2 space-y-1.5">
                  {strategy.hooks.map((h) => (
                    <label key={h} className="flex items-start gap-2 p-2 rounded-md hover:bg-white/5 cursor-pointer">
                      <Checkbox checked={selectedHooks.includes(h)} onCheckedChange={() => toggleHook(h)} />
                      <span className="text-sm" dir="rtl">{h}</span>
                    </label>
                  ))}
                </div>
                <details className="mt-2 text-xs text-muted-foreground">
                  <summary className="cursor-pointer">+ Add from swipe library</summary>
                  <div className="mt-1 space-y-1">
                    {DARIJA_HOOKS.map((h) => (
                      <label key={h} className="flex items-center gap-2">
                        <Checkbox checked={selectedHooks.includes(h)} onCheckedChange={() => toggleHook(h)} />
                        <span dir="rtl">{h}</span>
                      </label>
                    ))}
                  </div>
                </details>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label className="text-xs uppercase text-muted-foreground">Skeleton Format</Label>
                  <Select value={skeleton} onValueChange={setSkeleton}>
                    <SelectTrigger className="mt-2"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {SKELETONS.map((s) => (
                        <SelectItem key={s.id} value={s.id}>{s.name} — {s.desc}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs uppercase text-muted-foreground">Psychological Triggers</Label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {TRIGGERS.map((t) => {
                      const on = triggers.includes(t.id);
                      return (
                        <button
                          key={t.id}
                          onClick={() => toggleTrigger(t.id)}
                          className={cn(
                            "text-xs px-3 py-1.5 rounded-full border transition-all",
                            on
                              ? "bg-primary/20 border-primary/60 text-foreground"
                              : "border-border text-muted-foreground hover:border-primary/40",
                          )}
                        >
                          {t.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div className="flex justify-end">
                <Button onClick={blend} disabled={blending} className="bg-gradient-to-br from-primary to-cyan text-white">
                  {blending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Wand2 className="w-4 h-4 mr-2" />}
                  Blend & Generate Script Matrix
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="glass md:col-span-2">
            <CardHeader><CardTitle className="text-sm">12 E-com Angles (priority ref)</CardTitle></CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 gap-2 text-xs">
                {ECOM_ANGLES.map((a) => (
                  <div key={a.id} className="p-2 rounded bg-white/5 border border-border/50">
                    <div className="font-medium">{a.id}. {a.name}</div>
                    <div className="text-muted-foreground">{a.structure}</div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

// =============================================================
// Storyboard tab
// =============================================================
function StoryboardTab({
  project,
  activeStoryboardId,
  setActiveStoryboardId,
}: {
  project: Project | null;
  activeStoryboardId: string | null;
  setActiveStoryboardId: (id: string | null) => void;
}) {
  const qc = useQueryClient();
  const sbQ = useStoryboards(project?.id ?? null);
  const active = sbQ.data?.find((s) => s.id === activeStoryboardId) ?? sbQ.data?.[0] ?? null;

  useEffect(() => {
    if (!activeStoryboardId && sbQ.data?.[0]) setActiveStoryboardId(sbQ.data[0].id);
  }, [sbQ.data]);

  if (!project) return <EmptyState msg="Select a project first." />;

  async function updateScenes(next: Scene[]) {
    if (!active) return;
    const { error } = await supabase.from("storyboards").update({ scenes: next }).eq("id", active.id);
    if (error) toast.error(error.message);
    else qc.invalidateQueries({ queryKey: ["storyboards", project?.id] });
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold hero-text">Storyboard Timeline</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Edit scenes inline. Pacing engine and Darija linter run live.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {sbQ.data && sbQ.data.length > 0 && (
            <Select value={active?.id} onValueChange={setActiveStoryboardId}>
              <SelectTrigger className="w-72"><SelectValue /></SelectTrigger>
              <SelectContent>
                {sbQ.data.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          {active && (
            <>
              <Button variant="secondary" onClick={() => {
                const csv = scenesToCSV(active.scenes);
                downloadFile(`${project?.name}-storyboard.csv`, csv, "text/csv");
              }}>
                <Download className="w-4 h-4 mr-2" /> CSV
              </Button>
              <Button variant="secondary" onClick={() => {
                const html = briefHTML({
                  projectName: project!.name,
                  category: project!.category ?? undefined,
                  price: project!.price ?? undefined,
                  strategy: project!.strategy,
                  scenes: active.scenes,
                  storyboardName: active.name,
                });
                openPrintable(html);
              }}>
                <FileDown className="w-4 h-4 mr-2" /> PDF Brief
              </Button>
              <Link
                to="/share/$id"
                params={{ id: active.id }}
                target="_blank"
              >
                <Button className="bg-gradient-to-br from-primary to-cyan text-white">
                  <Share2 className="w-4 h-4 mr-2" /> UGC Creator View
                </Button>
              </Link>
            </>
          )}
        </div>
      </header>

      {sbQ.isLoading ? (
        <div className="text-muted-foreground text-sm flex gap-2 items-center">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading storyboards…
        </div>
      ) : !active ? (
        <Card className="glass p-10 text-center text-muted-foreground text-sm">
          No storyboards yet. Go to Strategy Analyzer → Blend & Generate.
        </Card>
      ) : (
        <SceneEditor scenes={active.scenes} onChange={updateScenes} />
      )}
    </div>
  );
}

function SceneEditor({
  scenes,
  onChange,
}: {
  scenes: Scene[];
  onChange: (next: Scene[]) => void;
}) {
  function patch(id: string, patch: Partial<Scene>) {
    onChange(scenes.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }
  function move(idx: number, dir: -1 | 1) {
    const j = idx + dir;
    if (j < 0 || j >= scenes.length) return;
    const next = [...scenes];
    [next[idx], next[j]] = [next[j], next[idx]];
    onChange(next);
  }
  function del(id: string) {
    onChange(scenes.filter((s) => s.id !== id));
  }
  function add() {
    onChange([
      ...scenes,
      {
        id: crypto.randomUUID(),
        type: "Scene",
        duration: 5,
        visual: "",
        camera: "",
        voiceover: "",
      },
    ]);
  }

  const total = scenes.reduce((a, s) => a + (s.duration || 0), 0);

  return (
    <div className="space-y-4">
      <div className="text-xs text-muted-foreground">
        Total duration: <span className="text-foreground font-medium">{total}s</span> · {scenes.length} scenes
      </div>
      {scenes.map((scene, i) => (
        <SceneCard
          key={scene.id}
          idx={i}
          scene={scene}
          onChange={(p) => patch(scene.id, p)}
          onUp={() => move(i, -1)}
          onDown={() => move(i, 1)}
          onDelete={() => del(scene.id)}
        />
      ))}
      <Button variant="secondary" onClick={add}>
        <Plus className="w-4 h-4 mr-2" /> Add scene
      </Button>
    </div>
  );
}

function SceneCard({
  idx,
  scene,
  onChange,
  onUp,
  onDown,
  onDelete,
}: {
  idx: number;
  scene: Scene;
  onChange: (p: Partial<Scene>) => void;
  onUp: () => void;
  onDown: () => void;
  onDelete: () => void;
}) {
  const p = pacing(scene.voiceover, scene.duration);
  const fusha = findFushaTerms(scene.voiceover);

  const typeColor: Record<string, string> = {
    Hook: "from-fuchsia-500/30 to-primary/20",
    Problem: "from-rose-500/25 to-orange-500/15",
    Demonstration: "from-primary/25 to-cyan/25",
    Trust: "from-emerald-500/25 to-cyan/20",
    CTA: "from-amber-500/30 to-rose-500/20",
  };

  return (
    <Card className={cn("glass overflow-hidden")}>
      <div className={cn("h-1 bg-gradient-to-r", typeColor[scene.type] ?? "from-primary/30 to-cyan/30")} />
      <CardContent className="pt-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="text-[10px]">#{idx + 1}</Badge>
          <Input
            value={scene.type}
            onChange={(e) => onChange({ type: e.target.value })}
            className="h-8 w-40"
          />
          <div className="flex items-center gap-1">
            <Label className="text-[10px] uppercase text-muted-foreground">Duration</Label>
            <Input
              type="number"
              value={scene.duration}
              onChange={(e) => onChange({ duration: Number(e.target.value) })}
              className="h-8 w-16"
            />
            <span className="text-[10px] text-muted-foreground">s</span>
          </div>
          <div className="ml-auto flex items-center gap-1">
            {p.alert && (
              <Badge className="bg-warn/20 text-warn border border-warn/40">
                <AlertTriangle className="w-3 h-3 mr-1" /> PACING ALERT: TOO MUCH COPY
              </Badge>
            )}
            <Badge variant="outline" className="text-[10px]">{p.words}w · {p.wps.toFixed(2)} wps</Badge>
            <Button size="icon" variant="ghost" onClick={onUp}><ArrowUp className="w-4 h-4" /></Button>
            <Button size="icon" variant="ghost" onClick={onDown}><ArrowDown className="w-4 h-4" /></Button>
            <Button size="icon" variant="ghost" onClick={onDelete}><Trash2 className="w-4 h-4" /></Button>
          </div>
        </div>
        <div className="grid md:grid-cols-2 gap-3">
          <div>
            <Label className="text-[10px] uppercase text-muted-foreground">Visual Description</Label>
            <Textarea rows={3} value={scene.visual} onChange={(e) => onChange({ visual: e.target.value })} />
          </div>
          <div>
            <Label className="text-[10px] uppercase text-muted-foreground">Camera Angle</Label>
            <Textarea rows={3} value={scene.camera} onChange={(e) => onChange({ camera: e.target.value })} />
          </div>
        </div>
        <div>
          <Label className="text-[10px] uppercase text-muted-foreground">Voiceover Script (Darija)</Label>
          <Textarea
            rows={4}
            value={scene.voiceover}
            onChange={(e) => onChange({ voiceover: e.target.value })}
            className="font-medium"
            dir="rtl"
          />
          {fusha.length > 0 && (
            <div className="mt-2 p-2 rounded-md bg-warn/10 border border-warn/30 text-xs space-y-1">
              <div className="text-warn font-medium flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" /> Fusha detected — swap to Darija:
              </div>
              {fusha.slice(0, 6).map((h, i) => (
                <div key={i} className="text-muted-foreground">
                  <span dir="rtl" className="text-foreground">{h.term}</span> → {h.suggestions.map((s) => (
                    <span key={s} dir="rtl" className="text-cyan mr-1">{s}</span>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
        <div>
          <Label className="text-[10px] uppercase text-muted-foreground">On-screen Overlay (optional)</Label>
          <Input value={scene.overlay ?? ""} onChange={(e) => onChange({ overlay: e.target.value })} />
        </div>
      </CardContent>
    </Card>
  );
}

function EmptyState({ msg }: { msg: string }) {
  return (
    <Card className="glass p-10 text-center">
      <div className="mx-auto w-12 h-12 rounded-full bg-primary/15 flex items-center justify-center mb-3">
        <BadgeCheck className="w-5 h-5 text-primary" />
      </div>
      <p className="text-sm text-muted-foreground">{msg}</p>
    </Card>
  );
}
