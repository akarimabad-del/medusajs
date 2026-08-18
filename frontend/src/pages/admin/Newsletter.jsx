import { useEffect, useState } from "react";
import { Trash } from "@phosphor-icons/react";
import { api, formatApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function Newsletter() {
  const [subs, setSubs] = useState(null);

  const load = () => api.get("/admin/newsletter").then((r) => setSubs(r.data)).catch(() => setSubs([]));

  useEffect(() => {
    load();
  }, []);

  const remove = async (id) => {
    try {
      await api.delete(`/admin/newsletter/${id}`);
      toast.success("Tilmelding slettet");
      load();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const exportCsv = () => {
    const rows = ["email;tilmeldt", ...subs.map((s) => `${s.email};${s.created_at}`)];
    const blob = new Blob(["\uFEFF" + rows.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "nyhedsbrev-tilmeldinger.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div data-testid="admin-newsletter-page" className="max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold">Nyhedsbrev</h1>
          {subs && <p className="text-sm text-muted-foreground mt-1" data-testid="newsletter-count">{subs.length} tilmeldte</p>}
        </div>
        {subs?.length > 0 && (
          <Button variant="outline" data-testid="newsletter-export" onClick={exportCsv} className="rounded-sm">
            Eksportér CSV
          </Button>
        )}
      </div>
      {subs === null ? (
        <p className="text-sm text-muted-foreground">Indlæser…</p>
      ) : subs.length === 0 ? (
        <div className="bg-card border border-border p-10 text-center" data-testid="newsletter-empty">
          <p className="font-medium mb-1">Ingen tilmeldinger endnu</p>
          <p className="text-sm text-muted-foreground">Tilmeldinger fra nyhedsbrevs-blokken på dine sider vises her.</p>
        </div>
      ) : (
        <div className="bg-card border border-border divide-y divide-border">
          {subs.map((s) => (
            <div key={s.id} className="flex items-center justify-between px-5 py-3.5" data-testid={`subscriber-${s.id}`}>
              <div>
                <p className="text-sm font-medium">{s.email}</p>
                <p className="text-xs text-muted-foreground">{new Date(s.created_at).toLocaleDateString("da-DK")}</p>
              </div>
              <button data-testid={`subscriber-delete-${s.id}`} onClick={() => remove(s.id)} className="text-muted-foreground hover:text-destructive transition-colors" aria-label="Slet tilmelding">
                <Trash className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
