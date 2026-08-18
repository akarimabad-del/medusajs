import { useEffect, useRef, useState } from "react";
import { api, mediaUrl, formatApiError } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

const TABS = ["Generelt", "Identitet", "Footer", "Shop", "Integrationer", "Konto"];

const COLOR_FIELDS = [
  { key: "color_primary", label: "Primærfarve (knappe, links)" },
  { key: "color_background", label: "Baggrundsfarve" },
  { key: "color_text", label: "Tekstfarve" },
  { key: "color_header", label: "Header-baggrund" },
  { key: "color_footer", label: "Footer-baggrund" },
];

export default function SettingsPage() {
  const [tab, setTab] = useState("Generelt");
  const [form, setForm] = useState(null);
  const [integrations, setIntegrations] = useState(null);
  const [glsForm, setGlsForm] = useState({ gls_app_id: "", gls_public_key: "", gls_secret_key: "", gls_simulate: true });
  const [wcForm, setWcForm] = useState({ wc_url: "", wc_key: "", wc_secret: "" });
  const [wcStatus, setWcStatus] = useState(null);
  const [account, setAccount] = useState({ current_password: "", new_email: "", new_password: "" });
  const [qpForm, setQpForm] = useState({ quickpay_api_key: "", quickpay_private_key: "", viabill_enabled: false });
  const [smtpForm, setSmtpForm] = useState({ smtp_host: "", smtp_port: 587, smtp_user: "", smtp_password: "", smtp_from_email: "", smtp_from_name: "" });
  const [smtpTestTo, setSmtpTestTo] = useState("");
  const [badgeUrl, setBadgeUrl] = useState("");

  const SOCIALS = [
    { id: "facebook", label: "Facebook" },
    { id: "instagram", label: "Instagram" },
    { id: "tiktok", label: "TikTok" },
    { id: "youtube", label: "YouTube" },
    { id: "pinterest", label: "Pinterest" },
    { id: "linkedin", label: "LinkedIn" },
  ];

  const [twofa, setTwofa] = useState(null);
  const [twofaSetup, setTwofaSetup] = useState(null);
  const [twofaCode, setTwofaCode] = useState("");
  const [twofaBusy, setTwofaBusy] = useState(false);

  const loadTwofa = () => api.get("/admin/2fa/status").then((r) => setTwofa(r.data)).catch(() => {});
  useEffect(() => { loadTwofa(); }, []);

  const startTwofa = async () => {
    setTwofaBusy(true);
    try {
      const r = await api.post("/admin/2fa/setup");
      const QRCode = (await import("qrcode")).default;
      const qr = await QRCode.toDataURL(r.data.otpauth_url, { margin: 1, width: 220 });
      setTwofaSetup({ ...r.data, qr });
      setTwofaCode("");
    } catch (err) {
      toast.error(formatApiError(err));
    }
    setTwofaBusy(false);
  };

  const enableTwofa = async () => {
    setTwofaBusy(true);
    try {
      await api.post("/admin/2fa/enable", { code: twofaCode });
      toast.success("2FA er nu aktiveret på din konto");
      setTwofaSetup(null);
      setTwofaCode("");
      loadTwofa();
    } catch (err) {
      toast.error(formatApiError(err));
    }
    setTwofaBusy(false);
  };

  const disableTwofa = async () => {
    setTwofaBusy(true);
    try {
      await api.post("/admin/2fa/disable", { code: twofaCode });
      toast.success("2FA er deaktiveret");
      setTwofaCode("");
      loadTwofa();
    } catch (err) {
      toast.error(formatApiError(err));
    }
    setTwofaBusy(false);
  };
  const [smtpTesting, setSmtpTesting] = useState(false);
  const logoRef = useRef(null);
  const faviconRef = useRef(null);
  const bannerRef = useRef(null);
  const badgeRef = useRef(null);

  useEffect(() => {
    api.get("/admin/settings").then((r) => setForm(r.data)).catch(() => {});
    api.get("/admin/integrations").then((r) => {
      setIntegrations(r.data);
      setGlsForm({ gls_app_id: r.data.gls_app_id || "", gls_public_key: "", gls_secret_key: "", gls_simulate: r.data.gls_simulate });
      setWcForm({ wc_url: r.data.wc_url || "", wc_key: "", wc_secret: "" });
      setQpForm({ quickpay_api_key: "", quickpay_private_key: "" });
      setSmtpForm({
        smtp_host: r.data.smtp_host || "",
        smtp_port: r.data.smtp_port || 587,
        smtp_user: r.data.smtp_user || "",
        smtp_password: "",
        smtp_from_email: r.data.smtp_from_email || "",
        smtp_from_name: r.data.smtp_from_name || "",
      });
    }).catch(() => {});
    api.get("/admin/import/wc/status").then((r) => setWcStatus(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (wcStatus?.status !== "running") return;
    const t = setInterval(() => {
      api.get("/admin/import/wc/status").then((r) => setWcStatus(r.data)).catch(() => {});
    }, 3000);
    return () => clearInterval(t);
  }, [wcStatus?.status]);

  if (!form) return <p className="text-sm text-muted-foreground">Indlæser…</p>;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const saveSettings = async (e) => {
    e.preventDefault();
    try {
      await api.put("/admin/settings", {
        ...form,
        shipping_price: parseFloat(form.shipping_price) || 0,
        free_shipping_over: parseFloat(form.free_shipping_over) || 0,
        shipping_home_price: parseFloat(form.shipping_home_price) || 0,
        shipping_pakkeshop_price: parseFloat(form.shipping_pakkeshop_price) || 0,
        logo_height: parseInt(form.logo_height) || 32,
      });
      toast.success("Indstillinger gemt");
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const uploadImage = async (file, key) => {
    if (!file) return;
    try {
      const data = new FormData();
      data.append("file", file);
      const r = await api.post("/admin/upload", data);
      setForm((f) => ({ ...f, [key]: r.data.url }));
      toast.success("Billede uploadet — husk at gemme");
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const saveGls = async () => {
    try {
      const r = await api.put("/admin/integrations", { ...glsForm });
      setIntegrations(r.data);
      toast.success("GLS-indstillinger gemt");
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const saveWc = async () => {
    try {
      const r = await api.put("/admin/integrations", { ...wcForm, gls_simulate: glsForm.gls_simulate });
      setIntegrations(r.data);
      toast.success("WooCommerce-nøgler gemt");
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const saveQp = async () => {
    try {
      const r = await api.put("/admin/integrations", { ...qpForm, gls_simulate: glsForm.gls_simulate });
      setIntegrations(r.data);
      toast.success("QuickPay-nøgler gemt");
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const saveSmtp = async () => {
    try {
      const r = await api.put("/admin/integrations", { ...smtpForm, smtp_port: parseInt(smtpForm.smtp_port) || 587, gls_simulate: glsForm.gls_simulate });
      setIntegrations(r.data);
      toast.success("SMTP-indstillinger gemt");
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const testSmtp = async () => {
    setSmtpTesting(true);
    try {
      await api.post("/admin/smtp/test", { to: smtpTestTo });
      toast.success(`Test-mail sendt til ${smtpTestTo}`);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSmtpTesting(false);
    }
  };

  const startImport = async () => {
    try {
      await api.post("/admin/import/wc");
      setWcStatus({ status: "running" });
      toast.success("Import startet");
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const saveAccount = async (e) => {
    e.preventDefault();
    try {
      await api.put("/admin/account", {
        current_password: account.current_password,
        new_email: account.new_email || undefined,
        new_password: account.new_password || undefined,
      });
      toast.success("Konto opdateret");
      setAccount({ current_password: "", new_email: "", new_password: "" });
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  return (
    <div className="max-w-2xl" data-testid="admin-settings-page">
      <h1 className="text-2xl font-semibold mb-6">Indstillinger</h1>

      <div className="flex gap-1 mb-6 border-b border-border" data-testid="settings-tabs">
        {TABS.map((t) => (
          <button
            key={t}
            data-testid={`settings-tab-${t.toLowerCase()}`}
            onClick={() => setTab(t)}
            className={`px-4 py-2.5 text-sm transition-colors border-b-2 -mb-px ${tab === t ? "border-primary text-foreground font-medium" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Generelt" && (
        <form onSubmit={saveSettings} className="bg-card border border-border p-6 space-y-5">
          {!form.quickpay_enabled && (
            <div data-testid="quickpay-warning" className="border border-amber-300 bg-amber-50 text-amber-900 text-sm p-4">
              <strong>QuickPay er ikke konfigureret.</strong> Tilføj dine nøgler under fanen <strong>Integrationer</strong> (find dem i QuickPay Manager → Settings → Integration).
            </div>
          )}
          <div>
            <Label htmlFor="sname">Shopnavn</Label>
            <Input id="sname" data-testid="settings-shop-name" value={form.shop_name} onChange={set("shop_name")} className="mt-1.5 rounded-sm" />
          </div>
          <div>
            <Label htmlFor="stitle">Fanetitel (browser-titel)</Label>
            <Input id="stitle" data-testid="settings-site-title" value={form.site_title || ""} onChange={set("site_title")} placeholder={form.shop_name || "Darius Moon"} className="mt-1.5 rounded-sm" />
            <p className="text-xs text-muted-foreground mt-1.5">Teksten der vises i browser-fanen. Tom = shopnavnet bruges.</p>
          </div>
          <div>
            <Label htmlFor="semail">Kontakt e-mail</Label>
            <Input id="semail" type="email" data-testid="settings-contact-email" value={form.contact_email} onChange={set("contact_email")} className="mt-1.5 rounded-sm" />
          </div>
          <div>
            <Label htmlFor="snotify">Notifikations-e-mail (ordre og beskeder)</Label>
            <Input id="snotify" type="email" data-testid="settings-notify-email" value={form.notify_email || ""} onChange={set("notify_email")} placeholder={form.contact_email || "din@email.dk"} className="mt-1.5 rounded-sm" />
            <p className="text-xs text-muted-foreground mt-1.5">Her modtager du besked om nye ordrer og kontaktbeskeder. Tom = kontakt-e-mailen bruges. Kræver SMTP opsat under Integrationer.</p>
          </div>
          <div className="border border-border p-4 space-y-3" data-testid="twofa-settings">
            <p className="text-sm font-medium">To-faktor login (2FA)</p>
            <p className="text-xs text-muted-foreground">Ekstra sikkerhed på dit admin-login med authenticator-app (fx Google Authenticator).</p>
            {twofa?.enabled ? (
              <div className="space-y-3">
                <Badge variant="default" data-testid="twofa-status-on">2FA er aktiveret</Badge>
                <div className="flex gap-2 flex-wrap">
                  <Input data-testid="twofa-disable-code" value={twofaCode} onChange={(e) => setTwofaCode(e.target.value)} placeholder="6-cifret kode" maxLength={6} className="rounded-sm w-40 font-mono" />
                  <Button variant="outline" data-testid="twofa-disable" onClick={disableTwofa} disabled={twofaBusy || twofaCode.length < 6} className="rounded-sm">Deaktiver 2FA</Button>
                </div>
              </div>
            ) : twofaSetup ? (
              <div className="space-y-3">
                <p className="text-xs">1. Scan QR-koden med din authenticator-app (eller indtast nøglen manuelt):</p>
                <img src={twofaSetup.qr} alt="2FA QR-kode" data-testid="twofa-qr" className="border border-border p-2 bg-white" />
                <p className="text-xs font-mono bg-muted px-2 py-1 inline-block" data-testid="twofa-secret">{twofaSetup.secret}</p>
                <p className="text-xs">2. Indtast den 6-cifrede kode fra appen for at aktivere:</p>
                <div className="flex gap-2 flex-wrap">
                  <Input data-testid="twofa-enable-code" value={twofaCode} onChange={(e) => setTwofaCode(e.target.value)} placeholder="123456" maxLength={6} className="rounded-sm w-40 font-mono" />
                  <Button data-testid="twofa-enable" onClick={enableTwofa} disabled={twofaBusy || twofaCode.length < 6} className="rounded-sm">Aktivér</Button>
                  <Button variant="outline" data-testid="twofa-cancel" onClick={() => setTwofaSetup(null)} className="rounded-sm">Annuller</Button>
                </div>
              </div>
            ) : (
              <Button variant="outline" data-testid="twofa-setup" onClick={startTwofa} disabled={twofaBusy} className="rounded-sm">Aktivér 2FA</Button>
            )}
          </div>
          <div className="border border-border p-4 space-y-4" data-testid="seo-settings">
            <p className="text-sm font-medium">SEO og sociale medier</p>
            <div>
              <Label htmlFor="smeta">Meta-beskrivelse (SEO)</Label>
              <Textarea id="smeta" data-testid="settings-meta-description" rows={2} value={form.meta_description || ""} onChange={set("meta_description")} placeholder="Kort beskrivelse af shoppen til Google (ca. 150 tegn)" className="mt-1.5 rounded-sm" />
            </div>
            <div>
              <Label htmlFor="sog">Delingsbillede (Open Graph)</Label>
              <Input id="sog" data-testid="settings-og-image" value={form.og_image || ""} onChange={set("og_image")} placeholder="Billede-URL der vises ved deling på sociale medier" className="mt-1.5 rounded-sm" />
            </div>
            <div>
              <Label htmlFor="sanalytics">Statistik-script (fx Plausible eller GA4)</Label>
              <Textarea id="sanalytics" data-testid="settings-analytics-snippet" rows={3} value={form.analytics_snippet || ""} onChange={set("analytics_snippet")} placeholder='<script defer data-domain="ditdomaene.dk" src="https://plausible.io/js/script.js"></script>' className="mt-1.5 rounded-sm font-mono text-xs" />
              <p className="text-xs text-muted-foreground mt-1.5">Indlæses kun når den besøgende har accepteret cookies i cookie-banneret. Sitemap genereres automatisk på /api/sitemap.xml</p>
            </div>
          </div>
          <div className="border border-border p-4 space-y-4" data-testid="shipping-settings">
            <p className="text-sm font-medium">Fragtmuligheder (GLS)</p>
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex-1 min-w-[180px]">
                <Label>GLS Pakkeshop</Label>
                <p className="text-xs text-muted-foreground mt-0.5">Afhentning i pakkeshop — gratis over grænsen nedenfor</p>
              </div>
              <div className="w-28">
                <Input type="number" step="0.01" min="0" data-testid="settings-pakkeshop-price" value={form.shipping_pakkeshop_price} onChange={set("shipping_pakkeshop_price")} className="rounded-sm" />
              </div>
              <Switch data-testid="settings-pakkeshop-enabled" checked={!!form.shipping_pakkeshop_enabled} onCheckedChange={(v) => setForm((f) => ({ ...f, shipping_pakkeshop_enabled: v }))} />
            </div>
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex-1 min-w-[180px]">
                <Label>Hjemmelevering</Label>
                <p className="text-xs text-muted-foreground mt-0.5">GLS leverer direkte til kundens adresse</p>
              </div>
              <div className="w-28">
                <Input type="number" step="0.01" min="0" data-testid="settings-home-price" value={form.shipping_home_price} onChange={set("shipping_home_price")} className="rounded-sm" />
              </div>
              <Switch data-testid="settings-home-enabled" checked={!!form.shipping_home_enabled} onCheckedChange={(v) => setForm((f) => ({ ...f, shipping_home_enabled: v }))} />
            </div>
            <div>
              <Label htmlFor="sfree">Gratis pakkeshop-levering over (DKK)</Label>
              <Input id="sfree" type="number" step="0.01" min="0" data-testid="settings-free-shipping" value={form.free_shipping_over} onChange={set("free_shipping_over")} className="mt-1.5 rounded-sm max-w-[200px]" />
              <p className="text-xs text-muted-foreground mt-1">Gælder kun pakkeshop. Beregnes automatisk efter eventuel rabat.</p>
            </div>
          </div>
          <div>
            <Label htmlFor="sann">Topbanner-tekst (valgfri)</Label>
            <Input id="sann" data-testid="settings-announcement" value={form.announcement} onChange={set("announcement")} className="mt-1.5 rounded-sm" />
          </div>
          <Button type="submit" data-testid="settings-save" className="rounded-sm">Gem indstillinger</Button>
        </form>
      )}

      {tab === "Identitet" && (
        <form onSubmit={saveSettings} className="bg-card border border-border p-6 space-y-6" data-testid="identity-form">
          <div className="grid grid-cols-2 gap-6">
            <div>
              <Label>Logo</Label>
              <div className="mt-2 border border-dashed border-border p-4 flex flex-col items-center gap-3">
                {form.logo_url ? (
                  <img src={mediaUrl(form.logo_url)} alt="Logo" className="h-12 object-contain" data-testid="logo-preview" />
                ) : (
                  <span className="text-xs text-muted-foreground">Intet logo — shopnavn vises</span>
                )}
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" data-testid="logo-upload-button" onClick={() => logoRef.current?.click()} className="rounded-sm">Upload logo</Button>
                  {form.logo_url && <Button type="button" variant="ghost" size="sm" data-testid="logo-remove" onClick={() => setForm((f) => ({ ...f, logo_url: "" }))}>Fjern</Button>}
                </div>
                <input ref={logoRef} type="file" accept="image/*" className="hidden" data-testid="logo-upload-input" onChange={(e) => uploadImage(e.target.files?.[0], "logo_url")} />
              </div>
            </div>
            <div>
              <Label>Favicon</Label>
              <div className="mt-2 border border-dashed border-border p-4 flex flex-col items-center gap-3">
                {form.favicon_url ? (
                  <img src={mediaUrl(form.favicon_url)} alt="Favicon" className="h-8 w-8 object-contain" data-testid="favicon-preview" />
                ) : (
                  <span className="text-xs text-muted-foreground">Intet favicon (16×16 eller 32×32 png)</span>
                )}
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" data-testid="favicon-upload-button" onClick={() => faviconRef.current?.click()} className="rounded-sm">Upload favicon</Button>
                  {form.favicon_url && <Button type="button" variant="ghost" size="sm" data-testid="favicon-remove" onClick={() => setForm((f) => ({ ...f, favicon_url: "" }))}>Fjern</Button>}
                </div>
                <input ref={faviconRef} type="file" accept="image/*" className="hidden" data-testid="favicon-upload-input" onChange={(e) => uploadImage(e.target.files?.[0], "favicon_url")} />
              </div>
            </div>
          </div>
          <div>
            <Label htmlFor="logoheight">Logo-højde i header (px)</Label>
            <Input id="logoheight" type="number" min="16" max="120" data-testid="logo-height-input" value={form.logo_height || 32} onChange={set("logo_height")} className="mt-1.5 rounded-sm max-w-[160px]" />
          </div>
          <div>
            <p className="text-sm font-medium mb-3">Globale farver</p>
            <div className="space-y-3">
              {COLOR_FIELDS.map((c) => (
                <div key={c.key} className="flex items-center gap-3">
                  <input
                    type="color"
                    data-testid={`${c.key}-picker`}
                    value={form[c.key] || "#000000"}
                    onChange={(e) => setForm((f) => ({ ...f, [c.key]: e.target.value }))}
                    className="w-10 h-10 border border-border cursor-pointer bg-transparent"
                  />
                  <Input
                    data-testid={`${c.key}-input`}
                    value={form[c.key] || ""}
                    onChange={(e) => setForm((f) => ({ ...f, [c.key]: e.target.value }))}
                    className="w-28 rounded-sm font-mono text-sm"
                  />
                  <span className="text-sm text-muted-foreground">{c.label}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="text-sm font-medium mb-3">Kontaktoplysninger</p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Telefon</Label>
                <Input data-testid="contact-phone-input" value={form.contact_phone || ""} onChange={set("contact_phone")} className="mt-1.5 rounded-sm" />
              </div>
              <div>
                <Label>CVR-nummer</Label>
                <Input data-testid="contact-cvr-input" value={form.contact_cvr || ""} onChange={set("contact_cvr")} className="mt-1.5 rounded-sm" />
              </div>
              <div className="col-span-2">
                <Label>Adresse</Label>
                <Input data-testid="contact-address-input" value={form.contact_address || ""} onChange={set("contact_address")} className="mt-1.5 rounded-sm" />
              </div>
              <div>
                <Label>Postnummer</Label>
                <Input data-testid="contact-postal-input" value={form.contact_postal_code || ""} onChange={set("contact_postal_code")} className="mt-1.5 rounded-sm" />
              </div>
              <div>
                <Label>By</Label>
                <Input data-testid="contact-city-input" value={form.contact_city || ""} onChange={set("contact_city")} className="mt-1.5 rounded-sm" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">Vises i footeren og på kontaktsiden.</p>
          </div>
          <Button type="submit" data-testid="identity-save" className="rounded-sm">Gem identitet</Button>
        </form>
      )}

      {tab === "Footer" && (
        <form onSubmit={saveSettings} className="bg-card border border-border p-6 space-y-5" data-testid="footer-form">
          <div>
            <Label htmlFor="sfoot">Footer-tekst (vises under logoet)</Label>
            <Textarea id="sfoot" data-testid="settings-footer-text" rows={3} value={form.footer_text || ""} onChange={set("footer_text")} className="mt-1.5 rounded-sm" />
          </div>
          <div>
            <Label htmlFor="fbottom">Nederste linje</Label>
            <Input id="fbottom" data-testid="footer-bottom-input" value={form.footer_bottom || ""} onChange={set("footer_bottom")} placeholder="© {year} {shop_navn} · Alle rettigheder forbeholdes" className="mt-1.5 rounded-sm" />
            <p className="text-xs text-muted-foreground mt-1.5">Skriv {"{year}"} og {"{shop_navn}"} — de erstattes automatisk med årstal og shopnavn.</p>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="color"
              data-testid="footer-color-picker"
              value={form.color_footer || "#FFFFFF"}
              onChange={(e) => setForm((f) => ({ ...f, color_footer: e.target.value }))}
              className="w-10 h-10 border border-border cursor-pointer bg-transparent"
            />
            <Input
              data-testid="footer-color-input"
              value={form.color_footer || ""}
              onChange={(e) => setForm((f) => ({ ...f, color_footer: e.target.value }))}
              className="w-28 rounded-sm font-mono text-sm"
            />
            <span className="text-sm text-muted-foreground">Footer-baggrundsfarve</span>
          </div>
          <div>
            <Label>Betalingsikoner i footeren</Label>
            <p className="text-xs text-muted-foreground mt-0.5 mb-2">Upload logoer for dine betalingsmuligheder (fx Visa, Mastercard, Dankort, MobilePay, ViaBill)</p>
            <div className="flex flex-wrap gap-3" data-testid="payment-badges-list">
              {(form.payment_badges || []).map((src, i) => (
                <div key={i} className="relative h-12 w-20 bg-muted border border-border group flex items-center justify-center p-1" data-testid={`badge-item-${i}`}>
                  <img src={mediaUrl(src)} alt="" className="max-h-full max-w-full object-contain" />
                  <button
                    type="button"
                    data-testid={`badge-remove-${i}`}
                    onClick={() => setForm((f) => ({ ...f, payment_badges: f.payment_badges.filter((_, j) => j !== i) }))}
                    className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full w-5 h-5 text-xs leading-none opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    ×
                  </button>
                </div>
              ))}
              <button type="button" data-testid="badge-upload" onClick={() => badgeRef.current?.click()} className="h-12 w-20 border border-dashed border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-foreground transition-colors text-xs">
                Upload
              </button>
              <input
                ref={badgeRef}
                type="file"
                accept="image/*"
                className="hidden"
                data-testid="badge-upload-input"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const data = new FormData();
                    data.append("file", file);
                    const r = await api.post("/admin/upload", data);
                    setForm((f) => ({ ...f, payment_badges: [...(f.payment_badges || []), r.data.url] }));
                    toast.success("Ikon uploadet — husk at gemme");
                  } catch (err) {
                    toast.error(formatApiError(err));
                  }
                  e.target.value = "";
                }}
              />
            </div>
            <div className="flex gap-2 mt-3">
              <Input data-testid="badge-url-input" placeholder="…eller indsæt billede-URL" value={badgeUrl} onChange={(e) => setBadgeUrl(e.target.value)} className="rounded-sm" />
              <Button
                type="button"
                variant="outline"
                data-testid="badge-add-url"
                onClick={() => {
                  if (!badgeUrl.trim()) return;
                  setForm((f) => ({ ...f, payment_badges: [...(f.payment_badges || []), badgeUrl.trim()] }));
                  setBadgeUrl("");
                }}
                className="rounded-sm"
              >
                Tilføj
              </Button>
            </div>
          </div>
          <div className="border border-border p-4 space-y-3" data-testid="social-settings">
            <p className="text-sm font-medium">Sociale medier</p>
            <p className="text-xs text-muted-foreground">Udfyld linket og slå mediet til — kun aktive medier vises i footeren.</p>
            {SOCIALS.map((sp) => {
              const entry = (form.social_links || []).find((s) => s.platform === sp.id) || { platform: sp.id, url: "", enabled: false };
              const update = (patch) =>
                setForm((f) => {
                  const links = [...(f.social_links || [])];
                  const idx = links.findIndex((s) => s.platform === sp.id);
                  if (idx >= 0) links[idx] = { ...links[idx], ...patch };
                  else links.push({ platform: sp.id, url: "", enabled: false, ...patch });
                  return { ...f, social_links: links };
                });
              return (
                <div key={sp.id} className="flex items-center gap-3">
                  <span className="w-24 text-sm shrink-0">{sp.label}</span>
                  <Input data-testid={`social-url-${sp.id}`} value={entry.url} onChange={(e) => update({ url: e.target.value })} placeholder={`https://${sp.id}.com/…`} className="rounded-sm flex-1" />
                  <Switch data-testid={`social-enabled-${sp.id}`} checked={!!entry.enabled} onCheckedChange={(v) => update({ enabled: v })} />
                </div>
              );
            })}
          </div>
          <div className="bg-muted p-4 text-xs text-muted-foreground rounded-sm leading-relaxed">
            <strong>Sådan redigerer du resten af footeren:</strong><br />
            · Footer-menuer (link-kolonner) redigeres under <strong>Menuer</strong> — vælg placering "Footer".<br />
            · Kontaktoplysninger (e-mail, telefon, adresse, CVR) redigeres under fanen <strong>Identitet</strong>.
          </div>
          <Button type="submit" data-testid="footer-save" className="rounded-sm">Gem footer</Button>
        </form>
      )}

      {tab === "Shop" && (
        <form onSubmit={saveSettings} className="bg-card border border-border p-6 space-y-5" data-testid="shop-settings-form">
          <p className="text-sm text-muted-foreground">Styr hvordan shopsiden (/shop) ser ud og hvilke funktioner kunderne har.</p>
          <div className="grid grid-cols-2 gap-5">
            <div>
              <Label htmlFor="shopheading">Overskrift</Label>
              <Input id="shopheading" data-testid="shop-heading-input" value={form.shop_heading || ""} onChange={set("shop_heading")} className="mt-1.5 rounded-sm" />
            </div>
            <div>
              <Label htmlFor="shopcols">Produkter pr. række</Label>
              <Select value={form.shop_columns || "4"} onValueChange={(v) => setForm((f) => ({ ...f, shop_columns: v }))}>
                <SelectTrigger data-testid="shop-columns-select" className="mt-1.5 rounded-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="2">2 (store billeder)</SelectItem>
                  <SelectItem value="3">3</SelectItem>
                  <SelectItem value="4">4 (standard)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="shopintro">Intro-tekst under overskrift (valgfri)</Label>
            <Textarea id="shopintro" data-testid="shop-intro-input" rows={3} placeholder="Fx: Håndplukkede produkter til dit hjem…" value={form.shop_intro || ""} onChange={set("shop_intro")} className="mt-1.5 rounded-sm" />
          </div>
          <div className="space-y-4 border-t border-border pt-5">
            <div className="flex items-center justify-between">
              <div>
                <Label>Banner øverst på shopsiden</Label>
                <p className="text-xs text-muted-foreground">Fx kampagne eller nyhed med billede og knap</p>
              </div>
              <Switch data-testid="shop-banner-enabled" checked={!!form.shop_banner_enabled} onCheckedChange={(v) => setForm((f) => ({ ...f, shop_banner_enabled: v }))} />
            </div>
            {form.shop_banner_enabled && (
              <div className="space-y-4 border border-border p-4" data-testid="shop-banner-settings">
                <div>
                  <Label>Bannerbillede</Label>
                  <div className="flex items-center gap-3 mt-1.5">
                    {form.shop_banner_image ? (
                      <img src={mediaUrl(form.shop_banner_image)} alt="" className="w-24 aspect-video object-cover bg-muted" data-testid="shop-banner-preview" />
                    ) : (
                      <div className="w-24 aspect-video bg-muted border border-dashed border-border" />
                    )}
                    <div className="flex-1 space-y-2">
                      <Input data-testid="shop-banner-image-url" placeholder="Billede-URL" value={form.shop_banner_image || ""} onChange={set("shop_banner_image")} className="rounded-sm h-9 text-sm" />
                      <div className="flex gap-2">
                        <Button type="button" variant="outline" size="sm" data-testid="shop-banner-upload" onClick={() => bannerRef.current?.click()} className="rounded-sm">Upload</Button>
                        {form.shop_banner_image && <Button type="button" variant="ghost" size="sm" onClick={() => setForm((f) => ({ ...f, shop_banner_image: "" }))}>Fjern</Button>}
                      </div>
                    </div>
                    <input ref={bannerRef} type="file" accept="image/*" className="hidden" onChange={(e) => uploadImage(e.target.files?.[0], "shop_banner_image")} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Overskrift</Label>
                    <Input data-testid="shop-banner-heading" value={form.shop_banner_heading || ""} onChange={set("shop_banner_heading")} className="mt-1.5 rounded-sm" />
                  </div>
                  <div>
                    <Label>Tekst</Label>
                    <Input data-testid="shop-banner-text" value={form.shop_banner_text || ""} onChange={set("shop_banner_text")} className="mt-1.5 rounded-sm" />
                  </div>
                  <div>
                    <Label>Knaptekst (valgfri)</Label>
                    <Input data-testid="shop-banner-button-text" value={form.shop_banner_button_text || ""} onChange={set("shop_banner_button_text")} className="mt-1.5 rounded-sm" />
                  </div>
                  <div>
                    <Label>Knap-link</Label>
                    <Input data-testid="shop-banner-button-url" value={form.shop_banner_button_url || ""} onChange={set("shop_banner_button_url")} className="mt-1.5 rounded-sm" />
                  </div>
                </div>
              </div>
            )}
            <div className="flex items-center justify-between">
              <div>
                <Label>Søgefunktion</Label>
                <p className="text-xs text-muted-foreground">Kunder kan søge efter produktnavne</p>
              </div>
              <Switch data-testid="shop-show-search" checked={!!form.shop_show_search} onCheckedChange={(v) => setForm((f) => ({ ...f, shop_show_search: v }))} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <Label>Kategorifiltre</Label>
                <p className="text-xs text-muted-foreground">Filterknapper pr. kategori øverst</p>
              </div>
              <Switch data-testid="shop-show-filters" checked={!!form.shop_show_filters} onCheckedChange={(v) => setForm((f) => ({ ...f, shop_show_filters: v }))} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <Label>Sortering</Label>
                <p className="text-xs text-muted-foreground">Kunder kan sortere efter pris, navn og nyeste</p>
              </div>
              <Switch data-testid="shop-show-sort" checked={!!form.shop_show_sort} onCheckedChange={(v) => setForm((f) => ({ ...f, shop_show_sort: v }))} />
            </div>
          </div>
          <Button type="submit" data-testid="shop-settings-save" className="rounded-sm">Gem shop-indstillinger</Button>
        </form>
      )}

      {tab === "Integrationer" && (
        <div className="space-y-6">
          <div className="bg-card border border-border p-6" data-testid="quickpay-card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold">QuickPay</h2>
              {integrations?.quickpay_configured ? <Badge>Gemt</Badge> : <Badge variant="secondary">Ikke konfigureret</Badge>}
            </div>
            <p className="text-xs text-muted-foreground mb-4">Nøgler fra QuickPay Manager → Settings → Integration (API user key + Private key).</p>
            <div className="space-y-4">
              <div>
                <Label>API-nøgle (API User Key)</Label>
                <Input type="password" data-testid="quickpay-api-key" placeholder={integrations?.quickpay_configured ? "(gemt — udfyld kun ved ændring)" : ""} value={qpForm.quickpay_api_key} onChange={(e) => setQpForm((f) => ({ ...f, quickpay_api_key: e.target.value }))} className="mt-1.5 rounded-sm" />
              </div>
              <div>
                <Label>Private key</Label>
                <Input type="password" data-testid="quickpay-private-key" placeholder={integrations?.quickpay_configured ? "(gemt — udfyld kun ved ændring)" : ""} value={qpForm.quickpay_private_key} onChange={(e) => setQpForm((f) => ({ ...f, quickpay_private_key: e.target.value }))} className="mt-1.5 rounded-sm" />
              </div>
              <div className="flex items-center justify-between gap-4 border border-border p-4">
                <div className="flex-1">
                  <Label>ViaBill (betal senere)</Label>
                  <p className="text-xs text-muted-foreground mt-0.5">Tilføjer ViaBill i betalingsvinduet. Kræver en ViaBill-aftale — indsæt din ViaBill API-nøgle i QuickPay Manager.</p>
                </div>
                <Switch data-testid="viabill-enabled" checked={!!qpForm.viabill_enabled} onCheckedChange={(v) => setQpForm((f) => ({ ...f, viabill_enabled: v }))} />
              </div>
              <div>
                <Label htmlFor="vpt">ViaBill PriceTag ID</Label>
                <Input id="vpt" data-testid="viabill-pricetag-id" value={form.viabill_pricetag_id || ""} onChange={set("viabill_pricetag_id")} placeholder="Shop-specifikt ID fra My ViaBill" className="mt-1.5 rounded-sm" />
                <p className="text-xs text-muted-foreground mt-1.5">Viser "betal senere"-prisen på produktsiderne. ID'et findes i My ViaBill (bed dem aktivere "Support dynamic pages"). Gemmes med knappen "Gem alle indstillinger".</p>
              </div>
              <Button data-testid="quickpay-save" onClick={saveQp} className="rounded-sm">Gem QuickPay-nøgler</Button>
            </div>
          </div>

          <div className="bg-card border border-border p-6" data-testid="gls-card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold">GLS Click &amp; Ship</h2>
              {integrations?.gls_configured ? <Badge>Gemt</Badge> : <Badge variant="secondary">Ikke konfigureret</Badge>}
            </div>
            <p className="text-xs text-muted-foreground mb-4">Nøgler fra GLS Click &amp; Ship → nøglehåndtering. Pakkeshop-søgning virker uden nøgler; labels kræver nøgler.</p>
            <div className="space-y-4">
              <div>
                <Label>Application key (X-APPID)</Label>
                <Input data-testid="gls-app-id" value={glsForm.gls_app_id} onChange={(e) => setGlsForm((f) => ({ ...f, gls_app_id: e.target.value }))} className="mt-1.5 rounded-sm" />
              </div>
              <div>
                <Label>Public key</Label>
                <Input type="password" data-testid="gls-public-key" placeholder={integrations?.gls_configured ? "(gemt — udfyld kun ved ændring)" : ""} value={glsForm.gls_public_key} onChange={(e) => setGlsForm((f) => ({ ...f, gls_public_key: e.target.value }))} className="mt-1.5 rounded-sm" />
              </div>
              <div>
                <Label>Secret key</Label>
                <Input type="password" data-testid="gls-secret-key" placeholder={integrations?.gls_configured ? "(gemt — udfyld kun ved ændring)" : ""} value={glsForm.gls_secret_key} onChange={(e) => setGlsForm((f) => ({ ...f, gls_secret_key: e.target.value }))} className="mt-1.5 rounded-sm" />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="glssim">Simulering (test — opretter ikke rigtige labels)</Label>
                <Switch id="glssim" data-testid="gls-simulate" checked={glsForm.gls_simulate} onCheckedChange={(v) => setGlsForm((f) => ({ ...f, gls_simulate: v }))} />
              </div>
              <Button data-testid="gls-save" onClick={saveGls} className="rounded-sm">Gem GLS-nøgler</Button>
            </div>
          </div>

          <div className="bg-card border border-border p-6" data-testid="wc-card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold">WooCommerce-import</h2>
              {integrations?.wc_configured ? <Badge>Nøgler gemt</Badge> : <Badge variant="secondary">Ikke konfigureret</Badge>}
            </div>
            <p className="text-xs text-muted-foreground mb-4">
              Opret en nøgle i WordPress: WooCommerce → Indstillinger → Avanceret → REST API → Tilføj nøgle (Læs-tilladelse). Importen henter kategorier, produkter inkl. billeder, kunder og ordrer.
            </p>
            <div className="space-y-4">
              <div>
                <Label>Shop-URL</Label>
                <Input data-testid="wc-url" placeholder="https://dariusmoon.dk" value={wcForm.wc_url} onChange={(e) => setWcForm((f) => ({ ...f, wc_url: e.target.value }))} className="mt-1.5 rounded-sm" />
              </div>
              <div>
                <Label>Consumer Key</Label>
                <Input type="password" data-testid="wc-key" placeholder={integrations?.wc_configured ? "(gemt — udfyld kun ved ændring)" : "ck_…"} value={wcForm.wc_key} onChange={(e) => setWcForm((f) => ({ ...f, wc_key: e.target.value }))} className="mt-1.5 rounded-sm" />
              </div>
              <div>
                <Label>Consumer Secret</Label>
                <Input type="password" data-testid="wc-secret" placeholder={integrations?.wc_configured ? "(gemt — udfyld kun ved ændring)" : "cs_…"} value={wcForm.wc_secret} onChange={(e) => setWcForm((f) => ({ ...f, wc_secret: e.target.value }))} className="mt-1.5 rounded-sm" />
              </div>
              <div className="flex gap-2">
                <Button data-testid="wc-save" onClick={saveWc} className="rounded-sm">Gem nøgler</Button>
                <Button data-testid="wc-import-start" variant="outline" onClick={startImport} disabled={!integrations?.wc_configured || wcStatus?.status === "running"} className="rounded-sm">
                  {wcStatus?.status === "running" ? "Importerer…" : "Start import"}
                </Button>
              </div>
              {wcStatus && wcStatus.status !== "never" && (
                <div className="border border-border p-4 text-sm" data-testid="wc-import-status">
                  <p className="mb-1">Status: <strong>{wcStatus.status === "running" ? "Kører…" : wcStatus.status === "completed" ? "Færdig" : wcStatus.status === "failed" ? "Fejlet" : wcStatus.status}</strong></p>
                  {wcStatus.counts && Object.keys(wcStatus.counts).length > 0 && (
                    <p className="text-muted-foreground">
                      Kategorier: {wcStatus.counts.categories || 0} · Produkter: {wcStatus.counts.products || 0} · Kunder: {wcStatus.counts.customers || 0} · Ordrer: {wcStatus.counts.orders || 0}
                    </p>
                  )}
                  {wcStatus.error && <p className="text-destructive mt-1">{wcStatus.error}</p>}
                </div>
              )}
            </div>
          </div>
          <div className="bg-card border border-border p-6" data-testid="smtp-card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold">SMTP (udgående mails)</h2>
              {integrations?.smtp_configured ? <Badge>Konfigureret</Badge> : <Badge variant="secondary">Ikke konfigureret</Badge>}
            </div>
            <p className="text-xs text-muted-foreground mb-4">Bruges til ordremails til kunderne. Port 587 = STARTTLS, port 465 = SSL. Brug fx din udbyders SMTP eller en app-adgangskode fra Gmail.</p>
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div className="col-span-2">
                  <Label>SMTP-host</Label>
                  <Input data-testid="smtp-host" placeholder="smtp.gmail.com" value={smtpForm.smtp_host} onChange={(e) => setSmtpForm((f) => ({ ...f, smtp_host: e.target.value }))} className="mt-1.5 rounded-sm" />
                </div>
                <div>
                  <Label>Port</Label>
                  <Input type="number" data-testid="smtp-port" value={smtpForm.smtp_port} onChange={(e) => setSmtpForm((f) => ({ ...f, smtp_port: e.target.value }))} className="mt-1.5 rounded-sm" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Brugernavn</Label>
                  <Input data-testid="smtp-user" value={smtpForm.smtp_user} onChange={(e) => setSmtpForm((f) => ({ ...f, smtp_user: e.target.value }))} className="mt-1.5 rounded-sm" />
                </div>
                <div>
                  <Label>Adgangskode</Label>
                  <Input type="password" data-testid="smtp-password" placeholder={integrations?.smtp_configured ? "(gemt — udfyld kun ved ændring)" : ""} value={smtpForm.smtp_password} onChange={(e) => setSmtpForm((f) => ({ ...f, smtp_password: e.target.value }))} className="mt-1.5 rounded-sm" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Afsender e-mail</Label>
                  <Input type="email" data-testid="smtp-from-email" placeholder="hej@dariusmoon.dk" value={smtpForm.smtp_from_email} onChange={(e) => setSmtpForm((f) => ({ ...f, smtp_from_email: e.target.value }))} className="mt-1.5 rounded-sm" />
                </div>
                <div>
                  <Label>Afsender navn</Label>
                  <Input data-testid="smtp-from-name" placeholder="Darius Moon" value={smtpForm.smtp_from_name} onChange={(e) => setSmtpForm((f) => ({ ...f, smtp_from_name: e.target.value }))} className="mt-1.5 rounded-sm" />
                </div>
              </div>
              <div className="flex gap-2 items-end">
                <Button data-testid="smtp-save" onClick={saveSmtp} className="rounded-sm">Gem SMTP</Button>
                <div className="flex gap-2 flex-1">
                  <Input type="email" data-testid="smtp-test-to" placeholder="Send test-mail til…" value={smtpTestTo} onChange={(e) => setSmtpTestTo(e.target.value)} className="rounded-sm" />
                  <Button variant="outline" data-testid="smtp-test-button" onClick={testSmtp} disabled={!integrations?.smtp_configured || !smtpTestTo || smtpTesting} title={!integrations?.smtp_configured ? "Gem SMTP-opsætningen først" : ""} className="rounded-sm">
                    {smtpTesting ? "Sender…" : "Send test"}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "Konto" && (
        <form onSubmit={saveAccount} className="bg-card border border-border p-6 space-y-5" data-testid="account-form">
          <p className="text-sm text-muted-foreground">Skift din admin e-mail og/eller adgangskode. Bekræft med din nuværende adgangskode.</p>
          <div>
            <Label htmlFor="acur">Nuværende adgangskode</Label>
            <Input id="acur" type="password" data-testid="account-current-password" required value={account.current_password} onChange={(e) => setAccount((f) => ({ ...f, current_password: e.target.value }))} className="mt-1.5 rounded-sm" />
          </div>
          <div>
            <Label htmlFor="aemail">Ny e-mail (valgfri)</Label>
            <Input id="aemail" type="email" data-testid="account-new-email" value={account.new_email} onChange={(e) => setAccount((f) => ({ ...f, new_email: e.target.value }))} className="mt-1.5 rounded-sm" />
          </div>
          <div>
            <Label htmlFor="apw">Ny adgangskode (valgfri, min. 8 tegn)</Label>
            <Input id="apw" type="password" data-testid="account-new-password" value={account.new_password} onChange={(e) => setAccount((f) => ({ ...f, new_password: e.target.value }))} className="mt-1.5 rounded-sm" />
          </div>
          <Button type="submit" data-testid="account-save" className="rounded-sm">Opdater konto</Button>
        </form>
      )}
    </div>
  );
}
