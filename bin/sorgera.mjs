#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const CLI_VERSION = '1.1.3';
const DEFAULT_BASE_URL = process.env.SORGERA_API_URL || 'https://services.sorgera.com';
const DEFAULT_ONPREM_URL = process.env.SORGERA_ONPREM_URL || 'http://127.0.0.1:8080';

const BOOLEAN_FLAGS = new Set([
  'include-base64',
  'json',
  'help',
  'preview',
  'use-default-template',
  'no-embed-xml',
  'no-qr',
  'include-endpoints',
  'fresh',
  'set-default',
]);

function parseArgs(argv) {
  const positionals = [];
  const flags = {};

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--json' || arg === '-j') {
      flags.json = true;
    } else if (arg === '--help' || arg === '-h') {
      flags.help = true;
    } else if (arg === '-v') {
      flags.cliVersion = true;
    } else if (arg.startsWith('--')) {
      const eqIdx = arg.indexOf('=');
      if (eqIdx > 2) {
        const k = arg.slice(2, eqIdx);
        flags[k] = arg.slice(eqIdx + 1);
      } else {
        const k = arg.slice(2);
        if (BOOLEAN_FLAGS.has(k)) {
          flags[k] = true;
        } else {
          const next = argv[i + 1];
          if (next !== undefined && !next.startsWith('--')) {
            flags[k] = next;
            i++;
          } else {
            flags[k] = true;
          }
        }
      }
    } else {
      positionals.push(arg);
    }
  }

  return { positionals, flags };
}

function parseOptionalBool(val) {
  if (val === undefined || val === null) return undefined;
  if (typeof val === 'boolean') return val;
  const s = String(val).trim().toLowerCase();
  if (s === 'true' || s === '1' || s === 'yes') return true;
  if (s === 'false' || s === '0' || s === 'no') return false;
  return undefined;
}

function printOut(payload, asJson = false) {
  if (asJson) {
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
  } else if (typeof payload === 'string') {
    process.stdout.write(`${payload}\n`);
  } else {
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
  }
}

function stripWrittenPayload(data, includeBase64 = false) {
  for (const key of ['pdf', 'pdfBase64', 'xmlBase64']) {
    if (typeof data[key] === 'string') {
      data[key === 'xmlBase64' ? 'xmlBytes' : 'pdfBytes'] = Buffer.byteLength(data[key], 'base64');
      if (!includeBase64) delete data[key];
    }
  }
}

function readCreditHeaders(res) {
  const chargedRaw = res.headers.get('x-credits-charged') ?? res.headers.get('x-quota-usage');
  const remainingRaw = res.headers.get('x-credits-remaining') ?? res.headers.get('x-remaining-quota');
  return {
    creditsCharged: chargedRaw !== null && chargedRaw !== '' ? Number(chargedRaw) : null,
    creditsRemaining: remainingRaw !== null && remainingRaw !== '' ? Number(remainingRaw) : null,
  };
}

