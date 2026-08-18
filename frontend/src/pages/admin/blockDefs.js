export const BLOCK_TYPES = {
  hero: {
    label: "Hero",
    defaults: { image: "", overline: "", heading: "Din overskrift", button_text: "Læs mere", button_url: "/shop" },
    fields: [
      { key: "image", label: "Baggrundsbillede", type: "image" },
      { key: "overline", label: "Overline", type: "text" },
      { key: "heading", label: "Overskrift", type: "text" },
      { key: "button_text", label: "Knaptekst", type: "text" },
      { key: "button_url", label: "Knap-link", type: "text" },
    ],
  },
  heading_text: {
    label: "Overskrift + tekst",
    defaults: { overline: "", heading: "Overskrift", text: "", align: "left" },
    fields: [
      { key: "overline", label: "Overline", type: "text" },
      { key: "heading", label: "Overskrift", type: "text" },
      { key: "text", label: "Tekst", type: "textarea" },
      { key: "align", label: "Justering", type: "select", options: [{ id: "left", name: "Venstre" }, { id: "center", name: "Centreret" }] },
    ],
  },
  image_text: {
    label: "Billede + tekst",
    defaults: { image: "", overline: "", heading: "Overskrift", text: "", button_text: "", button_url: "", reverse: false },
    fields: [
      { key: "image", label: "Billede", type: "image" },
      { key: "overline", label: "Overline", type: "text" },
      { key: "heading", label: "Overskrift", type: "text" },
      { key: "text", label: "Tekst", type: "textarea" },
      { key: "button_text", label: "Knaptekst (valgfri)", type: "text" },
      { key: "button_url", label: "Knap-link", type: "text" },
      { key: "reverse", label: "Billede til højre", type: "toggle" },
    ],
  },
  features: {
    label: "3 kolonner",
    defaults: { heading: "Vores værdier", items: [{ title: "Kvalitet", text: "" }, { title: "Håndværk", text: "" }, { title: "Omtanke", text: "" }] },
    fields: [
      { key: "heading", label: "Overskrift", type: "text" },
      { key: "items", label: "Kolonner", type: "list", itemFields: [{ key: "title", label: "Titel" }, { key: "text", label: "Tekst" }], itemDefaults: { title: "", text: "" } },
    ],
  },
  gallery: {
    label: "Billedgalleri",
    defaults: { images: [] },
    fields: [{ key: "images", label: "Billeder", type: "images" }],
  },
  cta: {
    label: "CTA banner",
    defaults: { heading: "Klar til at shoppe?", text: "", button_text: "Se shoppen", button_url: "/shop", dark: true },
    fields: [
      { key: "heading", label: "Overskrift", type: "text" },
      { key: "text", label: "Tekst", type: "textarea" },
      { key: "button_text", label: "Knaptekst", type: "text" },
      { key: "button_url", label: "Knap-link", type: "text" },
      { key: "dark", label: "Mørk baggrund", type: "toggle" },
    ],
  },
  quote: {
    label: "Citat",
    defaults: { text: "", author: "" },
    fields: [
      { key: "text", label: "Citat", type: "textarea" },
      { key: "author", label: "Forfatter", type: "text" },
    ],
  },
  faq: {
    label: "FAQ",
    defaults: { heading: "Ofte stillede spørgsmål", items: [{ q: "", a: "" }] },
    fields: [
      { key: "heading", label: "Overskrift", type: "text" },
      { key: "items", label: "Spørgsmål", type: "list", itemFields: [{ key: "q", label: "Spørgsmål" }, { key: "a", label: "Svar", textarea: true }], itemDefaults: { q: "", a: "" } },
    ],
  },
  newsletter: {
    label: "Nyhedsbrev",
    defaults: { heading: "Tilmeld nyhedsbrevet", text: "Få nyheder og tilbud direkte i indbakken." },
    fields: [
      { key: "heading", label: "Overskrift", type: "text" },
      { key: "text", label: "Tekst", type: "textarea" },
    ],
  },
  video: {
    label: "Video",
    defaults: { url: "" },
    fields: [{ key: "url", label: "YouTube URL", type: "text" }],
  },
  button: {
    label: "Knap",
    defaults: { text: "Din knap", url: "/shop" },
    fields: [
      { key: "text", label: "Knaptekst", type: "text" },
      { key: "url", label: "Link", type: "text" },
    ],
  },
  spacer: {
    label: "Mellemrum",
    defaults: { height: 80 },
    fields: [{ key: "height", label: "Højde (px)", type: "number" }],
  },
  contact_info: {
    label: "Kontaktinfo",
    defaults: { email: "", phone: "", address: "" },
    fields: [
      { key: "email", label: "E-mail", type: "text" },
      { key: "phone", label: "Telefon", type: "text" },
      { key: "address", label: "Adresse", type: "text" },
    ],
  },
  product_grid: {
    label: "Produktgrid",
    defaults: { heading: "", category: "all", limit: 6, columns: "3" },
    fields: [
      { key: "heading", label: "Overskrift (valgfri)", type: "text" },
      { key: "category", label: "Kategori", type: "category" },
      { key: "limit", label: "Antal produkter", type: "number" },
      { key: "columns", label: "Kolonner", type: "select", options: [{ id: "2", name: "2" }, { id: "3", name: "3" }, { id: "4", name: "4" }] },
    ],
  },
  social_feed: {
    label: "Socialt feed",
    defaults: { heading: "Følg os", text: "", embed_snippet: "", items: [] },
    fields: [
      { key: "heading", label: "Overskrift", type: "text" },
      { key: "text", label: "Tekst (valgfri)", type: "textarea" },
      { key: "embed_snippet", label: "Embed-kode fra fx Elfsight/Curator (valgfri — vises først efter cookie-samtykke)", type: "textarea" },
      { key: "items", label: "Manuelle opslag (bruges hvis der ikke er embed-kode)", type: "list", itemFields: [{ key: "image", label: "Billede-URL" }, { key: "link", label: "Link (valgfri)" }], itemDefaults: { image: "", link: "" } },
    ],
  },
  categories: {
    label: "Kategorier",
    defaults: { heading: "Udforsk sortimentet" },
    fields: [{ key: "heading", label: "Overskrift", type: "text" }],
  },
};
