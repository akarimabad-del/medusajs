import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import grapesjs from "grapesjs";
import presetWebpage from "grapesjs-preset-webpage";
import "grapesjs/dist/css/grapes.min.css";
import { ArrowLeft, FloppyDisk, Eye } from "@phosphor-icons/react";
import { api, formatApiError } from "@/lib/api";
import { registerDariusBlocks } from "@/pages/admin/builderBlocks";
import { toast } from "sonner";

export default function PageBuilder() {
  const { id } = useParams();
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const editorRef = useRef(null);
  const [page, setPage] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api.get(`/admin/pages/${id}`).then(async (r) => {
      if (cancelled) return;
      setPage(r.data);
      const editor = grapesjs.init({
        container: containerRef.current,
        height: "100%",
        width: "auto",
        storageManager: false,
        plugins: [presetWebpage],
        pluginsOpts: { [presetWebpage]: {} },
        canvas: {
          styles: [
            "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400..900;1,400..900&family=Manrope:wght@200..800&display=swap",
          ],
        },
      });
      window.__gjs = editor;
      registerDariusBlocks(editor).then(() => {
        if (cancelled) return;
        editor.setComponents(r.data.html || `<section style="max-width:960px;margin:0 auto;padding:4rem 1.5rem;font-family:Manrope,sans-serif;"><h1 style="font-family:'Playfair Display',serif;font-size:2.5rem;font-weight:400;">${r.data.title}</h1><p style="line-height:1.8;color:#57534E;">Begynd at bygge din side her…</p></section>`);
        if (r.data.css) editor.setStyle(r.data.css);
        editorRef.current = editor;
      });
    }).catch((e) => toast.error(formatApiError(e)));

    return () => {
      cancelled = true;
      editorRef.current?.destroy();
      editorRef.current = null;
    };
  }, [id]);

  const save = async () => {
    if (!editorRef.current || !page) return;
    setSaving(true);
    try {
      await api.put(`/admin/pages/${id}`, {
        title: page.title,
        slug: page.slug,
        html: editorRef.current.getHtml(),
        css: editorRef.current.getCss(),
        published: page.published,
        in_menu: page.in_menu,
      });
      toast.success("Siden er gemt");
    } catch (e) {
      toast.error(formatApiError(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col builder-shell" data-testid="page-builder">
      <div className="h-14 bg-card border-b border-border flex items-center justify-between px-4 shrink-0">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate("/admin/sider")} data-testid="builder-back" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" /> Tilbage
          </button>
          <span className="text-sm font-semibold" data-testid="builder-page-title">{page?.title || "…"}</span>
          {page && <span className="text-xs text-muted-foreground">/side/{page.slug}</span>}
        </div>
        <div className="flex items-center gap-2">
          {page?.published && (
            <a href={`/side/${page.slug}`} target="_blank" rel="noreferrer" data-testid="builder-preview" className="flex items-center gap-1.5 text-sm px-4 py-2 border border-border rounded-sm hover:bg-accent transition-colors">
              <Eye className="w-4 h-4" /> Vis side
            </a>
          )}
          <button
            onClick={save}
            disabled={saving}
            data-testid="builder-save"
            className="flex items-center gap-1.5 text-sm px-4 py-2 bg-primary text-primary-foreground rounded-sm hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            <FloppyDisk className="w-4 h-4" /> {saving ? "Gemmer…" : "Gem"}
          </button>
        </div>
      </div>
      <div ref={containerRef} className="flex-1 overflow-hidden" />
    </div>
  );
}