function getHelpPayload() {
  return {
    name: '@sorgera/cli',
    version: CLI_VERSION,
    description: 'Agent-native CLI for Sorgera Cloud APIs, Sorgera Studio Universal XML-to-PDF & .sgtpl templates, Peppol SML/SMP lookup, and Sorgera On-Premise Enterprise Engine.',
    usage: 'sorgera <command> [subcommand] [options]',
    commands: {
      'validate peppol': 'Validate Peppol BIS 3.0/3.1 UBL XML (--file, --version 2026-05|2026-11)',
      'validate pint': 'Validate 7 PINT rule-packs (--file, --profile ae|aunz|sg|jp|my|om|eu, --version)',
      'validate germany': 'Validate ZUGFeRD 2.5 / XRechnung 3.0 CII, UBL or Hybrid PDF (--file)',
      'validate france': 'Validate France Factur-X 1.09.2 / FNFE CTC V1.4.0.04 (--file)',
      'validate e-reporting': 'Validate France DGFiP Flux 10 E-Reporting & CDAR XML (--file)',
      'billing balance': 'Read credit balance',
      'billing packages': 'List one-time credit packs [--json]',
      'billing topup': 'Create checkout --sku <skuKey> [--json]',
      'billing claim': 'Reveal a paid guest key once <claimToken>',
      'validate ksef': 'Validate Poland KSeF FA(3) XML (--file)',
      'convert universal': 'Render Universal XML-to-PDF / Sorgera Studio PDF/A-3B across Peppol, 7 PINT, Factur-X & ZUGFeRD (--file, --template-id|--template-slug|--use-default-template, --standard, --lang, --no-embed-xml, --preview, --out)',
      'convert peppol': 'Convert Peppol BIS / PINT UBL XML to 13-lang vector PDF (--file, --lang, --layout, --no-qr, --accent-color, --out)',
      'convert zugferd': 'Convert UBL XML to ZUGFeRD 2.5 Hybrid PDF/A-3B, PDF or CII XML (--file, --lang, --profile, --output-mode hybrid_pdf|pdf|xml, --layout, --no-qr, --out)',
      'convert france': 'Convert UBL/CII XML to France Factur-X 1.09 PDF/A-3B, PDF or XML (--file, --lang, --profile, --output-mode facturx_pdf|pdf|xml, --no-qr, --out)',
      'convert ksef': 'Render KSeF FA(3) via Studio with --template-id, --qr-code-url or --ksef-number. With no Studio options use PDF v2 (--file, --lang pl|en, --out)',
      'convert cii-to-ubl': 'Convert UN/CEFACT CII XML or Hybrid PDF to Peppol/XRechnung UBL 2.1 (--file, --profile peppol|xrechnung, --out)',
      'studio render': 'Alias for convert universal using Sorgera Studio templates',
      'studio parse': 'Parse UBL 2.1 or CII D22B XML into normalized Studio JSON view (--file, --lang)',
      'studio templates': 'List built-in presets, saved Studio templates, and template quota',
      'studio template <id>': 'Fetch a specific Sorgera Studio template by ID',
      'studio discover': 'List public community Studio templates',
      'studio publish <id>': 'Publish a saved Studio template to Discover',
      'studio unpublish <id>': 'Unpublish a Studio template from Discover',
      'studio copy <id>': 'Copy a public Discover template into your workspace',
      'studio export <id>': 'Export an Ed25519-signed .sgtpl template bundle for On-Premise (--out)',
      'studio import': 'Import a signed .sgtpl template bundle into your workspace (--file)',
      'studio delete <id>': 'Delete a saved Studio template by ID',
      'explorer <query>': 'Search 9M+ Peppol Participant Directory (--country, --limit) [0 credits]',
      'check-participant <scheme:id>': 'Real-time Peppol SML DNS NAPTR + SMP verification (--env prod|test, --document-type, --include-endpoints, --fresh) [0 credits]',
      'rates': 'Fetch live database-backed Unified Credit rates per operation [0 credits]',
      'credits': 'Inspect Unified Credit balance & active subscription [0 credits]',
      'changelog': 'Fetch live compliance standard versions & platform release notes [0 credits]',
      'auth token': 'Exchange OAuth2 Client Credentials for a Bearer token (--client-id, --client-secret)',
      'onprem health': 'Check local Sorgera On-Premise Enterprise Engine health & license status (--onprem-url)',
      'onprem validate [standard]': 'Run 100% offline On-Premise validation (auto|peppol|pint-ae|...|zugferd|facturx|ksef) (--file, --version)',
      'onprem convert <target>': 'Run 100% offline On-Premise PDF/A-3B conversion (universal|zugferd|facturx|peppol|ksef) (--file, --out, --template-id, --lang, --profile, --no-embed-xml)',
      'onprem extract': 'Extract embedded XML from Hybrid ZUGFeRD / Factur-X PDF/A-3B via Rust native core (--file, --out)',
      'onprem templates [list|import|default|delete]': 'Manage local signed .sgtpl templates on the On-Premise engine',
      'onprem samples': 'List built-in offline invoice fixtures on the On-Premise engine',
      'onprem release': 'Online via --base-url (ignores --onprem-url): Windows latestVersion, checksums and docker.image. Downloads require a paid Enterprise key.',
    },
    options: [
      '--json                       Machine-readable JSON output on stdout',
      '--file <path>                Input XML, Hybrid PDF, or .sgtpl file path',
      '--include-base64             Preserve base64 fields when writing to disk',
      '--out <path>                 Output file path for converter, export, or extract commands',
      '--api-key <key>              Bearer/API token (or set SORGERA_API_KEY)',
      '--base-url <url>             Cloud API base URL (default: https://services.sorgera.com)',
      '--onprem-url <url>           On-Premise engine URL (default: http://127.0.0.1:8080 or SORGERA_ONPREM_URL)',
      '--profile <name>             Jurisdiction/profile (ae, aunz, sg, jp, my, om, eu, EN16931, peppol, xrechnung)',
      '--standard <name>            Studio template standard variant (PEPPOL, PINT, FRANCE, GERMANY, KSEF)',
      '--version <ver>              Standard ruleset version (e.g. 2026-05, 2026-11)',
      '--lang <code>                PDF language (en, de, fr, ar, ar-en, no, it, pl, nl, es, sv, da, tr)',
      '--template-id <id>           Sorgera Studio saved or On-Premise template ID',
      '--template-slug <slug>       Sorgera Studio built-in or saved template slug',
      '--template-config <path>     JSON file with inline Studio templateConfig override',
      '--use-default-template       Apply workspace default Studio template automatically',
      '--embed-xml <true|false>     Embed structured XML into PDF/A-3B (use --no-embed-xml for visual-only PDF)',
      '--preview                    Render watermarked Studio preview via /api/universal/xml-to-pdf?preview=1',
      '--output-mode <mode>         Converter output mode (hybrid_pdf|facturx_pdf|pdf|xml)',
      '--layout <mode>              PDF layout style (modern|din5008)',
      '--no-qr                      Disable payment/verification QR code where supported',
      '--accent-color <hex>         Custom hex accent color (e.g. #1e3a8a)',
      '--qr-url <url>               KSeF online verification QR URL',
      '--offline-qr-url <url>       Legacy cloud PDF v2 only, offline certificate QR URL',
      '--qr-code-url <url>          ERP KSeF verification URL (no automatic lookup)',
      '--ksef-number <id>           KSeF reference printed below the code',
      '--ksef-uuid <id>             KSeF number / UUID (also --nr-ksef for On-Premise)',
      '--env <prod|test>            Peppol SML/SMP environment for check-participant',
      '--document-type <name>       Check specific Peppol document type support (e.g. Invoice)',
      '--include-endpoints          Include full SMP endpoint URLs in check-participant output',
      '--fresh                      Bypass cache on check-participant',
    ],
    exitCodes: {
      '0': 'Success / Valid document',
      '2': 'Validation ran cleanly but document has schema/business errors (isValid=false)',
      '1': 'CLI usage, authentication (401), insufficient credits (403), or network error',
    },
  };
}

