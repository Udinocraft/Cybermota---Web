#!/usr/bin/env node
/**
 * Servidor local que imita a publicação na Vercel, para testar o site:
 * arquivos estáticos, URLs limpas (/politica-de-privacidade), os cabeçalhos
 * do vercel.json, a página 404 e a função /api/orcamento.
 *
 *   node tools/servidor-local.js            # http://localhost:8000
 *   PORTA=3000 node tools/servidor-local.js
 *
 * Sem RESEND_API_KEY, a função responde 503 (envio não configurado). Para
 * testar um envio de verdade: RESEND_API_KEY=... node tools/servidor-local.js
 * Com SIMULAR_ENVIO=1, o envio ao Resend é simulado e o e-mail aparece no terminal.
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const RAIZ = path.resolve(__dirname, '..');
const PORTA = Number(process.env.PORTA || 8000);
const config = JSON.parse(fs.readFileSync(path.join(RAIZ, 'vercel.json'), 'utf8'));

if (process.env.SIMULAR_ENVIO === '1') {
  process.env.RESEND_API_KEY = process.env.RESEND_API_KEY || 'simulado';
  const fetchOriginal = global.fetch;
  global.fetch = async (url, opcoes) => {
    if (String(url).startsWith('https://api.resend.com/')) {
      console.log('\n[envio simulado] ' + JSON.stringify(JSON.parse(opcoes.body), null, 2));
      return new Response(JSON.stringify({ id: 'simulado' }), { status: 200 });
    }
    return fetchOriginal(url, opcoes);
  };
}
const orcamento = require(path.join(RAIZ, 'api', 'orcamento.js'));

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml',
};
const PRIVADOS = [/^\/brand\//, /^\/tools\//, /^\/api\//, /^\/\./, /^\/README\.md$/, /^\/assets\/readme\//];

// as fontes do vercel.json usadas aqui já são expressões regulares válidas
function padraoParaRegex(fonte) {
  return new RegExp('^' + fonte + '$');
}

function aplicarCabecalhos(url, res) {
  // padrão da Vercel para arquivos estáticos; as regras do vercel.json podem trocar
  res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  for (const regra of config.headers || []) {
    if (padraoParaRegex(regra.source).test(url)) {
      for (const h of regra.headers) res.setHeader(h.key, h.value);
    }
  }
}

function servirArquivo(arquivo, status, req, res) {
  const tipo = TIPOS[path.extname(arquivo)] || 'application/octet-stream';
  const stat = fs.statSync(arquivo);
  res.setHeader('Content-Type', tipo);
  const range = req.headers.range;
  if (range && tipo === 'video/mp4') {
    const [ini, fim] = range.replace('bytes=', '').split('-');
    const a = Number(ini);
    const b = fim ? Number(fim) : stat.size - 1;
    res.writeHead(206, { 'Content-Range': `bytes ${a}-${b}/${stat.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': b - a + 1 });
    fs.createReadStream(arquivo, { start: a, end: b }).pipe(res);
    return;
  }
  // compressão de texto, como a Vercel faz em produção
  if (/^(text\/|application\/(json|xml|manifest)|image\/svg)/.test(tipo) && /\bbr\b/.test(req.headers['accept-encoding'] || '')) {
    const corpo = zlib.brotliCompressSync(fs.readFileSync(arquivo));
    res.writeHead(status, { 'Content-Encoding': 'br', 'Content-Length': corpo.length, Vary: 'Accept-Encoding' });
    return res.end(req.method === 'HEAD' ? undefined : corpo);
  }
  res.writeHead(status, { 'Content-Length': stat.size, 'Accept-Ranges': 'bytes' });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(arquivo).pipe(res);
}

const servidor = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://local').pathname);
  aplicarCabecalhos(url, res);

  if (url === '/api/orcamento') return orcamento(req, res);

  for (const r of config.redirects || []) {
    if (r.source === url) { res.writeHead(r.permanent ? 308 : 307, { Location: r.destination }); return res.end(); }
  }
  if (config.cleanUrls && url.endsWith('.html')) {
    const limpo = url === '/index.html' ? '/' : url.slice(0, -5);
    res.writeHead(308, { Location: limpo }); return res.end();
  }

  const bloqueado = PRIVADOS.some((rx) => rx.test(url));
  const candidatos = url.endsWith('/') ? [url + 'index.html'] : [url, url + '.html'];
  for (const c of candidatos) {
    const arquivo = path.join(RAIZ, path.normalize(c));
    if (!bloqueado && arquivo.startsWith(RAIZ) && fs.existsSync(arquivo) && fs.statSync(arquivo).isFile()) {
      return servirArquivo(arquivo, 200, req, res);
    }
  }
  servirArquivo(path.join(RAIZ, '404.html'), 404, req, res);
});

servidor.listen(PORTA, () => console.log(`CyberMota em http://localhost:${PORTA}`));
