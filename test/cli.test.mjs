import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const PKG_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI_PATH = path.join(PKG_DIR, 'bin', 'sorgera.mjs');

function runCli(args, env = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [CLI_PATH, ...args], {
      env: { ...process.env, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8');
    });
    child.on('error', reject);
    child.on('close', (code) => {
      let json = null;
      try {
        json = JSON.parse(stdout);
      } catch {
        json = null;
      }
      resolve({ code, stdout, stderr, json });
    });
  });
}

function startMockServer() {
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const rawBody = Buffer.concat(chunks).toString('utf8');
    const url = new URL(req.url, 'http://127.0.0.1');
    const body = rawBody ? JSON.parse(rawBody) : null;

    if (req.method === 'POST' && url.pathname === '/api/peppol/xml-validator-base64') {
      if (req.headers.authorization !== 'Bearer tok_ok') {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Unauthorized' }));
      }
      const xml = Buffer.from(body?.xmlBase64 || '', 'base64').toString('utf8');
      const isValid = !xml.includes('INVALID');
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'X-Credits-Charged': isValid ? '1' : '0',
        'X-Credits-Remaining': '1199',
      });
      return res.end(JSON.stringify({ isValid, errors: isValid ? [] : [{ id: 'BR-01' }] }));
    }

    if (req.method === 'POST' && url.pathname === '/api/spain/validate-base64') {
      if (req.headers.authorization !== 'Bearer tok_ok') {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Unauthorized' }));
      }
      const xml = Buffer.from(body?.xmlBase64 || '', 'base64').toString('utf8');
      const isValid = !xml.includes('INVALID');
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'X-Credits-Charged': isValid ? '1' : '0',
        'X-Credits-Remaining': '1199',
      });
      return res.end(JSON.stringify({ isValid, format: 'FACTURAE_322', errors: isValid ? [] : [{ id: 'ES-01' }] }));
    }

    if (req.method === 'POST' && url.pathname === '/api/universal/xml-to-pdf-base64') {
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'X-Credits-Charged': '3',
        'X-Credits-Remaining': '1196',
      });
      return res.end(
        JSON.stringify({
          pdf: Buffer.from('%PDF-1.7-STUDIO').toString('base64'),
          templateId: body?.templateId || null,
          standard: body?.standard || null,
          profile: body?.profile || null,
          ksefNumber: body?.ksefNumber || null,
          qrCodeUrl: body?.qrCodeUrl || null,
          verifactuQrUrl: body?.verifactuQrUrl || null,
          verifactuMode: body?.verifactuMode ?? null,
          lang: body?.lang || 'en',
        })
      );
    }

    if (req.method === 'GET' && url.pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ status: 'ok', version: '1.1.2' }));
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ error: 'Not found' }));
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        url: `http://127.0.0.1:${port}`,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

test('CLI binary and package.json report version 1.1.4 and clean help schema', async () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(PKG_DIR, 'package.json'), 'utf8'));
  assert.equal(pkg.version, '1.1.4');

  const ver = await runCli(['-v']);
  assert.equal(ver.code, 0);
  assert.equal(ver.json?.version, '1.1.4');

  const help = await runCli(['--help', '--json']);
  assert.equal(help.code, 0);
  assert.equal(help.json?.version, '1.1.4');
  assert.ok(help.json?.commands['validate spain']);
  assert.ok(help.json?.commands['convert universal']);
  assert.ok(help.json?.commands['convert spain']);
  assert.ok(help.json?.commands['onprem convert <target>']);
  assert.ok(help.json?.options.some((opt) => opt.includes('ar-en')));
  assert.ok(help.json?.options.some((opt) => opt.includes('--verifactu-qr-url')));
  assert.ok(help.json?.options.some((opt) => opt.includes('--verifactu-mode')));
});