function readInputFile(filePath) {
  const abs = path.resolve(process.cwd(), String(filePath));
  if (!fs.existsSync(abs)) {
    throw new Error(`Input file not found: ${abs}`);
  }
  const buf = fs.readFileSync(abs);
  return {
    fileName: path.basename(abs),
    buffer: buf,
    text: buf.toString('utf8'),
    base64: buf.toString('base64'),
  };
}

function readJsonFile(filePath, label = 'JSON file') {
  const file = readInputFile(filePath);
  try {
    return JSON.parse(file.text);
  } catch (err) {
    throw new Error(`Invalid JSON in ${label} (${filePath}): ${err.message}`);
  }
}

function getAuthHeaders(apiKey) {
  const token = apiKey || process.env.SORGERA_API_KEY;
  if (!token) {
    throw new Error('Authentication required: pass --api-key or set SORGERA_API_KEY');
  }
  return {
    Authorization: `Bearer ${token}`,
  };
}

function resolveEmbedXmlOption(flags) {
  if (flags['no-embed-xml']) return false;
  if (flags['embed-xml'] !== undefined) {
    return parseOptionalBool(flags['embed-xml']);
  }
  return undefined;
}

async function runValidate(subcmd, flags, baseUrl) {
  if (!flags.file) {
    throw new Error('Missing --file <path> for validate command');
  }
  const headers = {
    ...getAuthHeaders(flags['api-key']),
    'Content-Type': 'application/json',
  };
  const file = readInputFile(flags.file);
  const target = String(subcmd || 'peppol').toLowerCase();

  let endpoint = '/api/peppol/xml-validator-base64';
  const body = {
    xmlBase64: file.base64,
    filename: file.fileName,
  };

  if (flags.version && flags.version !== true) {
    body.version = String(flags.version);
  }
  if (flags.profile && flags.profile !== true) {
    body.profile = String(flags.profile);
  }

  if (target === 'pint') {
    const code = String(flags.profile || 'ae').toLowerCase().replace(/^pint-/, '');
    endpoint = `/api/peppol/pint/${encodeURIComponent(code)}/base64`;
  } else if (target === 'germany' || target === 'zugferd' || target === 'xrechnung') {
    endpoint = '/api/germany/validator-base64';
  } else if (target === 'france' || target === 'facturx') {
    endpoint = '/api/france/validator-base64';
  } else if (target === 'e-reporting' || target === 'cdar') {
    endpoint = '/api/france/e-reporting/validator-base64';
  } else if (target === 'ksef') {
    endpoint = '/api/ksef/validator-base64';
  } else if (target !== 'peppol') {
    throw new Error(`Unknown validate target '${target}'. Expected: peppol, pint, germany, france, e-reporting, ksef`);
  }

  const res = await fetch(`${baseUrl}${endpoint}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');

  const enriched = {
    ok: res.ok,
    status: res.status,
    endpoint,
    ...readCreditHeaders(res),
    ...data,
  };

  printOut(enriched, true);

  if (!res.ok) return 1;
  return data.isValid === false ? 2 : 0;
}

async function runConvertUniversal(flags, baseUrl) {
  if (!flags.file) {
    throw new Error('Missing --file <path> for convert universal / studio render');
  }
  const file = readInputFile(flags.file);
  const authHeaders = getAuthHeaders(flags['api-key']);
  const isPreview = Boolean(flags.preview);
  const endpoint = isPreview ? '/api/universal/xml-to-pdf?preview=1' : '/api/universal/xml-to-pdf-base64';

  const body = {
    xmlBase64: file.base64,
    lang: flags.lang && flags.lang !== true ? String(flags.lang) : 'en',
  };
  if (flags.standard && flags.standard !== true) body.standard = String(flags.standard);
  body.qrCodeUrl = flags['qr-code-url'] || flags['qr-url'];
  body.ksefNumber = flags['ksef-number'] || flags['ksef-uuid'];
  if (flags['template-id'] && flags['template-id'] !== true) body.templateId = String(flags['template-id']);
  if (flags['template-slug'] && flags['template-slug'] !== true) body.templateSlug = String(flags['template-slug']);
  if (flags['use-default-template']) body.useDefaultTemplate = true;
  if (isPreview) body.preview = true;

  const embedXml = resolveEmbedXmlOption(flags);
  if (embedXml !== undefined) body.embedXml = embedXml;

  if (flags['template-config'] && flags['template-config'] !== true) {
    body.templateConfig = readJsonFile(flags['template-config'], 'templateConfig');
  }

  const res = await fetch(`${baseUrl}${endpoint}`, {
    method: 'POST',
    headers: {
      ...authHeaders,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
    const base64Doc = data.pdf || data.pdfBase64;
    if (res.ok && flags.out && base64Doc) {
      const outPath = path.resolve(process.cwd(), String(flags.out));
      fs.writeFileSync(outPath, Buffer.from(base64Doc, 'base64'));
      data.writtenTo = outPath;
      stripWrittenPayload(data, parseOptionalBool(flags['include-base64']) === true);
    }
    printOut({
      ok: res.ok,
      status: res.status,
      endpoint,
      ...readCreditHeaders(res),
      ...data,
    }, true);
    return res.ok ? 0 : 1;
  }

  const rawBuf = Buffer.from(await res.arrayBuffer());
  const outPath = flags.out
    ? path.resolve(process.cwd(), String(flags.out))
    : path.resolve(process.cwd(), `${file.fileName.replace(/\.xml$/i, '')}${isPreview ? '.preview' : ''}.pdf`);
  if (res.ok) {
    fs.writeFileSync(outPath, rawBuf);
  }
  printOut({
    ok: res.ok,
    status: res.status,
    endpoint,
    preview: isPreview,
    bytes: rawBuf.length,
    ...(res.ok && rawBuf.subarray(0, 5).toString() === '%PDF-' ? {
      pdfBytes: rawBuf.length,
      ...(!flags.out || parseOptionalBool(flags['include-base64']) ? { pdf: rawBuf.toString('base64') } : {}),
    } : {}),
    standard: res.headers.get('x-variant-standard') || null,
    templateId: res.headers.get('x-template-id') || null,
    embeddedXml: res.headers.get('x-embedded-xml') || null,
    renderMs: res.headers.get('x-render-time-ms') ? Number(res.headers.get('x-render-time-ms')) : null,
    ...readCreditHeaders(res),
    writtenTo: res.ok ? outPath : null,
  }, true);
  return res.ok ? 0 : 1;
}

async function runConvert(subcmd, flags, baseUrl) {
  const target = String(subcmd || 'peppol').toLowerCase();
  if (target === 'universal' || target === 'studio' || target === 'v3') {
    return runConvertUniversal(flags, baseUrl);
  }
  if (!flags.file) {
    throw new Error('Missing --file <path> for convert command');
  }
  const file = readInputFile(flags.file);
  const headers = {
    ...getAuthHeaders(flags['api-key']),
    'Content-Type': 'application/json',
  };

  let endpoint = '/api/peppol/v2/xml-to-pdf-base64';
  let useMultipart = false;
  let defaultLang = 'en';
  if (target === 'zugferd' || target === 'germany') {
    endpoint = '/api/germany/ubl-to-zugferd-base64';
  } else if (target === 'france' || target === 'facturx') {
    endpoint = '/api/france/xml-to-pdf-base64';
    defaultLang = 'fr';
  } else if (target === 'ksef') {
    if (flags['template-id'] || flags['template-slug'] || flags['use-default-template'] || flags['qr-code-url'] || flags['ksef-number']) {
      return runConvertUniversal({ ...flags, standard: 'KSEF', lang: flags.lang || 'pl' }, baseUrl);
    }
    endpoint = '/api/ksef/xml-to-pdf-v2-base64';
    defaultLang = 'pl';
  } else if (target === 'cii-to-ubl') {
    endpoint = '/api/peppol/cii-to-ubl';
    useMultipart = true;
  } else if (target !== 'peppol') {
    throw new Error(`Unknown convert target '${target}'. Expected: universal, peppol, zugferd, france, ksef, cii-to-ubl`);
  }

  let res;
  if (useMultipart) {
    const fd = new FormData();
    fd.append('xml', new Blob([file.buffer], { type: 'application/octet-stream' }), file.fileName);
    if (flags.profile && flags.profile !== true) fd.append('profile', String(flags.profile));
    const authOnly = getAuthHeaders(flags['api-key']);
    res = await fetch(`${baseUrl}${endpoint}`, {
      method: 'POST',
      headers: authOnly,
      body: fd,
    });
  } else {
    const body = {
      xmlBase64: file.base64,
      filename: file.fileName,
      lang: flags.lang && flags.lang !== true ? String(flags.lang) : defaultLang,
    };
    if (flags.profile && flags.profile !== true) body.profile = String(flags.profile);
    if (flags['output-mode'] && flags['output-mode'] !== true) body.outputMode = String(flags['output-mode']);
    if (flags.layout && flags.layout !== true) body.layout = String(flags.layout);
    if (flags['no-qr']) body.includeQr = false;
    if (flags['accent-color'] && flags['accent-color'] !== true) body.accentColor = String(flags['accent-color']);
    if (target === 'ksef') {
      if (flags['qr-url'] && flags['qr-url'] !== true) body.qrUrl = String(flags['qr-url']);
      if (flags['offline-qr-url'] && flags['offline-qr-url'] !== true) body.offlineQrUrl = String(flags['offline-qr-url']);
      if (flags['ksef-uuid'] && flags['ksef-uuid'] !== true) body.ksefUuid = String(flags['ksef-uuid']);
    }
    res = await fetch(`${baseUrl}${endpoint}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
    const base64Doc = data.pdf || data.pdfBase64;
    const base64Xml = data.xmlBase64;
    const textXml = data.xml || data.ublXml;

    if (res.ok && flags.out && (base64Doc || base64Xml || textXml)) {
      const outPath = path.resolve(process.cwd(), String(flags.out));
      if (base64Doc) {
        fs.writeFileSync(outPath, Buffer.from(base64Doc, 'base64'));
      } else if (base64Xml) {
        fs.writeFileSync(outPath, Buffer.from(base64Xml, 'base64'));
      } else {
        fs.writeFileSync(outPath, String(textXml), 'utf8');
      }
      data.writtenTo = outPath;
      stripWrittenPayload(data, parseOptionalBool(flags['include-base64']) === true);
    }
    printOut({
      ok: res.ok,
      status: res.status,
      endpoint,
      ...readCreditHeaders(res),
      ...data,
    }, true);
    return res.ok ? 0 : 1;
  }

  const rawBuf = Buffer.from(await res.arrayBuffer());
  const outPath = flags.out
    ? path.resolve(process.cwd(), String(flags.out))
    : path.resolve(process.cwd(), `${file.fileName}.${target === 'cii-to-ubl' ? 'ubl.xml' : 'pdf'}`);
  if (res.ok) {
    fs.writeFileSync(outPath, rawBuf);
  }
  printOut({
    ok: res.ok,
    status: res.status,
    endpoint,
    bytes: rawBuf.length,
    ...(res.ok && rawBuf.subarray(0, 5).toString() === '%PDF-' ? {
      pdfBytes: rawBuf.length,
      ...(!flags.out || parseOptionalBool(flags['include-base64']) ? { pdf: rawBuf.toString('base64') } : {}),
    } : {}),
    ...readCreditHeaders(res),
    writtenTo: res.ok ? outPath : null,
  }, true);
  return res.ok ? 0 : 1;
}

