import { useEffect, useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { ShoppingBag, Moon } from "@phosphor-icons/react";
import { api } from "@/lib/api";
import { useCart } from "@/store/CartContext";

export default function StoreLayout() {
  const { count } = useCart();
  const [settings, setSettings] = useState(null);
  const [pages, setPages] = useState([]);

  useEffect(() => {
    api.get("/settings/public").then((r) => setSettings(r.data)).catch(() => {});
    api.get("/pages").then((r) => setPages(r.data.filter((p) => p.in_menu))).catch(() => {});
  }, []);

  const shopName = settings?.shop_name || "Darius Moon";

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="noise-overlay" />
      {settings?.announcement && (
        <div data-testid="announcement-bar" className="bg-primary text-primary-foreground text-center text-xs tracking-[0.15em] uppercase py-2 px-4">
          {settings.announcement}
        </div>
      )}
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-white/70 border-b border-border">
        <div className="max-w-7xl mx-auto px-6 lg:px-12 h-16 flex items-center justify-between">
          <Link to="/" data-testid="nav-logo" className="font-serif text-2xl tracking-tight flex items-center gap-2">
            <Moon weight="light" className="w-6 h-6" />
            {shopName}
          </Link>
          <nav className="hidden md:flex items-center gap-8 text-sm">
            <NavLink to="/" data-testid="nav-home" className={({ isActive }) => `hover:text-foreground transition-colors ${isActive ? "text-foreground" : "text-muted-foreground"}`}>
              Forside
            </NavLink>
            <NavLink to="/shop" data-testid="nav-shop" className={({ isActive }) => `hover:text-foreground transition-colors ${isActive ? "text-foreground" : "text-muted-foreground"}`}>
              Shop
            </NavLink>
            {pages.map((p) => (
              <NavLink key={p.id} to={`/side/${p.slug}`} data-testid={`nav-page-${p.slug}`} className={({ isActive }) => `hover:text-foreground transition-colors ${isActive ? "text-foreground" : "text-muted-foreground"}`}>
                {p.title}
              </NavLink>
            ))}
            <NavLink to="/kontakt" data-testid="nav-contact" className={({ isActive }) => `hover:text-foreground transition-colors ${isActive ? "text-foreground" : "text-muted-foreground"}`}>
              Kontakt
            </NavLink>
          </nav>
          <Link to="/kurv" data-testid="nav-cart" className="relative p-2 hover:bg-accent rounded-sm transition-colors">
            <ShoppingBag weight="light" className="w-6 h-6" />
            {count > 0 && (
              <span data-testid="cart-count" className="absolute -top-0.5 -right-0.5 bg-primary text-primary-foreground text-[10px] w-4.5 h-4.5 min-w-[18px] min-h-[18px] rounded-full flex items-center justify-center">
                {count}
              </span>
            )}
          </Link>
        </div>
      </header>

      <main className="flex-1 relative z-10">
        <Outlet />
      </main>

      <footer className="border-t border-border mt-24 relative z-10">
        <div className="max-w-7xl mx-auto px-6 lg:px-12 py-12 grid grid-cols-1 md:grid-cols-3 gap-10 text-sm">
          <div>
            <p className="font-serif text-xl mb-3">{shopName}</p>
            <p className="text-muted-foreground leading-relaxed">Kuraterede produkter til dit hjem. Kvalitet frem for kvantitet.</p>
          </div>
          <div>
            <p className="text-xs tracking-[0.2em] uppercase font-semibold mb-3">Sider</p>
            <div className="flex flex-col gap-2 text-muted-foreground">
              <Link to="/shop" className="hover:text-foreground transition-colors">Shop</Link>
              <Link to="/kontakt" className="hover:text-foreground transition-colors">Kontakt</Link>
              {pages.map((p) => (
                <Link key={p.id} to={`/side/${p.slug}`} className="hover:text-foreground transition-colors">{p.title}</Link>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs tracking-[0.2em] uppercase font-semibold mb-3">Kontakt</p>
            <p className="text-muted-foreground">{settings?.contact_email}</p>
          </div>
        </div>
        <div className="border-t border-border py-4 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} {shopName} · Betaling via QuickPay
        </div>
      </footer>
    </div>
  );
}
