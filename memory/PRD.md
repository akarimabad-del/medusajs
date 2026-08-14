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

## Mangler / næste skridt
- **P0:** Bruger skal tilføje QUICKPAY_API_KEY + QUICKPAY_PRIVATE_KEY i /app/backend/.env (QuickPay Manager → Settings → Integration) + genstart backend — ellers virker betaling ikke
- **P1:** E-mail-notifikation ved ny ordre/kontaktbesked (fx Resend)
- **P1:** Import af produkter fra eksisterende WooCommerce (CSV-eksport/import)
- **P2:** Fragtmetoder/pakkeshops, rabatkoder, produktvarianter (størrelser/farver), SEO-felter pr. side
