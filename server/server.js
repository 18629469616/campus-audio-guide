'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Geo = require('../geo.js');

const ROOT_DIR = path.resolve(__dirname, '..');
const AUDIO_DIR = path.join(ROOT_DIR, 'assets', 'audio');

const PORT = Number(process.env.PORT || 3000);
const SCHOOL_FENCE = {
  lat: Number(process.env.SCHOOL_LAT || 34.21518),
  lng: Number(process.env.SCHOOL_LNG || 109.0139),
  radiusMeters: Number(process.env.SCHOOL_RADIUS_M || 500),
  coordSystem: Geo.normalizeCoordSystem(process.env.SCHOOL_COORD_SYSTEM || 'WGS84')
};
const FALLBACK_PASSCODE = String(process.env.FALLBACK_PASSCODE || '2026');
const AUDIO_TTL_SECONDS = Math.max(30, Number(process.env.AUDIO_TTL_SECONDS || 600));
const SIGNING_SECRET =
  process.env.SIGNING_SECRET || crypto.randomBytes(32).toString('hex');

if (!process.env.SIGNING_SECRET) {
  console.warn('[warn] SIGNING_SECRET not set; using ephemeral random key for this process.');
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg'
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signAudioToken(spotId, expUnixSec) {
  const payload = `${spotId}.${expUnixSec}`;
  const sig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  return `${expUnixSec}.${sig}`;
}

function verifyAudioToken(spotId, token) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const expUnixSec = Number(parts[0]);
  const providedSig = parts[1];
  if (!Number.isInteger(expUnixSec) || expUnixSec <= Math.floor(Date.now() / 1000)) {
    return false;
  }
  const expectedSig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(`${spotId}.${expUnixSec}`)
    .digest('base64url');
  return safeEqual(providedSig, expectedSig);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 64 * 1024) {
        reject(new Error('Body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function isValidSpotId(spotId) {
  return typeof spotId === 'string' && /^[a-z0-9_-]{1,32}$/i.test(spotId);
}

function serveAudioFile(req, res, spotId, token) {
  if (!isValidSpotId(spotId) || !verifyAudioToken(spotId, token)) {
    sendJson(res, 403, { error: 'Invalid or expired audio token.' });
    return;
  }

  const audioPath = path.resolve(AUDIO_DIR, `${spotId}.mp3`);
  if (!audioPath.startsWith(AUDIO_DIR + path.sep) || !fs.existsSync(audioPath)) {
    sendJson(res, 404, { error: 'Audio not found.' });
    return;
  }

  const stat = fs.statSync(audioPath);
  const fileSize = stat.size;
  const range = req.headers.range;

  const baseHeaders = {
    'Content-Type': 'audio/mpeg',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store'
  };

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) {
      res.writeHead(416, { ...baseHeaders, 'Content-Range': `bytes */${fileSize}` });
      res.end();
      return;
    }

    let start = match[1] === '' ? 0 : Number(match[1]);
    let end = match[2] === '' ? fileSize - 1 : Number(match[2]);

    if (match[1] === '' && match[2] !== '') {
      const suffixLength = Number(match[2]);
      start = Math.max(0, fileSize - suffixLength);
      end = fileSize - 1;
    }

    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start > end || start >= fileSize) {
      res.writeHead(416, { ...baseHeaders, 'Content-Range': `bytes */${fileSize}` });
      res.end();
      return;
    }

    end = Math.min(end, fileSize - 1);
    const chunkSize = end - start + 1;

    res.writeHead(206, {
      ...baseHeaders,
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Content-Length': chunkSize
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(audioPath, { start, end }).pipe(res);
    return;
  }

  res.writeHead(200, {
    ...baseHeaders,
    'Content-Length': fileSize
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(audioPath).pipe(res);
}

function serveStaticFile(req, res, pathname) {
  // Block direct unauthenticated access to audio files and server internals
  if (
    pathname.startsWith('/assets/audio/') ||
    pathname === '/assets/audio' ||
    pathname.startsWith('/server/') ||
    pathname === '/server' ||
    pathname.startsWith('/.')
  ) {
    sendJson(res, 403, { error: 'Direct access forbidden.' });
    return;
  }

  const relativePath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const resolved = path.resolve(ROOT_DIR, relativePath);

  if (!resolved.startsWith(ROOT_DIR + path.sep) && resolved !== ROOT_DIR) {
    sendJson(res, 403, { error: 'Forbidden path.' });
    return;
  }

  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    sendJson(res, 404, { error: 'Not found.' });
    return;
  }

  const ext = path.extname(resolved).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  if (path.basename(resolved) === 'index.html') {
    let html = fs.readFileSync(resolved, 'utf8');
    const inject = '<script>window.CAMPUS_SERVER_MODE = true;</script>\n</head>';
    html = html.replace('</head>', inject);
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
      'Content-Length': Buffer.byteLength(html)
    });
    res.end(html);
    return;
  }

  const stat = fs.statSync(resolved);
  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': stat.size
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(resolved).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(reqUrl.pathname);

  if (req.method === 'GET' && pathname === '/api/health') {
    sendJson(res, 200, { ok: true, mode: 'server', fence: SCHOOL_FENCE });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/verify-location') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, 400, { error: 'Invalid JSON body.' });
      return;
    }

    const spotId = isValidSpotId(body.spotId) ? body.spotId : 'gym';
    const audioId = isValidSpotId(body.audioId) ? body.audioId : spotId;

    // Option 1: fallback passcode verification
    if (typeof body.passcode === 'string' && body.passcode.trim() !== '') {
      if (!safeEqual(body.passcode.trim(), FALLBACK_PASSCODE)) {
        sendJson(res, 403, { allowed: false, reason: 'INVALID_PASSCODE' });
        return;
      }
      const exp = Math.floor(Date.now() / 1000) + AUDIO_TTL_SECONDS;
      const audioExists = fs.existsSync(path.join(AUDIO_DIR, `${audioId}.mp3`));
      sendJson(res, 200, {
        allowed: true,
        viaPasscode: true,
        audioUrl: audioExists ? `/api/audio/${audioId}?token=${encodeURIComponent(signAudioToken(audioId, exp))}` : null,
        expiresAt: exp
      });
      return;
    }

    // Option 2: GPS geofence verification
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      sendJson(res, 400, { allowed: false, error: 'Missing or invalid lat/lng.' });
      return;
    }

    const evaluation = Geo.evaluateGeofence(lat, lng, SCHOOL_FENCE);
    if (!evaluation.allowed) {
      sendJson(res, 403, {
        allowed: false,
        reason: 'OUT_OF_GEOFENCE',
        distanceMeters: evaluation.distanceMeters,
        radiusMeters: evaluation.radiusMeters
      });
      return;
    }

    const exp = Math.floor(Date.now() / 1000) + AUDIO_TTL_SECONDS;
    const audioExists = fs.existsSync(path.join(AUDIO_DIR, `${audioId}.mp3`));
    sendJson(res, 200, {
      allowed: true,
      distanceMeters: evaluation.distanceMeters,
      radiusMeters: evaluation.radiusMeters,
      audioUrl: audioExists ? `/api/audio/${audioId}?token=${encodeURIComponent(signAudioToken(audioId, exp))}` : null,
      expiresAt: exp
    });
    return;
  }

  if ((req.method === 'GET' || req.method === 'HEAD') && pathname.startsWith('/api/audio/')) {
    const spotId = pathname.slice('/api/audio/'.length);
    const token = reqUrl.searchParams.get('token');
    serveAudioFile(req, res, spotId, token);
    return;
  }

  if (req.method === 'GET' || req.method === 'HEAD') {
    serveStaticFile(req, res, pathname);
    return;
  }

  sendJson(res, 405, { error: 'Method not allowed.' });
});

server.listen(PORT, () => {
  console.log(`Campus Audio Guide server listening on http://127.0.0.1:${PORT}`);
  console.log(`Fence: lat=${SCHOOL_FENCE.lat}, lng=${SCHOOL_FENCE.lng}, r=${SCHOOL_FENCE.radiusMeters}m (${SCHOOL_FENCE.coordSystem})`);
});
