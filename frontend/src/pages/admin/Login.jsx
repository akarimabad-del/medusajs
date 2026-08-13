import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Moon } from "@phosphor-icons/react";
import { useAuth } from "@/store/AuthContext";
import { formatApiError } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(email, password);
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
      </form>
    </div>
  );
}
