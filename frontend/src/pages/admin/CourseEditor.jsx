import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Plus, Trash, Upload } from "@phosphor-icons/react";
import { api, mediaUrl, formatApiError } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

const uid = () => Math.random().toString(36).slice(2, 10);

const EMPTY = { title: "", slug: "", description: "", image: "", price: "", published: true, sections: [] };

export default function CourseEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const imageRef = useRef(null);
  const fileRefs = useRef({});
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (id && id !== "ny") {
      api.get("/admin/courses").then((r) => {
        const c = r.data.find((x) => x.id === id);
        if (c) setForm({ ...c, price: c.price || "" });
      }).catch(() => {});
    }
  }, [id]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const upload = async (file, cb) => {
    if (!file) return;
    try {
      const data = new FormData();
      data.append("file", file);
      const r = await api.post("/admin/upload", data);
      cb(r.data.url);
      toast.success("Fil uploadet");
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const setSection = (si, patch) => set("sections", form.sections.map((s, i) => (i === si ? { ...s, ...patch } : s)));
  const setLesson = (si, li, patch) =>
    set("sections", form.sections.map((s, i) => (i === si ? { ...s, lessons: s.lessons.map((l, j) => (j === li ? { ...l, ...patch } : l)) } : s)));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    const payload = { ...form, price: parseFloat(form.price) || 0, slug: form.slug || undefined };
    try {
      if (id && id !== "ny") {
        await api.put(`/admin/courses/${id}`, payload);
        toast.success("Kursus opdateret");
      } else {
        const r = await api.post("/admin/courses", payload);
        toast.success("Kursus oprettet");
        navigate(`/admin/kurser/${r.data.id}`, { replace: true });
        return;
      }
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-4xl" data-testid="course-editor">
      <button onClick={() => navigate("/admin/kurser")} data-testid="back-to-courses" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4 transition-colors">
        <ArrowLeft className="w-4 h-4" /> Tilbage til kurser
      </button>
      <h1 className="text-2xl font-semibold mb-6">{id && id !== "ny" ? "Rediger kursus" : "Nyt kursus"}</h1>

      <form onSubmit={save} className="space-y-6">
        <div className="bg-card border border-border p-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <Label>Titel</Label>
              <Input data-testid="course-title" required value={form.title} onChange={(e) => set("title", e.target.value)} className="mt-1.5 rounded-sm" />
            </div>
            <div>
              <Label>Pris (DKK — 0 = gratis)</Label>
              <Input type="number" step="0.01" min="0" data-testid="course-price" value={form.price} onChange={(e) => set("price", e.target.value)} className="mt-1.5 rounded-sm" />
            </div>
          </div>
          <div>
            <Label>Beskrivelse</Label>
            <Textarea data-testid="course-description" rows={4} value={form.description} onChange={(e) => set("description", e.target.value)} className="mt-1.5 rounded-sm" />
          </div>
          <div>
            <Label>Coverbillede</Label>
            <div className="flex items-center gap-3 mt-1.5">
              {form.image ? <img src={mediaUrl(form.image)} alt="" className="w-24 aspect-video object-cover bg-muted" /> : <div className="w-24 aspect-video bg-muted border border-dashed border-border" />}
              <div className="flex-1 space-y-2">
                <Input data-testid="course-image-url" placeholder="Billede-URL" value={form.image} onChange={(e) => set("image", e.target.value)} className="rounded-sm h-9 text-sm" />
                <Button type="button" variant="outline" size="sm" data-testid="course-image-upload" onClick={() => imageRef.current?.click()} className="rounded-sm">
                  <Upload className="w-3.5 h-3.5 mr-1" /> Upload
                </Button>
                <input ref={imageRef} type="file" accept="image/*" className="hidden" onChange={(e) => upload(e.target.files?.[0], (url) => set("image", url))} />
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <Label>Udgivet (synlig i shoppen)</Label>
            <Switch data-testid="course-published" checked={form.published} onCheckedChange={(v) => set("published", v)} />
          </div>
        </div>

        <div className="space-y-4" data-testid="sections-editor">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Sektioner og lektioner</h2>
            <Button type="button" variant="outline" size="sm" data-testid="add-section" onClick={() => set("sections", [...form.sections, { id: uid(), title: "Ny sektion", lessons: [] }])} className="rounded-sm">
              <Plus className="w-3.5 h-3.5 mr-1" /> Tilføj sektion
            </Button>
          </div>

          {form.sections.map((s, si) => (
            <div key={s.id} className="bg-card border border-border" data-testid={`section-${si}`}>
              <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-muted/50">
                <Input data-testid={`section-title-${si}`} value={s.title} onChange={(e) => setSection(si, { title: e.target.value })} className="rounded-sm h-9 text-sm font-medium max-w-xs" />
                <div className="flex-1" />
                <Button type="button" variant="outline" size="sm" data-testid={`add-lesson-${si}`} onClick={() => setSection(si, { lessons: [...s.lessons, { id: uid(), title: "Ny lektion", youtube_url: "", text: "", files: [] }] })} className="rounded-sm">
                  <Plus className="w-3.5 h-3.5 mr-1" /> Lektion
                </Button>
                <button type="button" data-testid={`delete-section-${si}`} onClick={() => set("sections", form.sections.filter((_, i) => i !== si))} className="p-1.5 text-muted-foreground hover:text-destructive transition-colors">
                  <Trash className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 space-y-3">
                {s.lessons.length === 0 && <p className="text-xs text-muted-foreground">Ingen lektioner endnu.</p>}
                {s.lessons.map((l, li) => (
                  <div key={l.id} className="border border-border p-4 space-y-3" data-testid={`lesson-${si}-${li}`}>
                    <div className="flex items-center gap-3">
                      <Input data-testid={`lesson-title-${si}-${li}`} value={l.title} onChange={(e) => setLesson(si, li, { title: e.target.value })} className="rounded-sm h-9 text-sm flex-1" placeholder="Lektionstitel" />
                      <button type="button" data-testid={`delete-lesson-${si}-${li}`} onClick={() => setSection(si, { lessons: s.lessons.filter((_, j) => j !== li) })} className="p-1.5 text-muted-foreground hover:text-destructive transition-colors">
                        <Trash className="w-4 h-4" />
                      </button>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">YouTube URL</Label>
                      <Input data-testid={`lesson-youtube-${si}-${li}`} placeholder="https://www.youtube.com/watch?v=…" value={l.youtube_url} onChange={(e) => setLesson(si, li, { youtube_url: e.target.value })} className="mt-1 rounded-sm h-9 text-sm" />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Tekst / noter</Label>
                      <Textarea rows={3} value={l.text} onChange={(e) => setLesson(si, li, { text: e.target.value })} className="mt-1 rounded-sm text-sm" />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Filer (delt med kursisten)</Label>
                      <div className="mt-1 space-y-2">
                        {(l.files || []).map((f, fi) => (
                          <div key={fi} className="flex items-center gap-2 text-sm border border-border px-3 py-2">
                            <span className="flex-1 truncate">{f.name || f.url}</span>
                            <button type="button" onClick={() => setLesson(si, li, { files: l.files.filter((_, j) => j !== fi) })} className="text-muted-foreground hover:text-destructive transition-colors">
                              <Trash className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                        <Button type="button" variant="outline" size="sm" data-testid={`lesson-file-upload-${si}-${li}`} onClick={() => fileRefs.current[`${si}-${li}`]?.click()} className="rounded-sm">
                          <Upload className="w-3.5 h-3.5 mr-1" /> Upload fil
                        </Button>
                        <input
                          ref={(el) => (fileRefs.current[`${si}-${li}`] = el)}
                          type="file"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            upload(file, (url) => setLesson(si, li, { files: [...(l.files || []), { name: file.name, url }] }));
                            e.target.value = "";
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <Button type="submit" data-testid="save-course" disabled={busy} className="rounded-sm">
          {busy ? "Gemmer…" : "Gem kursus"}
        </Button>
      </form>
    </div>
  );
}
