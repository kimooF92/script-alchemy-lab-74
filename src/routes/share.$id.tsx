import { createFileRoute, notFound } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Check, Film, Camera, MessageSquareQuote, Volume2 } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Scene } from "@/lib/exports";

export const Route = createFileRoute("/share/$id")({
  head: () => ({
    meta: [
      { title: "Creator Brief · CreativeSys" },
      { name: "robots", content: "noindex" },
      { name: "description", content: "Step-by-step storyboard for the UGC creator." },
    ],
  }),
  component: SharePage,
  notFoundComponent: () => (
    <div className="p-8 text-center text-muted-foreground">Storyboard not found.</div>
  ),
});

type Storyboard = {
  id: string;
  name: string;
  scenes: Scene[];
  project_id: string;
};

type Project = { id: string; name: string; category: string | null };

function useStoryboard(id: string) {
  return useQuery({
    queryKey: ["share-storyboard", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("storyboards")
        .select("id, name, scenes, project_id")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      const proj = await supabase
        .from("projects")
        .select("id, name, category")
        .eq("id", data.project_id)
        .maybeSingle();
      return { sb: data as Storyboard, project: (proj.data ?? null) as Project | null };
    },
  });
}

function SharePage() {
  const { id } = Route.useParams();
  const q = useStoryboard(id);
  const [done, setDone] = useState<Record<string, boolean>>({});

  if (q.isLoading) return <div className="p-6 text-muted-foreground">Loading brief…</div>;
  if (q.error) return <div className="p-6 text-destructive">{(q.error as Error).message}</div>;
  const { sb, project } = q.data!;

  const total = sb.scenes.reduce((a, s) => a + s.duration, 0);
  const doneCount = sb.scenes.filter((s) => done[s.id]).length;

  return (
    <div className="min-h-screen">
      <div className="max-w-lg mx-auto p-4 pb-24">
        <div className="glass p-5 mb-4">
          <div className="text-[11px] uppercase tracking-widest text-cyan mb-1">Creator Brief</div>
          <div className="text-xl font-bold">{project?.name ?? "Project"}</div>
          <div className="text-xs text-muted-foreground">{sb.name}</div>
          <div className="mt-3 flex items-center gap-3 text-xs">
            <Badge variant="outline">{total}s total</Badge>
            <Badge variant="outline">{sb.scenes.length} scenes</Badge>
            <Badge className="bg-success/20 text-success border border-success/40">
              {doneCount}/{sb.scenes.length} filmed
            </Badge>
          </div>
        </div>

        <div className="space-y-3">
          {sb.scenes.map((s, i) => {
            const isDone = !!done[s.id];
            return (
              <Card key={s.id} className={cn("glass", isDone && "opacity-60")}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Badge variant="outline">#{i + 1}</Badge>
                      <Film className="w-4 h-4 text-primary" /> {s.type} · {s.duration}s
                    </CardTitle>
                    <Button
                      size="sm"
                      variant={isDone ? "secondary" : "default"}
                      onClick={() => setDone((d) => ({ ...d, [s.id]: !d[s.id] }))}
                    >
                      <Check className="w-4 h-4 mr-1" /> {isDone ? "Filmed" : "Mark filmed"}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {s.visual && (
                    <div>
                      <div className="text-[10px] uppercase text-muted-foreground mb-1">Visual</div>
                      <div>{s.visual}</div>
                    </div>
                  )}
                  {s.camera && (
                    <div>
                      <div className="text-[10px] uppercase text-muted-foreground mb-1 flex items-center gap-1">
                        <Camera className="w-3 h-3" /> Camera
                      </div>
                      <div>{s.camera}</div>
                    </div>
                  )}
                  {s.voiceover && (
                    <div className="p-3 rounded-md bg-primary/10 border border-primary/30">
                      <div className="text-[10px] uppercase text-primary mb-1 flex items-center gap-1">
                        <Volume2 className="w-3 h-3" /> Read this aloud (Darija)
                      </div>
                      <div className="text-base leading-relaxed font-medium" dir="rtl">
                        {s.voiceover}
                      </div>
                    </div>
                  )}
                  {s.overlay && (
                    <div>
                      <div className="text-[10px] uppercase text-muted-foreground mb-1 flex items-center gap-1">
                        <MessageSquareQuote className="w-3 h-3" /> On-screen text
                      </div>
                      <div className="text-cyan">{s.overlay}</div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// avoid unused import warning
void useMutation;
void useQueryClient;