async function runStudio(subcmd, arg, flags, baseUrl) {
  const action = String(subcmd || 'templates').toLowerCase();

  if (action === 'render' || action === 'convert' || action === 'pdf') {
    return runConvertUniversal(flags, baseUrl);
  }

  const authHeaders = getAuthHeaders(flags['api-key']);

  if (action === 'parse') {
    if (!flags.file) {
      throw new Error('Missing --file <path> for studio parse');
    }
    const file = readInputFile(flags.file);
    const endpoint = '/api/peppol/v3/parse-xml';
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        xml: file.text,
        lang: flags.lang && flags.lang !== true ? String(flags.lang) : 'en',
      }),
    });
    const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
    printOut({ ok: res.ok, status: res.status, endpoint, ...data }, true);
    return res.ok ? 0 : 1;
  }

  if (action === 'templates' || action === 'list') {
    const endpoint = '/api/peppol/v3/templates';
    const res = await fetch(`${baseUrl}${endpoint}`, { headers: authHeaders });
    const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
    printOut({ ok: res.ok, status: res.status, endpoint, ...data }, true);
    return res.ok ? 0 : 1;
  }

  if (action === 'template' || action === 'get') {
    const id = arg || (flags['template-id'] && flags['template-id'] !== true ? String(flags['template-id']) : '');
    if (!id) {
      throw new Error('Missing template ID. Usage: sorgera studio template <id>');
    }
    const endpoint = `/api/peppol/v3/templates/${encodeURIComponent(id)}`;
    const res = await fetch(`${baseUrl}${endpoint}`, { headers: authHeaders });
    const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
    printOut({ ok: res.ok, status: res.status, endpoint, ...data }, true);
    return res.ok ? 0 : 1;
  }

  if (action === 'delete' || action === 'rm') {
    const id = arg || (flags['template-id'] && flags['template-id'] !== true ? String(flags['template-id']) : '');
    if (!id) {
      throw new Error('Missing template ID. Usage: sorgera studio delete <id>');
    }
    const endpoint = `/api/peppol/v3/templates/${encodeURIComponent(id)}`;
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
    printOut({ ok: res.ok, status: res.status, endpoint, ...data }, true);
    return res.ok ? 0 : 1;
  }

  if (action === 'discover') {
    const endpoint = '/api/peppol/v3/templates/discover';
    const res = await fetch(`${baseUrl}${endpoint}`, { headers: authHeaders });
    const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
    printOut({ ok: res.ok, status: res.status, endpoint, ...data }, true);
    return res.ok ? 0 : 1;
  }

  if (action === 'publish' || action === 'unpublish' || action === 'copy') {
    const templateId = arg || (flags['template-id'] && flags['template-id'] !== true ? String(flags['template-id']) : '');
    if (!templateId) {
      throw new Error(`Missing template ID. Usage: sorgera studio ${action} <id>`);
    }
    const endpoint = '/api/peppol/v3/templates/discover';
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ templateId, action }),
    });
    const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
    printOut({ ok: res.ok, status: res.status, endpoint, ...data }, true);
    return res.ok ? 0 : 1;
  }

  if (action === 'export') {
    const templateId = arg || (flags['template-id'] && flags['template-id'] !== true ? String(flags['template-id']) : '');
    const body = {};
    if (templateId) {
      body.templateId = templateId;
    } else if (flags['template-config'] && flags['template-config'] !== true) {
      body.templateConfig = readJsonFile(flags['template-config'], 'templateConfig');
    } else {
      throw new Error('Provide a template ID or --template-config <json>. Usage: sorgera studio export <id> [--out template.sgtpl]');
    }
    const endpoint = '/api/peppol/v3/templates/export';
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || contentType.includes('application/json')) {
      const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
      printOut({ ok: res.ok, status: res.status, endpoint, ...data }, true);
      return res.ok ? 0 : 1;
    }
    const bundleText = await res.text();
    const outPath = flags.out
      ? path.resolve(process.cwd(), String(flags.out))
      : path.resolve(process.cwd(), `${templateId || 'sorgera-template'}.sgtpl`);
    fs.writeFileSync(outPath, bundleText, 'utf8');
    printOut({
      ok: true,
      status: res.status,
      endpoint,
      bytes: Buffer.byteLength(bundleText, 'utf8'),
      writtenTo: outPath,
    }, true);
    return 0;
  }

  if (action === 'import') {
    if (!flags.file) {
      throw new Error('Missing --file <path.sgtpl> for studio import');
    }
    const file = readInputFile(flags.file);
    const endpoint = '/api/peppol/v3/templates/import';
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method: 'POST',
      headers: {
        ...authHeaders,
        'Content-Type': 'text/plain; charset=utf-8',
      },
      body: file.text,
    });
    const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
    printOut({ ok: res.ok, status: res.status, endpoint, ...data }, true);
    return res.ok ? 0 : 1;
  }

  throw new Error(
    `Unknown studio subcommand '${action}'. Expected: render, parse, templates, template, discover, publish, unpublish, copy, export, import, delete`
  );
}

