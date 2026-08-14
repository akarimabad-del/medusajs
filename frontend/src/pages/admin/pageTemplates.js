const SERIF = "'Playfair Display', serif";
const SANS = "Manrope, sans-serif";
const DARK = "#1C1917";
const MUTED = "#57534E";
const LIGHT = "#F5F5F4";

const btn = `display:inline-block;background:${DARK};color:#fff;padding:14px 32px;font-family:${SANS};font-size:14px;letter-spacing:0.08em;text-decoration:none;`;
const btnLight = `display:inline-block;background:#fff;color:${DARK};padding:14px 36px;font-family:${SANS};font-size:14px;letter-spacing:0.08em;text-decoration:none;`;

const IMG_HERO = "https://images.unsplash.com/photo-1724582586529-62622e50c0b3?w=1600&q=80";
const IMG_VASE1 = "https://images.unsplash.com/photo-1615891618972-799500c621b9?w=800&q=80";
const IMG_VASE2 = "https://images.unsplash.com/photo-1644682973669-c81e90336245?w=800&q=80";
const IMG_VASE3 = "https://images.pexels.com/photos/19341648/pexels-photo-19341648.jpeg?w=800&q=80";
const IMG_LIFESTYLE = "https://images.unsplash.com/photo-1632829882891-5047ccc421bc?w=900&q=80";
const IMG_TABLE = "https://images.pexels.com/photos/13907998/pexels-photo-13907998.jpeg?w=800&q=80";

const overline = (t, color = DARK) =>
  `<p style="font-family:${SANS};font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:${color};font-weight:600;margin-bottom:0.75rem;">${t}</p>`;

const h2 = (t, center = false, color = DARK) =>
  `<h2 style="font-family:${SERIF};font-size:2.5rem;font-weight:400;color:${color};margin:0 0 1.25rem;${center ? "text-align:center;" : ""}">${t}</h2>`;

const bodyText = (t) =>
  `<p style="font-family:${SANS};line-height:1.8;color:${MUTED};margin:0 0 1rem;">${t}</p>`;

