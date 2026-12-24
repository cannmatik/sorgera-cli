# @sorgera/cli (`v1.1.4`)

Agent-native CLI (`CLI-Anything` compatible) for [Sorgera Services](https://services.sorgera.com) **REST API `v3.1.2`**, **Sorgera Studio** (Universal XML-to-PDF/A-3B & Ed25519-signed `.sgtpl` templates), **Peppol SML/SMP participant verification**, and **Sorgera On-Premise Enterprise Engine (Windows `v1.2.3`, Docker `v1.2.3`)**.

Validate and convert **Peppol BIS 3.0/3.1**, **7 global PINT rule-packs** (`ae`, `aunz`, `sg`, `jp`, `my`, `om`, `eu`), **Germany ZUGFeRD 2.5 / XRechnung 3.0**, **France Factur-X 1.09.2 / FNFE CTC V1.4.0.04 / Flux 10 / CDAR**, and **Poland KSeF FA(3)** across **13 languages** (including Arabic RTL `ar` and bilingual Arabic-English RTL `ar-en`) directly from your terminal, CI/CD pipeline, or AI coding agent.

Use [Field Coverage](https://services.sorgera.com/field-coverage) for PDF text checks by conversion. For [Peppol UBL and national profiles](https://services.sorgera.com/field-coverage/profiles?peppol=Invoice#peppol), choose Invoice or CreditNote. A profile binding alone cannot establish that the saved Studio template prints the field.

## Release information

The [GitHub source](https://github.com/cannmatik/sorgera-cli) is v1.1.4. Check `npm view @sorgera/cli version` before using npm and compare with `sorgera --version`.

The five self-service plans on [Pricing](https://services.sorgera.com/pricing) and [Billing](https://services.sorgera.com/dashboard/payments) are Office (€19/month), Office Pack (€29 once, valid 365 days), Agent API Pack (€119 once for 1,200 credits over 365 days), Developer API (€99/month) and ERP API (€249/month). Office plans are web-only. Enterprise & OEM is quoted separately. Only offer a credit top-up if the live package list contains an eligible pack. If empty, direct the user to Pricing. Do not present legacy SKUs as current plans.

- **REST API:** `v3.1.2` (`https://services.sorgera.com/docs`)
- **Agent-Native CLI (`@sorgera/cli`):** `v1.1.4`
- **On-Premise Enterprise Engine:** Windows `v1.2.3`, Docker `v1.2.3` (100% air-gapped Windows & Distroless Docker, zero cloud invoice calls)
- **Remote Streamable HTTP MCP:** `v1.3.0` (`https://services.sorgera.com/api/mcp`) with **16 annotated tools** (including `render_invoice_pdf`: 3 Unified Credits, 13 languages including `ar-en`, and `templateId` support)

## Installation

```bash
# Install globally
npm install -g @sorgera/cli

# Or run on-demand without global install
npx @sorgera/cli --help
```

Requires **Node.js >= 22.0.0**. Zero external dependencies.

## Authentication

Generate a Bearer API token from your [Sorgera Dashboard](https://services.sorgera.com/dashboard) (or exchange OAuth2 Client Credentials with `sorgera auth token`) and set `SORGERA_API_KEY` (or pass `--api-key <token>`):

```bash
export SORGERA_API_KEY="<your-bearer-token>"
```

On Windows PowerShell:

```powershell
$env:SORGERA_API_KEY = "<your-bearer-token>"
```

OAuth2 Client Credentials exchange:

```bash
sorgera auth token --client-id "$SORGERA_CLIENT_ID" --client-secret "$SORGERA_CLIENT_SECRET" --json
```

## Commands

### Validate Invoices (Cloud REST API `v3.1.2`)

```bash
# Peppol BIS 3.0 / 3.1 (ruleset versions: 2026-05, 2026-11)
sorgera validate peppol --file ./invoice.xml --version 2026-11 --json

# Global PINT rule-packs (ae | aunz | sg | jp | my | om | eu)
sorgera validate pint --profile ae --file ./uae-invoice.xml --json

# Germany ZUGFeRD 2.5 / XRechnung 3.0 (CII XML, UBL XML, or Hybrid PDF)
sorgera validate germany --file ./zugferd.pdf --json

# France Factur-X 1.09.2 / FNFE CTC V1.4.0.04
sorgera validate france --file ./facturx.xml --json

# France DGFiP e-Reporting (Flux 10 / CDAR XML)
sorgera validate e-reporting --file ./flux10.xml --json

# Poland KSeF FA(3)
sorgera validate ksef --file ./fa3.xml --json

# Spain Ley Crea y Crece 2027 (Facturae 3.2.2, Veri*Factu SIF XML, SPFE EN 16931 UBL/CII)
sorgera validate spain --file ./facturae.xml --json
```

### Sorgera Studio & Universal XML-to-PDF/A-3B

Design templates visually in [Sorgera Studio](https://services.sorgera.com/studio) (interactive Guest Canvas preview without signup) across 5 regional variants (`PEPPOL`, `PINT`, `FRANCE`, `GERMANY`, `KSEF`) with dynamic 7-PINT detection and 13 languages (including Arabic RTL `ar` and bilingual `ar-en`), then automate rendering and `.sgtpl` portability from the CLI:

```bash
# Render with a saved or built-in Studio template (auto-detects Peppol, 7 PINT, Factur-X, ZUGFeRD)
sorgera convert universal --file ./invoice.xml --template-id tpl_abc123 --lang en --out ./invoice.pdf --json

# With --out, JSON returns writtenTo and pdfBytes. Use --include-base64 to keep the encoded PDF.
# Render visual-only PDF (skip embedded XML) or watermarked Studio preview
sorgera studio render --file ./facturx.xml --standard FRANCE --no-embed-xml --out ./visual.pdf --json
sorgera studio render --file ./invoice.xml --preview --out ./preview.pdf --json

# Parse UBL 2.1 or CII D22B XML into normalized Studio view JSON
sorgera studio parse --file ./invoice.xml --lang ar-en --json

# List built-in presets, saved templates & workspace quota
sorgera studio templates --json

# Browse & copy community templates from Discover
sorgera studio discover --json
sorgera studio copy tpl_public_123 --json

# Export signed .sgtpl bundle for On-Premise Desktop / Docker, or import one back
# Signed .sgtpl export requires Enterprise, On-Premise, a 30-day Production Pilot or platform super admin access. Saved template limits are 1 for Free, 2 for Office and 10 for Agent API Pack, Developer API or ERP API.
sorgera studio export tpl_abc123 --out ./corporate-brand.sgtpl --json
sorgera studio import --file ./corporate-brand.sgtpl --json
```

### Country Converters & CII-to-UBL Bridge

```bash
# Peppol BIS / PINT UBL XML -> 13-language vector PDF (incl. ar / ar-en RTL)
sorgera convert peppol --file ./invoice.xml --lang ar-en --layout modern --out ./invoice.pdf --json

# UBL XML -> ZUGFeRD 2.5 Hybrid PDF/A-3B, standalone PDF, or CII XML
sorgera convert zugferd --file ./ubl.xml --lang de --output-mode hybrid_pdf --layout din5008 --out ./zugferd.pdf --json

# UBL / CII XML -> France Factur-X 1.09 PDF/A-3B, standalone PDF, or CII XML
sorgera convert france --file ./facturx.xml --lang fr --output-mode facturx_pdf --out ./facturx.pdf --json

# Poland KSeF FA(3) XML to Studio PDF with an optional online ERP verification URL
sorgera convert ksef --file ./fa3.xml --lang pl --template-id "$TEMPLATE_ID" --qr-code-url "$ERP_QR_URL" --ksef-number "$KSEF_NUMBER" --out ./ksef.pdf --json

# Spain Facturae 3.2.2 XML to PDF with optional 35x35 mm Veri*Factu QR
sorgera convert universal --file ./facturae.xml --standard facturae --lang es --verifactu-qr-url "$VERIFACTU_QR_URL" --verifactu-mode verifactu --out ./facturae.pdf --json
sorgera convert spain --file ./facturae.xml --verifactu-mode no-verifactu --out ./facturae-noverifactu.pdf --json

# CII XML or Hybrid PDF -> Peppol or XRechnung UBL 2.1 XML
sorgera convert cii-to-ubl --file ./facturx.pdf --profile peppol --out ./ubl.xml --json
```

### Peppol SML/SMP Lookup & Read-Only Utilities (0 Credits)

```bash
# Real-time Peppol SML DNS NAPTR + SMP verification (no API key required)
sorgera check-participant 0208:0123456789 --env prod --document-type Invoice --json
sorgera explorer check 0208:0123456789 --include-endpoints --json

# Search 9M+ Peppol Participant Directory
sorgera explorer "Siemens" --country DE --json

# Live database-backed Unified Credit rates per operation
sorgera rates --json

# Inspect Unified Credit balance & active subscription
sorgera credits --json

# Fetch live compliance standard versions & release notes
sorgera changelog --json
```

### Sorgera On-Premise Enterprise Engine (Windows `v1.2.3`, Docker `v1.2.3`) (100% Offline Local Automation)

Automate your local **Sorgera E-Invoice Studio Desktop** or **Docker/Kubernetes** engine (`http://127.0.0.1:8080` by default, override with `--onprem-url` or `SORGERA_ONPREM_URL`) with zero outbound invoice traffic:

```bash
# Check local engine health, core version & license status
sorgera onprem health --json

# Import a signed .sgtpl template exported from Web Sorgera Studio
sorgera onprem templates import --file ./corporate-brand.sgtpl --set-default --json
sorgera onprem templates list --json

# Run 100% offline XSD + Schematron validation (170+ rules across 11 standards)
sorgera onprem validate peppol --file ./invoice.xml --version 2026-11 --json
sorgera onprem validate zugferd --file ./zugferd.pdf --json

# Generate Hybrid PDF/A-3B or vector PDF locally
sorgera onprem convert universal --file ./invoice.xml --lang de --out ./local-out.pdf --json
sorgera onprem convert zugferd --file ./ubl.xml --lang de --out ./zugferd.pdf --json

# Extract embedded XML from Hybrid ZUGFeRD / Factur-X PDF/A-3B via Rust native core
sorgera onprem extract --file ./zugferd.pdf --out ./factur-x.xml --json
```

Run `sorgera onprem release --json` online with the cloud `--base-url`. The public manifest reports Windows `latestVersion` (1.2.3) and `docker.image` (Linux AMD64, 1.2.3). Direct download URLs are empty. Use [Enterprise downloads](https://services.sorgera.com/on-premise#download) with an active paid Enterprise key. For Windows 1.1.3 or earlier, run Setup once. Check Windows Setup against `windows.sha256` and the portable ZIP against `windows.portableSha256`. Before loading the Linux archive, verify its SHA-256 and Sigstore signature using Cosign in the [installation guide](https://services.sorgera.com/on-premise#installation).

## Remote MCP Server (`v1.3.0` - 16 Annotated Tools)

Connect Claude, ChatGPT, Gemini CLI, VS Code, Cursor, Codex, or any MCP client directly to `https://services.sorgera.com/api/mcp` over Streamable HTTP JSON-RPC 2.0 using **OAuth 2.1 auto-discovery** (`/.well-known/oauth-protected-resource/api/mcp`, `/.well-known/oauth-authorization-server`, PKCE `S256`, CIMD, RFC 7591 DCR) or `Authorization: Bearer <token>`. Unauthenticated public discovery tools are also served at `https://services.sorgera.com/api/mcp/public`:

- **Public Tools (`0 Unified Credits`, no auth required):** `lookup_peppol_participant`, `get_credit_rates`, `get_compliance_changelog`
- **Validators & Bridge:** `validate_peppol`, `validate_pint`, `validate_germany`, `validate_france`, `validate_france_ereporting`, `validate_ksef`, `convert_cii_to_ubl`, `get_credit_balance`
- **PDF/A-3B Renderer (`render_invoice_pdf`):** Renders Peppol BIS 3.0/3.1, 7 PINT jurisdictions, ZUGFeRD 2.5, or Factur-X 1.09 XML into PDF or Hybrid PDF/A-3B across 13 languages (including `ar-en` RTL) with optional Studio `templateId` (`3 Unified Credits`).

## Plans & Unified Credits (Canonical 4-Tier Pricing)

- **Free (`€0`):** Browser XML validation (up to 10 files at once), live Peppol SML/SMP lookup, interactive Sorgera Studio canvas preview, and 25 welcome starter credits.
- **Office (`€19/mo` for 300 web credits, or `€29` 365-day pack for 450 web credits):** Watermark-free PDF/A-3B downloads via Web and bulk ZIP uploads plus 2 saved Studio templates. REST API, CLI, OAuth2, MCP, and `.sgtpl` export remain locked.
- **Developer API (`€99/mo`, 1,200 Unified Credits):** Full REST API `v3.1.2`, OAuth2, `@sorgera/cli` `v1.1.4`, Remote MCP `v1.3.0` (16 tools), and 10 saved Studio templates (`1 credit` validation, `3 credits` PDF/A-3B conversion, `0 credits` charged on invalid/malformed XML rejections).
- **ERP API (`€249/mo`, 6,000 Unified Credits):** High-volume production REST API `v3.1.2`, OAuth2, `@sorgera/cli` `v1.1.4`, Remote MCP `v1.3.0` (16 tools), and 10 saved Studio templates for ERP teams.
- **Enterprise & White-Label OEM:** Air-gapped On-Premise Windows/Distroless Docker engine (Windows `v1.2.3`, Docker `v1.2.3`), Ed25519-signed `.sgtpl` template portability, embedded White-Label Studio sessions, and multi-tenant Integrator/ASP sub-accounts. Includes a 24-hour complimentary branded PDF/A-3B and validation proof from 1 anonymized XML, followed by a 30-day Production Pilot (100% credited toward annual license).

## Exit Codes

- `0`: Request succeeded (and `isValid !== false`)
- `2`: Validation completed normally, but document failed compliance checks (`isValid === false`) - structured error details are printed to `stdout`
- `1`: Usage error, missing/invalid auth (`401`), insufficient credits (`403`), missing file, or server error

## Links

- **Validators Hub (By Country & Schema):** https://services.sorgera.com/validators
- **Converters Hub (By Country & Format):** https://services.sorgera.com/converters
- **Sorgera Studio (Interactive Guest Canvas):** https://services.sorgera.com/studio
- **CLI & Agent Documentation:** https://services.sorgera.com/docs/agents
- **CLI Reference:** https://services.sorgera.com/docs/cli
- **Remote MCP Server (`v1.3.0`):** https://services.sorgera.com/api/mcp
- **Pricing & Unified Credits:** https://services.sorgera.com/pricing
- **On-Premise Enterprise (`v1.2.3`):** https://services.sorgera.com/on-premise
- **White-Label OEM:** https://services.sorgera.com/white-label
- **Integrator & SAP Ecosystem Partners:** https://services.sorgera.com/partners
- **Live Demos:** https://services.sorgera.com/demos

## Agent billing and Poland KSeF FA(3)

Agent API Pack (`studio-api-pack`) costs €119 once for 1,200 credits, valid for 365 days or until spent. Check `GET /api/v1/billing/packages`, `sorgera billing packages --json` or MCP `list_credit_packages` first. Stop if empty. Confirm price and account before calling `POST /api/v1/billing/agent-checkout` with `{"skuKey":"studio-api-pack"}`, `sorgera billing topup --sku studio-api-pack` or `create_credit_topup`. The buyer pays at the returned Creem checkoutUrl. A key with `billing:topup` funds its own account. Guests must exchange their private claimToken once within 24 hours of payment via `POST /api/v1/billing/agent-claim`, `sorgera billing claim <claimToken>` or `claim_agent_credits`. Never share keys or tokens.
Use `convert universal --template-id <id> --lang pl --qr-code-url <https-url> --ksef-number <number>` with an FA(3) file. Omit the ERP URL for no QR. No network lookup is performed.

## Moving to Universal XML to PDF

The legacy Peppol, PINT, German, French and Polish PDF pages and their trial links remain available and will be deprecated in a future release. For new workflows, try [Universal XML to PDF](https://services.sorgera.com/universal/xml-to-pdf). Upload the invoice there, choose a language and select a template. Use [Studio](https://services.sorgera.com/studio) to edit the template with fixed samples. Legal tags appear only in the design preview.

Existing REST endpoints remain available. For new integrations use `POST /api/universal/xml-to-pdf`, `sorgera convert universal` or the MCP tool `render_invoice_pdf`. For UBL output keep using [CII to UBL](https://services.sorgera.com/peppol/cii-to-ubl).

In KSeF FA(3), each `DodatkowyOpis` without `NrWiersza` goes in the invoice table (key, value). Entries with a number go in the line table (line number, key, value). For example, `000015` stays intact, even for repeated keys. Only supply an online verification URL from the ERP. Omitting it produces a PDF without a KSeF QR code.