async function runCheckParticipant(participantArg, flags, baseUrl) {
  const params = new URLSearchParams();
  const combined = participantArg || (flags.participant && flags.participant !== true ? String(flags.participant) : '');
  if (combined) {
    params.set('participant', combined);
  }
  if (flags.scheme && flags.scheme !== true) {
    params.set('schemeID', String(flags.scheme));
  }
  if (flags.id && flags.id !== true) {
    params.set('participantID', String(flags.id));
  }
  if (!params.get('participant') && !(params.get('schemeID') && params.get('participantID'))) {
    throw new Error('Missing participant identifier. Usage: sorgera check-participant <scheme:id> [--env prod|test] [--document-type Invoice]');
  }
  if (flags.env && flags.env !== true) params.set('env', String(flags.env));
  if (flags['document-type'] && flags['document-type'] !== true) params.set('documentType', String(flags['document-type']));
  if (flags['include-endpoints']) params.set('includeEndpoints', 'true');
  if (flags.fresh) params.set('fresh', 'true');

  const endpoint = `/api/peppol/check-participant?${params.toString()}`;
  const res = await fetch(`${baseUrl}${endpoint}`);
  const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
  printOut({ ok: res.ok, status: res.status, endpoint: '/api/peppol/check-participant', ...data }, true);
  return res.ok ? 0 : 1;
}

