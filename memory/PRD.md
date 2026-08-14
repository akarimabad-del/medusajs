# Darius Moon Webshop — PRD

## Original problemstilling
"byg en webshop, med admin panel som har samme funktioner som woocommerce, med en drag and drop page builder og kontaktformular"
- Erstatter WordPress/WooCommerce-shoppen dariusmoon.dk
- QuickPay som betalingsgateway
- Ingen kunde-login (guest checkout)
- Drag & drop page builder ligesom GrapesJS
- Shoppen på dansk

## Arkitektur
- **Frontend:** React 19 + Tailwind + shadcn/ui + GrapesJS (page builder) + @phosphor-icons/react + framer-motion
- **Backend:** FastAPI (server.py, /api prefix) + MongoDB (motor)
- **Betaling:** QuickPay hosted payment window (API-nøgler i backend/.env — IKKE konfigureret endnu)
- **Auth:** JWT admin-login (bcrypt), brute-force lockout

## Brugere
- **Admin/ejer:** akarimabad@gmail.com — styrer produkter, ordrer, sider, beskeder, indstillinger
- **Kunder:** gæster, ingen konto

## Implementeret (13-08-2026)
- Storefront (dansk): forside m/ hero, shop m/ kategorifiltre, produktside, kurv (localStorage), checkout, takkeside m/ ordrestatus-polling, kontaktformular, dynamiske sider /side/:slug
- Adminpanel (/admin): dashboard m/ KPI'er, produkter CRUD m/ billedupload, kategorier CRUD, ordrer m/ statusflow, besked-indbakke, sider + GrapesJS drag & drop builder, indstillinger (fragt, fri fragt, topbanner)
- QuickPay-integration: checkout → payment link → HMAC-verificeret callback → ordrestatus + lagertræk (fuldt implementeret, afventer brugerens API-nøgler)
- Seed: 4 demo-produkter, 3 kategorier, 2 sider (om-os, handelsbetingelser)
- Test: 15/15 backend + alle frontend-flows bestået (iteration_1)

### Opdatering 14-08-2026: Udvidet GrapesJS-blokbibliotek
- 15 nye custom-blokke i kategorien "Darius Moon" (/app/frontend/src/pages/admin/builderBlocks.js): Hero, Overskrift + tekst, Billede + tekst, Tekst + billede, 3 kolonner, Billedgalleri, CTA banner, Citat, FAQ, Nyhedsbrev, Video, Knap, Adskiller, Mellemrum, Kontaktinfo
- Alle blokke er på dansk og matcher shopens stil (Playfair Display / Manrope, stone-palet)
- Verificeret i builderen via browser-test

### Opdatering 14-08-2026: Produktgrid-blok
- Ny "Produktgrid"-blok i GrapesJS med traits: Kategori (dropdown med alle shop-kategorier + "Alle produkter"), Antal produkter, Kolonner (2/3/4)
- Blokken gemmes som `<div data-product-grid>`-placeholder; på live-siden mountes en live React-komponent (ProductGridBlock via createPortal, bevarer kurv-context) som henter produkter fra API'et
- Fix: innerHTML sættes manuelt i effect frem for dangerouslySetInnerHTML, da portals ellers ikke mountede
- Verificeret e2e: blok trukket ind, kategori "Vaser" valgt, gemt, live-siden viser kun Vaser-produkter

### Opdatering 14-08-2026 (senere): Bredde-trait + redigerbart hero-billede
- Alle dm-sektionsblokke har "Bredde"-trait (Fuld bredde / Fast bredde 1100px) via model-listener (styles gemmes i sidens CSS)
- Hero-billede er nu et rigtigt <img> (redigerbart via dobbeltklik → asset manager)
- Race condition fix: registerDariusBlocks await'es før editor.setComponents (ellers virkede traits ikke på gemte sider)

