import { useEffect, useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { ShoppingBag, Moon, List, X, CaretDown } from "@phosphor-icons/react";
import { api, mediaUrl } from "@/lib/api";
import { useCart } from "@/store/CartContext";
import CookieBanner from "@/components/store/CookieBanner";
import { FacebookLogo, InstagramLogo, TiktokLogo, YoutubeLogo, PinterestLogo, LinkedinLogo } from "@phosphor-icons/react";

const SOCIAL_ICONS = { facebook: FacebookLogo, instagram: InstagramLogo, tiktok: TiktokLogo, youtube: YoutubeLogo, pinterest: PinterestLogo, linkedin: LinkedinLogo };

function hexToHsl(hex) {
  let h = (hex || "").replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length !== 6) return null;
  const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let hh = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) hh = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) hh = (b - r) / d + 2;
    else hh = (r - g) / d + 4;
    hh *= 60;
  }
  return `${Math.round(hh)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

export default function StoreLayout() {
  const { count } = useCart();
  const [settings, setSettings] = useState(null);
  const [menus, setMenus] = useState([]);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    api.get("/settings/public").then((r) => setSettings(r.data)).catch(() => {});
    api.get("/menus").then((r) => setMenus(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (settings?.favicon_url) {
      let link = document.querySelector("link[rel~='icon']");
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.appendChild(link);
      }
      link.href = mediaUrl(settings.favicon_url);
    }
  }, [settings?.favicon_url]);

  useEffect(() => {
    if (settings) document.title = settings.site_title || settings.shop_name || "Darius Moon";
  }, [settings?.site_title, settings?.shop_name]);

  useEffect(() => {
    if (!settings) return;
    const setMeta = (attr, key, content) => {
      if (!content) return;
      let tag = document.querySelector(`meta[${attr}="${key}"]`);
      if (!tag) {
        tag = document.createElement("meta");
        tag.setAttribute(attr, key);
        document.head.appendChild(tag);
      }
      tag.setAttribute("content", content);
    };
    const title = settings.site_title || settings.shop_name || "Darius Moon";
    setMeta("name", "description", settings.meta_description);
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", settings.meta_description);
    setMeta("property", "og:image", settings.og_image ? mediaUrl(settings.og_image) : "");
  }, [settings?.meta_description, settings?.og_image, settings?.site_title, settings?.shop_name]);

  useEffect(() => {
    const snippet = settings?.analytics_snippet;
    if (!snippet) return;
    const inject = () => {
      let consent = null;
      try {
        consent = JSON.parse(localStorage.getItem("dm_cookie_consent") || "null");
      } catch {}
      if (!consent?.marketing || document.getElementById("dm-analytics")) return;
      const holder = document.createElement("div");
      holder.id = "dm-analytics";
      const parsed = new DOMParser().parseFromString(snippet, "text/html");
      parsed.querySelectorAll("script").forEach((s) => {
        const el = document.createElement("script");
        [...s.attributes].forEach((a) => el.setAttribute(a.name, a.value));
        el.textContent = s.textContent;
        holder.appendChild(el);
      });
      document.head.appendChild(holder);
    };
    inject();
    window.addEventListener("dm-consent-changed", inject);
    return () => window.removeEventListener("dm-consent-changed", inject);
  }, [settings?.analytics_snippet]);

  const shopName = settings?.shop_name || "Darius Moon";
  const headerMenu = menus.find((m) => m.placements?.includes("header"));
  const mobileMenu = menus.find((m) => m.placements?.includes("mobile")) || headerMenu;
  const footerMenus = menus.filter((m) => m.placements?.includes("footer"));

  const colorCss = settings
    ? `:root{--primary:${hexToHsl(settings.color_primary) || "12 7% 15%"};--background:${hexToHsl(settings.color_background) || "60 9% 98%"};--foreground:${hexToHsl(settings.color_text) || "20 14% 4%"};}`
    : "";

  const headerBg = (settings?.color_header || "#FFFFFF") + "B3";
  const footerBg = settings?.color_footer || "#FFFFFF";

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <style>{colorCss}</style>
      <div className="noise-overlay" />
      {settings?.announcement && (
        <div data-testid="announcement-bar" className="bg-primary text-primary-foreground text-center text-xs tracking-[0.15em] uppercase py-2 px-4">
          {settings.announcement}
        </div>
      )}
      <header className="sticky top-0 z-40 backdrop-blur-xl border-b border-border" style={{ backgroundColor: headerBg }}>
        <div className="max-w-7xl mx-auto px-6 lg:px-12 h-16 flex items-center justify-between">
          <Link to="/" data-testid="nav-logo" className="flex items-center gap-2">
            {settings?.logo_url ? (
              <img src={mediaUrl(settings.logo_url)} alt={shopName} style={{ height: settings.logo_height || 32 }} className="max-w-[220px] object-contain" data-testid="nav-logo-image" />
            ) : (
              <span className="font-serif text-2xl tracking-tight flex items-center gap-2">
                <Moon weight="light" className="w-6 h-6" />
                {shopName}
              </span>
            )}
          </Link>
          <nav className="hidden md:flex items-center gap-8 text-sm">
            {(headerMenu ? headerMenu.items : [
              { label: "Forside", url: "/", children: [] },
              { label: "Shop", url: "/shop", children: [] },
              { label: "Kontakt", url: "/kontakt", children: [] },
            ]).map((item, i) =>
              item.children?.length > 0 ? (
                <div key={i} className="relative group" data-testid={`menu-dropdown-${i}`}>
                  <Link to={item.url} className="flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors">
                    {item.label} <CaretDown weight="light" className="w-3 h-3" />
                  </Link>
                  <div className="absolute left-0 top-full pt-3 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
                    <div className="bg-card border border-border shadow-lg p-6 min-w-[380px] grid grid-cols-2 gap-x-8">
                      {item.children.map((c, j) => (
                        <Link key={j} to={c.url} data-testid={`megamenu-link-${i}-${j}`} className="py-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
                          {c.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <NavLink
                  key={i}
                  to={item.url}
                  end={item.url === "/"}
                  data-testid={`menu-item-${i}`}
                  className={({ isActive }) => `hover:text-foreground transition-colors ${isActive ? "text-foreground" : "text-muted-foreground"}`}
                >
                  {item.label}
                </NavLink>
              )
            )}
            {settings?.courses_enabled && (
              <NavLink to="/kurser" data-testid="nav-courses" className={({ isActive }) => `hover:text-foreground transition-colors ${isActive ? "text-foreground" : "text-muted-foreground"}`}>
                Kurser
              </NavLink>
            )}
          </nav>
          <div className="flex items-center gap-1">
            <Link to="/min-konto" data-testid="nav-account" className="text-sm text-muted-foreground hover:text-foreground transition-colors p-2 -m-1">
              Konto
            </Link>
            <Link to="/kurv" data-testid="nav-cart" className="relative p-2 hover:bg-accent rounded-sm transition-colors">
              <ShoppingBag weight="light" className="w-6 h-6" />
              {count > 0 && (
                <span data-testid="cart-count" className="absolute -top-0.5 -right-0.5 bg-primary text-primary-foreground text-[10px] min-w-[18px] min-h-[18px] rounded-full flex items-center justify-center">
                  {count}
                </span>
              )}
            </Link>
            <button data-testid="mobile-menu-button" onClick={() => setMobileOpen(!mobileOpen)} className="md:hidden p-2 hover:bg-accent rounded-sm transition-colors" aria-label="Menu">
              {mobileOpen ? <X weight="light" className="w-6 h-6" /> : <List weight="light" className="w-6 h-6" />}
            </button>
          </div>
        </div>
        {mobileOpen && (
          <div className="md:hidden border-t border-border bg-card" data-testid="mobile-menu">
            <div className="px-6 py-4 flex flex-col">
              {(mobileMenu?.items || []).map((item, i) => (
                <div key={i}>
                  <Link to={item.url} onClick={() => setMobileOpen(false)} className="py-3 block text-sm font-medium border-b border-border/50" data-testid={`mobile-menu-item-${i}`}>
                    {item.label}
                  </Link>
                  {item.children?.map((c, j) => (
                    <Link key={j} to={c.url} onClick={() => setMobileOpen(false)} className="py-2.5 pl-4 block text-sm text-muted-foreground" data-testid={`mobile-menu-sub-${i}-${j}`}>
                      {c.label}
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 relative z-10">
        <Outlet />
      </main>

      <footer className="border-t border-border mt-24 relative z-10" style={{ backgroundColor: footerBg }}>
        <div className="max-w-7xl mx-auto px-6 lg:px-12 py-12 grid grid-cols-1 md:grid-cols-4 gap-10 text-sm">
          <div>
            {settings?.logo_url ? (
              <img src={mediaUrl(settings.logo_url)} alt={shopName} style={{ height: settings.logo_height || 32 }} className="mb-3 object-contain" />
            ) : (
              <p className="font-serif text-xl mb-3">{shopName}</p>
            )}
            <p className="text-muted-foreground leading-relaxed">{settings?.footer_text || "Kuraterede produkter til dit hjem. Kvalitet frem for kvantitet."}</p>
          </div>
          {footerMenus.map((m) => (
            <div key={m.id}>
              <p className="text-xs tracking-[0.2em] uppercase font-semibold mb-3">{m.name}</p>
              <div className="flex flex-col gap-2 text-muted-foreground">
                {m.items.map((item, i) => (
                  <Link key={i} to={item.url} className="hover:text-foreground transition-colors">{item.label}</Link>
                ))}
              </div>
            </div>
          ))}
          <div>
            <p className="text-xs tracking-[0.2em] uppercase font-semibold mb-3">Kontakt</p>
            <div className="text-muted-foreground space-y-1">
              <p>{settings?.contact_email}</p>
              {settings?.contact_phone && <p data-testid="footer-phone">{settings.contact_phone}</p>}
              {settings?.contact_address && (
                <p data-testid="footer-address">{settings.contact_address}{settings.contact_postal_code ? `, ${settings.contact_postal_code}` : ""} {settings.contact_city}</p>
              )}
              {settings?.contact_cvr && <p data-testid="footer-cvr">CVR: {settings.contact_cvr}</p>}
            </div>
          </div>
        </div>
        {(settings?.social_links || []).some((s) => s.enabled && s.url) && (
          <div className="max-w-7xl mx-auto px-6 lg:px-12 pb-8 flex items-center justify-center gap-6" data-testid="footer-social">
            {settings.social_links
              .filter((s) => s.enabled && s.url)
              .map((s) => {
                const Icon = SOCIAL_ICONS[s.platform];
                if (!Icon) return null;
                return (
                  <a key={s.platform} href={s.url} target="_blank" rel="noopener noreferrer" data-testid={`social-link-${s.platform}`} aria-label={s.platform} className="text-muted-foreground hover:text-foreground transition-colors">
                    <Icon weight="light" className="w-6 h-6" />
                  </a>
                );
              })}
          </div>
        )}
        {(settings?.payment_badges || []).length > 0 && (
          <div className="max-w-7xl mx-auto px-6 lg:px-12 pb-6 flex flex-wrap items-center justify-center gap-4" data-testid="footer-payment-badges">
            {settings.payment_badges.map((src, i) => (
              <img key={i} src={mediaUrl(src)} alt="Betalingsmulighed" className="h-8 object-contain opacity-80" data-testid={`payment-badge-${i}`} />
            ))}
          </div>
        )}
        <div className="border-t border-border py-4 text-center text-xs text-muted-foreground" data-testid="footer-bottom">
          {(settings?.footer_bottom || "© {year} {shop_navn} · Betaling via QuickPay").replace("{year}", String(new Date().getFullYear())).replace("{shop_navn}", shopName)}
        </div>
      </footer>
      <CookieBanner />
    </div>
  );
}
