import { api } from "@/lib/api";

const SERIF = "'Playfair Display', serif";
const SANS = "Manrope, sans-serif";
const DARK = "#1C1917";
const MUTED = "#57534E";
const BG = "#FAFAF9";

const btnStyle = `display:inline-block;background:${DARK};color:#fff;padding:14px 32px;font-family:${SANS};font-size:14px;letter-spacing:0.08em;text-decoration:none;`;

const HERO_IMG = "https://images.unsplash.com/photo-1724582586529-62622e50c0b3?w=1600&q=80";
const LIFESTYLE_IMG = "https://images.unsplash.com/photo-1632829882891-5047ccc421bc?w=900&q=80";

export async function registerDariusBlocks(editor) {
  const cats = await api.get("/categories").then((r) => r.data).catch(() => []);
  const bm = editor.BlockManager;
  const cat = "Darius Moon";

  // Bredde-trait (fuld/fast) paa alle sektioner med class="dm-section"
  editor.DomComponents.addType("dm-section", {
    isComponent: (el) => el.classList && el.classList.contains("dm-section"),
    model: {
      defaults: {
        traits: [
          {
            name: "data-width",
            label: "Bredde",
            type: "select",
            options: [
              { id: "full", name: "Fuld bredde" },
              { id: "boxed", name: "Fast bredde (centreret)" },
            ],
          },
        ],
      },
      init() {
        this.on("change:attributes:data-width", () => {
          const w = this.getAttributes()["data-width"];
          if (w === "full") {
            this.addStyle({ "max-width": "none", "margin-left": "0", "margin-right": "0" });
          } else {
            this.addStyle({ "max-width": "1100px", "margin-left": "auto", "margin-right": "auto" });
          }
        });
      },
    },
  });

  editor.DomComponents.addType("dm-product-grid", {
    isComponent: (el) => el.hasAttribute && el.hasAttribute("data-product-grid"),
    model: {
      defaults: {
        tagName: "div",
        attributes: { "data-product-grid": "", "data-category": "all", "data-limit": 6, "data-columns": "3" },
        droppable: false,
        traits: [
          {
            name: "data-category",
            label: "Kategori",
            type: "select",
            options: [{ id: "all", name: "Alle produkter" }, ...cats.map((c) => ({ id: c.slug, name: c.name }))],
          },
          { name: "data-limit", label: "Antal produkter", type: "number" },
          {
            name: "data-columns",
            label: "Kolonner",
            type: "select",
            options: [
              { id: "2", name: "2" },
              { id: "3", name: "3" },
              { id: "4", name: "4" },
            ],
          },
        ],
      },
    },
    view: {
      onRender({ el }) {
        if (!el.hasChildNodes()) {
          el.innerHTML = `<div style="padding:3rem;border:1px dashed #a8a29e;text-align:center;font-family:${SANS};color:#78716c;background:${BG};">Produktgrid — vælg kategori i panelet til højre. Produkterne vises live på siden.</div>`;
        }
      },
    },
  });

  bm.add("dm-product-grid", {
    label: "Produktgrid",
    category: cat,
    media: `<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1"><rect x="2" y="2" width="9" height="9"/><rect x="13" y="2" width="9" height="9"/><rect x="2" y="13" width="9" height="9"/><rect x="13" y="13" width="9" height="9"/></svg>`,
    content: { type: "dm-product-grid" },
  });

  bm.add("dm-hero", {
    label: "Hero",
    category: cat,
    media: `<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1"><rect x="2" y="4" width="20" height="16"/><path d="M6 14h12M6 10h7"/></svg>`,
    content: `<section class="dm-section dm-hero" data-width="full" style="position:relative;min-height:70vh;display:flex;align-items:flex-end;overflow:hidden;">
      <img src="${HERO_IMG}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0;"/>
      <div style="position:absolute;inset:0;background:linear-gradient(to top,rgba(0,0,0,0.35),transparent);z-index:1;pointer-events:none;"></div>
      <div style="position:relative;z-index:2;max-width:1100px;margin:0 auto;padding:4rem 2rem;width:100%;">
        <p style="font-family:${SANS};font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:rgba(255,255,255,0.9);margin-bottom:1rem;">Din overline her</p>
        <h1 style="font-family:${SERIF};font-size:3.5rem;font-weight:400;color:#fff;margin:0 0 2rem;line-height:1.05;">Din store overskrift</h1>
        <a href="/shop" style="${btnStyle}">Din knap</a>
      </div>
    </section>`,
  });

  bm.add("dm-heading-text", {
    label: "Overskrift + tekst",
    category: cat,
    media: `<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1"><path d="M4 6h16M4 12h16M4 18h9"/></svg>`,
    content: `<section class="dm-section" data-width="boxed" style="max-width:760px;margin:0 auto;padding:5rem 1.5rem;">
      <p style="font-family:${SANS};font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:${DARK};font-weight:600;margin-bottom:0.75rem;">Overline</p>
      <h2 style="font-family:${SERIF};font-size:2.5rem;font-weight:400;color:${DARK};margin:0 0 1.25rem;">Overskrift her</h2>
      <p style="font-family:${SANS};line-height:1.8;color:${MUTED};margin:0;">Skriv din tekst her. Fortæl om dine produkter, din historie eller noget helt tredje. Brug generøs linjeafstand, så teksten ånder.</p>
    </section>`,
  });

  bm.add("dm-image-text", {
    label: "Billede + tekst",
    category: cat,
    media: `<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1"><rect x="2" y="5" width="9" height="14"/><path d="M14 8h8M14 12h8M14 16h5"/></svg>`,
    content: `<section class="dm-section" data-width="boxed" style="max-width:1100px;margin:0 auto;padding:5rem 1.5rem;display:grid;grid-template-columns:1fr 1fr;gap:4rem;align-items:center;">
      <div><img src="${LIFESTYLE_IMG}" alt="" style="width:100%;display:block;"/></div>
      <div>
        <p style="font-family:${SANS};font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:${DARK};font-weight:600;margin-bottom:0.75rem;">Overline</p>
        <h2 style="font-family:${SERIF};font-size:2.25rem;font-weight:400;color:${DARK};margin:0 0 1.25rem;">Overskrift her</h2>
        <p style="font-family:${SANS};line-height:1.8;color:${MUTED};margin:0 0 2rem;">Beskriv dit produkt eller din historie her.</p>
        <a href="/shop" style="${btnStyle}">Læs mere</a>
      </div>
    </section>`,
  });

  bm.add("dm-text-image", {
    label: "Tekst + billede",
    category: cat,
    media: `<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1"><rect x="13" y="5" width="9" height="14"/><path d="M2 8h8M2 12h8M2 16h5"/></svg>`,
    content: `<section class="dm-section" data-width="boxed" style="max-width:1100px;margin:0 auto;padding:5rem 1.5rem;display:grid;grid-template-columns:1fr 1fr;gap:4rem;align-items:center;">
      <div>
        <p style="font-family:${SANS};font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:${DARK};font-weight:600;margin-bottom:0.75rem;">Overline</p>
        <h2 style="font-family:${SERIF};font-size:2.25rem;font-weight:400;color:${DARK};margin:0 0 1.25rem;">Overskrift her</h2>
        <p style="font-family:${SANS};line-height:1.8;color:${MUTED};margin:0 0 2rem;">Beskriv dit produkt eller din historie her.</p>
        <a href="/shop" style="${btnStyle}">Læs mere</a>
      </div>
      <div><img src="${LIFESTYLE_IMG}" alt="" style="width:100%;display:block;"/></div>
    </section>`,
  });

  bm.add("dm-features", {
    label: "3 kolonner",
    category: cat,
    media: `<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1"><rect x="2" y="4" width="6" height="16"/><rect x="9" y="4" width="6" height="16"/><rect x="16" y="4" width="6" height="16"/></svg>`,
    content: `<section class="dm-section" data-width="boxed" style="max-width:1100px;margin:0 auto;padding:5rem 1.5rem;">
      <h2 style="font-family:${SERIF};font-size:2.5rem;font-weight:400;color:${DARK};margin:0 0 3rem;text-align:center;">Vores værdier</h2>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:3rem;">
        <div style="text-align:center;">
          <div style="width:56px;height:56px;border:1px solid ${DARK};border-radius:50%;margin:0 auto 1.25rem;display:flex;align-items:center;justify-content:center;font-family:${SERIF};font-size:1.5rem;">1</div>
          <h3 style="font-family:${SERIF};font-size:1.5rem;font-weight:400;color:${DARK};margin:0 0 0.75rem;">Kvalitet</h3>
          <p style="font-family:${SANS};line-height:1.7;color:${MUTED};margin:0;font-size:14px;">Kort beskrivelse af denne værdi eller fordel.</p>
        </div>
        <div style="text-align:center;">
          <div style="width:56px;height:56px;border:1px solid ${DARK};border-radius:50%;margin:0 auto 1.25rem;display:flex;align-items:center;justify-content:center;font-family:${SERIF};font-size:1.5rem;">2</div>
          <h3 style="font-family:${SERIF};font-size:1.5rem;font-weight:400;color:${DARK};margin:0 0 0.75rem;">Håndværk</h3>
          <p style="font-family:${SANS};line-height:1.7;color:${MUTED};margin:0;font-size:14px;">Kort beskrivelse af denne værdi eller fordel.</p>
        </div>
        <div style="text-align:center;">
          <div style="width:56px;height:56px;border:1px solid ${DARK};border-radius:50%;margin:0 auto 1.25rem;display:flex;align-items:center;justify-content:center;font-family:${SERIF};font-size:1.5rem;">3</div>
          <h3 style="font-family:${SERIF};font-size:1.5rem;font-weight:400;color:${DARK};margin:0 0 0.75rem;">Bæredygtighed</h3>
          <p style="font-family:${SANS};line-height:1.7;color:${MUTED};margin:0;font-size:14px;">Kort beskrivelse af denne værdi eller fordel.</p>
        </div>
      </div>
    </section>`,
  });

  bm.add("dm-gallery", {
    label: "Billedgalleri",
    category: cat,
    media: `<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1"><rect x="2" y="3" width="9" height="8"/><rect x="13" y="3" width="9" height="8"/><rect x="2" y="13" width="9" height="8"/><rect x="13" y="13" width="9" height="8"/></svg>`,
    content: `<section class="dm-section" data-width="boxed" style="max-width:1100px;margin:0 auto;padding:5rem 1.5rem;">
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:1.5rem;">
        <img src="https://images.unsplash.com/photo-1615891618972-799500c621b9?w=600&q=80" alt="" style="width:100%;aspect-ratio:1;object-fit:cover;display:block;"/>
        <img src="https://images.unsplash.com/photo-1644682973669-c81e90336245?w=600&q=80" alt="" style="width:100%;aspect-ratio:1;object-fit:cover;display:block;"/>
        <img src="https://images.pexels.com/photos/19341648/pexels-photo-19341648.jpeg?w=600&q=80" alt="" style="width:100%;aspect-ratio:1;object-fit:cover;display:block;"/>
      </div>
    </section>`,
  });

  bm.add("dm-cta", {
    label: "CTA banner",
    category: cat,
    media: `<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1"><rect x="2" y="6" width="20" height="12"/><path d="M8 12h8"/></svg>`,
    content: `<section class="dm-section" data-width="full" style="background:${DARK};padding:5rem 1.5rem;text-align:center;">
      <h2 style="font-family:${SERIF};font-size:2.5rem;font-weight:400;color:#fff;margin:0 0 1.25rem;">Klar til at shoppe?</h2>
      <p style="font-family:${SANS};color:rgba(255,255,255,0.7);margin:0 0 2.5rem;line-height:1.7;">En kort opfordrende tekst her.</p>
      <a href="/shop" style="display:inline-block;background:#fff;color:${DARK};padding:14px 36px;font-family:${SANS};font-size:14px;letter-spacing:0.08em;text-decoration:none;">Se kollektionen</a>
    </section>`,
  });

  bm.add("dm-quote", {
    label: "Citat",
    category: cat,
    media: `<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1"><path d="M5 15c0-4 2-7 5-8M14 15c0-4 2-7 5-8M5 15h4v4H5zM14 15h4v4h-4z"/></svg>`,
    content: `<section class="dm-section" data-width="boxed" style="max-width:760px;margin:0 auto;padding:5rem 1.5rem;text-align:center;">
      <p style="font-family:${SERIF};font-size:1.75rem;font-style:italic;line-height:1.6;color:${DARK};margin:0 0 1.5rem;">"Et smukt citat fra en tilfreds kunde eller din egen mission."</p>
      <p style="font-family:${SANS};font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:${MUTED};">— Navn Navnesen</p>
    </section>`,
  });

  bm.add("dm-faq", {
    label: "FAQ",
    category: cat,
    media: `<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1"><circle cx="12" cy="12" r="10"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.8.3-.9 1-.9 1.7M12 17h.01"/></svg>`,
    content: `<section class="dm-section" data-width="boxed" style="max-width:760px;margin:0 auto;padding:5rem 1.5rem;">
      <h2 style="font-family:${SERIF};font-size:2.5rem;font-weight:400;color:${DARK};margin:0 0 2.5rem;text-align:center;">Ofte stillede spørgsmål</h2>
      <details style="border-bottom:1px solid #E7E5E4;padding:1.25rem 0;">
        <summary style="font-family:${SANS};font-weight:600;color:${DARK};cursor:pointer;">Hvor lang er leveringstiden?</summary>
        <p style="font-family:${SANS};line-height:1.7;color:${MUTED};margin:0.75rem 0 0;font-size:14px;">Vi sender inden for 1-3 hverdage med PostNord.</p>
      </details>
      <details style="border-bottom:1px solid #E7E5E4;padding:1.25rem 0;">
        <summary style="font-family:${SANS};font-weight:600;color:${DARK};cursor:pointer;">Kan jeg returnere min vare?</summary>
        <p style="font-family:${SANS};line-height:1.7;color:${MUTED};margin:0.75rem 0 0;font-size:14px;">Ja, du har 14 dages fortrydelsesret.</p>
      </details>
      <details style="border-bottom:1px solid #E7E5E4;padding:1.25rem 0;">
        <summary style="font-family:${SANS};font-weight:600;color:${DARK};cursor:pointer;">Hvilke betalingsmetoder modtager I?</summary>
        <p style="font-family:${SANS};line-height:1.7;color:${MUTED};margin:0.75rem 0 0;font-size:14px;">Dankort, Visa og Mastercard via QuickPay.</p>
      </details>
    </section>`,
  });

  bm.add("dm-newsletter", {
    label: "Nyhedsbrev",
    category: cat,
    media: `<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1"><rect x="2" y="5" width="20" height="14"/><path d="m2 7 10 6L22 7"/></svg>`,
    content: `<section class="dm-section" data-width="full" style="background:#F5F5F4;padding:5rem 1.5rem;text-align:center;">
      <h2 style="font-family:${SERIF};font-size:2.5rem;font-weight:400;color:${DARK};margin:0 0 1rem;">Tilmeld nyhedsbrevet</h2>
      <p style="font-family:${SANS};color:${MUTED};margin:0 0 2.5rem;line-height:1.7;">Få nyheder og tilbud direkte i indbakken.</p>
      <form action="/kontakt" method="get" style="display:flex;max-width:420px;margin:0 auto;gap:0;">
        <input type="email" required placeholder="Din e-mail" style="flex:1;padding:14px 16px;border:1px solid #E7E5E4;border-right:none;font-family:${SANS};font-size:14px;outline:none;"/>
        <button type="submit" style="${btnStyle}border:none;cursor:pointer;">Tilmeld</button>
      </form>
    </section>`,
  });

  bm.add("dm-video", {
    label: "Video",
    category: cat,
    media: `<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1"><rect x="2" y="5" width="20" height="14"/><path d="m10 9 5 3-5 3z"/></svg>`,
    content: `<section class="dm-section" data-width="boxed" style="max-width:900px;margin:0 auto;padding:5rem 1.5rem;">
      <div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;">
        <iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;" allowfullscreen></iframe>
      </div>
    </section>`,
  });

  bm.add("dm-button", {
    label: "Knap",
    category: cat,
    media: `<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1"><rect x="4" y="8" width="16" height="8"/></svg>`,
    content: `<div class="dm-section" data-width="boxed" style="text-align:center;padding:2rem;"><a href="/shop" style="${btnStyle}">Din knap</a></div>`,
  });

  bm.add("dm-divider", {
    label: "Adskiller",
    category: cat,
    media: `<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1"><path d="M3 12h18"/></svg>`,
    content: `<div style="max-width:760px;margin:0 auto;padding:1rem 1.5rem;"><hr style="border:none;border-top:1px solid #E7E5E4;"/></div>`,
  });

  bm.add("dm-spacer", {
    label: "Mellemrum",
    category: cat,
    media: `<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1"><path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4"/></svg>`,
    content: `<div style="height:80px;"></div>`,
  });

  bm.add("dm-contact-info", {
    label: "Kontaktinfo",
    category: cat,
    media: `<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1"><path d="M4 6h16v12H4z"/><path d="m4 7 8 5 8-5"/></svg>`,
    content: `<section class="dm-section" data-width="boxed" style="max-width:1100px;margin:0 auto;padding:5rem 1.5rem;display:grid;grid-template-columns:repeat(3,1fr);gap:3rem;text-align:center;">
      <div>
        <p style="font-family:${SANS};font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:${DARK};font-weight:600;margin-bottom:0.75rem;">E-mail</p>
        <p style="font-family:${SANS};color:${MUTED};margin:0;">hej@dariusmoon.dk</p>
      </div>
      <div>
        <p style="font-family:${SANS};font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:${DARK};font-weight:600;margin-bottom:0.75rem;">Telefon</p>
        <p style="font-family:${SANS};color:${MUTED};margin:0;">+45 12 34 56 78</p>
      </div>
      <div>
        <p style="font-family:${SANS};font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:${DARK};font-weight:600;margin-bottom:0.75rem;">Adresse</p>
        <p style="font-family:${SANS};color:${MUTED};margin:0;">Din adresse 1, 1000 København</p>
      </div>
    </section>`,
  });
}
