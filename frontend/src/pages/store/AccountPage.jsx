import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, dkk, formatApiError } from "@/lib/api";
import { useCustomerAuth } from "@/store/CustomerAuthContext";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const STATUS_DA = {
  pending: "Afventer betaling",
  paid: "Betalt",
  processing: "Under behandling",
  shipped: "Afsendt",
  completed: "Gennemført",
  cancelled: "Annulleret",
  refunded: "Refunderet",
  payment_failed: "Betaling fejlet",
};

export default function AccountPage() {
  const { customer, loading, login, register, logout, authHeaders } = useCustomerAuth();
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [orders, setOrders] = useState(null);
  const [courses, setCourses] = useState(null);

  useEffect(() => {
    if (!customer) return;
    api.get("/shop/my/orders", { headers: authHeaders() }).then((r) => setOrders(r.data)).catch(() => setOrders([]));
    api.get("/shop/my/courses", { headers: authHeaders() }).then((r) => setCourses(r.data)).catch(() => setCourses([]));
  }, [customer]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "forgot") {
        await api.post("/shop/auth/forgot", { email });
        setForgotSent(true);
        setBusy(false);
        return;
      }
      if (mode === "login") await login(email, password);
      else await register(name, email, password);
    } catch (err) {
      setError(formatApiError(err));
      setBusy(false);
    }
  };

  if (loading) return <div className="max-w-3xl mx-auto px-6 py-24 text-center text-muted-foreground">Indlæser…</div>;

  if (!customer) {
    return (
      <div className="max-w-md mx-auto px-6 py-20" data-testid="account-auth">
        <h1 className="font-serif text-4xl tracking-tighter font-light mb-8">Min konto</h1>
        <div className="flex gap-2 mb-6">
          <button data-testid="account-tab-login" onClick={() => { setMode("login"); setError(""); }} className={`flex-1 py-2.5 text-sm border transition-colors ${mode === "login" ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-accent"}`}>Log ind</button>
          <button data-testid="account-tab-register" onClick={() => { setMode("register"); setError(""); }} className={`flex-1 py-2.5 text-sm border transition-colors ${mode === "register" ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-accent"}`}>Opret konto</button>
        </div>
        {mode === "forgot" &&
          (forgotSent ? (
            <div className="border border-border p-5 mb-4 text-sm" data-testid="forgot-sent">
              <p className="font-medium mb-1">Tjek din indbakke</p>
              <p className="text-muted-foreground">Hvis der findes en konto med den e-mail, har vi sendt et link til at nulstille adgangskoden. Linket gælder i 30 minutter.</p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground mb-4">
              Indtast din e-mail, så sender vi et link til at vælge en ny adgangskode.{" "}
              <button type="button" data-testid="forgot-back" onClick={() => setMode("login")} className="underline underline-offset-2 hover:text-foreground">Tilbage til login</button>
            </p>
          ))}
        <form onSubmit={submit} className="space-y-4" data-testid="account-form">
          {mode === "register" && (
            <div>
              <Label htmlFor="cname">Fulde navn</Label>
              <Input id="cname" data-testid="customer-name" required value={name} onChange={(e) => setName(e.target.value)} className="mt-1.5 rounded-sm" />
            </div>
          )}
          <div>
            <Label htmlFor="cemail">E-mail</Label>
            <Input id="cemail" type="email" data-testid="customer-email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1.5 rounded-sm" />
          </div>
          {mode !== "forgot" && (
            <div>
              <Label htmlFor="cpw">Adgangskode</Label>
              <Input id="cpw" type="password" data-testid="customer-password" required minLength={mode === "register" ? 8 : 1} value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1.5 rounded-sm" />
              {mode === "register" && <p className="text-xs text-muted-foreground mt-1">Mindst 8 tegn</p>}
              {mode === "login" && (
                <button type="button" data-testid="forgot-password-link" onClick={() => { setMode("forgot"); setError(""); setForgotSent(false); }} className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2 transition-colors mt-2">
                  Glemt adgangskode?
                </button>
              )}
            </div>
          )}
          {error && <p data-testid="account-error" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" data-testid="account-submit" disabled={busy} className="w-full rounded-sm">
            {busy ? "…" : mode === "login" ? "Log ind" : mode === "register" ? "Opret konto" : "Send nulstillingslink"}
          </Button>
          {mode === "register" && (
            <p className="text-xs text-muted-foreground">Har du handlet som gæst? Opret kontoen med samme e-mail, så vises dine tidligere ordrer automatisk.</p>
          )}
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-6 lg:px-12 py-16" data-testid="account-page">
      <div className="flex items-start justify-between mb-10 flex-wrap gap-4">
        <div>
          <h1 className="font-serif text-4xl tracking-tighter font-light">Min konto</h1>
          <p className="text-sm text-muted-foreground mt-1" data-testid="account-email">{customer.name} · {customer.email}</p>
        </div>
        <button data-testid="account-logout" onClick={logout} className="text-sm text-muted-foreground hover:text-foreground transition-colors underline underline-offset-4">Log ud</button>
      </div>
      <h2 className="text-xs tracking-[0.2em] uppercase font-semibold mb-4">Mine ordrer</h2>
      {orders === null ? (
        <p className="text-sm text-muted-foreground">Indlæser…</p>
      ) : orders.length === 0 ? (
        <div className="border border-border p-10 text-center" data-testid="account-no-orders">
          <p className="font-medium mb-1">Ingen ordrer endnu</p>
          <p className="text-sm text-muted-foreground mb-6">Når du har handlet, vises dine ordrer her.</p>
          <Link to="/shop" className="inline-block bg-primary text-primary-foreground px-6 py-2.5 text-sm">Gå til shoppen</Link>
        </div>
      ) : (
        <div className="border border-border divide-y divide-border" data-testid="account-orders">
          {orders.map((o) => (
            <Link key={o.id} to={`/min-konto/ordre/${o.id}`} data-testid={`account-order-${o.order_number}`} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-accent/40 transition-colors">
              <div>
                <p className="font-medium text-sm">{o.order_number}</p>
                <p className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleDateString("da-DK")} · {o.items?.length || 0} vare(r)</p>
              </div>
              <div className="flex items-center gap-4">
                <Badge variant={o.status === "cancelled" ? "destructive" : o.status === "shipped" || o.status === "completed" ? "default" : "secondary"}>{STATUS_DA[o.status] || o.status}</Badge>
                <span className="font-medium text-sm whitespace-nowrap">{dkk(o.total)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
      <h2 className="text-xs tracking-[0.2em] uppercase font-semibold mt-12 mb-4">Mine kurser</h2>
      {courses === null ? (
        <p className="text-sm text-muted-foreground">Indlæser…</p>
      ) : courses.length === 0 ? (
        <div className="border border-border p-10 text-center" data-testid="account-no-courses">
          <p className="font-medium mb-1">Ingen kurser endnu</p>
          <p className="text-sm text-muted-foreground mb-6">Når du køber et kursus, vises det her — låst til din konto.</p>
          <Link to="/kurser" className="inline-block bg-primary text-primary-foreground px-6 py-2.5 text-sm">Se kurser</Link>
        </div>
      ) : (
        <div className="border border-border divide-y divide-border" data-testid="account-courses">
          {courses.map((c) => (
            <Link key={c.slug} to={`/kursus/${c.slug}`} data-testid={`account-course-${c.slug}`} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-accent/40 transition-colors">
              <div>
                <p className="font-medium text-sm">{c.title}</p>
                <p className="text-xs text-muted-foreground">Tilmeldt {c.enrolled_at ? new Date(c.enrolled_at).toLocaleDateString("da-DK") : ""} · adgang via din konto</p>
              </div>
              <Badge variant="default">Adgang</Badge>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
