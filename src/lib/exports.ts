export type Scene = {
  id: string;
  type: string;
  duration: number;
  visual: string;
  camera: string;
  voiceover: string;
  overlay?: string;
};

function csvEscape(v: unknown): string {
  const s = String(v ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function scenesToCSV(scenes: Scene[]): string {
  const header = ["Scene #", "Start (s)", "End (s)", "Visual", "Voiceover", "Overlay"];
  const rows: string[] = [header.join(",")];
  let t = 0;
  scenes.forEach((s, i) => {
    const start = t;
    const end = t + (s.duration || 0);
    t = end;
    rows.push(
      [i + 1, start, end, s.visual, s.voiceover, s.overlay ?? ""].map(csvEscape).join(","),
    );
  });
  return rows.join("\n");
}

export function downloadFile(filename: string, content: string, mime = "text/plain") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function briefHTML(opts: {
  projectName: string;
  category?: string;
  price?: number;
  strategy: unknown;
  scenes: Scene[];
  storyboardName: string;
}) {
  const strat = opts.strategy as
    | {
        avatar?: string;
        deep_desire?: string;
        objections?: string[];
        angles?: { name: string; reason: string }[];
        hooks?: string[];
        benefits?: string[];
      }
    | null;
  const scenesRows = opts.scenes
    .map(
      (s, i) => `
    <tr>
      <td>${i + 1}</td>
      <td>${escapeHTML(s.type)}</td>
      <td>${s.duration}s</td>
      <td>${escapeHTML(s.visual)}</td>
      <td>${escapeHTML(s.camera)}</td>
      <td dir="rtl">${escapeHTML(s.voiceover)}</td>
    </tr>`,
    )
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHTML(
    opts.projectName,
  )} · Brief</title>
  <style>
    body{font-family:-apple-system,Inter,system-ui,sans-serif;color:#111;padding:32px;max-width:960px;margin:0 auto;}
    h1{margin:0 0 4px;}h2{border-bottom:1px solid #ddd;padding-bottom:6px;margin-top:28px;}
    table{width:100%;border-collapse:collapse;margin-top:8px;font-size:13px;}
    th,td{border:1px solid #ddd;padding:8px;vertical-align:top;text-align:left;}
    th{background:#f4f4f5;}
    .tag{display:inline-block;background:#eef;padding:2px 8px;border-radius:6px;margin:2px;font-size:12px;}
    @media print{.noprint{display:none}}
  </style></head><body>
  <div class="noprint" style="margin-bottom:16px"><button onclick="window.print()">Print / Save PDF</button></div>
  <h1>${escapeHTML(opts.projectName)}</h1>
  <div>Category: ${escapeHTML(opts.category ?? "-")} · Price: ${opts.price ?? "-"} TND</div>
  <h2>Storyboard: ${escapeHTML(opts.storyboardName)}</h2>
  <h2>Avatar</h2><p>${escapeHTML(strat?.avatar ?? "-")}</p>
  <h2>Deep Desire</h2><p>${escapeHTML(strat?.deep_desire ?? "-")}</p>
  <h2>Objections</h2><ul>${(strat?.objections ?? []).map((o) => `<li>${escapeHTML(o)}</li>`).join("")}</ul>
  <h2>Angles</h2><ul>${(strat?.angles ?? []).map((a) => `<li><b>${escapeHTML(a.name)}</b> — ${escapeHTML(a.reason)}</li>`).join("")}</ul>
  <h2>Hooks</h2><div>${(strat?.hooks ?? []).map((h) => `<span class="tag" dir="rtl">${escapeHTML(h)}</span>`).join("")}</div>
  <h2>Benefits</h2><ul>${(strat?.benefits ?? []).map((b) => `<li>${escapeHTML(b)}</li>`).join("")}</ul>
  <h2>Scene Timeline</h2>
  <table><thead><tr><th>#</th><th>Type</th><th>Dur</th><th>Visual</th><th>Camera</th><th>Voiceover</th></tr></thead>
  <tbody>${scenesRows}</tbody></table>
  </body></html>`;
}

function escapeHTML(s: string): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function openPrintable(html: string) {
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(html);
  w.document.close();
}
