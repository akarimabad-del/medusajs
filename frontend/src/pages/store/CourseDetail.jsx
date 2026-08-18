import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Lock, PlayCircle, FileArrowDown, ArrowLeft, PaperPlaneTilt } from "@phosphor-icons/react";
import { api, dkk, mediaUrl, formatApiError } from "@/lib/api";
import { useCustomerAuth } from "@/store/CustomerAuthContext";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

function youtubeEmbed(url) {
  const m = (url || "").match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : url;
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
  const { customer, authHeaders } = useCustomerAuth();
  const navigate = useNavigate();

  const token = searchParams.get("adgang") || localStorage.getItem(`course_access_${slug}`) || "";

  useEffect(() => {
    if (searchParams.get("adgang")) localStorage.setItem(`course_access_${slug}`, searchParams.get("adgang"));
    const headers = localStorage.getItem("customer_token") ? { Authorization: `Bearer ${localStorage.getItem("customer_token")}` } : {};
    api.get(`/courses/${slug}`, { params: token ? { adgang: token } : {}, headers })
      .then((r) => {
        setCourse(r.data);
        const first = r.data.sections?.[0]?.lessons?.[0];
        if (first && !first.locked) setActive(first);
      })
      .catch(() => setNotFound(true));
  }, [slug, customer]);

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

  const locked = course.price > 0 && !course.sections?.some((s) => s.lessons?.some((l) => !l.locked));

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
      await api.post(`/courses/${course.id}/comments`, { ...comment, lesson_id: active?.id });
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

          {active && !active.locked ? (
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
                    <p className="text-sm font-semibold mb-1.5">{s.title}</p>
                    <div className="divide-y divide-border border-t border-b border-border">
                      {(s.lessons || []).map((l, li) => (
                        <button
                          key={l.id || li}
                          data-testid={`lesson-${si}-${li}`}
                          onClick={() => !l.locked && setActive(l)}
                          disabled={l.locked}
                          className={`w-full flex items-center gap-2 py-2.5 text-left text-sm transition-colors ${l.locked ? "text-muted-foreground cursor-not-allowed" : active?.id === l.id ? "font-semibold" : "hover:text-foreground"} ${active?.id === l.id ? "text-foreground" : ""}`}
                        >
                          {l.locked ? <Lock weight="light" className="w-4 h-4 shrink-0" /> : <PlayCircle weight="light" className="w-4 h-4 shrink-0" />}
                          {l.title}
                        </button>
                      ))}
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
