import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  LayoutDashboard,
  Sparkles,
  FileText,
  Film,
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
  BadgeCheck,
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

type Tab = "dashboard" | "harvester" | "strategy" | "storyboard";

const TABS: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "dashboard", label: "Dashboard & Projects", icon: LayoutDashboard },
  { id: "harvester", label: "Input Harvester", icon: FileText },
  { id: "strategy", label: "Strategy Analyzer", icon: Sparkles },
  { id: "storyboard", label: "Storyboard Timeline", icon: Film },
];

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
  const [tab, setTab] = useState<Tab>("dashboard");
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeStoryboardId, setActiveStoryboardId] = useState<string | null>(null);

  const projectsQ = useProjects();
  const activeProject = useMemo(
    () => projectsQ.data?.find((p) => p.id === activeProjectId) ?? null,
    [projectsQ.data, activeProjectId],
  );

  return (
    <div className="min-h-screen flex text-foreground">
      <aside className="w-64 shrink-0 bg-sidebar border-r border-sidebar-border p-4 flex flex-col gap-1">
        <div className="px-2 py-3 mb-2">
          <div className="text-lg font-bold hero-text">CreativeSys</div>
          <div className="text-[11px] text-muted-foreground uppercase tracking-wider">
            Creative System Generator
          </div>
        </div>
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn("side-item text-left", active && "side-item-active")}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}

        <div className="mt-auto pt-4 border-t border-sidebar-border text-[11px] text-muted-foreground px-2">
          {activeProject ? (
            <>
              <div className="font-semibold text-foreground truncate">{activeProject.name}</div>
              <div className="truncate">Active project</div>
            </>
          ) : (
            <div>No project selected</div>
          )}
        </div>
      </aside>

      <main className="flex-1 p-8 overflow-y-auto">
        {tab === "dashboard" && (
          <DashboardTab
            projects={projectsQ.data ?? []}
            loading={projectsQ.isLoading}
            activeProjectId={activeProjectId}
            onSelect={(id) => {
              setActiveProjectId(id);
              setActiveStoryboardId(null);
            }}
            onOpen={(id, dest) => {
              setActiveProjectId(id);
              setActiveStoryboardId(null);
              setTab(dest);
            }}
          />
        )}
        {tab === "harvester" && (
          <HarvesterTab
            project={activeProject}
            onCreated={(id) => {
              setActiveProjectId(id);
              setTab("strategy");
            }}
          />
        )}
        {tab === "strategy" && (
          <StrategyTab
            project={activeProject}
            onMatrixReady={(sbId) => {
              setActiveStoryboardId(sbId);
              setTab("storyboard");
            }}
          />
        )}
        {tab === "storyboard" && (
          <StoryboardTab
            project={activeProject}
            activeStoryboardId={activeStoryboardId}
            setActiveStoryboardId={setActiveStoryboardId}
          />
        )}
      </main>
    </div>
  );
}

// =============================================================
// Dashboard tab
// =============================================================
function DashboardTab({
  projects,
  loading,
  activeProjectId,
  onSelect,
  onOpen,
}: {
  projects: Project[];
  loading: boolean;
  activeProjectId: string | null;
  onSelect: (id: string) => void;
  onOpen: (id: string, dest: Tab) => void;
}) {
  const qc = useQueryClient();

  async function del(id: string) {
    if (!confirm("Delete this project and all its storyboards?")) return;
    const { error } = await supabase.from("projects").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Project deleted");
      qc.invalidateQueries({ queryKey: ["projects"] });
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-bold hero-text">Projects</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Every intake becomes a strategy brief, then a storyboard matrix.
          </p>
        </div>
        <Button
          onClick={() => onOpen("", "harvester")}
          className="bg-gradient-to-br from-primary to-cyan text-white"
        >
          <Plus className="w-4 h-4 mr-2" /> New Project
        </Button>
      </header>

      {loading ? (
        <div className="flex items-center text-muted-foreground gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading…
        </div>
      ) : projects.length === 0 ? (
        <Card className="glass p-12 text-center">
          <div className="mx-auto w-14 h-14 rounded-full bg-primary/15 flex items-center justify-center mb-4">
            <Sparkles className="w-6 h-6 text-primary" />
          </div>
          <h3 className="text-lg font-semibold">Kick off your first project</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Head to <span className="text-foreground font-medium">Input Harvester</span> to paste
            reviews, competitor copy and specs.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => (
            <Card
              key={p.id}
              className={cn(
                "glass cursor-pointer transition-all group",
                p.id === activeProjectId && "glow-indigo",
              )}
              onClick={() => onSelect(p.id)}
            >
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-base">{p.name}</CardTitle>
                    <CardDescription className="text-xs">
                      {p.category ?? "—"} · {p.price ?? "—"} TND
                    </CardDescription>
                  </div>
                  <Badge variant="outline" className="text-[10px]">
                    {p.strategy ? "Strategy ready" : "Draft"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground line-clamp-3">
                  {p.raw_input?.slice(0, 180) || "No intake yet"}
                </p>
                <div className="flex gap-2 flex-wrap">
                  <Button size="sm" variant="secondary" onClick={(e) => { e.stopPropagation(); onOpen(p.id, "harvester"); }}>
                    Intake
                  </Button>
                  <Button size="sm" variant="secondary" onClick={(e) => { e.stopPropagation(); onOpen(p.id, "strategy"); }}>
                    Strategy
                  </Button>
                  <Button size="sm" variant="secondary" onClick={(e) => { e.stopPropagation(); onOpen(p.id, "storyboard"); }}>
                    Storyboards
                  </Button>
                  <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); del(p.id); }}>
                    <Trash2 className="w-3.5 h-3.5" />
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
