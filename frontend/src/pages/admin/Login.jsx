import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Moon, ShieldCheck } from "@phosphor-icons/react";
import { useAuth } from "@/store/AuthContext";
import { formatApiError } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export default function Login() {
  const { login, complete2fa } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [preToken, setPreToken] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (preToken) {
        await complete2fa(preToken, totpCode);
      } else {
        const data = await login(email, password);
        if (data?.requires_2fa) {
          setPreToken(data.pre_token);
          setBusy(false);
          return;
        }
      }
      navigate("/admin");
    } catch (err) {
      setError(formatApiError(err));
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted px-4" data-testid="admin-login-page">
      <form onSubmit={submit} className="w-full max-w-sm bg-card border border-border p-10" data-testid="admin-login-form">
        <div className="flex items-center gap-2 mb-2">
          <Moon weight="light" className="w-6 h-6" />
          <span className="font-serif text-2xl">Darius Moon</span>
        </div>
        <p className="text-sm text-muted-foreground mb-8">Log ind på adminpanelet</p>
        {preToken ? (
          <div className="space-y-4" data-testid="login-2fa-step">
            <div className="flex items-center gap-2 text-sm">
              <ShieldCheck weight="light" className="w-5 h-5" />
              <span>Indtast den 6-cifrede kode fra din authenticator-app</span>
            </div>
            <div>
              <Label htmlFor="ltotp">2FA-kode</Label>
              <Input id="ltotp" data-testid="login-totp" required value={totpCode} onChange={(e) => setTotpCode(e.target.value)} placeholder="123456" maxLength={6} className="mt-1.5 rounded-sm font-mono text-center tracking-[0.3em]" />
            </div>
            {error && <p data-testid="login-error" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" data-testid="login-2fa-submit" disabled={busy || totpCode.length < 6} className="w-full rounded-sm">
              {busy ? "Bekræfter…" : "Bekræft kode"}
            </Button>
            <button type="button" data-testid="login-2fa-back" onClick={() => { setPreToken(""); setTotpCode(""); setError(""); }} className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors">
              Tilbage til login
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <Label htmlFor="lemail">E-mail</Label>
              <Input id="lemail" type="email" data-testid="login-email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1.5 rounded-sm" />
            </div>
            <div>
              <Label htmlFor="lpw">Adgangskode</Label>
              <Input id="lpw" type="password" data-testid="login-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1.5 rounded-sm" />
            </div>
            {error && <p data-testid="login-error" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" data-testid="login-submit" disabled={busy} className="w-full rounded-sm">
              {busy ? "Logger ind…" : "Log ind"}
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}