async function runExplorer(query, secondArg, flags, baseUrl) {
  if (String(query || '').toLowerCase() === 'check') {
    return runCheckParticipant(secondArg, flags, baseUrl);
  }
  if (!query) {
    throw new Error('Missing participant search query. Usage: sorgera explorer <query> [--country DE] [--json]');
  }
  const limit = flags.limit && flags.limit !== true ? String(flags.limit) : '10';
  const params = new URLSearchParams({ q: String(query), limit });
  if (flags.country && flags.country !== true) {
    params.set('country', String(flags.country).toUpperCase());
  }
  const res = await fetch(`${baseUrl}/api/peppol/search?${params.toString()}`);
  const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
  printOut({ ok: res.ok, status: res.status, ...data }, true);
  return res.ok ? 0 : 1;
}

async function runRates(baseUrl) {
  const endpoint = '/api/credit-rates';
  const res = await fetch(`${baseUrl}${endpoint}`);
  const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
  printOut({ ok: res.ok, status: res.status, endpoint, ...data }, true);
  return res.ok ? 0 : 1;
}

async function runCredits(flags, baseUrl) {
  const headers = getAuthHeaders(flags['api-key']);
  const res = await fetch(`${baseUrl}/api/user/quotas`, { headers });
  const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
  printOut({
    ok: res.ok,
    status: res.status,
    creditWallet: data.creditWallet || null,
    legacyServicesCount: Array.isArray(data.products) ? data.products.length : 0,
  }, true);
  return res.ok ? 0 : 1;
}

async function runChangelog(baseUrl) {
  const res = await fetch(`${baseUrl}/api/changelog`);
  const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
  printOut({ ok: res.ok, status: res.status, ...data }, true);
  return res.ok ? 0 : 1;
}

