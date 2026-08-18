import { useEffect } from "react";

function loadViaBillScript(scriptId) {
  if (document.querySelector("script[data-viabill-pricetag]")) return;
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://pricetag.viabill.com/script/${encodeURIComponent(scriptId)}`;
  script.dataset.viabillPricetag = scriptId;
  document.head.appendChild(script);
}

export default function ViaBillPriceTag({ scriptId, price }) {
  useEffect(() => {
    if (!scriptId) return;
    let consent = null;
    try {
      consent = JSON.parse(localStorage.getItem("dm_cookie_consent") || "null");
    } catch {}
    window.viabillOptions = window.viabillOptions || [];
    window.viabillOptions.push({ "pricetag.cookiesEnabled": !!consent?.marketing });
    loadViaBillScript(scriptId);
  }, [scriptId]);

  if (!scriptId || !price) return null;

  return (
    <div
      key={Number(price).toFixed(2)}
      className="viabill-pricetag"
      data-view="product"
      data-price={Number(price).toFixed(2)}
      data-currency="dkk"
      data-country-code="DK"
      data-language="da"
      data-testid="viabill-pricetag"
    />
  );
}