test('CLI validate, convert universal (--include-base64), and onprem exit codes work deterministically', async (t) => {
  const mock = await startMockServer();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sorgera-cli-pkg-test-'));
  t.after(async () => {
    await mock.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  const validXml = path.join(tmpDir, 'valid.xml');
  const invalidXml = path.join(tmpDir, 'invalid.xml');
  fs.writeFileSync(validXml, '<Invoice/>', 'utf8');
  fs.writeFileSync(invalidXml, '<Invoice>INVALID</Invoice>', 'utf8');

  const okRes = await runCli(['validate', 'peppol', '--file', validXml, '--base-url', mock.url, '--api-key', 'tok_ok']);
  assert.equal(okRes.code, 0);
  assert.equal(okRes.json?.creditsCharged, 1);

  const failRes = await runCli(['validate', 'peppol', '--file', invalidXml, '--base-url', mock.url, '--api-key', 'tok_ok']);
  assert.equal(failRes.code, 2);
  assert.equal(failRes.json?.isValid, false);

  const unauthRes = await runCli(['validate', 'peppol', '--file', validXml, '--base-url', mock.url, '--api-key', 'bad']);
  assert.equal(unauthRes.code, 1);

  const outPdf = path.join(tmpDir, 'out.pdf');
  const convStripped = await runCli([
    'convert', 'universal',
    '--file', validXml,
    '--template-id', 'tpl_1',
    '--lang', 'ar-en',
    '--out', outPdf,
    '--base-url', mock.url,
    '--api-key', 'tok_ok',
  ]);
  assert.equal(convStripped.code, 0);
  assert.equal(convStripped.json?.pdf, undefined);
  assert.ok(convStripped.json?.pdfBytes > 0);
  assert.equal(fs.readFileSync(outPdf, 'utf8'), '%PDF-1.7-STUDIO');

  const convKeepB64 = await runCli([
    'convert', 'universal',
    '--file', validXml,
    '--include-base64',
    '--out', outPdf,
    '--base-url', mock.url,
    '--api-key', 'tok_ok',
  ]);
  assert.equal(convKeepB64.code, 0);
  assert.equal(typeof convKeepB64.json?.pdf, 'string');

  const onpremHealth = await runCli(['onprem', 'health', '--onprem-url', mock.url]);
  assert.equal(onpremHealth.code, 0);
  assert.equal(onpremHealth.json?.version, '1.1.2');

  const spainValid = await runCli(['validate', 'spain', '--file', validXml, '--base-url', mock.url, '--api-key', 'tok_ok']);
  assert.equal(spainValid.code, 0);
  assert.equal(spainValid.json?.endpoint, '/api/spain/validate-base64');
  assert.equal(spainValid.json?.format, 'FACTURAE_322');

  const spainInvalid = await runCli(['validate', 'spain', '--file', invalidXml, '--base-url', mock.url, '--api-key', 'tok_ok']);
  assert.equal(spainInvalid.code, 2);
  assert.equal(spainInvalid.json?.isValid, false);

  const qrUrl = 'https://www2.agenciatributaria.gob.es/wlpl/TIKE-CONT/ValidarQR?nif=B12345678&numserie=F2027-01&fecha=01-01-2027&importe=121.00';
  const spainPdf = await runCli([
    'convert', 'universal',
    '--file', validXml,
    '--standard', 'spain',
    '--verifactu-qr-url', qrUrl,
    '--verifactu-mode', 'verifactu',
    '--lang', 'es',
    '--out', outPdf,
    '--base-url', mock.url,
    '--api-key', 'tok_ok',
  ]);
  assert.equal(spainPdf.code, 0);
  assert.equal(spainPdf.json?.standard, 'spain');
  assert.equal(spainPdf.json?.verifactuQrUrl, qrUrl);
  assert.equal(spainPdf.json?.verifactuMode, 'verifactu');

  const facturaePdf = await runCli([
    'convert', 'universal',
    '--file', validXml,
    '--standard', 'facturae',
    '--verifactu-mode', 'no-verifactu',
    '--out', outPdf,
    '--base-url', mock.url,
    '--api-key', 'tok_ok',
  ]);
  assert.equal(facturaePdf.code, 0);
  assert.equal(facturaePdf.json?.standard, 'facturae');
  assert.equal(facturaePdf.json?.verifactuMode, 'no-verifactu');

  for (const [cmd, expectedStandard, expectedLang] of [
    ['peppol', 'PEPPOL', 'en'],
    ['zugferd', 'GERMANY', 'de'],
    ['germany', 'GERMANY', 'de'],
    ['france', 'FRANCE', 'fr'],
    ['facturx', 'FRANCE', 'fr'],
    ['ksef', 'KSEF', 'pl'],
  ]) {
    const res = await runCli([
      'convert', cmd,
      '--file', validXml,
      ...(cmd === 'zugferd' ? ['--profile', 'EN16931'] : []),
      ...(cmd === 'ksef' ? ['--ksef-uuid', '123-20261211-ABC-01'] : []),
      '--out', outPdf,
      '--base-url', mock.url,
      '--api-key', 'tok_ok',
    ]);
    assert.equal(res.code, 0, `convert ${cmd} must exit 0`);
    assert.equal(res.json?.endpoint, '/api/universal/xml-to-pdf-base64');
    assert.equal(res.json?.standard, expectedStandard);
    assert.equal(res.json?.lang, expectedLang);
    if (cmd === 'zugferd') assert.equal(res.json?.profile, 'EN16931');
    if (cmd === 'ksef') assert.equal(res.json?.ksefNumber, '123-20261211-ABC-01');
  }
});

test('README.md and SKILL.md align with v3.1.2, CLI v1.1.4, Windows v1.2.3, Docker v1.2.3, MCP v1.3.0 (16 tools), 4-tier pricing, and zero em-dashes', () => {
  for (const fileName of ['README.md', 'SKILL.md', 'package.json']) {
    const text = fs.readFileSync(path.join(PKG_DIR, fileName), 'utf8');
    assert.equal(text.includes('\u2014'), false, `${fileName} must contain zero em-dashes (U+2014)`);
    assert.equal(/72[\s-]*hour/i.test(text), false, `${fileName} must not frame 72-hour window as mandatory internet check`);
  }

  for (const docName of ['README.md', 'SKILL.md']) {
    const doc = fs.readFileSync(path.join(PKG_DIR, docName), 'utf8');
    assert.match(doc, /3\.1\.2/, `${docName} must reference REST API v3.1.2`);
    assert.match(doc, /1\.1\.4/, `${docName} must reference CLI v1.1.4`);
    assert.match(doc, /Windows .?v1\.2\.3.*Docker .?v1\.2\.3/);
    assert.match(doc, /1\.3\.0/, `${docName} must reference Remote MCP v1.3.0`);
    assert.match(doc, /16 annotated tools|16 tools/i, `${docName} must reference 16 MCP tools`);
    assert.match(doc, /render_invoice_pdf/, `${docName} must reference render_invoice_pdf`);
    assert.match(doc, /\/white-label/, `${docName} must link to /white-label`);
    assert.match(doc, /\/partners/, `${docName} must link to /partners`);
    for (const priceToken of ['€0', '€19', '€29', '€99', '€249']) {
      assert.ok(doc.includes(priceToken), `${docName} must include canonical tier price ${priceToken}`);
    }
  }
});
