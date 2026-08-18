# Installation på VPS (fx Hetzner)

Denne guide installerer webshoppen på en VPS med automatisk HTTPS (SSL-certifikat) via Caddy/Let's Encrypt.

## Forudsætninger

1. En VPS med **Ubuntu 24.04** (mindst 2 GB RAM anbefales — fx Hetzner CX22)
2. Et **domæne** (fx `shop.ditdomaene.dk`) med en A-record der peger på serverens IP-adresse
   - Oprettes hos din DNS-udbyder (fx Simply, Cloudflare, One.com)
   - Vent til DNS virker før du starter shoppen, ellers kan Let's Encrypt ikke udstede certifikatet

## Trin 1 — Installer Docker

Log ind på serveren med SSH og kør:

```bash
curl -fsSL https://get.docker.com | sh
```

## Trin 2 — Åbn firewall (valgfrit, men anbefalet)

```bash
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable
```

## Trin 3 — Hent koden på serveren

Enten via git (brug "Save to Github" i Emergent først):

```bash
git clone https://github.com/DIT-BRUGERNAVN/DIT-REPO.git dariusmoon
cd dariusmoon
```

Eller upload mappen fra din PC med scp/rsync.

## Trin 4 — Konfiguration

```bash
cp .env.example .env
nano .env
```

Udfyld `.env`:

| Variabel | Forklaring |
|---|---|
| `DOMAIN` | Dit domæne uden https://, fx `shop.ditdomaene.dk` |
| `PUBLIC_URL` | Samme domæne MED https://, fx `https://shop.ditdomaene.dk` |
| `MONGO_PASSWORD` | Lang tilfældig adgangskode (kun bogstaver og tal) |
| `JWT_SECRET` | Generer med: `openssl rand -hex 32` |
| `ADMIN_EMAIL` | Din e-mail (bruges til login i adminpanelet) |
| `ADMIN_PASSWORD` | Stærk adgangskode til adminpanelet |
| `QUICKPAY_API_KEY` / `QUICKPAY_PRIVATE_KEY` | Kan udelades — kan også indtastes senere under Admin → Indstillinger → Integrationer |

## Trin 5 — Start shoppen

```bash
docker compose up -d --build
```

Første opstart tager 5-10 minutter (bygger frontend + henter certifikat).

Tjek at alt kører:

```bash
docker compose ps
docker compose logs -f caddy     # se at certifikatet bliver udstedt
```

## Trin 6 — Log ind

- **Shop:** `https://shop.ditdomaene.dk`
- **Adminpanel:** `https://shop.ditdomaene.dk/admin` — log ind med ADMIN_EMAIL / ADMIN_PASSWORD fra `.env`
- Slå evt. to-faktor login (2FA) til under Indstillinger → Generelt

## Opdatering af shoppen senere

```bash
cd dariusmoon
git pull                 # eller upload nye filer
docker compose up -d --build
```

Databasen (ordrer, produkter, kunder) ligger i Docker-volume `mongo_data` og bevares ved opdateringer.

## Backup

Backup af hele databasen:

```bash
docker compose exec mongo mongodump --username dariusmoon --password DIN_MONGO_ADGANGSKODE --db dariusmoon --out /backup
docker cp $(docker compose ps -q mongo):/backup ./backup-$(date +%F)
```

## Nyttige kommandoer

```bash
docker compose logs -f backend    # backend-log (fejlfinding)
docker compose restart backend    # genstart backend
docker compose down               # stop alt
docker compose up -d              # start igen
```

## Lokal test uden domæne

Hvis du vil teste lokalt uden domæne: lad `DOMAIN` stå tom i `.env` (eller fjern linjen) — så svarer shoppen på `http://localhost` (port 80) uden HTTPS.
