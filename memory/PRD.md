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

### Opdatering 14-08-2026: GrapesJS erstattet med simpel blok-editor + kursusmodul
- **GrapesJS FJERNET** (pakker afinstalleret, PageBuilder/builderBlocks slettet). Erstattet af simpel blok-editor (/admin/sider/:id → BlockEditor.jsx): 15 bloktyper (hero, overskrift+tekst, billede+tekst, 3 kolonner, galleri, CTA, citat, FAQ, nyhedsbrev, video, knap, mellemrum, kontaktinfo, produktgrid, kategorier) med formularfelter, flyt op/ned, slet, tilføj
- **Sider er nu blok-baserede**: pages.blocks[] i DB; BlockRenderer.jsx renderer blokke i storefront. Gamle html-sider vises stadig (legacy-fallback). Seed-sider + forside migreret til blokke. Skabelon-galleriet opdateret til blokke
- **Forsiden er redigerbar**: "Forside"-siden (slug=forside) styrer forsiden via blokke; redigeres under Sider
- **Logo-størrelse** (px) i Identitet + **footer-tekst** redigerbar i Generelt
- **Kursusmodul** (aktiveres under /admin/kurser): kurser med sektioner/lektioner, YouTube-videoer, fildeling, pris (0=gratis med det samme adgang; >0 via QuickPay), adgangs-tokens (enrollments), kommentarer fra kursister til admin (kun admin ser dem). Storefront: /kurser + /kursus/:slug. Takkesiden viser kursus-links efter køb
- Fix undervejs: server.py-hale var blevet duplikeret/korrumperet under store edits — ryddet op og genverificeret (syntaks + alle flows)
- Test: 15/15 backend + 100% frontend (iteration_6). Testagent fixte manglende Textarea-import i SettingsPage (verificeret permanent). Minor fixes efterfølgende: checkout-course 400 i stedet for 503, e-mail-validering på kursus-kommentarer, ingen dublet-enrollments ved gratis kurser, DialogDescription på blok-picker (a11y)

### Opdatering 14-08-2026: Footer-redigering samlet
- Ny "Footer"-fane under Indstillinger: footer-tekst (under logo), nederste linje (med {year}/{shop_navn} placeholders), footer-baggrundsfarve + vejledning til menuer/kontaktoplysninger
- footer_bottom felt i settings (backend) — bundlinjen var tidligere hardkodet

### Opdatering 14-08-2026: Shopside-layout + søgning/filtre/sortering
- Ny "Shop"-fane under Indstillinger: overskrift, intro-tekst, produkter pr. række (2/3/4), toggles for søgning/kategorifiltre/sortering
- Shop-siden (/shop) omskrevet: søgefelt med debounce (server-side q-param), sortering (nyeste, pris lav-høj/høj-lav, navn A-Å), kategorifiltre, resultattæller, pæn tom-søgning-tilstand- docker-compose.yml i rod: mongo (volume mongo_data) + backend (uvicorn :8001) + frontend (node build → nginx :3000 med /api-proxy til backend)
- backend/Dockerfile + frontend/Dockerfile + frontend/nginx.conf (SPA fallback + /api proxy) + .dockerignore filer
- Dansk guide: DOCKER-LOKALT.md (Docker Desktop, compose up, admin-login, porte, oprydning)
- REACT_APP_BACKEND_URL sættes som build-arg = PUBLIC_URL (nginx proxyer /api, så alt går via :3000)

### Opdatering 14-08-2026 (eftermiddag): Shop-banner + mersalg færdiggjort
- **Shop-banner**: Indstillinger → Shop-fanen — til/fra, billede (upload/URL), overskrift, tekst, knaptekst + knap-URL. Renderes øverst på /shop (ShopBanner i Shop.jsx, data-testid="shop-banner"). Fix: SettingsIn-manglen i server.py (banner-felter blev droppet ved PUT) er rettet
- **Mersalg (cross-selling)**: related_ids på produkter; admin vælger relaterede produkter i ProductForm (dropdown + chips, data-testid="related-products-picker"). GET /api/products/{slug} beriger med 'related' (kun aktive, maks 20). Produktvisiden viser "Købes ofte sammen med" (data-testid="related-section")
- Oprydning: duplikeret/korrumperet hale fjernet fra Shop.jsx og ProductForm.jsx; manglende allProducts-state tilføjet
- Test: iteration_7 — 7/7 backend pytest + E2E Playwright-screenshots (banner på /shop, picker i admin, related-section på produktside). Testdata ryddet op (banner slået fra, related_ids nulstillet)


