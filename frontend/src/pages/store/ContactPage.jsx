import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { PaperPlaneTilt } from "@phosphor-icons/react";
import { api, formatApiError } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export default function ContactPage() {
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [busy, setBusy] = useState(false);
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    api.get("/settings/public").then((r) => setSettings(r.data)).catch(() => {});
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post("/contact", form);
      toast.success("Tak for din besked! Vi vender tilbage hurtigst muligt.");
      setForm({ name: "", email: "", message: "" });
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-12 py-16 md:py-24" data-testid="contact-page">
      <div className="grid md:grid-cols-2 gap-16">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <p className="text-xs tracking-[0.2em] uppercase font-semibold text-primary mb-2">Kontakt</p>
          <h1 className="font-serif text-4xl sm:text-5xl tracking-tighter font-light mb-6">Vi vil gerne høre fra dig</h1>
          <p className="text-muted-foreground leading-relaxed max-w-md">
            Har du spørgsmål til et produkt, en ordre eller noget helt andet? Skriv til os via formularen, så svarer vi hurtigst muligt.
          </p>
          {settings && (settings.contact_phone || settings.contact_address) && (
            <div className="mt-10 space-y-4 max-w-md" data-testid="contact-info-block">
              {settings.contact_phone && (
                <div>
                  <p className="text-xs tracking-[0.2em] uppercase font-semibold mb-1">Telefon</p>
                  <p className="text-muted-foreground">{settings.contact_phone}</p>
                </div>
              )}
              {settings.contact_address && (
                <div>
                  <p className="text-xs tracking-[0.2em] uppercase font-semibold mb-1">Adresse</p>
                  <p className="text-muted-foreground">{settings.contact_address}{settings.contact_postal_code ? `, ${settings.contact_postal_code}` : ""} {settings.contact_city}</p>
                </div>
              )}
              {settings.contact_cvr && (
                <div>
                  <p className="text-xs tracking-[0.2em] uppercase font-semibold mb-1">CVR</p>
                  <p className="text-muted-foreground">{settings.contact_cvr}</p>
                </div>
              )}
            </div>
          )}
        </motion.div>
        <motion.form
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.15 }}
          onSubmit={submit}
          className="space-y-5"
          data-testid="contact-form"
        >
          <div>
            <Label htmlFor="cname">Navn</Label>
            <Input id="cname" data-testid="contact-name" required value={form.name} onChange={set("name")} className="mt-1.5 rounded-sm" />
          </div>
          <div>
            <Label htmlFor="cemail">E-mail</Label>
            <Input id="cemail" type="email" data-testid="contact-email" required value={form.email} onChange={set("email")} className="mt-1.5 rounded-sm" />
          </div>
          <div>
            <Label htmlFor="cmsg">Besked</Label>
            <Textarea id="cmsg" data-testid="contact-message" required rows={6} value={form.message} onChange={set("message")} className="mt-1.5 rounded-sm" />
          </div>
          <button
            type="submit"
            data-testid="contact-submit"
            disabled={busy}
            className="bg-primary text-primary-foreground px-8 py-3.5 text-sm tracking-wide flex items-center gap-2 hover:-translate-y-0.5 hover:shadow-md transition-all duration-300 disabled:opacity-50"
          >
            <PaperPlaneTilt weight="light" className="w-4 h-4" />
            {busy ? "Sender…" : "Send besked"}
          </button>
        </motion.form>
      </div>
    </div>
  );
}
