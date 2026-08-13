import { useEffect, useState } from "react";
import { Trash, EnvelopeOpen } from "@phosphor-icons/react";
import { api } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export default function Messages() {
  const [messages, setMessages] = useState(null);

  const load = () => api.get("/admin/messages").then((r) => setMessages(r.data)).catch(() => setMessages([]));

  useEffect(() => { load(); }, []);

  const markRead = async (m) => {
    await api.patch(`/admin/messages/${m.id}/read`);
    load();
  };

  const del = async (m) => {
    if (!window.confirm("Slet beskeden?")) return;
    await api.delete(`/admin/messages/${m.id}`);
    toast.success("Besked slettet");
    load();
  };

  return (
    <div data-testid="admin-messages-page">
      <h1 className="text-2xl font-semibold mb-6">Beskeder</h1>
      {messages === null ? (
        <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : messages.length === 0 ? (
        <div className="bg-card border border-border p-12 text-center text-sm text-muted-foreground" data-testid="no-messages-text">
          Ingen beskeder endnu.
        </div>
      ) : (
        <div className="space-y-3">
          {messages.map((m) => (
            <div key={m.id} data-testid={`message-${m.id}`} className={`bg-card border p-5 ${m.read ? "border-border" : "border-primary/40"}`}>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-3 mb-1">
                    <p className="font-semibold text-sm">{m.name}</p>
                    <span className="text-xs text-muted-foreground">{m.email}</span>
                    {!m.read && <Badge data-testid={`unread-badge-${m.id}`}>Ny</Badge>}
                  </div>
                  <p className="text-sm text-muted-foreground whitespace-pre-line">{m.message}</p>
                  <p className="text-xs text-muted-foreground mt-2">{new Date(m.created_at).toLocaleString("da-DK")}</p>
                </div>
                <div className="flex gap-1 shrink-0">
                  {!m.read && (
                    <button data-testid={`mark-read-${m.id}`} onClick={() => markRead(m)} className="p-2 text-muted-foreground hover:text-foreground transition-colors" title="Markér som læst">
                      <EnvelopeOpen className="w-4 h-4" />
                    </button>
                  )}
                  <button data-testid={`delete-message-${m.id}`} onClick={() => del(m)} className="p-2 text-muted-foreground hover:text-destructive transition-colors" title="Slet">
                    <Trash className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