export const PAGE_TEMPLATES = [
  {
    id: "landing",
    name: "Landingsside",
    description: "Hero med billede, introtekst, live produktgrid og call-to-action. Perfekt til kampagner og nyheder.",
    html: `<section class="dm-section dm-hero" data-width="full" style="position:relative;min-height:70vh;display:flex;align-items:flex-end;overflow:hidden;">
  <img src="${IMG_HERO}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0;"/>
  <div style="position:absolute;inset:0;background:linear-gradient(to top,rgba(0,0,0,0.4),transparent);z-index:1;"></div>
  <div style="position:relative;z-index:2;max-width:1100px;margin:0 auto;padding:4rem 2rem;width:100%;">
    ${overline("Ny kollektion", "rgba(255,255,255,0.9)")}
    <h1 style="font-family:${SERIF};font-size:3.5rem;font-weight:400;color:#fff;margin:0 0 2rem;line-height:1.05;">Tidløst design til dit hjem</h1>
    <a href="/shop" style="${btnLight}">Se kollektionen</a>
  </div>
</section>
<section class="dm-section" data-width="boxed" style="max-width:760px;margin:0 auto;padding:5rem 1.5rem;text-align:center;">
  ${overline("Velkommen")}
  ${h2("Håndplukkede favoritter", true)}
  ${bodyText("Vi har samlet vores mest elskede produkter — hvert ét valgt for sit håndværk, sine materialer og sin evne til at gøre en hverdag smukkere.")}
</section>
<div data-product-grid data-category="all" data-limit="6" data-columns="3"></div>
<section class="dm-section" data-width="full" style="background:${DARK};padding:5rem 1.5rem;text-align:center;margin-top:4rem;">
  ${h2("Fri fragt over 499 kr.", false, "#fff").replace("margin:0 0 1.25rem;", "margin:0 0 1.25rem;text-align:center;")}
  <p style="font-family:${SANS};color:rgba(255,255,255,0.7);margin:0 0 2.5rem;line-height:1.7;">Vi sender inden for 1-3 hverdage med GLS — til din adresse eller nærmeste pakkeshop.</p>
  <a href="/shop" style="${btnLight}">Shop nu</a>
</section>`,
  },
  {
    id: "om-os",
    name: "Om os",
    description: "Fortæl jeres historie med billede og tekst, tre værdier og et citat.",
    html: `<section class="dm-section" data-width="boxed" style="max-width:1100px;margin:0 auto;padding:5rem 1.5rem;display:grid;grid-template-columns:1fr 1fr;gap:4rem;align-items:center;">
  <div><img src="${IMG_LIFESTYLE}" alt="" style="width:100%;display:block;"/></div>
  <div>
    ${overline("Vores historie")}
    ${h2("Skabt med kærlighed til håndværket")}
    ${bodyText("Darius Moon startede med en enkel overbevisning: at de ting, vi omgiver os med, betyder noget. Hvert produkt i vores sortiment er valgt med omhu — af håndværket, materialerne og historien bag.")}
    ${bodyText("Vi tror på få, gode ting frem for mange halve. Derfor finder du kun produkter, vi selv ville have stående i vores eget hjem.")}
  </div>
</section>
<section class="dm-section" data-width="boxed" style="max-width:1100px;margin:0 auto;padding:3rem 1.5rem 5rem;">
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:3rem;">
    <div style="text-align:center;">
      <div style="width:56px;height:56px;border:1px solid ${DARK};border-radius:50%;margin:0 auto 1.25rem;display:flex;align-items:center;justify-content:center;font-family:${SERIF};font-size:1.5rem;">1</div>
      <h3 style="font-family:${SERIF};font-size:1.5rem;font-weight:400;color:${DARK};margin:0 0 0.75rem;">Kvalitet</h3>
      <p style="font-family:${SANS};line-height:1.7;color:${MUTED};margin:0;font-size:14px;">Vi går aldrig på kompromis med materialer eller finish.</p>
    </div>
    <div style="text-align:center;">
      <div style="width:56px;height:56px;border:1px solid ${DARK};border-radius:50%;margin:0 auto 1.25rem;display:flex;align-items:center;justify-content:center;font-family:${SERIF};font-size:1.5rem;">2</div>
      <h3 style="font-family:${SERIF};font-size:1.5rem;font-weight:400;color:${DARK};margin:0 0 0.75rem;">Håndværk</h3>
      <p style="font-family:${SANS};line-height:1.7;color:${MUTED};margin:0;font-size:14px;">Hvert produkt bærer præg af de hænder, der har formet det.</p>
    </div>
    <div style="text-align:center;">
      <div style="width:56px;height:56px;border:1px solid ${DARK};border-radius:50%;margin:0 auto 1.25rem;display:flex;align-items:center;justify-content:center;font-family:${SERIF};font-size:1.5rem;">3</div>
      <h3 style="font-family:${SERIF};font-size:1.5rem;font-weight:400;color:${DARK};margin:0 0 0.75rem;">Omtanke</h3>
      <p style="font-family:${SANS};line-height:1.7;color:${MUTED};margin:0;font-size:14px;">Fra emballage til levering — vi tænker på helheden.</p>
    </div>
  </div>
</section>
<section class="dm-section" data-width="boxed" style="max-width:760px;margin:0 auto;padding:0 1.5rem 5rem;text-align:center;">
  <p style="font-family:${SERIF};font-size:1.75rem;font-style:italic;line-height:1.6;color:${DARK};margin:0 0 1.5rem;">"Skønhed ligger i de ting, man bruger hver dag."</p>
  <p style="font-family:${SANS};font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:${MUTED};">— Darius Moon</p>
</section>`,
  },
  {
    id: "kontakt",
    name: "Kontaktside",
    description: "Kontaktoplysninger i tre kolonner med link til kontaktformularen.",
    html: `<section class="dm-section" data-width="boxed" style="max-width:760px;margin:0 auto;padding:5rem 1.5rem;text-align:center;">
  ${overline("Kontakt")}
  ${h2("Vi vil gerne høre fra dig", true)}
  ${bodyText("Har du spørgsmål til et produkt, en ordre eller noget helt andet? Du er altid velkommen til at række ud — vi svarer hurtigst muligt.")}
  <a href="/kontakt" style="${btn}">Skriv til os</a>
</section>
<section class="dm-section" data-width="boxed" style="max-width:1100px;margin:0 auto;padding:0 1.5rem 5rem;display:grid;grid-template-columns:repeat(3,1fr);gap:3rem;text-align:center;">
  <div>
    ${overline("E-mail")}
    <p style="font-family:${SANS};color:${MUTED};margin:0;">hej@dariusmoon.dk</p>
  </div>
  <div>
    ${overline("Telefon")}
    <p style="font-family:${SANS};color:${MUTED};margin:0;">+45 12 34 56 78</p>
  </div>
  <div>
    ${overline("Adresse")}
    <p style="font-family:${SANS};color:${MUTED};margin:0;">Din adresse 1, 1000 København</p>
  </div>
</section>
<section class="dm-section" data-width="boxed" style="max-width:760px;margin:0 auto;padding:0 1.5rem 5rem;">
  ${h2("Ofte stillede spørgsmål", true)}
  <details style="border-bottom:1px solid #E7E5E4;padding:1.25rem 0;">
    <summary style="font-family:${SANS};font-weight:600;color:${DARK};cursor:pointer;">Hvor lang er leveringstiden?</summary>
    <p style="font-family:${SANS};line-height:1.7;color:${MUTED};margin:0.75rem 0 0;font-size:14px;">Vi sender inden for 1-3 hverdage med GLS.</p>
  </details>
  <details style="border-bottom:1px solid #E7E5E4;padding:1.25rem 0;">
    <summary style="font-family:${SANS};font-weight:600;color:${DARK};cursor:pointer;">Kan jeg returnere min vare?</summary>
    <p style="font-family:${SANS};line-height:1.7;color:${MUTED};margin:0.75rem 0 0;font-size:14px;">Ja, du har 14 dages fortrydelsesret fra modtagelsen.</p>
  </details>
</section>`,
  },
  {
    id: "faq",
    name: "FAQ / Spørgsmål & svar",
    description: "Fold-ud spørgsmål og svar med call-to-action til kontakt.",
    html: `<section class="dm-section" data-width="boxed" style="max-width:760px;margin:0 auto;padding:5rem 1.5rem;">
  ${overline("Hjælp")}
  ${h2("Ofte stillede spørgsmål", true)}
  <details style="border-bottom:1px solid #E7E5E4;padding:1.25rem 0;">
    <summary style="font-family:${SANS};font-weight:600;color:${DARK};cursor:pointer;">Hvor lang er leveringstiden?</summary>
    <p style="font-family:${SANS};line-height:1.7;color:${MUTED};margin:0.75rem 0 0;font-size:14px;">Vi sender inden for 1-3 hverdage med GLS. Du får tracking på e-mail, så snart pakken er på vej.</p>
  </details>
  <details style="border-bottom:1px solid #E7E5E4;padding:1.25rem 0;">
    <summary style="font-family:${SANS};font-weight:600;color:${DARK};cursor:pointer;">Hvad koster fragt?</summary>
    <p style="font-family:${SANS};line-height:1.7;color:${MUTED};margin:0.75rem 0 0;font-size:14px;">Fragt koster 49 kr., og der er fri fragt på ordrer over 499 kr.</p>
  </details>
  <details style="border-bottom:1px solid #E7E5E4;padding:1.25rem 0;">
    <summary style="font-family:${SANS};font-weight:600;color:${DARK};cursor:pointer;">Kan jeg returnere min vare?</summary>
    <p style="font-family:${SANS};line-height:1.7;color:${MUTED};margin:0.75rem 0 0;font-size:14px;">Ja, du har 14 dages fuld fortrydelsesret fra den dag, du modtager varen.</p>
  </details>
  <details style="border-bottom:1px solid #E7E5E4;padding:1.25rem 0;">
    <summary style="font-family:${SANS};font-weight:600;color:${DARK};cursor:pointer;">Hvilke betalingsmetoder kan jeg bruge?</summary>
    <p style="font-family:${SANS};line-height:1.7;color:${MUTED};margin:0.75rem 0 0;font-size:14px;">Dankort, Visa og Mastercard — alt sammen sikkert gennem QuickPay.</p>
  </details>
  <details style="border-bottom:1px solid #E7E5E4;padding:1.25rem 0;">
    <summary style="font-family:${SANS};font-weight:600;color:${DARK};cursor:pointer;">Kan jeg afhente min ordre i en pakkeshop?</summary>
    <p style="font-family:${SANS};line-height:1.7;color:${MUTED};margin:0.75rem 0 0;font-size:14px;">Ja — vælg GLS Pakkeshop i checkout, og vælg den shop, der passer dig bedst.</p>
  </details>
</section>
<section class="dm-section" data-width="full" style="background:${LIGHT};padding:4rem 1.5rem;text-align:center;">
  ${h2("Fandt du ikke svar?", false, DARK).replace("margin:0 0 1.25rem;", "margin:0 0 1.25rem;text-align:center;")}
  <p style="font-family:${SANS};color:${MUTED};margin:0 0 2rem;line-height:1.7;">Skriv til os — vi svarer hurtigst muligt.</p>
  <a href="/kontakt" style="${btn}">Kontakt os</a>
</section>`,
  },
  {
    id: "lookbook",
    name: "Lookbook / Galleri",
    description: "Stemningsfuldt billedgalleri med produktgrid — vis dine produkter i brug.",
    html: `<section class="dm-section" data-width="boxed" style="max-width:1100px;margin:0 auto;padding:5rem 1.5rem 3rem;">
  ${overline("Lookbook")}
  ${h2("Inspiration til dit hjem")}
  ${bodyText("Se hvordan vores produkter lever i virkelige hjem — og find dine favoritter herunder.")}
</section>
<section class="dm-section" data-width="boxed" style="max-width:1100px;margin:0 auto;padding:0 1.5rem;">
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:1.5rem;">
    <img src="${IMG_VASE1}" alt="" style="width:100%;aspect-ratio:1;object-fit:cover;display:block;"/>
    <img src="${IMG_VASE2}" alt="" style="width:100%;aspect-ratio:1;object-fit:cover;display:block;"/>
    <img src="${IMG_VASE3}" alt="" style="width:100%;aspect-ratio:1;object-fit:cover;display:block;"/>
  </div>
</section>
<section class="dm-section" data-width="boxed" style="max-width:1100px;margin:0 auto;padding:1.5rem;">
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:1.5rem;">
    <img src="${IMG_LIFESTYLE}" alt="" style="width:100%;aspect-ratio:4/3;object-fit:cover;display:block;"/>
    <img src="${IMG_TABLE}" alt="" style="width:100%;aspect-ratio:4/3;object-fit:cover;display:block;"/>
  </div>
</section>
<section class="dm-section" data-width="boxed" style="max-width:1100px;margin:0 auto;padding:4rem 1.5rem 1rem;">
  ${h2("Shop stemningen")}
</section>
<div data-product-grid data-category="all" data-limit="4" data-columns="4"></div>
<div class="dm-section" data-width="boxed" style="text-align:center;padding:2rem 1.5rem 5rem;"><a href="/shop" style="${btn}">Se hele shoppen</a></div>`,
  },
  {
    id: "kampagne",
    name: "Kampagne / Tilbud",
    description: "Mørk kampagnesektion med tilbudsbudskab, produktgrid og nyhedsbrev-tilmelding.",
    html: `<section class="dm-section" data-width="full" style="background:${DARK};padding:6rem 1.5rem;text-align:center;">
  ${overline("Kampagne", "rgba(255,255,255,0.7)")}
  <h1 style="font-family:${SERIF};font-size:3.5rem;font-weight:400;color:#fff;margin:0 0 1.5rem;line-height:1.05;">20% på hele kollektionen</h1>
  <p style="font-family:${SANS};color:rgba(255,255,255,0.7);margin:0 auto 2.5rem;line-height:1.7;max-width:480px;">Brug rabatkoden <strong style="color:#fff;">SOMMER20</strong> i checkout. Tilbuddet gælder i en begrænset periode.</p>
  <a href="/shop" style="${btnLight}">Shop tilbuddet</a>
</section>
<section class="dm-section" data-width="boxed" style="max-width:1100px;margin:0 auto;padding:4rem 1.5rem 1rem;">
  ${h2("Udvalgte tilbud")}
</section>
<div data-product-grid data-category="all" data-limit="6" data-columns="3"></div>
<section class="dm-section" data-width="full" style="background:${LIGHT};padding:5rem 1.5rem;text-align:center;margin-top:4rem;">
  ${h2("Gå ikke glip af næste tilbud", false, DARK).replace("margin:0 0 1.25rem;", "margin:0 0 1.25rem;text-align:center;")}
  <p style="font-family:${SANS};color:${MUTED};margin:0 0 2.5rem;line-height:1.7;">Tilmeld dig nyhedsbrevet og få nyheder og eksklusive tilbud først.</p>
  <form action="/kontakt" method="get" style="display:flex;max-width:420px;margin:0 auto;gap:0;">
    <input type="email" required placeholder="Din e-mail" style="flex:1;padding:14px 16px;border:1px solid #E7E5E4;border-right:none;font-family:${SANS};font-size:14px;outline:none;"/>
    <button type="submit" style="${btn}border:none;cursor:pointer;">Tilmeld</button>
  </form>
</section>`,
  },
];