## Mangler / næste skridt
- **Docker verificeret 14-08-2026 (senere):** backend/Dockerfile rettet — pip install bruger nu `--extra-index-url https://d33sy5i8bnduwe.cloudfront.net/simple/` (krævet for interne pakker emergentintegrations/litellm, ellers fejler Docker-bygget). docker-compose.yml (mongo+backend+frontend), nginx-proxy og DOCKER-LOKALT.md gennemgået og valideret mod nuværende kodebase (uploads ligger i MongoDB — ingen ekstra volumes nødvendige)
- **Docker fix 14-08-2026 (senere):** frontend/Dockerfile gjort robust mod manglende yarn.lock (`COPY package.json ./` + `yarn install` uden --frozen-lockfile), da yarn.lock er untracked i git og ikke kommer med via Save to Github
- **Docker fix 14-08-2026 (pip):** emergentintegrations + litellm fjernet fra backend/requirements.txt — de var ubrugte i koden (intet import i server.py/tests) og gav dependency-konflikt ved Docker-build på brugerens Windows-PC. Backend verificeret oppe (200 på /api/settings/public) efter ændringen

### Opdatering 14-08-2026 (aften): Fragtmuligheder, fanetitel, betalingsikoner, ViaBill
- **Fragt**: To GLS-metoder — Pakkeshop (standard 49 kr.) + Hjemmelevering (standard 69 kr.), hver med prisfelt + til/fra-toggle under Indstillinger → Generelt → Fragtmuligheder. Pakkeshop gratis over gratis-grænsen (standard 499 kr., beregnes efter rabat) — kun pakkeshop, hjemmelevering koster altid. Server-side validering: 400 ved deaktiveret metode eller manglende pakkeshop-valg. Checkout viser pris på hver metode-knap + "køb for X mere"-hint (data-testids: shipping-home-price, shipping-pakkeshop-price, free-shipping-hint)
- **Fanetitel**: site_title i settings (Indstillinger → Generelt); StoreLayout sætter document.title dynamisk (tom = shopnavn). index.html statisk titel ændret til "Darius Moon"
- **Betalingsikoner**: payment_badges[] i settings; admin uploader/tilføjer kort-logoer under Indstillinger → Footer (upload eller URL, fjern med ×); vises centreret i footeren (data-testid="footer-payment-badges")
- **ViaBill**: toggle under Indstillinger → Integrationer → QuickPay (viabill_enabled i integrations-doc). Når aktiv sendes payment_methods="viabill,creditcard,mobilepay" til QuickPay payment link. Kræver ViaBill-aftale + API-nøgle i QuickPay Manager (brugerens egen opgave)
- **Bugfix**: ordrenumre bruger nu højeste eksisterende nummer (next_order_number) i stedet for count — ellers DuplicateKeyError når testordrer slettes. Rettet både i /checkout og /checkout-course
- **Test-hygiejne**: test_webshop checkout-test opdateret 503→400 (bevidst adfærd); iter5 label-test rydder selv GLS-nøgler i Mongo først; iter5 teardown bruger asyncio.run (get_event_loop crashede efter asyncio.run i samme proces og efterlod TEST-nøgler → kædereaktion af fejl)
- Test: 81/81 pytest grønne + Playwright-verificering af checkout-priser, admin-faner (Generelt/Footer/Integrationer) og fanetitel


