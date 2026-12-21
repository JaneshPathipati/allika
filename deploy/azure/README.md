# Deploy Allika on one Azure VM

Everything (app, Postgres, Redis, Temporal and Caddy for HTTPS) runs in Docker
on one Linux VM. GitHub builds the app image on every push to `main`
(`.github/workflows/allika-image.yml`); the VM only downloads it.

In this guide `ALLIKA_DOMAIN` means the VM's Azure address, for example
`allika.centralindia.cloudapp.azure.com`.

## 1. Create the VM (Azure portal)

1. portal.azure.com → **Virtual machines → Create → Azure virtual machine**.
2. **Basics**
   - Resource group: new, `allika`
   - Virtual machine name: `allika`
   - Region: **(Asia Pacific) Central India**
   - Availability options: No infrastructure redundancy required
   - Security type: Standard
   - Image: **Ubuntu Server 24.04 LTS – x64 Gen2**
   - Size: **Standard_B2als_v2** (2 vCPU, 4 GB). If it isn't listed, "See all sizes" and search `B2als`.
   - Authentication: **SSH public key** (Azure creates one; download the `.pem` when asked) or Password
   - Username: `azureuser`
   - Public inbound ports: Allow selected ports → **SSH (22), HTTP (80), HTTPS (443)**
3. **Disks**: OS disk size **64 GiB**, type **Standard SSD**.
4. **Review + create → Create**. Download the key if asked.
5. When it's ready: open the VM → **Overview → Public IP address** link →
   **Configuration** → **DNS name label**: `allika` (or anything free) → **Save**.
   Your address is now shown as `allika.centralindia.cloudapp.azure.com`.

## 2. Make the app image downloadable

After the first run of the **Allika image** workflow (GitHub → Actions), open
github.com/JaneshPathipati?tab=packages → **allika** → **Package settings** →
**Change visibility → Public**. (Or keep it private and run
`docker login ghcr.io` on the VM with a token that has `read:packages`.)

## 3. Set up the VM (once)

Connect: `ssh -i allika_key.pem azureuser@ALLIKA_DOMAIN`, then:

```bash
# Docker
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER && newgrp docker

# 2 GB swap as a safety net for the 4 GB VM
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# Allika's deploy files
git clone https://github.com/JaneshPathipati/allika.git
cd allika/deploy/azure
cp .env.example .env
nano .env        # fill in ALLIKA_DOMAIN, passwords and keys; Ctrl+O, Enter, Ctrl+X
```

Generate the two secrets with `openssl rand -hex 32` (run it twice).

## 4. Start

```bash
docker compose pull
docker compose up -d
docker compose logs -f allika     # Ctrl+C to stop watching
```

The first start takes a few minutes (database setup). Then open
`https://ALLIKA_DOMAIN`, create your account and your team's accounts, set
`DISABLE_REGISTRATION="true"` in `.env`, and run `docker compose up -d` again.

## 5. Callback URLs for each platform

Replace `ALLIKA_DOMAIN` with your address. Keep the localhost ones too if you
still run Allika on your laptop.

| Platform | Where | Add |
|---|---|---|
| Facebook + Instagram | Meta app "Allika" → Facebook Login for Business → Settings → Valid OAuth Redirect URIs | `https://ALLIKA_DOMAIN/integrations/social/facebook` and `https://ALLIKA_DOMAIN/integrations/social/instagram` |
| | Meta app → App settings → Basic → App domains | `ALLIKA_DOMAIN` |
| YouTube / Google sign-in | Google Cloud "Allika" → Google Auth Platform → Clients → Allika web | Origin `https://ALLIKA_DOMAIN`, redirect `https://ALLIKA_DOMAIN/integrations/social/youtube` |
| X | X Developer Console → app → Authentication settings | Callback `https://ALLIKA_DOMAIN/integrations/social/x` |
| Threads | Threads Meta app → Settings | `https://ALLIKA_DOMAIN/integrations/social/threads` |
| LinkedIn | LinkedIn app → Auth → Redirect URLs | `https://ALLIKA_DOMAIN/integrations/social/linkedin` and `.../linkedin-page` |
| Google Business Profile | Google client | `https://ALLIKA_DOMAIN/integrations/social/gmb` |
| Pinterest | Pinterest app → Redirect URIs | `https://ALLIKA_DOMAIN/integrations/social/pinterest` |

## Everyday commands (run in `~/allika/deploy/azure`)

| Task | Command |
|---|---|
| Update to the newest Allika | `docker compose pull && docker compose up -d` |
| After changing `.env` | `docker compose up -d` |
| See what's running | `docker compose ps` |
| App logs | `docker compose logs -f allika` |
| Restart everything | `docker compose restart` |
| Database backup | `docker compose exec -T postgres pg_dump -U allika allika > backup-$(date +%F).sql` |

Copy backups off the VM now and then (for example with `scp`).
