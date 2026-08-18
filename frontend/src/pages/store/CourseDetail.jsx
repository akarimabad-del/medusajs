import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Lock, PlayCircle, FileArrowDown, ArrowLeft, PaperPlaneTilt, Question } from "@phosphor-icons/react";
import { api, dkk, mediaUrl, formatApiError } from "@/lib/api";
import { useCustomerAuth } from "@/store/CustomerAuthContext";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

function youtubeEmbed(url) {
  const m = (url || "").match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : url;
}

function LessonRow({ l, active, onSelect, testid, indent }) {
  return (
    <button
      data-testid={testid}
      onClick={() => !l.locked && onSelect({ kind: "lesson", ...l })}
      disabled={l.locked}
      className={`w-full flex items-center gap-2 py-2.5 text-left text-sm transition-colors ${indent ? "pl-4" : ""} ${l.locked ? "text-muted-foreground cursor-not-allowed" : active?.kind === "lesson" && active?.id === l.id ? "font-semibold" : "hover:text-foreground"}`}
    >
      {l.locked ? <Lock weight="light" className="w-4 h-4 shrink-0" /> : <PlayCircle weight="light" className="w-4 h-4 shrink-0" />}
      {l.title}
    </button>
  );
}

function QuizPlayer({ section }) {
  const [answers, setAnswers] = useState({});
  const [done, setDone] = useState(false);
  const qs = section.quiz || [];

  useEffect(() => {
    setAnswers({});
    setDone(false);
  }, [section.id]);

  const answered = Object.keys(answers).length;
  const score = qs.filter((q) => answers[q.id] === q.correct).length;

  return (
    <div className="mb-10" data-testid="quiz-player">
      <h2 className="font-serif text-2xl mb-2">Quiz — {section.title}</h2>
      <p className="text-sm text-muted-foreground mb-6">Test din viden fra modulet. {qs.length} spørgsmål.</p>
      <div className="space-y-6">
        {qs.map((q, qi) => (
          <div key={q.id} className="border border-border p-5" data-testid={`quiz-question-${qi}`}>
            <p className="font-medium text-sm mb-3">{qi + 1}. {q.question}</p>
            <div className="space-y-2">
              {(q.options || []).map((opt, oi) => {
                const chosen = answers[q.id] === oi;
                const showCorrect = done && oi === q.correct;
                const showWrong = done && chosen && oi !== q.correct;
                return (
                  <button
                    key={oi}
                    type="button"
                    data-testid={`quiz-option-${qi}-${oi}`}
                    disabled={done}
                    onClick={() => setAnswers((a) => ({ ...a, [q.id]: oi }))}
                    className={`w-full text-left text-sm border px-4 py-2.5 transition-colors ${
                      showCorrect ? "border-green-600 bg-green-50 text-green-800" : showWrong ? "border-destructive bg-destructive/10 text-destructive" : chosen ? "border-primary bg-accent/60" : "border-border hover:bg-accent/40"
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      {!done ? (
        <button data-testid="quiz-submit" disabled={answered < qs.length} onClick={() => setDone(true)} className="mt-6 bg-primary text-primary-foreground px-8 py-3 text-sm tracking-wide hover:opacity-90 transition-opacity disabled:opacity-50">
          Se resultat ({answered}/{qs.length} besvaret)
        </button>
      ) : (
        <div className="mt-6 border border-border p-5 text-center" data-testid="quiz-result">
          <p className="font-serif text-2xl mb-1">{score} ud af {qs.length} rigtige</p>
          <p className="text-sm text-muted-foreground mb-4">{score === qs.length ? "Perfekt! Du har styr på modulet." : "Se videoerne igen og prøv igen."}</p>
          <button data-testid="quiz-retry" onClick={() => { setAnswers({}); setDone(false); }} className="text-sm underline underline-offset-4 text-muted-foreground hover:text-foreground transition-colors">
            Prøv igen
          </button>
        </div>
      )}
    </div>
  );
}

export default function CourseDetail() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const [course, setCourse] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [active, setActive] = useState(null);
  const [busy, setBusy] = useState(false);
  const [comment, setComment] = useState({ name: "", email: "", text: "" });
  const [commentBusy, setCommentBusy] = useState(false);
  const [qaList, setQaList] = useState(null);
  const [qaForm, setQaForm] = useState({ name: "", email: "", question: "", section_id: "" });
  const [qaBusy, setQaBusy] = useState(false);
  const { customer, authHeaders } = useCustomerAuth();
  const navigate = useNavigate();

  const token = searchParams.get("adgang") || localStorage.getItem(`course_access_${slug}`) || "";

  useEffect(() => {
    if (searchParams.get("adgang")) localStorage.setItem(`course_access_${slug}`, searchParams.get("adgang"));
    const headers = localStorage.getItem("customer_token") ? { Authorization: `Bearer ${localStorage.getItem("customer_token")}` } : {};
    api.get(`/courses/${slug}`, { params: token ? { adgang: token } : {}, headers })
      .then((r) => {
        setCourse(r.data);
        const first = r.data.sections?.[0]?.lessons?.[0] || r.data.sections?.[0]?.subsections?.[0]?.lessons?.[0];
        if (first && !first.locked) setActive({ kind: "lesson", sid: r.data.sections[0].id, ...first });
      })
      .catch(() => setNotFound(true));
  }, [slug, customer]);

  const loadQa = () => {
    if (!course) return;
    const headers = localStorage.getItem("customer_token") ? { Authorization: `Bearer ${localStorage.getItem("customer_token")}` } : {};
    api.get(`/courses/${course.id}/qa`, { params: token ? { adgang: token } : {}, headers }).then((r) => setQaList(r.data)).catch(() => setQaList([]));
  };

  useEffect(() => {
    if (!course) return;
    const access = course.price <= 0 || course.sections?.some((s) => s.lessons?.some((l) => !l.locked) || (s.subsections || []).some((sub) => sub.lessons?.some((l) => !l.locked)));
    if (access) loadQa();
    else setQaList([]);
  }, [course]);

  if (notFound) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-32 text-center" data-testid="course-not-found">
        <p className="font-serif text-3xl mb-4">Kurset blev ikke fundet</p>
        <Link to="/kurser" className="text-muted-foreground underline underline-offset-4">Til kursoversigten</Link>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="max-w-5xl mx-auto px-6 py-16 space-y-4">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const hasAccess = course.price <= 0 || course.sections?.some((s) => s.lessons?.some((l) => !l.locked) || (s.subsections || []).some((sub) => sub.lessons?.some((l) => !l.locked)));
  const locked = !hasAccess;

  const moduleTitle = (sid) => course.sections?.find((s) => s.id === sid)?.title || "";

  const sendQA = async (e) => {
    e.preventDefault();
    setQaBusy(true);
    try {
      const headers = localStorage.getItem("customer_token") ? { Authorization: `Bearer ${localStorage.getItem("customer_token")}` } : {};
      await api.post(
        `/courses/${course.id}/qa`,
        { name: qaForm.name || customer?.name || "", email: qaForm.email || customer?.email || "", question: qaForm.question, section_id: qaForm.section_id || null },
        { params: token ? { adgang: token } : {}, headers }
      );
      toast.success("Dit spørgsmål er sendt! Vi svarer her på siden.");
      setQaForm({ name: "", email: "", question: "", section_id: "" });
      loadQa();
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setQaBusy(false);
    }
  };

  const buy = async () => {
    if (!customer) {
      toast.info("Log ind eller opret en konto for at købe kurset");
      navigate("/min-konto");
      return;
    }
    setBusy(true);
    try {
      const r = await api.post("/checkout-course", { course_id: course.id }, { headers: authHeaders() });
      if (r.data.free) {
        toast.success("Du har nu adgang til kurset!");
        window.location.assign(r.data.access_url);
      } else {
        window.location.assign(r.data.payment_url);
      }
    } catch (err) {
      toast.error(formatApiError(err));
      setBusy(false);
    }
  };

  const sendComment = async (e) => {
    e.preventDefault();
    setCommentBusy(true);
    try {
      await api.post(`/courses/${course.id}/comments`, { ...comment, lesson_id: active?.kind === "lesson" ? active.id : null, section_id: active?.sid || null });
      toast.success("Tak for din kommentar! Den er sendt til os.");
      setComment({ name: "", email: "", text: "" });
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setCommentBusy(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 lg:px-12 py-12" data-testid="course-page">
      <Link to="/kurser" data-testid="back-to-courses" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8">
        <ArrowLeft weight="light" className="w-4 h-4" /> Alle kurser
      </Link>

      <div className="grid lg:grid-cols-3 gap-12">
        <div className="lg:col-span-2">
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl tracking-tighter font-light mb-4">{course.title}</h1>
          {course.description && <p className="text-muted-foreground leading-relaxed mb-8 whitespace-pre-line">{course.description}</p>}

          {active?.kind === "quiz" ? (
            <QuizPlayer section={active.section} />
          ) : active && !active.locked ? (
            <div data-testid="lesson-player" className="mb-10">
              {active.youtube_url && (
                <div className="relative pb-[56.25%] h-0 overflow-hidden bg-black mb-4">
                  <iframe src={youtubeEmbed(active.youtube_url)} title={active.title} className="absolute inset-0 w-full h-full border-0" allowFullScreen />
                </div>
              )}
              <h2 className="font-serif text-2xl mb-2">{active.title}</h2>
              {active.text && <p className="text-muted-foreground leading-relaxed whitespace-pre-line mb-4">{active.text}</p>}
              {active.files?.length > 0 && (
                <div className="space-y-2" data-testid="lesson-files">
                  <p className="text-xs tracking-[0.2em] uppercase font-semibold">Materiale</p>
                  {active.files.map((f, i) => (
                    <a key={i} href={mediaUrl(f.url)} target="_blank" rel="noreferrer" data-testid={`lesson-file-${i}`} className="flex items-center gap-2 text-sm border border-border p-3 hover:bg-accent transition-colors">
                      <FileArrowDown weight="light" className="w-4 h-4" /> {f.name || "Download fil"}
                    </a>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="border border-border bg-muted/50 p-10 text-center mb-10" data-testid="course-locked-box">
              <Lock weight="light" className="w-10 h-10 mx-auto mb-4 text-muted-foreground" />
              <p className="font-serif text-2xl mb-2">{course.price > 0 ? "Dette kursus kræver køb" : "Vælg en lektion for at starte"}</p>
              {course.price > 0 && <p className="text-muted-foreground text-sm">Få adgang til alle videoer og materialer for {dkk(course.price)}</p>}
            </div>
          )}

          <div className="border-t border-border pt-10" data-testid="comment-section">
            <h3 className="font-serif text-2xl mb-2">Skriv en kommentar</h3>
            <p className="text-sm text-muted-foreground mb-6">Spørgsmål eller feedback til os om kurset? Skriv her — kun vi kan se din kommentar.</p>
            <form onSubmit={sendComment} className="space-y-4" data-testid="comment-form">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="cn">Navn</Label>
                  <Input id="cn" data-testid="comment-name" required value={comment.name} onChange={(e) => setComment((f) => ({ ...f, name: e.target.value }))} className="mt-1.5 rounded-sm" />
                </div>
                <div>
                  <Label htmlFor="ce">E-mail</Label>
                  <Input id="ce" type="email" data-testid="comment-email" required value={comment.email} onChange={(e) => setComment((f) => ({ ...f, email: e.target.value }))} className="mt-1.5 rounded-sm" />
                </div>
              </div>
              <div>
                <Label htmlFor="ct">Kommentar</Label>
                <Textarea id="ct" data-testid="comment-text" rows={4} required value={comment.text} onChange={(e) => setComment((f) => ({ ...f, text: e.target.value }))} className="mt-1.5 rounded-sm" />
              </div>
              <button type="submit" data-testid="comment-submit" disabled={commentBusy} className="bg-primary text-primary-foreground px-8 py-3.5 text-sm tracking-wide flex items-center gap-2 hover:-translate-y-0.5 hover:shadow-md transition-all duration-300 disabled:opacity-50">
                <PaperPlaneTilt weight="light" className="w-4 h-4" /> {commentBusy ? "Sender…" : "Send kommentar"}
              </button>
            </form>
          </div>

          <div className="border-t border-border pt-10 mt-10" data-testid="qa-section">
            <h3 className="font-serif text-2xl mb-2">Spørgsmål & svar</h3>
            <p className="text-sm text-muted-foreground mb-6">Stil et spørgsmål til et modul — vi svarer her på siden, så alle kursister kan læse med.</p>
            {qaList === null ? (
              <p className="text-sm text-muted-foreground">Indlæser…</p>
            ) : (
              <>
                {qaList.length > 0 && (
                  <div className="space-y-3 mb-8">
                    {qaList.map((q) => (
                      <div key={q.id} className="border border-border p-4" data-testid={`qa-item-${q.id}`}>
                        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                          <p className="text-sm font-medium">{q.name}</p>
                          {q.section_id && moduleTitle(q.section_id) && <Badge variant="outline" className="text-[10px]">{moduleTitle(q.section_id)}</Badge>}
                          <span className="text-xs text-muted-foreground">{new Date(q.created_at).toLocaleDateString("da-DK")}</span>
                        </div>
                        <p className="text-sm whitespace-pre-line">{q.question}</p>
                        {q.answer ? (
                          <div className="mt-3 pl-3 border-l-2 border-primary/40" data-testid={`qa-answer-${q.id}`}>
                            <p className="text-xs font-semibold mb-0.5">Svar fra os</p>
                            <p className="text-sm text-muted-foreground whitespace-pre-line">{q.answer}</p>
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground mt-2 italic">Afventer svar</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {hasAccess ? (
                  <form onSubmit={sendQA} className="space-y-4" data-testid="qa-form">
                    <div>
                      <Label htmlFor="qa-modul">Modul (valgfri)</Label>
                      <select id="qa-modul" data-testid="qa-module-select" value={qaForm.section_id} onChange={(e) => setQaForm((f) => ({ ...f, section_id: e.target.value }))} className="mt-1.5 w-full border border-border bg-white px-3 py-2.5 text-sm rounded-sm outline-none">
                        <option value="">Generelt om kurset</option>
                        {(course.sections || []).map((s) => (
                          <option key={s.id} value={s.id}>{s.title}</option>
                        ))}
                      </select>
                    </div>
                    {!customer && (
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="qan">Navn</Label>
                          <Input id="qan" data-testid="qa-name" required value={qaForm.name} onChange={(e) => setQaForm((f) => ({ ...f, name: e.target.value }))} className="mt-1.5 rounded-sm" />
                        </div>
                        <div>
                          <Label htmlFor="qae">E-mail</Label>
                          <Input id="qae" type="email" data-testid="qa-email" required value={qaForm.email} onChange={(e) => setQaForm((f) => ({ ...f, email: e.target.value }))} className="mt-1.5 rounded-sm" />
                        </div>
                      </div>
                    )}
                    <div>
                      <Label htmlFor="qaq">Spørgsmål</Label>
                      <Textarea id="qaq" data-testid="qa-question" rows={3} required value={qaForm.question} onChange={(e) => setQaForm((f) => ({ ...f, question: e.target.value }))} className="mt-1.5 rounded-sm" />
                    </div>
                    <button type="submit" data-testid="qa-submit" disabled={qaBusy} className="bg-primary text-primary-foreground px-8 py-3.5 text-sm tracking-wide flex items-center gap-2 hover:-translate-y-0.5 hover:shadow-md transition-all duration-300 disabled:opacity-50">
                      <PaperPlaneTilt weight="light" className="w-4 h-4" /> {qaBusy ? "Sender…" : "Stil spørgsmål"}
                    </button>
                  </form>
                ) : (
                  <p className="text-sm text-muted-foreground border border-border p-4" data-testid="qa-locked">
                    Log ind og få adgang til kurset for at stille spørgsmål og læse Q&A.
                  </p>
                )}
              </>
            )}
          </div>
        </div>

        <div>
          <div className="border border-border bg-card sticky top-24">
            {course.image && <img src={mediaUrl(course.image)} alt={course.title} className="w-full aspect-[16/9] object-cover" />}
            <div className="p-6">
              {locked ? (
                <div className="space-y-4" data-testid="buy-course-form">
                  <p className="font-serif text-3xl">{dkk(course.price)}</p>
                  {customer ? (
                    <>
                      <button onClick={buy} data-testid="buy-course-button" disabled={busy} className="w-full bg-primary text-primary-foreground px-8 py-3.5 text-sm tracking-wide hover:opacity-90 transition-opacity disabled:opacity-50">
                        {busy ? "Opretter betaling…" : "Køb adgang"}
                      </button>
                      <p className="text-xs text-muted-foreground text-center">Sikker betaling via QuickPay · Kurset låses til din konto ({customer.email})</p>
                    </>
                  ) : (
                    <>
                      <Link to="/min-konto" data-testid="buy-login-required" className="block text-center w-full bg-primary text-primary-foreground px-8 py-3.5 text-sm tracking-wide hover:opacity-90 transition-opacity">
                        Log ind for at købe
                      </Link>
                      <p className="text-xs text-muted-foreground text-center">Kurser kræver en kundekonto — kurset låses til din konto</p>
                    </>
                  )}
                </div>
              ) : (
                <p className="text-sm text-green-700 font-medium mb-4" data-testid="course-access-note">
                  {course.price > 0 ? "Du har adgang til dette kursus" : "Gratis kursus — alle lektioner er åbne"}
                </p>
              )}

              <div className="mt-2" data-testid="lesson-list">
                <p className="text-xs tracking-[0.2em] uppercase font-semibold mb-3">Indhold</p>
                {(course.sections || []).map((s, si) => (
                  <div key={s.id || si} className="mb-4">
                    <p className="text-sm font-semibold mb-1.5" data-testid={`module-title-${si}`}>{s.title}</p>
                    <div className="divide-y divide-border border-t border-b border-border">
                      {(s.lessons || []).map((l, li) => (
                        <LessonRow key={l.id || li} l={l} active={active} testid={`lesson-${si}-${li}`} onSelect={(a) => setActive({ ...a, sid: s.id })} />
                      ))}
                      {(s.subsections || []).map((sub, bi) => (
                        <div key={sub.id || bi}>
                          <p className="py-2.5 text-xs tracking-[0.15em] uppercase text-muted-foreground" data-testid={`submodule-title-${si}-${bi}`}>{sub.title}</p>
                          {(sub.lessons || []).map((l, li) => (
                            <LessonRow key={l.id || li} l={l} active={active} testid={`sublesson-${si}-${bi}-${li}`} indent onSelect={(a) => setActive({ ...a, sid: s.id })} />
                          ))}
                        </div>
                      ))}
                      {(s.quiz || []).length > 0 && (
                        <button
                          data-testid={`quiz-open-${si}`}
                          onClick={() => setActive({ kind: "quiz", section: s, si })}
                          className={`w-full flex items-center gap-2 py-2.5 text-left text-sm transition-colors ${active?.kind === "quiz" && active.si === si ? "font-semibold text-foreground" : "hover:text-foreground"}`}
                        >
                          <Question weight="light" className="w-4 h-4 shrink-0" /> Quiz: {s.quiz.length} spørgsmål
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
