const SERIF = "'Playfair Display', serif";
const SANS = "Manrope, sans-serif";

const IMG_HERO = "https://images.unsplash.com/photo-1724582586529-62622e50c0b3?w=1600&q=80";
const IMG_VASE1 = "https://images.unsplash.com/photo-1615891618972-799500c621b9?w=800&q=80";
const IMG_VASE2 = "https://images.unsplash.com/photo-1644682973669-c81e90336245?w=800&q=80";
const IMG_VASE3 = "https://images.pexels.com/photos/19341648/pexels-photo-19341648.jpeg?w=800&q=80";
const IMG_LIFESTYLE = "https://images.unsplash.com/photo-1632829882891-5047ccc421bc?w=900&q=80";
const IMG_TABLE = "https://images.pexels.com/photos/13907998/pexels-photo-13907998.jpeg?w=800&q=80";

const b = (type, data) => ({ type, data });

export const PAGE_TEMPLATES = [
  {
    id: "landing",
    name: "Landingsside",
    description: "Hero med billede, introtekst, live produktgrid og call-to-action.",
    blocks: [
      b("hero", { image: IMG_HERO, overline: "Ny kollektion", heading: "Tidløst design til dit hjem", button_text: "Se kollektionen", button_url: "/shop" }),
      b("heading_text", { overline: "Velkommen", heading: "Håndplukkede favoritter", text: "Vi har samlet vores mest elskede produkter — hvert ét valgt for sit håndværk, sine materialer og sin evne til at gøre en hverdag smukkere.", align: "center" }),
      b("product_grid", { heading: "", category: "all", limit: 6, columns: "3" }),
      b("cta", { heading: "Fri fragt over 499 kr.", text: "Vi sender inden for 1-3 hverdage med GLS — til din adresse eller nærmeste pakkeshop.", button_text: "Shop nu", button_url: "/shop", dark: true }),
    ],
  },
  {
    id: "om-os",
    name: "Om os",
    description: "Fortæl jeres historie med billede og tekst, tre værdier og et citat.",
    blocks: [
      b("image_text", { image: IMG_LIFESTYLE, overline: "Vores historie", heading: "Skabt med kærlighed til håndværket", text: "Darius Moon startede med en enkel overbevisning: at de ting, vi omgiver os med, betyder noget.\n\nVi tror på få, gode ting frem for mange halve. Derfor finder du kun produkter, vi selv ville have stående i vores eget hjem.", button_text: "", button_url: "", reverse: false }),
      b("features", { heading: "Vores værdier", items: [
        { title: "Kvalitet", text: "Vi går aldrig på kompromis med materialer eller finish." },
        { title: "Håndværk", text: "Hvert produkt bærer præg af de hænder, der har formet det." },
        { title: "Omtanke", text: "Fra emballage til levering — vi tænker på helheden." },
      ]}),
      b("quote", { text: "Skønhed ligger i de ting, man bruger hver dag.", author: "Darius Moon" }),
    ],
  },
  {
    id: "kontakt",
    name: "Kontaktside",
    description: "Kontaktoplysninger i tre kolonner med link til kontaktformularen.",
    blocks: [
      b("heading_text", { overline: "Kontakt", heading: "Vi vil gerne høre fra dig", text: "Har du spørgsmål til et produkt, en ordre eller noget helt andet? Du er altid velkommen til at række ud — vi svarer hurtigst muligt.", align: "center" }),
      b("button", { text: "Skriv til os", url: "/kontakt" }),
      b("contact_info", { email: "hej@dariusmoon.dk", phone: "+45 12 34 56 78", address: "Din adresse 1, 1000 København" }),
      b("faq", { heading: "Ofte stillede spørgsmål", items: [
        { q: "Hvor lang er leveringstiden?", a: "Vi sender inden for 1-3 hverdage med GLS." },
        { q: "Kan jeg returnere min vare?", a: "Ja, du har 14 dages fortrydelsesret fra modtagelsen." },
      ]}),
    ],
  },
  {
    id: "faq",
    name: "FAQ / Spørgsmål & svar",
    description: "Fold-ud spørgsmål og svar med call-to-action til kontakt.",
    blocks: [
      b("heading_text", { overline: "Hjælp", heading: "Ofte stillede spørgsmål", text: "", align: "center" }),
      b("faq", { heading: "", items: [
        { q: "Hvor lang er leveringstiden?", a: "Vi sender inden for 1-3 hverdage med GLS. Du får tracking på e-mail, så snart pakken er på vej." },
        { q: "Hvad koster fragt?", a: "Fragt koster 49 kr., og der er fri fragt på ordrer over 499 kr." },
        { q: "Kan jeg returnere min vare?", a: "Ja, du har 14 dages fuld fortrydelsesret fra den dag, du modtager varen." },
        { q: "Hvilke betalingsmetoder kan jeg bruge?", a: "Dankort, Visa og Mastercard — alt sammen sikkert gennem QuickPay." },
        { q: "Kan jeg afhente min ordre i en pakkeshop?", a: "Ja — vælg GLS Pakkeshop i checkout, og vælg den shop, der passer dig bedst." },
      ]}),
      b("cta", { heading: "Fandt du ikke svar?", text: "Skriv til os — vi svarer hurtigst muligt.", button_text: "Kontakt os", button_url: "/kontakt", dark: false }),
    ],
  },
  {
    id: "lookbook",
    name: "Lookbook / Galleri",
    description: "Stemningsfuldt billedgalleri med produktgrid — vis dine produkter i brug.",
    blocks: [
      b("heading_text", { overline: "Lookbook", heading: "Inspiration til dit hjem", text: "Se hvordan vores produkter lever i virkelige hjem — og find dine favoritter herunder.", align: "left" }),
      b("gallery", { images: [IMG_VASE1, IMG_VASE2, IMG_VASE3, IMG_LIFESTYLE, IMG_TABLE] }),
      b("product_grid", { heading: "Shop stemningen", category: "all", limit: 4, columns: "4" }),
      b("button", { text: "Se hele shoppen", url: "/shop" }),
    ],
  },
  {
    id: "kampagne",
    name: "Kampagne / Tilbud",
    description: "Mørk kampagnesektion med tilbudsbudskab, produktgrid og nyhedsbrev-tilmelding.",
    blocks: [
      b("cta", { heading: "20% på hele kollektionen", text: "Brug rabatkoden SOMMER20 i checkout. Tilbuddet gælder i en begrænset periode.", button_text: "Shop tilbuddet", button_url: "/shop", dark: true }),
      b("product_grid", { heading: "Udvalgte tilbud", category: "all", limit: 6, columns: "3" }),
      b("newsletter", { heading: "Gå ikke glip af næste tilbud", text: "Tilmeld dig nyhedsbrevet og få nyheder og eksklusive tilbud først." }),
    ],
  },
];
