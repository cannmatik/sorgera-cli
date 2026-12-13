---
name: sorgera-cli
description: Agent-native CLI (@sorgera/cli v1.1.3) for Sorgera REST API v3.1.2: Peppol BIS 3.0/3.1, 7 PINT rule-packs, ZUGFeRD 2.5, Factur-X 1.09.2, KSeF FA(3) validation, Sorgera Studio Universal XML-to-PDF/A-3B & .sgtpl template portability, real-time Peppol SML/SMP lookup, Unified Credit checks, and Sorgera On-Premise Enterprise Engine automation (Windows v1.1.6, Docker v1.1.6).
---

# Sorgera Agent-Native CLI (`@sorgera/cli` v1.1.3)

Following `HKUDS/CLI-Anything` standards, `@sorgera/cli` exposes every Sorgera Cloud (`REST API v3.1.2`), Sorgera Studio, and On-Premise Enterprise (Windows `v1.1.6`, Docker `v1.1.6`) e-invoicing workflow over deterministic `--json` output and predictable exit codes so coding agents (Claude Code, Gemini CLI, Codex, Antigravity, OpenCode) never need browser automation.

## Authentication & Credit Model

The [GitHub source](https://github.com/cannmatik/sorgera-cli) is v1.1.3. Check `npm view @sorgera/cli version` before using npm and compare with `sorgera --version`.

The four self-service plans on [Pricing](https://services.sorgera.com/pricing) and [Billing](https://services.sorgera.com/dashboard/payments) are Office (€19/month), Office Pack (€29 once, valid 365 days), Developer API (€99/month) and ERP API (€249/month). Office plans are web-only. Enterprise & OEM is quoted separately. Only offer a credit top-up if the live package list contains an eligible pack. If empty, direct the user to Pricing. Do not present legacy SKUs as current plans.
- Set `SORGERA_API_KEY="<your-bearer-token>"` (from `https://services.sorgera.com/dashboard` or `sorgera auth token`) or pass `--api-key <token>`.
- **Plan Eligibility:** Production REST API, CLI, OAuth2, and Remote MCP access are unlocked on `Developer API (€99/mo, 1,200 credits)`, `ERP API (€249/mo, 6,000 credits)`, and `Enterprise & White-Label OEM` plans (`Office €19/mo & €29 365-day pack` is Web/ZIP-only).
- **Unified Credit Costs:**
  - Cloud validators and PDF converters use the live per-product rate from `sorgera rates` (`GET /api/credit-rates`): `1 credit` per validation, `3 credits` per PDF/A-3B conversion, and `0 credits` charged on invalid or malformed XML rejections.
  - `check-participant`, `explorer`, `rates`, `credits`, `changelog`, `studio templates`, `studio parse`: **0 credits**.
  - `studio export` / `studio import` (`.sgtpl` portability) and `onprem ...` commands work with Enterprise & White-Label OEM / On-Premise local engines (`SORGERA_ONPREM_URL`, default `http://127.0.0.1:8080`) with zero cloud invoice calls.
- If a command returns HTTP `403` (`"topUpUrl": "/pricing"`), direct the user to choose an eligible plan at `https://services.sorgera.com/pricing`.

## Commands
```bash
# Validate Peppol BIS 3.0 / 3.1
sorgera validate peppol --file ./invoice.xml --version 2026-11 --json

# Validate 7 PINT jurisdictions (ae | aunz | sg | jp | my | om | eu)
sorgera validate pint --profile ae --file ./uae-invoice.xml --json

# Validate Germany (ZUGFeRD 2.5 / XRechnung 3.0), France (Factur-X 1.09.2 / CTC / CDAR), Poland (KSeF FA(3))
sorgera validate germany --file ./zugferd.pdf --json
sorgera validate france --file ./facturx.xml --json
sorgera validate e-reporting --file ./flux10.xml --json
sorgera validate ksef --file ./fa3.xml --json

# Sorgera Studio Universal XML-to-PDF/A-3B & .sgtpl Template Workflows
sorgera convert universal --file ./invoice.xml --template-id tpl_123 --lang en --out ./invoice.pdf --json
sorgera studio render --file ./invoice.xml --preview --out ./preview.pdf --json
sorgera studio parse --file ./invoice.xml --lang ar-en --json
sorgera studio templates --json
sorgera studio discover --json
# Signed .sgtpl export requires Enterprise, On-Premise, a 30-day Production Pilot or platform super admin access. Saved template limits are 1 for Free, 2 for Office and 10 for Developer API or ERP API.
sorgera studio export tpl_123 --out ./brand.sgtpl --json
sorgera studio import --file ./brand.sgtpl --json

# Convert XML to white-label PDF / Hybrid PDF/A-3B / UBL (13 languages incl. ar / ar-en RTL)
sorgera convert peppol --file ./invoice.xml --lang ar-en --out ./invoice.pdf --json
sorgera convert zugferd --file ./ubl.xml --lang de --output-mode hybrid_pdf --layout din5008 --out ./zugferd.pdf --json
sorgera convert france --file ./facturx.xml --lang fr --output-mode facturx_pdf --out ./facturx.pdf --json
sorgera convert ksef --file ./fa3.xml --lang pl --template-id "$TEMPLATE_ID" --qr-code-url "$ERP_QR_URL" --ksef-number "$KSEF_NUMBER" --out ./ksef.pdf --json
sorgera convert cii-to-ubl --file ./facturx.pdf --profile peppol --out ./ubl.xml --json

# Peppol SML/SMP Lookup & Read-only utilities (0 credits)
sorgera check-participant 0208:0123456789 --env prod --document-type Invoice --json
sorgera explorer "Siemens" --country DE --json
sorgera rates --json
sorgera credits --json
sorgera changelog --json
sorgera auth token --client-id "$SORGERA_CLIENT_ID" --client-secret "$SORGERA_CLIENT_SECRET" --json

# Sorgera On-Premise Enterprise Local Engine (Windows v1.1.6, Docker v1.1.6) (100% offline)
sorgera onprem health --json
sorgera onprem templates import --file ./brand.sgtpl --set-default --json
sorgera onprem validate peppol --file ./invoice.xml --version 2026-11 --json
sorgera onprem convert universal --file ./invoice.xml --lang de --out ./local.pdf --json
sorgera onprem extract --file ./zugferd.pdf --out ./factur-x.xml --json
```

Run `sorgera onprem release --json` online with the cloud `--base-url`. The public manifest reports Windows `latestVersion` (1.1.6) and `docker.image` (Linux AMD64, 1.1.6). Direct download URLs are empty. Use [Enterprise downloads](https://services.sorgera.com/on-premise#download) with an active paid Enterprise key. For Windows 1.1.3 or earlier, run Setup once. Verify unsigned packages against `windows.sha256` or `windows.portableSha256` before installation.

## Exit Codes
- `0`: Request succeeded and (`isValid !== false`)
- `2`: Validation completed normally, but `isValid === false` (structured errors on `stdout`)
- `1`: Auth missing/invalid (`401`), insufficient credits (`403`), missing file, or server error

## Remote MCP Alternative (`v1.3.0` - 15 Annotated Tools)
Connect MCP clients directly to `https://services.sorgera.com/api/mcp` using Streamable HTTP JSON-RPC 2.0 with `Authorization: Bearer <token>`. The MCP server exposes **15 annotated tools** (including `render_invoice_pdf`: 3 Unified Credits, 13 languages including bilingual `ar-en`, and `templateId` support).

## Platform Alignment & Pricing
- REST API: `v3.1.2`
- `@sorgera/cli`: `v1.1.3`
- On-Premise Engine: Windows `v1.1.6`, Docker `v1.1.6`
- Remote MCP: `v1.3.0` (15 annotated tools including `render_invoice_pdf`)
- Canonical 4-Tier Pricing: `Free €0`, `Office €19/mo & €29 365-day pack` (Web & ZIP only), `Developer API €99/mo` (1,200 Unified Credits), `ERP API €249/mo` (6,000 Unified Credits), `Enterprise & White-Label OEM` (24h XML proof + 30-day credited Production Pilot)
- White-Label OEM: `https://services.sorgera.com/white-label`
- Partners: `https://services.sorgera.com/partners`

## Agent billing and Poland KSeF FA(3)

Check `sorgera billing balance` and `sorgera billing packages --json` first. MCP equivalents are `get_credit_balance` and `list_credit_packages`. An empty list means agent purchases are unavailable. For API access choose Developer API or ERP API at https://services.sorgera.com/pricing. Only use `sorgera billing topup --sku <skuKey>` or `create_credit_topup` for a listed one-time pack. After payment use `sorgera billing claim <claimToken>` or `claim_agent_credits` once. Keep tokens and keys private.
Use `convert universal --template-id <id> --lang pl --qr-code-url <https-url> --ksef-number <number>` with an FA(3) file. Omit the ERP URL for no QR. No network lookup is performed.

## Moving to Universal XML to PDF

The legacy Peppol, PINT, German, French and Polish PDF pages and their trial links remain available and will be deprecated in a future release. For new workflows, try [Universal XML to PDF](https://services.sorgera.com/universal/xml-to-pdf). Upload the invoice there, choose a language and select a template. Use [Studio](https://services.sorgera.com/studio) to edit the template with fixed samples. Legal tags appear only in the design preview.

Existing REST endpoints remain available. For new integrations use `POST /api/universal/xml-to-pdf`, `sorgera convert universal` or the MCP tool `render_invoice_pdf`. For UBL output keep using [CII to UBL](https://services.sorgera.com/peppol/cii-to-ubl).

In KSeF FA(3), each `DodatkowyOpis` without `NrWiersza` goes in the invoice table (key, value). Entries with a number go in the line table (line number, key, value). For example, `000015` stays intact, even for repeated keys. Only supply an online verification URL from the ERP. Omitting it produces a PDF without a KSeF QR code.
