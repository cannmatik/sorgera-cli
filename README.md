# @sorgera/cli

Agent-native CLI (`CLI-Anything` compatible) for [Sorgera Services](https://services.sorgera.com) Cloud APIs, **Sorgera Studio** (Universal XML-to-PDF & signed `.sgtpl` templates), **Peppol SML/SMP participant verification**, and **Sorgera On-Premise Enterprise Engine v1.1.2**.

Validate and convert **Peppol BIS 3.0/3.1**, **7 global PINT rule-packs** (`ae`, `aunz`, `sg`, `jp`, `my`, `om`, `eu`), **Germany ZUGFeRD 2.5 / XRechnung 3.0**, **France Factur-X 1.09.2 / FNFE CTC V1.4.0.04 / Flux 10 / CDAR**, and **Poland KSeF FA(3)** directly from your terminal, CI/CD pipeline, or AI coding agent.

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

### Validate Invoices (Cloud API)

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
```

### Sorgera Studio & Universal XML-to-PDF

Design templates visually in [Sorgera Studio](https://services.sorgera.com/studio) (Guest Try Mode without signup) across 4 regional variants (`PEPPOL`, `PINT`, `FRANCE`, `GERMANY`) with dynamic 7-PINT detection and 13 languages (including Arabic RTL `ar` and bilingual `ar-en`), then automate rendering and `.sgtpl` portability from the CLI:

```bash
# Render with a saved or built-in Studio template (auto-detects Peppol, 7 PINT, Factur-X, ZUGFeRD)
sorgera convert universal --file ./invoice.xml --template-id tpl_abc123 --lang en --out ./invoice.pdf --json

# Render visual-only PDF (skip embedded XML) or free watermarked live preview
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

# Poland KSeF FA(3) XML -> PDF v2 with online/offline verification QR
sorgera convert ksef --file ./fa3.xml --lang pl --ksef-uuid "1234567890-20261211-ABC123-01" --out ./ksef.pdf --json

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

### Sorgera On-Premise Enterprise Engine (100% Offline Local Automation)

Automate your local **Sorgera E-Invoice Studio Desktop** or **Docker/Kubernetes** engine (`http://127.0.0.1:8080` by default, override with `--onprem-url` or `SORGERA_ONPREM_URL`) with zero outbound invoice traffic:

```bash
# Check local engine health, core version & license status
sorgera onprem health --json

# Import a signed .sgtpl template exported from Web Sorgera Studio
sorgera onprem templates import --file ./corporate-brand.sgtpl --set-default --json
sorgera onprem templates list --json

# Run 100% offline XSD + Schematron validation (170 rules across 11 standards)
sorgera onprem validate peppol --file ./invoice.xml --version 2026-11 --json
sorgera onprem validate zugferd --file ./zugferd.pdf --json

# Generate Hybrid PDF/A-3B or vector PDF locally
sorgera onprem convert universal --file ./invoice.xml --lang de --out ./local-out.pdf --json
sorgera onprem convert zugferd --file ./ubl.xml --lang de --out ./zugferd.pdf --json

# Extract embedded XML from Hybrid ZUGFeRD / Factur-X PDF/A-3B via Rust native core
sorgera onprem extract --file ./zugferd.pdf --out ./factur-x.xml --json

# Check latest published On-Premise Desktop/Server release metadata
sorgera onprem release --json
```

## Exit Codes

- `0`: Request succeeded (and `isValid !== false`)
- `2`: Validation completed normally, but document failed compliance checks (`isValid === false`) - structured error details are printed to `stdout`
- `1`: Usage error, missing/invalid auth (`401`), insufficient credits (`403`), missing file, or server error

## Links

- **Sorgera Studio (No-Signup Guest Mode):** https://services.sorgera.com/studio
- **CLI Documentation:** https://services.sorgera.com/docs?tab=cli
- **On-Premise Enterprise:** https://services.sorgera.com/on-premise
- **Remote MCP Server:** https://services.sorgera.com/api/mcp
- **Pricing & Unified Credits:** https://services.sorgera.com/pricing
