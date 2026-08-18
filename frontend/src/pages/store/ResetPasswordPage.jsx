import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (password !== password2) {
      setError("Adgangskoderne er ikke ens");
      return;
    }
    setBusy(true);
    try {
      await api.post("/shop/auth/reset", { token, password });
      setDone(true);
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-6 py-20" data-testid="reset-password-page">
      <h1 className="font-serif text-4xl tracking-tighter font-light mb-8">Ny adgangskode</h1>
      {!token ? (
        <p className="text-sm text-destructive" data-testid="reset-no-token">Linket er ugyldigt — bed om et nyt fra <Link to="/min-konto" className="underline underline-offset-2">Min konto</Link>.</p>
      ) : done ? (
        <div className="border border-border p-6" data-testid="reset-success">
          <p className="font-medium mb-1">Din adgangskode er ændret</p>
          <p className="text-sm text-muted-foreground mb-6">Du kan nu logge ind med din nye adgangskode.</p>
          <Link to="/min-konto" data-testid="reset-login-link" className="inline-block bg-primary text-primary-foreground px-6 py-2.5 text-sm">Log ind</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" data-testid="reset-form">
          <div>
            <Label htmlFor="rpw">Ny adgangskode</Label>
            <Input id="rpw" type="password" data-testid="reset-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1.5 rounded-sm" />
            <p className="text-xs text-muted-foreground mt-1">Mindst 8 tegn</p>
          </div>
          <div>
            <Label htmlFor="rpw2">Gentag adgangskode</Label>
            <Input id="rpw2" type="password" data-testid="reset-password2" required minLength={8} value={password2} onChange={(e) => setPassword2(e.target.value)} className="mt-1.5 rounded-sm" />
          </div>
          {error && <p data-testid="reset-error" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" data-testid="reset-submit" disabled={busy} className="w-full rounded-sm">
            {busy ? "Gemmer…" : "Gem ny adgangskode"}
          </Button>
        </form>
      )}
    </div>
  );
}
