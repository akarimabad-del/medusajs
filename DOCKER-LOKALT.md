# Kør Darius Moon-shoppen lokalt på Windows med Docker

## Forudsætninger
1. Installér **Docker Desktop** til Windows: https://www.docker.com/products/docker-desktop/
2. Start Docker Desktop (vent til hvalen i proceslinjen er grøn/stabil).

## Start shoppen
1. Download/udpak hele projektmappen (den med `docker-compose.yml`, `backend/` og `frontend/`).
2. Åbn mappen i Stifinder, klik i adresselinjen, skriv `cmd` og tryk Enter.
3. Kør:

```
docker compose up --build
```

Første gang tager 5-10 minutter (henter og bygger alt). Derefter:

```
docker compose up
```

## Brug shoppen
- **Shoppen:** http://localhost:3000
- **Adminpanel:** http://localhost:3000/admin/login
  - E-mail: `akarimabad@gmail.com`
  - Adgangskode: `DariusMoon2026!` (skift den under Indstillinger → Konto)
- **API:** http://localhost:8001/api

## Stop shoppen
Tryk `Ctrl+C` i terminalen, eller kør:

```
docker compose down
```

Dine data (produkter, ordrer, sider) gemmes i Docker-volumet `mongo_data` og overlever genstart. Vil du slette ALLE data og starte forfra:

```
docker compose down -v
```

## Ændre admin-konto eller porte
Opret en fil ved siden af `docker-compose.yml` der hedder `.env`:

```
ADMIN_EMAIL=din@email.dk
ADMIN_PASSWORD=din-sikre-adgangskode
JWT_SECRET=en-meget-lang-tilfaeldig-streng-her
PUBLIC_URL=http://localhost:3000
```

og genstart med `docker compose up --build`.

## QuickPay på lokal maskine
QuickPay-nøgler tilføjes i adminpanelet under Indstillinger → Integrationer (ikke via Docker).
Bemærk: QuickPay-callbacks kan ikke nå `localhost` — test betaling lokalt ved at gennemføre betalingen i QuickPay-vinduet; ordrestatus opdateres når takkesiden indlæses. Til produktion skal shoppen ligge på en offentlig URL.

## Problemer?
- **Port 3000/8001/27017 optaget:** stop det program der bruger porten, eller ændr porten i `docker-compose.yml` (fx `"3001:80"`).
- **Genstart fra bunden:** `docker compose down -v && docker compose up --build`
