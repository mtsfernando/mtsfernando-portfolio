# Deployment Context — `mtsfernando.com`

This file records the exact production hosting, DNS, CLI authentication, and deployment configuration for `mtsfernando-portfolio` so any engineer or agent can redeploy or maintain it cleanly.

## 1. Production Hosting Summary

- **Platform:** Cloudflare Workers with Static Assets (**Workers Free** plan — $0/month)
- **Previous Host (Decommissioned):** AWS EC2 (`15.134.32.117`, account suspended)
- **Live URLs:**
  - `https://mtsfernando.com/`
  - `https://www.mtsfernando.com/`
- **Cloudflare Account:** `Thilina.fernando9@gmail.com's Account` (`247fb23d630670a211290c71ad71a033`)
- **Cloudflare Zone:** `mtsfernando.com` (Zone ID: `1cbd5dd0e12bdc3f60ffb3e406ade16a`, Free Website plan)
- **Nameservers:** `julio.ns.cloudflare.com`, `raina.ns.cloudflare.com`
- **Worker Name:** `mtsfernando-portfolio`
- **Configuration File:** `cloudflare.config.ts` (uses Cloudflare's `cf` CLI + `@cloudflare/vite-plugin` — do **not** add a `wrangler.jsonc` / `wrangler.toml`)
- **Compatibility Date:** `2026-12-06`
- **Observability:** Workers Logs (`enabled: true`) and Traces (`enabled: true`)
- **Initial Production Version ID:** `3bf09943-283a-4909-bfbc-5f5a4bc75901` (deployed `2026-12-06`)

## 2. DNS Cutover Log (`2026-12-06`)

Deleted the two legacy suspended AWS EC2 DNS records before binding Worker Custom Domains:
- Deleted `A` `mtsfernando.com` -> `15.134.32.117` (ID `31c26e3026024a82827b7a847694ce2e`)
- Deleted `A` `www.mtsfernando.com` -> `15.134.32.117` (ID `4e1fa95ec3f8ff6f96a37b7b4ffa20a0`)

Cloudflare Workers Custom Domains now manage the DNS records and TLS certificates automatically for both `mtsfernando.com` and `www.mtsfernando.com`.

## 3. Build & Deploy Commands

```bash
# Local development (Vite + Cloudflare Vite plugin on http://localhost:5176)
npm run dev

# Build production Worker & static asset bundle (.cloudflare/output/v1/)
env -u SSL_CERT_FILE npm run build

# Deploy to Cloudflare Workers (updates mtsfernando.com & www.mtsfernando.com)
env -u SSL_CERT_FILE npm run deploy
```

### CLI Auth Notes (Important for Future Sessions)

1. **TLS / macOS Corporate CA Note:** In shell environments where `SSL_CERT_FILE=/etc/ssl/cert.pem` is injected, prefix `cf` and `gh` commands with `env -u SSL_CERT_FILE` so macOS System Keychain CAs are used.
2. **Re-authenticating `cf` CLI (`cf@1.0.0-rc.7` beta quirk):**
   - `cf`'s default `cf auth login` uses a device code flow that can fail verification, and `--no-device` without `--scopes` generates an oversized ~8.5 KB OAuth URL with ~350 scopes that renders a blank page in Cloudflare's OAuth UI.
   - Always authenticate with `--no-device` and the minimal required scopes:
     ```bash
     env -u SSL_CERT_FILE npx cf auth login --no-device \
       --scopes account:read user:read workers:read workers:write \
       workers_routes:write workers_scripts:write zone:read \
       ssl_certs:write dns_records:read dns_records:edit
     ```
   - Check auth status with:
     ```bash
     env -u SSL_CERT_FILE npx cf auth whoami
     ```

## 4. Live Logs & Troubleshooting

Because `cf` CLI beta does not yet include `tail`, stream live Worker logs with Wrangler passing the Worker name explicitly:
```bash
env -u SSL_CERT_FILE npx wrangler tail mtsfernando-portfolio
```

## 5. Git Branching & Release Workflow

- **Repository:** `https://github.com/mtsfernando/mtsfernando-portfolio`
- **Release Flow:**
  1. Branch from `develop`: `git checkout -b feature/<name> develop`
  2. Build (`npm run build`) and verify locally across desktop, tablet, and mobile.
  3. Merge `feature/<name>` into `develop` and push `develop`.
  4. Deploy (`npm run deploy`) and verify live on `https://mtsfernando.com/`.
  5. Merge `develop` into `master` and push `master`.