### Opdatering 16-08-2026: Cookie-samtykke + admin e-mail-notifikationer
- **Cookie-banner** (/app/frontend/src/components/store/CookieBanner.jsx): dansk samtykke-banner i bunden af alle shopsider — "Accepter alle" / "Kun nødvendige", link til /side/privatlivspolitik (siden opretter bruger selv via Sider). Valg gemmes i localStorage (dm_cookie_consent) og huskes på tværs af besøg. data-testids: cookie-banner, cookie-accept-all, cookie-accept-necessary, cookie-policy-link
- **Notifikations-e-mail**: ny indstilling notify_email (Indstillinger → Generelt). Admin modtager mail ved: (1) ny betalt ordre — både via QuickPay-callback OG takkeside-polling (admin_notified-flag forhindrer dubletter), (2) ny kontaktbesked. Tom = kontakt-e-mail bruges. Kræver SMTP under Integrationer; mail-fejl bryder aldrig checkout/callback (try/except + log)
- Verificeret: 81/81 pytest + browser-test af banner (vis/valg/husk efter reload) + notify_email PUT/GET round-trip

### Opdatering 18-08-2026: P1-pakke (SEO, statistik, nyhedsbrev, ViaBill PriceTag)
- **SEO**: meta_description + og_image i settings (Indstillinger → Generelt → "SEO og sociale medier"); StoreLayout sætter meta description + og:title/description/image dynamisk; index.html har danske standard-tags; automatisk sitemap på GET /api/sitemap.xml (statiske sider + aktive produkter + alle sider)
- **Besøgsstatistik**: analytics_snippet-felt (admin indsætter Plausible/GA4-script) — injiceres KUN når besøgende har valgt "Accepter alle" i cookie-banneret (dm_cookie_consent.marketing). CookieBanner dispatcher "dm-consent-changed"-event så scriptet aktiveres med det samme
- **Nyhedsbrev der virker**: POST /api/newsletter (dedupe + validering), GET/DELETE /api/admin/newsletter; nyhedsbrevs-blokken i page builder er nu koblet på (NewsletterForm i BlockRenderer med succesbesked); ny admin-side /admin/nyhedsbrev med liste, slet og CSV-eksport; newsletter-blok tilføjet forsiden
- **ViaBill PriceTag**: felt "ViaBill PriceTag ID" under Indstillinger → Integrationer → QuickPay (viabill_pricetag_id i settings). ViaBillPriceTag.jsx renderer officiel markup (data-view=product, data-price i DKK hovedenhed, script https://pricetag.viabill.com/script/{ID} indlæses én gang, cookiesEnabled følger cookie-samtykke). Kræver brugerens PriceTag-ID fra My ViaBill + "Support dynamic pages" aktiveret
- Test: 81/81 pytest + browser-verificering (SEO-sektion, PriceTag-felt, admin nyhedsbrev-side, meta description, consent-gating, E2E tilmelding med succesbesked + dedupe)

### Opdatering 18-08-2026 (senere): Betingede kampagner (conditional discounts)
- **Kampagnemotor**: Ny admin-side /admin/kampagner ("Kampagner" i menuen). Admin opretter automatiske tilbud uden rabatkode med fuld selv-konfiguration: navn, aktiv til/fra, type ("Køb X, få Y gratis (billigste)" ELLER "Procentrabat ved min. antal"), målretning (alle produkter / en kategori / valgte produkter med chip-picker), antal X, gratis-antalt Y eller procent
- **Beregning**: compute_campaign_discount() i server.py — billigste enheder gratis ved buy_x_get_free (sets = antal // X), procent af berettigede varer ved percent_off; bedste kampagne vinder (stackes ikke); rabatkode lægges derefter oven på den kampagne-reducerede subtotal. Fragt og gratis-pakkeshop-grænse beregnes på subtotal MINUS kampagne+rabatkode
- **Endpoints**: POST /api/campaigns/calculate (offentlig preview til kurv/checkout), CRUD /api/admin/campaigns. Ordren gemmer campaign_name + campaign_discount; discount-feltet = kampagne+kode samlet (mail-skabeloner virker uændret)
- **Frontend**: CartPage og CheckoutPage viser grøn kampagnelinje "Kampagne (navn) -X kr." (data-testids: cart-campaign, campaign-discount) med live-genberegning ved ændringer
- Test: 81/81 pytest + API E2E (3 stk → 104,95 gratis; 6 stk → 2× gratis; 2 stk → 0; 50%-kampagne → 157,43; best-vinner-logik; checkout-ordre med campaign_discount) + browser (admin-dialog, kurv-linje, checkout-linje). Testkampagner slettet


### Opdatering 18-08-2026 (aften): Sociale medier — links + feed-blok
- **Social-links**: social_links[] i settings (platform/url/enabled for Facebook, Instagram, TikTok, YouTube, Pinterest, LinkedIn). Admin-styring under Indstillinger → Footer → "Sociale medier" (URL-felt + til/fra pr. medie). StoreLayout viser aktive ikoner centreret i footeren (data-testid="footer-social", social-link-{platform})
- **Social feed-blok**: ny bloktype social_feed i page builderen (blockDefs + BlockRenderer). To tilstande: (1) embed_snippet — kode fra fx Elfsight/Curator injiceres med script-eksekvering og vises KUN efter cookie-samtykke (SocialEmbed-komponent, lytter på dm-consent-changed); (2) manuelle opslag — liste med billede-URL + valgfrit link, renderes som 2/4-kolonners grid. Blokken er IKKE tilføjet forsiden (bruger tilføjer selv via Sider → forside)
- Test: 81/81 pytest + browser (admin-sektion, footer-ikoner 1/1/0 med korrekt href, feed-blok på forside med 2 opslag). Testdata ryddet op
- Læring: pytest-suiten overskriver settings-doc ved kørsel — settings-testdata skal sættes EFTER testkørsel, eller verificeres uden samtidig pytest



### Opdatering 18-08-2026 (nat): 2FA admin-login + kundelogin ("Min konto")
- **2FA (TOTP/Google Authenticator)**: Admin aktiverer selv under Indstillinger → Generelt → "To-faktor login (2FA)": QR-kode (npm qrcode) + manuel nøgle → bekræft med 6-cifret kode → aktiv. Login-flow: POST /auth/login returnerer {requires_2fa, pre_token} (5 min, purpose=2fa) → POST /auth/login/2fa med kode → fuld JWT. pre_token kan IKKE bruges som admin-token (get_admin afviser tokens med purpose/type). Deaktivering kræver gyldig kode. Endpoints: GET /admin/2fa/status, POST /admin/2fa/setup|enable|disable, POST /auth/login/2fa. pyotp==2.10.0 i requirements.txt
- **Kundelogin**: customer_accounts (bcrypt, JWT type=customer, 7 dage, brute-force-lås ligesom admin). Endpoints: POST /shop/auth/register|login, GET /shop/auth/me, GET /shop/my/orders[/{id}], POST /shop/my/orders/{id}/cancel. Gæste-ordrer kobles automatisk via e-mailadresse. Kunder kan KUN se egne ordrer (e-mail-scopet query, 404 ved fremmede)
- **Min konto (frontend)**: /min-konto (login/opret + ordreliste med statusbadges) og /min-konto/ordre/:id (status, faktura med moms-note + udskriv/ gem-som-PDF, GLS track-and-trace-link gls-group.com/DK/da/follow?match=ID, annuller-knap). "Konto"-link i headeren. Annullering: kun pending/paid/processing; paid-ordre frigiver QuickPay-reservation automatisk (POST /payments/{id}/cancel, best-effort) og admin får notifikationsmail
- Test: 81/81 pytest + E2E 2FA (fuld cyklus inkl. forkert kode 401 + pre_token-misbrug 401 + deaktivering) + E2E kunde (register→login→ordre→404-sikkerhed→annuller via UI→cancelled) + browser (QR-opsætning, ordre-detalje, faktura). Testdata slettet efterfølgende

- **Justering**: Beskrivende tekst under "Min konto"-overskriften på login-siden fjernet pr. brugerønske (AccountPage.jsx)




### Opdatering 18-08-2026 (sen nat): Kurser låst til kundekonto
- **Kursuskøb kræver kundekonto**: POST /api/checkout-course kræver nu customer-JWT (get_customer). CourseDetail viser "Log ind for at købe"-knap (→ /min-konto) for ikke-loggede, og "Køb adgang" for loggede — navn/e-mail-formularen er fjernet (kundens kontodata bruges)
- **Konto-låst adgang**: Enrollments får account_id (både gratis-tilmelding, checkout-course og ensure_enrollments — sidstnævnte slår konto op på ordre-email). GET /courses/{slug} accepterer nu customer-JWT via Authorization-header (try_get_customer) og matcher enrollment på account_id ELLER email (bagudkompatibelt med gamle token-links ?adgang= bevaret)
- **Mine kurser i Min konto**: GET /api/shop/my/courses + ny sektion på /min-konto med tilmeldte kurser (link til kurset, "Adgang"-badge). Konto-side opdateret
- **Tests opdateret**: test_iter6_blocks_courses.py — checkout-course-kald bruger nu registreret kunde + Authorization-header; access_url-assertion uden ?adgang=

### Opdatering 18-08-2026 (nat, del 2): Kursus-hierarki + quiz + Q&A pr. modul
- **Hierarki**: Modul (sections) → Undermodul (subsections) → Lektion. Bagudkompatibel: eksisterende direkte lektioner under modul virker fortsat. Admin-editoren (CourseEditor.jsx omskrevet) har knapperne "Lektion", "Undermodul" og "Spørgsmål" pr. modul; LessonFields-komponent genbruges på begge niveauer
- **Quiz pr. modul**: Admin tilføjer spørgsmål med 2+ svarmuligheder og markerer korrekt svar (radio). Kursister åbner quizzen fra indholdslisten, svarer og ser resultat (grøn/rød markering + score + prøv-igen). Backend stripper quiz-svar og undermodul-lektioners youtube_url/files for ikke-tilmeldte (course_public udvidet)
- **Q&A pr. modul**: Kursister med adgang stiller spørgsmål (valgfrit knyttet til modul) — offentlige på kursets side med "Svar fra os". Admin svarer under Kurser → "Spørgsmål fra kursister (Q&A)". Endpoints: GET/POST /courses/{cid}/qa (403 uden adgang), GET /admin/course-qa, POST /admin/course-qa/{id}/answer, DELETE. Admin får notifikationsmail ved nye spørgsmål. Kommentarer udviddet med section_id
- Kursusliste-kolonne "Sektioner" tæller moduler

### Opdatering 18-08-2026 (nat, del 3): Glemt adgangskode + refusion + GDPR
- **Glemt adgangskode (kunder)**: "Glemt adgangskode?"-link på /min-konto → e-mail → POST /shop/auth/forgot (altid samme svar, anti-enumeration) → 30-min engangslink via SMTP til /nulstil-adgangskode?token= → POST /shop/auth/reset (min. 8 tegn, token kan kun bruges én gang, login-lås nulstilles). Ny side ResetPasswordPage.jsx
- **Refusion fra admin**: POST /admin/orders/{id}/refund (fuld eller delvis, default fuld) — kalder QuickPay refund, sætter status refunded + refunded_amount, sender statusmail. Kun paid/shipped/completed med quickpay_id. Knap i ordre-dialogen under "Betaling"
- **GDPR**: GET /admin/customers/{email}/export (JSON med konto, profil, ordrer, beskeder, nyhedsbrev, kurser) + POST /admin/customers/{email}/gdpr-delete (sletter konto/beskeder/nyhedsbrev/tilmeldinger/kommentarer/Q&A; ordrer ANONYMISERES pga. bogføringsloven). Knapper i kunde-dialogen under "GDPR — kundens data"
- **Notifikation ved kunde-ordreændring**: fandtes allerede (annullering → mail til notify_email) — verificeret intakt
- Test: 85/85 pytest + E2E (forgot→reset→login, anti-enumeration, token-genbrug 400, refund-validering, GDPR eksport/slet round-trip) + browser (glemt-flow, reset-side, GDPR-knapper). Kursus-tests gjort idempotente (login-fallback ved eksisterende testkonto)

- Bugfix undervejs: useEffect efter early return (hooks-regel) flyttet; manglende Textarea-import i Courses.jsx tilføjet
- Test: 85/85 pytest inkl. ny test_iter8_course_hierarchy.py (låsning af undermodul-lektioner, quiz-stripping, Q&A-flow, 403 uden adgang) + browser E2E (hierarki-visning, quiz 2/2, Q&A stil/svar, admin-editor)

- Verificeret: 81/81 pytest + API E2E (401 uden login, låst/åben/låst for hhv. anonym/tilmeldt/anden konto) + browser E2E (login-krav → Min konto → kursus synligt → kursusside ulåst med video)



### Opdatering 18-08-2026 (sen eftermiddag): Gavekort + pakkeløsninger verificeret
- **Bugfix (rodårsag)**: CheckoutPage.jsx brugte `<Button>` til gavekort-knappen uden import — hele checkout-siden crashede med "Button is not defined", så giftcard-input aldrig renderede. Import tilføjet; checkout virker igen
- **Verificeret E2E i browser**: vare i kurv → checkout → gavekort DM-XXXX indløses → grøn linje "Gavekort -198,95 kr." → total korrekt 0,00 kr. (129,95 vare + 69 fragt dækket af 500 kr. gavekort)
- Test: 88/88 pytest grønne (1 skipped) + browser E2E bestået. Test-gavekort deaktiveret efterfølgende


### Opdatering 18-08-2026 (sen eftermiddag): VPS-produktionsopsætning (Hetzner)
- **docker-compose.yml omskrevet til produktion**: Caddy 2 reverse proxy forrest (automatisk HTTPS via Let's Encrypt, porte 80/443), MongoDB 7 med root-auth (IKKE eksponeret offentligt), backend + frontend kun interne i Docker-netværket. Alle hemmeligheder kræves via .env (fejler hurtigt hvis de mangler): MONGO_PASSWORD, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, PUBLIC_URL
- **Nye filer**: Caddyfile (reverse_proxy frontend:80, DOMAIN fra env, standard :80 til lokal test), .env.example (skabelon med forklaringer), DEPLOY-VPS.md (komplet dansk Hetzner-guide: DNS A-record, Docker-install, ufw-firewall, .env-opsætning, compose up, backup med mongodump, opdaterings-flow)
- **DOCKER-LOKALT.md opdateret** til ny compose (kræver nu .env, shoppen svarer på http://localhost port 80 via Caddy, API på /api)
- QuickPay-nøgler kan indtastes i adminpanelet (Integrationer) uden rebuild — .env-felterne er valgfrie
- Deployment-tjek (statisk analyse): PASS — ingen hardcoded secrets, korrekte porte, idempotent seed


### Opdatering 18-08-2026 (aften): Mobile-first gennemgang af storefront
- **Audit ved 390px viewport**: ingen horisontal overflow nogen steder (docWidth=390, 0 overlappende elementer); header m/ hamburgermenu, kurv, checkout-formular og produktside staker allerede korrekt på mobil. Hero-"afklipning" var tekst indbagt i hero-billedet (indhold, ikke CSS)
- **Fix 1 — ProductCard**: "læg i kurv"-knappen var hover-only (opacity-0 group-hover) og dermed usynlig/ubrugelig på touch. Nu altid synlig på mobil, hover-reveal bevaret på desktop (md:), større tap-flade (p-3)
- **Fix 2 — ProductPage**: ny fast købs-bjælke i bunden på mobil (md:hidden, fixed bottom, data-testid="mobile-buy-bar") med pris + "Læg i kurv" — brugeren skal ikke scrolle forbi billedet for at købe. Siden har pb-28 på mobil så indhold ikke dækkes
- **Fix 3 — Header**: "Konto"-link fik større tap-flade (p-2 -m-1)
- Verificeret E2E i mobil-viewport: +-knapper synlige på /shop, buy-bar synlig med pris, klik lægger vare i kurv (cart-count=1 + toast)


- **P0:** Bruger skal tilføje QUICKPAY_API_KEY + QUICKPAY_PRIVATE_KEY i /app/backend/.env (QuickPay Manager → Settings → Integration) + genstart backend — ellers virker betaling ikke
- **P1:** E-mail-notifikation ved ny ordre/kontaktbesked (fx Resend)
- **P1:** Import af produkter fra eksisterende WooCommerce (CSV-eksport/import)
- **P2:** Fragtmetoder/pakkeshops, rabatkoder, produktvarianter (størrelser/farver), SEO-felter pr. side
