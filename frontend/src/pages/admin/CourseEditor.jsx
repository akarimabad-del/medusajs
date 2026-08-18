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
const newLesson = () => ({ id: uid(), title: "Ny lektion", youtube_url: "", text: "", files: [] });
const newSub = () => ({ id: uid(), title: "Nyt undermodul", lessons: [] });
const newSection = () => ({ id: uid(), title: "Nyt modul", lessons: [], subsections: [], quiz: [] });
const newQuestion = () => ({ id: uid(), question: "", options: ["", ""], correct: 0 });

function LessonFields({ lesson, onChange, onDelete, onUploadFile, testid }) {
  const fileRef = useRef(null);
  return (
    <div className="border border-border p-4 space-y-3" data-testid={testid}>
      <div className="flex items-center gap-3">
        <Input data-testid={`${testid}-title`} value={lesson.title} onChange={(e) => onChange({ title: e.target.value })} className="rounded-sm h-9 text-sm flex-1" placeholder="Lektionstitel" />
        <button type="button" data-testid={`${testid}-delete`} onClick={onDelete} className="p-1.5 text-muted-foreground hover:text-destructive transition-colors">
          <Trash className="w-4 h-4" />
        </button>
      </div>
      <div>
        <Label className="text-xs text-muted-foreground">YouTube URL</Label>
        <Input data-testid={`${testid}-youtube`} placeholder="https://www.youtube.com/watch?v=…" value={lesson.youtube_url} onChange={(e) => onChange({ youtube_url: e.target.value })} className="mt-1 rounded-sm h-9 text-sm" />
      </div>
      <div>
        <Label className="text-xs text-muted-foreground">Tekst / noter</Label>
        <Textarea rows={3} value={lesson.text} onChange={(e) => onChange({ text: e.target.value })} className="mt-1 rounded-sm text-sm" />
      </div>
      <div>
        <Label className="text-xs text-muted-foreground">Filer (delt med kursisten)</Label>
        <div className="mt-1 space-y-2">
          {(lesson.files || []).map((f, fi) => (
            <div key={fi} className="flex items-center gap-2 text-sm border border-border px-3 py-2">
              <span className="flex-1 truncate">{f.name || f.url}</span>
              <button type="button" onClick={() => onChange({ files: lesson.files.filter((_, j) => j !== fi) })} className="text-muted-foreground hover:text-destructive transition-colors">
                <Trash className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" data-testid={`${testid}-file-upload`} onClick={() => fileRef.current?.click()} className="rounded-sm">
            <Upload className="w-3.5 h-3.5 mr-1" /> Upload fil
          </Button>
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadFile(file);
              e.target.value = "";
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default function CourseEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const imageRef = useRef(null);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (id && id !== "ny") {
      api.get("/admin/courses").then((r) => {
        const c = r.data.find((x) => x.id === id);
        if (c) setForm({ ...c, price: c.price || "", sections: (c.sections || []).map((s) => ({ subsections: [], quiz: [], ...s })) });
      }).catch(() => {});
    }
  }, [id]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setSection = (si, patch) => set("sections", form.sections.map((s, i) => (i === si ? { ...s, ...patch } : s)));
  const setSub = (si, bi, patch) =>
    set("sections", form.sections.map((s, i) => (i === si ? { ...s, subsections: (s.subsections || []).map((sub, j) => (j === bi ? { ...sub, ...patch } : sub)) } : s)));
  const setQuizQ = (si, qi, patch) =>
    set("sections", form.sections.map((s, i) => (i === si ? { ...s, quiz: (s.quiz || []).map((q, j) => (j === qi ? { ...q, ...patch } : q)) } : s)));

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

  const uploadFile = (file, lesson, applyFiles) => {
    upload(file, (url) => applyFiles({ files: [...(lesson.files || []), { name: file.name, url }] }));
  };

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
            <div>
              <h2 className="font-semibold">Moduler, undermoduler og lektioner</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Modul → undermodul → lektion. Hvert modul kan have quiz-spørgsmål, og kursister kan stille spørgsmål (Q&A) og skrive kommentarer pr. modul.</p>
            </div>
            <Button type="button" variant="outline" size="sm" data-testid="add-section" onClick={() => set("sections", [...form.sections, newSection()])} className="rounded-sm shrink-0">
              <Plus className="w-3.5 h-3.5 mr-1" /> Tilføj modul
            </Button>
          </div>

          {form.sections.map((s, si) => (
            <div key={s.id} className="bg-card border border-border" data-testid={`section-${si}`}>
              <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-muted/50 flex-wrap">
                <Input data-testid={`section-title-${si}`} value={s.title} onChange={(e) => setSection(si, { title: e.target.value })} className="rounded-sm h-9 text-sm font-medium max-w-xs" />
                <div className="flex-1" />
                <Button type="button" variant="outline" size="sm" data-testid={`add-lesson-${si}`} onClick={() => setSection(si, { lessons: [...(s.lessons || []), newLesson()] })} className="rounded-sm">
                  <Plus className="w-3.5 h-3.5 mr-1" /> Lektion
                </Button>
                <Button type="button" variant="outline" size="sm" data-testid={`add-subsection-${si}`} onClick={() => setSection(si, { subsections: [...(s.subsections || []), newSub()] })} className="rounded-sm">
                  <Plus className="w-3.5 h-3.5 mr-1" /> Undermodul
                </Button>
                <Button type="button" variant="outline" size="sm" data-testid={`add-quiz-${si}`} onClick={() => setSection(si, { quiz: [...(s.quiz || []), newQuestion()] })} className="rounded-sm">
                  <Plus className="w-3.5 h-3.5 mr-1" /> Spørgsmål
                </Button>
                <button type="button" data-testid={`delete-section-${si}`} onClick={() => set("sections", form.sections.filter((_, i) => i !== si))} className="p-1.5 text-muted-foreground hover:text-destructive transition-colors">
                  <Trash className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 space-y-3">
                {(s.lessons || []).map((l, li) => (
                  <LessonFields
                    key={l.id}
                    lesson={l}
                    testid={`lesson-${si}-${li}`}
                    onChange={(patch) => setSection(si, { lessons: s.lessons.map((x, j) => (j === li ? { ...x, ...patch } : x)) })}
                    onDelete={() => setSection(si, { lessons: s.lessons.filter((_, j) => j !== li) })}
                    onUploadFile={(file) => uploadFile(file, l, (fp) => setSection(si, { lessons: s.lessons.map((x, j) => (j === li ? { ...x, ...fp } : x)) }))}
                  />
                ))}
                {(s.subsections || []).map((sub, bi) => (
                  <div key={sub.id} className="border border-dashed border-border p-4 space-y-3" data-testid={`subsection-${si}-${bi}`}>
                    <div className="flex items-center gap-3">
                      <Input data-testid={`subsection-title-${si}-${bi}`} value={sub.title} onChange={(e) => setSub(si, bi, { title: e.target.value })} className="rounded-sm h-9 text-sm font-medium max-w-xs" placeholder="Undermodul-titel" />
                      <div className="flex-1" />
                      <Button type="button" variant="outline" size="sm" data-testid={`add-sublesson-${si}-${bi}`} onClick={() => setSub(si, bi, { lessons: [...(sub.lessons || []), newLesson()] })} className="rounded-sm">
                        <Plus className="w-3.5 h-3.5 mr-1" /> Lektion
                      </Button>
                      <button type="button" data-testid={`delete-subsection-${si}-${bi}`} onClick={() => setSection(si, { subsections: s.subsections.filter((_, j) => j !== bi) })} className="p-1.5 text-muted-foreground hover:text-destructive transition-colors">
                        <Trash className="w-4 h-4" />
                      </button>
                    </div>
                    {(sub.lessons || []).map((l, li) => (
                      <LessonFields
                        key={l.id}
                        lesson={l}
                        testid={`sublesson-${si}-${bi}-${li}`}
                        onChange={(patch) => setSub(si, bi, { lessons: sub.lessons.map((x, j) => (j === li ? { ...x, ...patch } : x)) })}
                        onDelete={() => setSub(si, bi, { lessons: sub.lessons.filter((_, j) => j !== li) })}
                        onUploadFile={(file) => uploadFile(file, l, (fp) => setSub(si, bi, { lessons: sub.lessons.map((x, j) => (j === li ? { ...x, ...fp } : x)) }))}
                      />
                    ))}
                  </div>
                ))}
                {(s.quiz || []).map((q, qi) => (
                  <div key={q.id} className="border border-border bg-accent/20 p-4 space-y-3" data-testid={`quiz-q-${si}-${qi}`}>
                    <div className="flex items-center gap-3">
                      <Input data-testid={`quiz-question-${si}-${qi}`} value={q.question} onChange={(e) => setQuizQ(si, qi, { question: e.target.value })} className="rounded-sm h-9 text-sm flex-1" placeholder="Quiz-spørgsmål" />
                      <button type="button" data-testid={`quiz-delete-${si}-${qi}`} onClick={() => setSection(si, { quiz: s.quiz.filter((_, j) => j !== qi) })} className="p-1.5 text-muted-foreground hover:text-destructive transition-colors">
                        <Trash className="w-4 h-4" />
                      </button>
                    </div>
                    {(q.options || []).map((opt, oi) => (
                      <div key={oi} className="flex items-center gap-2">
                        <input type="radio" name={`correct-${s.id}-${q.id}`} checked={q.correct === oi} onChange={() => setQuizQ(si, qi, { correct: oi })} data-testid={`quiz-correct-${si}-${qi}-${oi}`} title="Markér som korrekt svar" />
                        <Input value={opt} onChange={(e) => setQuizQ(si, qi, { options: q.options.map((o, j) => (j === oi ? e.target.value : o)) })} className="rounded-sm h-9 text-sm flex-1" placeholder={`Svarmulighed ${oi + 1}`} />
                        {(q.options || []).length > 2 && (
                          <button type="button" onClick={() => setQuizQ(si, qi, { options: q.options.filter((_, j) => j !== oi), correct: q.correct >= oi && q.correct > 0 ? q.correct - 1 : q.correct })} className="text-muted-foreground hover:text-destructive transition-colors">
                            <Trash className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    <Button type="button" variant="outline" size="sm" data-testid={`quiz-add-option-${si}-${qi}`} onClick={() => setQuizQ(si, qi, { options: [...(q.options || []), ""] })} className="rounded-sm">
                      <Plus className="w-3.5 h-3.5 mr-1" /> Svarmulighed
                    </Button>
                    <p className="text-xs text-muted-foreground">Markér det korrekte svar med radioknappen til venstre.</p>
                  </div>
                ))}
                {(s.lessons || []).length === 0 && (s.subsections || []).length === 0 && (s.quiz || []).length === 0 && (
                  <p className="text-xs text-muted-foreground">Tomt modul — tilføj lektioner, undermoduler eller quiz-spørgsmål.</p>
                )}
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
