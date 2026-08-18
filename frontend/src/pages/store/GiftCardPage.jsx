import { useEffect, useState } from "react";
import { Gift } from "@phosphor-icons/react";
import { api, dkk, formatApiError } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function GiftCardPage() {
  const [amounts, setAmounts] = useState([]);
  const [amount, setAmount] = useState(null);
  const [form, setForm] = useState({ sender_name: "", sender_email: "", recipient_name: "", recipient_email: "", message: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get("/settings/public").then((r) => {
      const list = r.data.giftcard_amounts || [100, 250, 500];
      setAmounts(list);
      setAmount(list[0]);
    }).catch(() => {});
  }, []);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const buy = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api.post("/giftcards", { amount, ...form });
      window.location.assign(r.data.payment_url);
    } catch (err) {
      toast.error(formatApiError(err));
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-6 py-16" data-testid="giftcard-page">
      <div className="flex items-center gap-3 mb-2">
        <Gift weight="light" className="w-7 h-7" />
        <h1 className="font-serif text-4xl sm:text-5xl tracking-tighter font-light">Gavekort</h1>
      </div>
      <p className="text-muted-foreground leading-relaxed mb-10">
        Giv en oplevelse. Vælg et beløb, og modtageren får gavekortet med en unik kode på e-mail — klar til at bruge i hele shoppen. Kan bruges over flere køb.
      </p>

      <form onSubmit={buy} className="space-y-8">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase font-semibold mb-4">Vælg beløb</p>
          <div className="flex flex-wrap gap-3">
            {amounts.map((a) => (
              <button
                key={a}
                type="button"
                data-testid={`giftcard-amount-${a}`}
                onClick={() => setAmount(a)}
                className={`px-8 py-4 border text-lg transition-colors ${amount === a ? "border-primary bg-accent/50 font-semibold" : "border-border hover:bg-accent/30"}`}
              >
                {dkk(a)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="gsn">Dit navn</Label>
            <Input id="gsn" data-testid="giftcard-sender-name" required value={form.sender_name} onChange={(e) => set("sender_name", e.target.value)} className="mt-1.5 rounded-sm" />
          </div>
          <div>
            <Label htmlFor="gse">Din e-mail</Label>
            <Input id="gse" type="email" data-testid="giftcard-sender-email" required value={form.sender_email} onChange={(e) => set("sender_email", e.target.value)} className="mt-1.5 rounded-sm" />
          </div>
        </div>

        <div>
          <p className="text-xs tracking-[0.2em] uppercase font-semibold mb-4">Modtager (valgfri)</p>
          <p className="text-xs text-muted-foreground mb-4">Udfyldes kun hvis gavekortet skal sendes direkte til modtageren — ellers sendes det til dig.</p>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="grn">Modtagerens navn</Label>
              <Input id="grn" data-testid="giftcard-recipient-name" value={form.recipient_name} onChange={(e) => set("recipient_name", e.target.value)} className="mt-1.5 rounded-sm" />
            </div>
            <div>
              <Label htmlFor="gre">Modtagerens e-mail</Label>
              <Input id="gre" type="email" data-testid="giftcard-recipient-email" value={form.recipient_email} onChange={(e) => set("recipient_email", e.target.value)} className="mt-1.5 rounded-sm" />
            </div>
          </div>
          <div className="mt-4">
            <Label htmlFor="gm">Personlig hilsen</Label>
            <Textarea id="gm" data-testid="giftcard-message" rows={3} value={form.message} onChange={(e) => set("message", e.target.value)} className="mt-1.5 rounded-sm" />
          </div>
        </div>

        <Button type="submit" data-testid="giftcard-buy" disabled={busy || !amount} className="w-full sm:w-auto rounded-sm px-10">
          {busy ? "Opretter betaling…" : `Køb gavekort — ${amount ? dkk(amount) : ""}`}
        </Button>
        <p className="text-xs text-muted-foreground">Sikker betaling via QuickPay · Gavekortet sendes på e-mail, når betalingen er gennemført</p>
      </form>
    </div>
  );
}
