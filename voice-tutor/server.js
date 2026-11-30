'use strict';

/*
 * Tiny static server for the Tamil Voice Tutor.
 * No npm dependencies. With no API key it only serves the app, and the
 * page grades answers in the browser. If OPENAI_API_KEY or LLM_API_KEY is
 * set, POST /api/grade asks that model for a second opinion.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const HIDDEN = new Set(['server.js', 'package.json', 'package-lock.json', 'Dockerfile', '.dockerignore']);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.ico': 'image/x-icon'
};

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  let text = '';
  try { text = fs.readFileSync(file, 'utf8'); }
  catch (err) { return; }
  text.split('\n').forEach(function (line) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const eq = trimmed.indexOf('=');
    if (eq < 1) return;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  });
}

loadEnvFile(path.join(ROOT, '.env'));
loadEnvFile(path.join(ROOT, '..', '.env'));

function keyIsReal(value) {
  const key = String(value || '').trim();
  if (key.length < 12) return false;
  if (/your[-_ ]?key|placeholder|changeme|sk-\.\.\.|xxx+/i.test(key)) return false;
  return true;
}

function llmConfig() {
  const key = process.env.OPENAI_API_KEY || process.env.LLM_API_KEY || '';
  return {
    enabled: keyIsReal(key),
    key: key.trim(),
    base: (process.env.LLM_API_BASE || 'https://api.openai.com/v1').replace(/\/$/, ''),
    model: process.env.LLM_MODEL || 'gpt-4o-mini'
  };
}

function send(res, status, body, type) {
  const payload = Buffer.isBuffer(body)
    ? body
    : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
  const headers = {
    'Content-Type': type || 'application/json; charset=utf-8',
    'Content-Length': payload.length,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff'
  };
  res.writeHead(status, headers);
  if (res.method === 'HEAD') res.end();
  else res.end(payload);
}

function resolveStatic(urlPath) {
  let pathname = String(urlPath || '/').split('?')[0].split('#')[0];
  try { pathname = decodeURIComponent(pathname); }
  catch (err) { return null; }
  if (pathname.indexOf('\0') !== -1) return null;
  if (pathname === '/' || pathname === '') pathname = '/index.html';
  const rel = pathname.replace(/^\/+/, '');
  if (!rel) return null;
  const full = path.resolve(ROOT, rel);
  const rootWithSep = ROOT.endsWith(path.sep) ? ROOT : ROOT + path.sep;
  if (full !== ROOT && !full.startsWith(rootWithSep)) return null;
  const base = path.basename(full);
  if (base.startsWith('.') || HIDDEN.has(base)) return null;
  return full;
}

function readBody(req, limit) {
  return new Promise(function (resolve, reject) {
    const chunks = [];
    let size = 0;
    req.on('data', function (chunk) {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('too-big'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', function () {
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', reject);
  });
}

function parseModelJson(text) {
  if (!text) return null;
  let raw = String(text).trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(raw.slice(start, end + 1)); }
  catch (err) { return null; }
}

function clampStars(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return Math.max(0, Math.min(3, Math.round(number)));
}

async function gradeWithModel(payload) {
  const cfg = llmConfig();
  if (!cfg.enabled) return { ai: false, usedAi: false };
  const points = Array.isArray(payload.keyPoints) ? payload.keyPoints.slice(0, 8) : [];
  const allowed = points.map(function (point) { return String(point.id || ''); }).filter(Boolean);
  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, 8000);
  try {
    const response = await fetch(cfg.base + '/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Authorization': 'Bearer ' + cfg.key,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: cfg.model,
        temperature: 0,
        messages: [
          {
            role: 'system',
            content: 'You grade one short oral answer from a Tamil Nadu school student. Accept Tamil, English, mixed speech, and small mishearings. Reply with JSON only: {"stars":0,"matchedIds":[],"feedbackTa":"","feedbackEn":""}. stars is an integer 0 to 3. matchedIds must be chosen from the ids you were given. 3 means every key point is present. 2 means the answer is right but fuzzy or slightly incomplete. 1 means part of it is right. 0 means it missed the point.'
          },
          {
            role: 'user',
            content: JSON.stringify({
              prompt: payload.prompt || {},
              answer: payload.answer || {},
              keyPoints: points.map(function (point) {
                return {
                  id: point.id,
                  label: point.label || {},
                  accept: Array.isArray(point.accept) ? point.accept.slice(0, 16) : []
                };
              }),
              transcript: String(payload.transcript || '').slice(0, 500)
            })
          }
        ]
      })
    });
    if (!response.ok) return { ai: true, usedAi: false };
    const data = await response.json();
    const content = data && data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content
      : '';
    const parsed = parseModelJson(content);
    const stars = parsed ? clampStars(parsed.stars) : null;
    if (stars === null) return { ai: true, usedAi: false };
    const matched = [];
    const allow = new Set(allowed);
    (parsed.matchedIds || []).forEach(function (id) {
      const key = String(id || '');
      if (allow.has(key) && matched.indexOf(key) === -1) matched.push(key);
    });
    return {
      ai: true,
      usedAi: true,
      stars: stars,
      matchedIds: matched,
      feedbackTa: String(parsed.feedbackTa || '').slice(0, 180),
      feedbackEn: String(parsed.feedbackEn || '').slice(0, 180)
    };
  } catch (err) {
    return { ai: true, usedAi: false };
  } finally {
    clearTimeout(timer);
  }
}

function createServer() {
  return http.createServer(async function (req, res) {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (req.method === 'GET' && url.pathname === '/api/status') {
      send(res, 200, { ai: llmConfig().enabled });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/grade') {
      let raw = '';
      try { raw = await readBody(req, 20000); }
      catch (err) {
        send(res, err.message === 'too-big' ? 413 : 400, { error: 'bad-body', usedAi: false });
        return;
      }
      let payload = {};
      try { payload = JSON.parse(raw || '{}'); }
      catch (err) {
        send(res, 400, { error: 'bad-json', usedAi: false });
        return;
      }
      const result = await gradeWithModel(payload);
      send(res, 200, result);
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      send(res, 405, { error: 'method' });
      return;
    }
    const filePath = resolveStatic(url.pathname);
    if (!filePath) {
      send(res, 404, 'Not found', 'text/plain; charset=utf-8');
      return;
    }
    fs.stat(filePath, function (err, stat) {
      if (err || !stat.isFile()) {
        send(res, 404, 'Not found', 'text/plain; charset=utf-8');
        return;
      }
      const type = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
      res.writeHead(200, {
        'Content-Type': type,
        'Content-Length': stat.size,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff'
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(filePath).pipe(res);
    });
  });
}

if (require.main === module) {
  const server = createServer();
  server.listen(PORT, '0.0.0.0', function () {
    const ai = llmConfig().enabled ? 'on' : 'off';
    console.log('Tamil Voice Tutor listening on ' + PORT + ' (AI grading ' + ai + ')');
  });
}

module.exports = { createServer, keyIsReal, llmConfig };