### Opdatering 14-08-2026: Stor featurepakke (identitet, menuer, kunder, integrationer, import)
- **Identitet**: logo + favicon upload, 5 globale farver (primær/baggrund/tekst/header/footer) — Indstillinger → Identitet. Farver injiceres som CSS-variabler i storefront
- **Menuer**: flere menuer med placering (header/footer/mobil), underpunkter = megamenu-dropdown i header, mobilmenu med hamburger. Seedet "Hovedmenu" + "Footer-menu"
- **Kunder**: kundeliste (auto-oprettelse ved checkout + import), statistik (ordrer, total købt), detalje-dialog
- **Konto**: admin kan skifte e-mail + adgangskode (Indstillinger → Konto)
- **GLS**: pakkeshop-vælger i checkout (GetParcelShopsInZipcode SOAP, offentlig — ingen nøgler), Click & Ship label-oprettelse i ordredetalje (kræver nøgler: Indstillinger → Integrationer, simulerings-toggle)
- **WooCommerce-import**: Indstillinger → Integrationer → indtast shop-URL + consumer key/secret → Start import (baggrundstask: kategorier → produkter m/ billeder til media-store → kunder → ordrer, idempotent via wc_id, status-polling i UI)
- Integrations-nøgler gemmes i db.integrations (aldrig eksponeret offentligt; kun konfigurations-flags returneres)

### Opdatering 14-08-2026: Rabatkoder, kontaktoplysninger, brugerkartotek
- **Rabatkoder**: admin CRUD (/admin/rabatkoder) — procent eller fast beløb, min. køb, maks. anvendelser, aktiv/inaktiv. Checkout har rabatkode-felt med live validering (POST /api/discounts/validate); rabat genberegnes server-side ved checkout, fragtgrænse regnes på rabatteret subtotal
- **Kontaktoplysninger**: Identitet-fanen udvidet med telefon, adresse, postnr, by, CVR — vises i footer + kontaktside
- **Brugerkartotek**: /admin/brugere — flere admin-brugere (opret/rediger/slet, kan ikke slette sig selv eller sidste bruger); adgangskode min. 8 tegn
- Demo-rabatkode SOMMER20 (20%, min. 100 kr.) oprettet under verificering

### Opdatering 14-08-2026: Færdigdesignede sideskabeloner
- **Skabelon-galleri** i Admin → Sider → "Ny side fra skabelon" (/app/frontend/src/pages/admin/pageTemplates.js): 6 færdige designs — Landingsside, Om os, Kontaktside, FAQ, Lookbook/Galleri, Kampagne/Tilbud
- Skabeloner indeholder live produktgrids (data-product-grid) og dm-section klasser, så de både virker med det samme OG kan finjusteres i GrapesJS-builderen bagefter
- Verificeret e2e: skabelon valgt → side "Inspiration" oprettet → live-side viser hero + produktgrid med 4 produkter

### Opdatering 14-08-2026: QuickPay-nøgler i admin, ordrestatusser + QuickPay-handlinger, mail-skabeloner, SMTP, print label
- **QuickPay-nøgler via admin**: Indstillinger → Integrationer → QuickPay (overskriver .env-fallback). auto_capture slået FRA — betaling autoriseres først, hæves ved "Gennemført"
- **Nye ordrestatusser**: "Under behandling" (processing) og "Refunderet" (refunded). Statusændringer udløser QuickPay-handlinger: Gennemført → capture, Annulleret → cancel, Refunderet → refund (fejl vises som advarsel, status opdateres stadig)
- **Mail-skabeloner**: /admin/emails — 6 redigerbare danske skabeloner (ordrebekræftelse, under behandling, sendt, gennemført, annulleret, refunderet) med placeholders ({navn}, {ordrenummer}, {total}, {produkter_html} m.fl.), aktiv/inaktiv toggle. Sendes automatisk ved statusskift + ved QuickPay callback
- **SMTP**: Indstillinger → Integrationer → SMTP (host, port 465=SSL/587=STARTTLS, bruger, adgangskode, afsender) + "Send test"-knap (aiosmtplib)
- **Print label**: ordredetalje har nu både "Download label (PDF)" og "Print label" (åbner print-dialog direkte)
- Test: 12/12 backend + 100% frontend (iteration_5). Minor fixes efterfølgende: QP-hook fanger nu ALLE fejl som advarsel, GLS-label 400 i stedet for 503, tooltip på disabled Send test-knap, fejl-feedback på skabelon-toggle

## Mangler / næste skridt
- **P0:** Bruger skal tilføje QUICKPAY_API_KEY + QUICKPAY_PRIVATE_KEY i /app/backend/.env (QuickPay Manager → Settings → Integration) + genstart backend — ellers virker betaling ikke
- **P1:** E-mail-notifikation ved ny ordre/kontaktbesked (fx Resend)
- **P1:** Import af produkter fra eksisterende WooCommerce (CSV-eksport/import)
- **P2:** Fragtmetoder/pakkeshops, rabatkoder, produktvarianter (størrelser/farver), SEO-felter pr. side
