import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Cookie } from "@phosphor-icons/react";

const KEY = "dm_cookie_consent";

export default function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem(KEY)) setVisible(true);
  }, []);

  const choose = (all) => {
    localStorage.setItem(KEY, JSON.stringify({ necessary: true, marketing: all, ts: new Date().toISOString() }));
    window.dispatchEvent(new Event("dm-consent-changed"));
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div data-testid="cookie-banner" className="fixed bottom-0 inset-x-0 z-50 p-4 sm:p-6">
      <div className="max-w-3xl mx-auto bg-card border border-border shadow-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-start gap-3 flex-1">
          <Cookie weight="light" className="w-6 h-6 mt-0.5 shrink-0" />
          <div>
            <p className="font-medium text-sm">Vi bruger cookies</p>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
              Vi bruger nødvendige cookies for at få shoppen til at fungere, og gerne statistik- og marketingcookies for at forbedre din oplevelse. Læs mere i vores{" "}
              <Link to="/side/privatlivspolitik" data-testid="cookie-policy-link" className="underline underline-offset-2 hover:text-foreground transition-colors">
                privatlivspolitik
              </Link>
              .
            </p>
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <button data-testid="cookie-accept-necessary" onClick={() => choose(false)} className="px-4 py-2 text-sm border border-border hover:bg-accent transition-colors">
            Kun nødvendige
          </button>
          <button data-testid="cookie-accept-all" onClick={() => choose(true)} className="px-4 py-2 text-sm bg-primary text-primary-foreground hover:opacity-90 transition-opacity">
            Accepter alle
          </button>
        </div>
      </div>
    </div>
  );
}
