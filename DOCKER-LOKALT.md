# Kør Darius Moon-shoppen lokalt på Windows med Docker

Skal du installere shoppen på en server i stedet? Se **DEPLOY-VPS.md** (guide til fx Hetzner med automatisk HTTPS).

## Forudsætninger
1. Installér **Docker Desktop** til Windows: https://www.docker.com/products/docker-desktop/
2. Start Docker Desktop (vent til hvalen i proceslinjen er grøn/stabil).

## Konfiguration (første gang)
1. Download/udpak hele projektmappen (den med `docker-compose.yml`, `backend/` og `frontend/`).
2. Åbn mappen i Stifinder, klik i adresselinjen, skriv `cmd` og tryk Enter.
3. Kopiér konfigurationsfilen og ret den til:

```
copy .env.example .env
notepad .env
```

Udfyld som minimum disse felter i `.env`:
- `MONGO_PASSWORD` — lang tilfældig adgangskode (kun bogstaver og tal)
- `JWT_SECRET` — lang tilfældig streng
- `ADMIN_EMAIL` — din e-mail
- `ADMIN_PASSWORD` — din adgangskode til adminpanelet
- `PUBLIC_URL=http://localhost`

Lad `DOMAIN` stå tom lokalt — så kører shoppen på `http://localhost` uden HTTPS.

## Start shoppen

```
docker compose up --build
```

Første gang tager 5-10 minutter (henter og bygger alt). Derefter:

```
docker compose up
```

## Brug shoppen
- **Shoppen:** http://localhost
- **Adminpanel:** http://localhost/admin/login (brug e-mail/adgangskode fra `.env`)
- **API:** http://localhost/api

## Stop shoppen
Tryk `Ctrl+C` i terminalen, eller kør:

```
docker compose down
```

Dine data (produkter, ordrer, sider) gemmes i Docker-volumet `mongo_data` og overlever genstart. Vil du slette ALLE data og starte forfra:

```
docker compose down -v
```

## QuickPay på lokal maskine
QuickPay-nøgler tilføjes i adminpanelet under Indstillinger → Integrationer (ikke via Docker).
Bemærk: QuickPay-callbacks kan ikke nå `localhost` — test betaling lokalt ved at gennemføre betalingen i QuickPay-vinduet; ordrestatus opdateres når takkesiden indlæses. Til produktion skal shoppen ligge på en offentlig URL (se DEPLOY-VPS.md).

## Problemer?
- **Port 80 optaget:** stop det program der bruger porten (fx IIS), eller ændr Caddys porte i `docker-compose.yml` (fx `"8080:80"` og brug http://localhost:8080)
- **Genstart fra bunden:** `docker compose down -v && docker compose up --build`
