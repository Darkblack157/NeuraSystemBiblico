const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const VERSE_DB = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'verses.json'), 'utf-8'));

const cache = new Map();
const history = [];

const BOOK_ALIASES = {
  'gênesis': 'Genesis',
  genesis: 'Genesis',
  gen: 'Genesis',
  'salmos': 'Psalms',
  salmo: 'Psalms',
  psalms: 'Psalms',
  psalm: 'Psalms',
  sl: 'Psalms',
  'daniel': 'Daniel',
  dn: 'Daniel',
  'mateus': 'Matthew',
  mt: 'Matthew',
  matthew: 'Matthew',
  'joão': 'John',
  joao: 'John',
  john: 'John',
  jo: 'John'
};

function json(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

function normalizeReference(rawReference) {
  const cleaned = rawReference.trim().replace(/\s+/g, ' ');
  const match = cleaned.match(/^(.+?)\s+(\d+):(\d+)$/u);
  if (!match) return null;

  const [, rawBook, chapter, verse] = match;
  const canonicalBook = BOOK_ALIASES[rawBook.toLowerCase()] || rawBook;
  return `${canonicalBook} ${Number(chapter)}:${Number(verse)}`;
}

function literalTranslation(analysis) {
  return analysis
    .map((item) => (item.properName ? item.transliteration : item.literal))
    .join(' ')
    .replace(/\s+([,.;:!?])/g, '$1');
}

function buildVersePayload(reference, cachedEntry) {
  return {
    reference,
    detectedLanguage: cachedEntry.language,
    source: cachedEntry.source,
    originalText: cachedEntry.originalText,
    literalTranslation: literalTranslation(cachedEntry.analysis),
    linguisticAnalysis: cachedEntry.analysis
  };
}

function addHistory(reference) {
  const now = new Date().toISOString();
  const existingIndex = history.findIndex((item) => item.reference === reference);
  if (existingIndex >= 0) {
    history.splice(existingIndex, 1);
  }
  history.unshift({ reference, searchedAt: now });
  if (history.length > 25) history.pop();
}

function serveStatic(req, res) {
  const safePath = req.url === '/' ? '/index.html' : req.url;
  const filePath = path.join(PUBLIC_DIR, safePath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Acesso negado');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Não encontrado');
      return;
    }

    const ext = path.extname(filePath);
    const contentTypes = {
      '.html': 'text/html; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.json': 'application/json; charset=utf-8'
    };

    res.writeHead(200, { 'Content-Type': contentTypes[ext] || 'text/plain; charset=utf-8' });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const requestUrl = new URL(req.url, `http://${req.headers.host}`);

  if (requestUrl.pathname === '/api/verse' && req.method === 'GET') {
    const rawRef = requestUrl.searchParams.get('reference') || '';
    const normalized = normalizeReference(rawRef);

    if (!normalized) {
      return json(res, 400, {
        error: 'Referência inválida. Use o formato: Livro 1:1 (ex.: Gênesis 1:1).'
      });
    }

    if (cache.has(normalized)) {
      addHistory(normalized);
      return json(res, 200, { ...cache.get(normalized), cache: 'HIT' });
    }

    const verseData = VERSE_DB[normalized];
    if (!verseData) {
      return json(res, 404, {
        error:
          'Referência não disponível na base local desta versão. Tente: Gênesis 1:1, Salmos 23:1, Daniel 2:4, Mateus 5:3 ou João 1:1.'
      });
    }

    const payload = buildVersePayload(normalized, verseData);
    cache.set(normalized, payload);
    addHistory(normalized);
    return json(res, 200, { ...payload, cache: 'MISS' });
  }

  if (requestUrl.pathname === '/api/history' && req.method === 'GET') {
    return json(res, 200, { items: history });
  }

  if (requestUrl.pathname === '/api/share' && req.method === 'GET') {
    const ref = requestUrl.searchParams.get('reference');
    if (!ref) return json(res, 400, { error: 'Referência ausente para compartilhamento.' });
    const shareUrl = `${requestUrl.origin}/?ref=${encodeURIComponent(ref)}`;
    return json(res, 200, { shareUrl });
  }

  serveStatic(req, res);
});

server.listen(PORT, () => {
  console.log(`Servidor iniciado em http://localhost:${PORT}`);
});