async function runAuth(subcmd, flags, baseUrl) {
  const action = String(subcmd || 'token').toLowerCase();
  if (action !== 'token') {
    throw new Error(`Unknown auth subcommand '${action}'. Expected: token`);
  }
  const clientId =
    (flags['client-id'] && flags['client-id'] !== true ? String(flags['client-id']) : '') ||
    process.env.SORGERA_CLIENT_ID ||
    '';
  const clientSecret =
    (flags['client-secret'] && flags['client-secret'] !== true ? String(flags['client-secret']) : '') ||
    process.env.SORGERA_CLIENT_SECRET ||
    '';
  if (!clientId || !clientSecret) {
    throw new Error('Missing client credentials. Pass --client-id and --client-secret (or set SORGERA_CLIENT_ID and SORGERA_CLIENT_SECRET).');
  }
  const endpoint = '/api/auth/token';
  const res = await fetch(`${baseUrl}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId, clientSecret }),
  });
  const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
  printOut({ ok: res.ok, status: res.status, endpoint, ...data }, true);
  return res.ok ? 0 : 1;
}

function resolveOnPremUrl(flags) {
  const raw =
    (flags['onprem-url'] && flags['onprem-url'] !== true ? String(flags['onprem-url']) : '') ||
    (flags['base-url'] && flags['base-url'] !== true ? String(flags['base-url']) : '') ||
    DEFAULT_ONPREM_URL;
  return raw.replace(/\/+$/, '');
}

async function runOnPrem(positionals, flags, cloudBaseUrl) {
  const action = String(positionals[1] || 'health').toLowerCase();

  if (action === 'release') {
    const endpoint = '/api/v1/on-premise/release';
    const res = await fetch(`${cloudBaseUrl}${endpoint}`);
    const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
    printOut({ ok: res.ok, status: res.status, endpoint, ...data }, true);
    return res.ok ? 0 : 1;
  }

  const onpremUrl = resolveOnPremUrl(flags);

  if (action === 'health') {
    const endpoint = '/health';
    const res = await fetch(`${onpremUrl}${endpoint}`);
    const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
    printOut({ ok: res.ok, status: res.status, onpremUrl, endpoint, ...data }, true);
    return res.ok ? 0 : 1;
  }

  if (action === 'samples') {
    const endpoint = '/v1/samples';
    const res = await fetch(`${onpremUrl}${endpoint}`);
    const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
    printOut({ ok: res.ok, status: res.status, onpremUrl, endpoint, ...data }, true);
    return res.ok ? 0 : 1;
  }

  if (action === 'validate') {
    if (!flags.file) {
      throw new Error('Missing --file <xml|pdf> for onprem validate');
    }
    const file = readInputFile(flags.file);
    const std = positionals[2] ? String(positionals[2]).toLowerCase() : (flags.standard && flags.standard !== true ? String(flags.standard).toLowerCase() : '');
    const params = new URLSearchParams();
    if (flags.version && flags.version !== true) params.set('version', String(flags.version));
    const basePath = std && std !== 'auto' ? `/v1/validate/${encodeURIComponent(std)}` : '/v1/validate';
    const endpoint = params.toString() ? `${basePath}?${params.toString()}` : basePath;

    const isPdf = file.buffer.subarray(0, 5).toString('latin1') === '%PDF-' || file.fileName.toLowerCase().endsWith('.pdf');
    const body = isPdf ? { pdfBase64: file.base64 } : { xml: file.text };
    if (flags.version && flags.version !== true) body.version = String(flags.version);

    const res = await fetch(`${onpremUrl}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
    printOut({ ok: res.ok, status: res.status, onpremUrl, endpoint: basePath, ...data }, true);
    if (!res.ok) return 1;
    return data.isValid === false ? 2 : 0;
  }

  if (action === 'extract') {
    if (!flags.file) {
      throw new Error('Missing --file <hybrid.pdf> for onprem extract');
    }
    const file = readInputFile(flags.file);
    const endpoint = '/v1/extract';
    const res = await fetch(`${onpremUrl}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pdfBase64: file.base64 }),
    });
    const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
    if (res.ok && flags.out && (data.xml || data.content)) {
      const outPath = path.resolve(process.cwd(), String(flags.out));
      fs.writeFileSync(outPath, String(data.xml || data.content), 'utf8');
      data.writtenTo = outPath;
      stripWrittenPayload(data, parseOptionalBool(flags['include-base64']) === true);
    }
    printOut({ ok: res.ok, status: res.status, onpremUrl, endpoint, ...data }, true);
    return res.ok ? 0 : 1;
  }

  if (action === 'convert') {
    const target = String(positionals[2] || 'universal').toLowerCase();
    const routeMap = {
      universal: '/v1/universal',
      studio: '/v1/universal',
      zugferd: '/v1/zugferd',
      germany: '/v1/zugferd',
      facturx: '/v1/facturx',
      france: '/v1/facturx',
      peppol: '/v1/peppol',
      pint: '/v1/peppol',
      ksef: '/v1/ksef',
    };
    const endpoint = routeMap[target];
    if (!endpoint) {
      throw new Error(`Unknown onprem convert target '${target}'. Expected: universal, zugferd, facturx, peppol, ksef`);
    }
    if (!flags.file) {
      throw new Error('Missing --file <xml> for onprem convert');
    }
    const file = readInputFile(flags.file);
    const body = {
      xml: file.text,
      filename: file.fileName,
    };
    if (flags.lang && flags.lang !== true) body.lang = String(flags.lang);
    if (flags.profile && flags.profile !== true) body.profile = String(flags.profile);
    if (flags.standard && flags.standard !== true) body.standard = String(flags.standard);
    if (flags['template-id'] && flags['template-id'] !== true) body.templateId = String(flags['template-id']);
    if (flags['output-mode'] && flags['output-mode'] !== true) body.outputMode = String(flags['output-mode']);
    if (flags.layout && flags.layout !== true) body.layout = String(flags.layout);
    if (flags['no-qr']) body.includeQr = false;
    if (flags['accent-color'] && flags['accent-color'] !== true) body.accentColor = String(flags['accent-color']);
    const embedXml = resolveEmbedXmlOption(flags);
    if (embedXml !== undefined) body.embedXml = embedXml;
    body.qrCodeUrl = flags['qr-code-url'] || flags['qr-url'];
    const nrKsef = flags['ksef-number'] || flags['nr-ksef'] || flags['ksef-uuid'];
    if (nrKsef && nrKsef !== true) body.ksefNumber = String(nrKsef);

    const res = await fetch(`${onpremUrl}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || contentType.includes('application/json')) {
      const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
      printOut({ ok: res.ok, status: res.status, onpremUrl, endpoint, ...data }, true);
      return res.ok ? 0 : 1;
    }
    const rawBuf = Buffer.from(await res.arrayBuffer());
    const outPath = flags.out
      ? path.resolve(process.cwd(), String(flags.out))
      : path.resolve(process.cwd(), `${file.fileName.replace(/\.xml$/i, '')}.${target}.pdf`);
    fs.writeFileSync(outPath, rawBuf);
    printOut({
      ok: true,
      status: res.status,
      onpremUrl,
      endpoint,
      standard: res.headers.get('x-sorgera-standard') || null,
      embeddedXml: res.headers.get('x-sorgera-embedded-xml') || null,
      renderMs: res.headers.get('x-sorgera-render-ms') ? Number(res.headers.get('x-sorgera-render-ms')) : null,
      bytes: rawBuf.length,
    ...(res.ok && rawBuf.subarray(0, 5).toString() === '%PDF-' ? {
      pdfBytes: rawBuf.length,
      ...(!flags.out || parseOptionalBool(flags['include-base64']) ? { pdf: rawBuf.toString('base64') } : {}),
    } : {}),
      writtenTo: outPath,
    }, true);
    return 0;
  }

  if (action === 'templates') {
    const sub = String(positionals[2] || 'list').toLowerCase();
    if (sub === 'list') {
      const endpoint = '/v1/templates';
      const res = await fetch(`${onpremUrl}${endpoint}`);
      const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
      printOut({ ok: res.ok, status: res.status, onpremUrl, endpoint, ...data }, true);
      return res.ok ? 0 : 1;
    }
    if (sub === 'import') {
      if (!flags.file) {
        throw new Error('Missing --file <template.sgtpl> for onprem templates import');
      }
      const file = readInputFile(flags.file);
      const endpoint = '/v1/templates/import';
      const res = await fetch(`${onpremUrl}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bundle: file.text,
          setDefault: Boolean(flags['set-default']),
        }),
      });
      const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
      printOut({ ok: res.ok, status: res.status, onpremUrl, endpoint, ...data }, true);
      return res.ok ? 0 : 1;
    }
    if (sub === 'default') {
      const id = positionals[3] || (flags['template-id'] && flags['template-id'] !== true ? String(flags['template-id']) : '');
      if (!id) {
        throw new Error('Missing template ID. Usage: sorgera onprem templates default <id>');
      }
      const endpoint = `/v1/templates/${encodeURIComponent(id)}`;
      const res = await fetch(`${onpremUrl}${endpoint}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isDefault: true }),
      });
      const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
      printOut({ ok: res.ok, status: res.status, onpremUrl, endpoint, ...data }, true);
      return res.ok ? 0 : 1;
    }
    if (sub === 'delete' || sub === 'rm') {
      const id = positionals[3] || (flags['template-id'] && flags['template-id'] !== true ? String(flags['template-id']) : '');
      if (!id) {
        throw new Error('Missing template ID. Usage: sorgera onprem templates delete <id>');
      }
      const endpoint = `/v1/templates/${encodeURIComponent(id)}`;
      const res = await fetch(`${onpremUrl}${endpoint}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (res.status === 402) console.error(data.cliTopupCommand || 'npx @sorgera/cli billing topup --sku <skuKey>');
      printOut({ ok: res.ok, status: res.status, onpremUrl, endpoint, ...data }, true);
      return res.ok ? 0 : 1;
    }
    throw new Error(`Unknown onprem templates action '${sub}'. Expected: list, import, default, delete`);
  }

  throw new Error(
    `Unknown onprem subcommand '${action}'. Expected: health, validate, convert, extract, templates, samples, release`
  );
}

async function runBilling(action, arg, flags, baseUrl) {
  const routes = { balance: 'balance', packages: 'packages', topup: 'agent-checkout', claim: 'agent-claim' };
  if (!Object.hasOwn(routes, action)) throw new Error('Expected billing balance, packages, topup or claim');
  if (action === 'topup' && typeof flags.sku !== 'string') throw new Error('--sku required');
  if (action === 'claim' && !arg) throw new Error('claimToken required');
  const auth = action === 'balance' || (action === 'topup' && (flags['api-key'] || process.env.SORGERA_API_KEY));
  const body = action === 'topup' ? { skuKey: flags.sku } : action === 'claim' ? { claimToken: arg } : undefined;
  const res = await fetch(baseUrl + '/api/v1/billing/' + routes[action], {
    method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(auth ? getAuthHeaders(flags['api-key']) : {}) },
    body: JSON.stringify(body),
  });
  printOut(await res.json(), true);
  return res.ok ? 0 : 1;
}

async function main() {
  const { positionals, flags } = parseArgs(process.argv.slice(2));
  const cmd = String(positionals[0] || '').toLowerCase();
  const baseUrl = String(flags['base-url'] || DEFAULT_BASE_URL).replace(/\/+$/, '');

  if (flags.cliVersion || (!cmd && flags.version === true)) {
    printOut({ name: '@sorgera/cli', version: CLI_VERSION }, true);
    return;
  }

  if (flags.help || !cmd || cmd === 'help') {
    printOut(getHelpPayload(), true);
    return;
  }

  try {
    let code = 0;
    if (cmd === 'billing') {
      code = await runBilling(positionals[1], positionals[2], flags, baseUrl);
    } else if (cmd === 'validate') {
      code = await runValidate(positionals[1], flags, baseUrl);
    } else if (cmd === 'convert') {
      code = await runConvert(positionals[1], flags, baseUrl);
    } else if (cmd === 'studio' || cmd === 'templates') {
      code = await runStudio(positionals[1], positionals[2], flags, baseUrl);
    } else if (cmd === 'explorer') {
      code = await runExplorer(positionals[1], positionals[2], flags, baseUrl);
    } else if (cmd === 'check-participant' || cmd === 'smp') {
      code = await runCheckParticipant(positionals[1], flags, baseUrl);
    } else if (cmd === 'rates') {
      code = await runRates(baseUrl);
    } else if (cmd === 'credits') {
      code = await runCredits(flags, baseUrl);
    } else if (cmd === 'changelog') {
      code = await runChangelog(baseUrl);
    } else if (cmd === 'auth') {
      code = await runAuth(positionals[1], flags, baseUrl);
    } else if (cmd === 'onprem' || cmd === 'on-premise') {
      code = await runOnPrem(positionals, flags, baseUrl);
    } else {
      throw new Error(`Unknown command '${cmd}'. Run 'sorgera --help' for supported commands.`);
    }
    process.exitCode = code;
  } catch (err) {
    printOut({ ok: false, error: err.message }, true);
    process.exitCode = 1;
  }
}

main();
