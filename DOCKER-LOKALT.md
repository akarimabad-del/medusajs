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

## Opdatering fra en ældre Docker-version (hent ny kode fra GitHub)

1. Hent den nye kode: `git pull` (eller download zip igen og erstat filerne — men BEHOLD din `.env` hvis du har en)
2. Opret `.env` hvis du ikke har en: `copy .env.example .env` og udfyld den — den nye opsætning **kræver** `.env`, ellers starter den ikke
3. Byg og start igen: `docker compose up --build`

**Vigtigt hvis du vil bevare dine eksisterende data:** Den nye opsætning bruger adgangskode på MongoDB, men din gamle database er oprettet uden. Opret derfor brugeren i den gamle database INDEN du skifter til den nye compose (mens den gamle stadig kører):

```
docker compose exec mongo mongosh --eval "db.getSiblingDB('admin').createUser({user:'dariusmoon', pwd:'SAMME-SOM-MONGO_PASSWORD-I-ENV', roles:[{role:'root', db:'admin'}]})"
```

Hvis dine lokale data er ligegyldige (kun testdata), er det nemmeste bare at starte forfra: `docker compose down -v && docker compose up --build` — så seedes demodata igen.
