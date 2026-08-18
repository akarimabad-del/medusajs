import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, PencilSimple, Trash, EnvelopeOpen } from "@phosphor-icons/react";
import { api, dkk, formatApiError } from "@/lib/api";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export default function AdminCourses() {
  const [courses, setCourses] = useState(null);
  const [comments, setComments] = useState([]);
  const [enabled, setEnabled] = useState(false);
  const [settings, setSettings] = useState(null);
  const navigate = useNavigate();

  const load = () => {
    api.get("/admin/courses").then((r) => setCourses(r.data)).catch(() => setCourses([]));
    api.get("/admin/course-comments").then((r) => setComments(r.data)).catch(() => {});
    api.get("/admin/course-qa").then((r) => setQa(r.data)).catch(() => {});
    api.get("/admin/settings").then((r) => {
      setSettings(r.data);
      setEnabled(!!r.data.courses_enabled);
    }).catch(() => {});
  };

  useEffect(() => { load(); }, []);

  const toggleModule = async (v) => {
    try {
      await api.put("/admin/settings", { ...settings, courses_enabled: v });
      setEnabled(v);
      toast.success(v ? "Kursusmodulet er aktiveret — 'Kurser' vises i shoppen" : "Kursusmodulet er deaktiveret");
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const del = async (c) => {
    if (!window.confirm(`Slet kurset "${c.title}"?`)) return;
    await api.delete(`/admin/courses/${c.id}`);
    toast.success("Kursus slettet");
    load();
  };

  const markRead = async (m) => {
    await api.patch(`/admin/course-comments/${m.id}/read`);
    load();
  };

  const delComment = async (m) => {
    if (!window.confirm("Slet kommentaren?")) return;
    await api.delete(`/admin/course-comments/${m.id}`);
    toast.success("Kommentar slettet");
    load();
  };

  const [qa, setQa] = useState([]);
  const [answers, setAnswers] = useState({});

  const answerQa = async (m) => {
    const answer = (answers[m.id] || "").trim();
    if (!answer) return;
    try {
      await api.post(`/admin/course-qa/${m.id}/answer`, { answer });
      toast.success("Svar gemt — synligt på kursets side");
      setAnswers((a) => ({ ...a, [m.id]: "" }));
      load();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const delQa = async (m) => {
    if (!window.confirm("Slet spørgsmålet?")) return;
    await api.delete(`/admin/course-qa/${m.id}`);
    toast.success("Spørgsmål slettet");
    load();
  };

  return (
    <div data-testid="admin-courses-page">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold">Kurser</h1>
        <Button data-testid="new-course-button" onClick={() => navigate("/admin/kurser/ny")} className="rounded-sm">
          <Plus className="w-4 h-4 mr-2" /> Nyt kursus
        </Button>
      </div>

      <div className="bg-card border border-border p-5 mb-6 flex items-center justify-between" data-testid="course-module-toggle">
        <div>
          <p className="font-medium text-sm">Kursusmodul aktivt</p>
          <p className="text-xs text-muted-foreground mt-0.5">Når aktivt vises "Kurser" i shoppens menu, og kunder kan se og købe kurser.</p>
        </div>
        <Switch data-testid="courses-enabled-switch" checked={enabled} onCheckedChange={toggleModule} />
      </div>

      <div className="bg-card border border-border mb-10">
        {courses === null ? (
          <div className="p-5 space-y-3">{[1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : courses.length === 0 ? (
          <p className="p-12 text-sm text-muted-foreground text-center" data-testid="no-courses-text">Ingen kurser endnu. Opret dit første kursus.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Titel</TableHead>
                <TableHead>Pris</TableHead>
                <TableHead>Sektioner</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-24 text-right">Handlinger</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {courses.map((c) => (
                <TableRow key={c.id} data-testid={`course-row-${c.slug}`}>
                  <TableCell className="font-medium">{c.title}</TableCell>
                  <TableCell>{c.price > 0 ? dkk(c.price) : "Gratis"}</TableCell>
                  <TableCell>{c.sections?.length || 0}</TableCell>
                  <TableCell><Badge variant={c.published ? "default" : "secondary"}>{c.published ? "Udgivet" : "Skjult"}</Badge></TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <button data-testid={`edit-course-${c.slug}`} onClick={() => navigate(`/admin/kurser/${c.id}`)} className="p-2 text-muted-foreground hover:text-foreground transition-colors">
                        <PencilSimple className="w-4 h-4" />
                      </button>
                      <button data-testid={`delete-course-${c.slug}`} onClick={() => del(c)} className="p-2 text-muted-foreground hover:text-destructive transition-colors">
                        <Trash className="w-4 h-4" />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <h2 className="text-xl font-semibold mb-4">Kommentarer fra kursister</h2>
      {comments.length === 0 ? (
        <div className="bg-card border border-border p-12 text-center text-sm text-muted-foreground" data-testid="no-course-comments">Ingen kommentarer endnu.</div>
      ) : (
        <div className="space-y-3">
          {comments.map((m) => (
            <div key={m.id} data-testid={`course-comment-${m.id}`} className={`bg-card border p-5 ${m.read ? "border-border" : "border-primary/40"}`}>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-3 mb-1 flex-wrap">
                    <p className="font-semibold text-sm">{m.name}</p>
                    <span className="text-xs text-muted-foreground">{m.email}</span>
                    <Badge variant="outline" className="text-[10px]">{m.course_title}</Badge>
                    {!m.read && <Badge>Ny</Badge>}
                  </div>
                  <p className="text-sm text-muted-foreground whitespace-pre-line">{m.text}</p>
                  <p className="text-xs text-muted-foreground mt-2">{new Date(m.created_at).toLocaleString("da-DK")}</p>
                </div>
                <div className="flex gap-1 shrink-0">
                  {!m.read && (
                    <button data-testid={`read-comment-${m.id}`} onClick={() => markRead(m)} className="p-2 text-muted-foreground hover:text-foreground transition-colors" title="Markér som læst">
                      <EnvelopeOpen className="w-4 h-4" />
                    </button>
                  )}
                  <button data-testid={`delete-comment-${m.id}`} onClick={() => delComment(m)} className="p-2 text-muted-foreground hover:text-destructive transition-colors" title="Slet">
                    <Trash className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <h2 className="text-xl font-semibold mb-4 mt-10">Spørgsmål fra kursister (Q&A)</h2>
      {qa.length === 0 ? (
        <div className="bg-card border border-border p-12 text-center text-sm text-muted-foreground" data-testid="no-course-qa">Ingen spørgsmål endnu.</div>
      ) : (
        <div className="space-y-3" data-testid="course-qa-list">
          {qa.map((m) => (
            <div key={m.id} data-testid={`course-qa-${m.id}`} className={`bg-card border p-5 ${m.answer ? "border-border" : "border-primary/40"}`}>
              <div className="flex items-center gap-3 mb-1 flex-wrap">
                <p className="font-semibold text-sm">{m.name}</p>
                <span className="text-xs text-muted-foreground">{m.email}</span>
                <Badge variant="outline" className="text-[10px]">{m.course_title}</Badge>
                {!m.answer && <Badge>Afventer svar</Badge>}
              </div>
              <p className="text-sm whitespace-pre-line">{m.question}</p>
              {m.answer && (
                <div className="mt-3 pl-3 border-l-2 border-primary/40">
                  <p className="text-xs font-semibold mb-0.5">Dit svar</p>
                  <p className="text-sm text-muted-foreground whitespace-pre-line">{m.answer}</p>
                </div>
              )}
              <div className="flex gap-2 mt-3">
                <Textarea rows={2} data-testid={`qa-answer-input-${m.id}`} placeholder={m.answer ? "Rediger svar…" : "Skriv svar…"} value={answers[m.id] || ""} onChange={(e) => setAnswers((a) => ({ ...a, [m.id]: e.target.value }))} className="rounded-sm text-sm" />
              </div>
              <div className="flex gap-2 mt-2">
                <Button size="sm" data-testid={`qa-answer-save-${m.id}`} onClick={() => answerQa(m)} disabled={!(answers[m.id] || "").trim()} className="rounded-sm">Gem svar</Button>
                <Button size="sm" variant="outline" data-testid={`qa-delete-${m.id}`} onClick={() => delQa(m)} className="rounded-sm">Slet</Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
