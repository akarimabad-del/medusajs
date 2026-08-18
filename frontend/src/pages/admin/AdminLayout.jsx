import { Navigate, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  SquaresFour, Package, ShoppingCart, Envelope, FileText, GearSix, SignOut, Moon, Storefront, List, Users, Tag, UserCircle, PaperPlaneTilt, GraduationCap, Percent, Cube, Gift,
} from "@phosphor-icons/react";
import { useAuth } from "@/store/AuthContext";

const NAV = [
  { to: "/admin", end: true, label: "Dashboard", icon: SquaresFour, testid: "admin-nav-dashboard" },
  { to: "/admin/produkter", label: "Produkter", icon: Package, testid: "admin-nav-products" },
  { to: "/admin/rabatkoder", label: "Rabatkoder", icon: Tag, testid: "admin-nav-discounts" },
  { to: "/admin/kampagner", label: "Kampagner", icon: Percent, testid: "admin-nav-campaigns" },
  { to: "/admin/pakker", label: "Pakker", icon: Cube, testid: "admin-nav-bundles" },
  { to: "/admin/gavekort", label: "Gavekort", icon: Gift, testid: "admin-nav-giftcards" },
  { to: "/admin/ordrer", label: "Ordrer", icon: ShoppingCart, testid: "admin-nav-orders" },
  { to: "/admin/kunder", label: "Kunder", icon: Users, testid: "admin-nav-customers" },
  { to: "/admin/beskeder", label: "Beskeder", icon: Envelope, testid: "admin-nav-messages" },
  { to: "/admin/nyhedsbrev", label: "Nyhedsbrev", icon: PaperPlaneTilt, testid: "admin-nav-newsletter" },
  { to: "/admin/emails", label: "E-mailskabeloner", icon: PaperPlaneTilt, testid: "admin-nav-emails" },
  { to: "/admin/sider", label: "Sider", icon: FileText, testid: "admin-nav-pages" },
  { to: "/admin/menuer", label: "Menuer", icon: List, testid: "admin-nav-menus" },
  { to: "/admin/kurser", label: "Kurser", icon: GraduationCap, testid: "admin-nav-courses" },
  { to: "/admin/brugere", label: "Brugere", icon: UserCircle, testid: "admin-nav-users" },
  { to: "/admin/indstillinger", label: "Indstillinger", icon: GearSix, testid: "admin-nav-settings" },
];

export default function AdminLayout() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground" data-testid="admin-loading">Indlæser…</div>;
  }
  if (!user) return <Navigate to="/admin/login" replace />;

  return (
    <div className="min-h-screen bg-muted/50 font-sans" data-testid="admin-layout">
      <aside className="fixed left-0 top-0 bottom-0 w-60 bg-card border-r border-border flex flex-col z-40">
        <div className="h-16 flex items-center gap-2 px-6 border-b border-border">
          <Moon weight="light" className="w-5 h-5" />
          <span className="font-serif text-lg">Darius Moon</span>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              data-testid={n.testid}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 text-sm rounded-sm transition-colors ${
                  isActive ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground"
                }`
              }
            >
              <n.icon weight="light" className="w-5 h-5" />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-border space-y-1">
          <a href="/" data-testid="admin-view-store" className="flex items-center gap-3 px-3 py-2.5 text-sm rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground transition-colors">
            <Storefront weight="light" className="w-5 h-5" /> Se shoppen
          </a>
          <button
            data-testid="admin-logout"
            onClick={() => { logout(); navigate("/admin/login"); }}
            className="w-full flex items-center gap-3 px-3 py-2.5 text-sm rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            <SignOut weight="light" className="w-5 h-5" /> Log ud
          </button>
        </div>
      </aside>
      <div className="ml-60">
        <header className="h-16 bg-card border-b border-border flex items-center justify-between px-6 sticky top-0 z-30">
          <span className="text-sm text-muted-foreground">Adminpanel</span>
          <span className="text-sm" data-testid="admin-user-email">{user.email}</span>
        </header>
        <main className="p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
