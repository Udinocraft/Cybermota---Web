#!/usr/bin/env node
/**
 * Testes da função api/orcamento.js (sem dependências, usa node:test).
 *   node --test tools/test-orcamento.js
 */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const path = require('node:path');

const orcamento = require(path.join(__dirname, '..', 'api', 'orcamento.js'));
const { envios, SERVICOS } = orcamento._interno;
const fs = require('node:fs');

const VALIDO = {
  nome: 'Maria Teste',
  empresa: 'Loja da Maria',
  email: 'maria@exemplo.com.br',
  servico: 'Landing page',
  descricao: 'Preciso de uma landing page para o lançamento de um curso.',
  site: '',
  tempo: 8000,
};

let ipSeq = 0;
function chamar({ metodo = 'POST', corpo = VALIDO, tipo = 'application/json', origem = 'https://cybermota-site.vercel.app', ip } = {}) {
  const bruto = typeof corpo === 'string' ? corpo : JSON.stringify(corpo);
  const req = Readable.from([Buffer.from(bruto)]);
  req.method = metodo;
  req.headers = { 'content-type': tipo, host: 'cybermota-site.vercel.app', 'x-forwarded-for': ip || `10.0.0.${++ipSeq}` };
  if (origem) req.headers.origin = origem;
  return new Promise((resolve) => {
    const res = {
      statusCode: 0, headers: {},
      setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
      end(b) {
        let corpo;
        try { corpo = JSON.parse(b); } catch (e) { corpo = String(b); }
        resolve({ status: this.statusCode, headers: this.headers, corpo });
      },
    };
    orcamento(req, res);
  });
}

function comFetchFalso(status, fn) {
  const original = global.fetch;
  const chamadas = [];
  global.fetch = async (url, op) => { chamadas.push({ url, op }); return new Response('{}', { status }); };
  return Promise.resolve(fn(chamadas)).finally(() => { global.fetch = original; });
}

test.beforeEach(() => { envios.clear(); process.env.RESEND_API_KEY = 'teste'; });
test.after(() => { delete process.env.RESEND_API_KEY; });

test('recusa métodos diferentes de POST', async () => {
  const r = await chamar({ metodo: 'GET' });
  assert.equal(r.status, 405);
  assert.equal(r.headers.allow, 'POST');
});

test('exige JSON', async () => {
  assert.equal((await chamar({ tipo: 'text/plain' })).status, 415);
});

test('recusa outra origem', async () => {
  assert.equal((await chamar({ origem: 'https://site-malicioso.example' })).status, 403);
});

test('recusa JSON inválido e corpo grande', async () => {
  assert.equal((await chamar({ corpo: '{nao json' })).status, 400);
  assert.equal((await chamar({ corpo: { ...VALIDO, descricao: 'x'.repeat(20000) } })).status, 413);
});

test('campo-armadilha e envio rápido demais fingem sucesso sem enviar', async () => {
  await comFetchFalso(200, async (chamadas) => {
    assert.deepEqual((await chamar({ corpo: { ...VALIDO, site: 'http://spam' } })).corpo, { ok: true });
    assert.deepEqual((await chamar({ corpo: { ...VALIDO, tempo: 500 } })).corpo, { ok: true });
    assert.equal(chamadas.length, 0);
  });
});

test('valida os campos e devolve mensagens por campo', async () => {
  const r = await chamar({ corpo: { ...VALIDO, nome: 'A', email: 'abc', servico: 'Hackear', descricao: 'curta' } });
  assert.equal(r.status, 400);
  assert.deepEqual(Object.keys(r.corpo.campos).sort(), ['descricao', 'email', 'nome', 'servico']);
});

test('limita links na descrição', async () => {
  const r = await chamar({ corpo: { ...VALIDO, descricao: 'veja http://a.com http://b.com http://c.com http://d.com agora' } });
  assert.equal(r.status, 400);
  assert.ok(r.corpo.campos.descricao);
});

test('aceita só e-mail como contato (telefone é recusado)', async () => {
  await comFetchFalso(200, async (chamadas) => {
    const r = await chamar({ corpo: { ...VALIDO, email: '(11) 91234-5678' } });
    assert.equal(r.status, 400);
    assert.ok(r.corpo.campos.email);
    assert.equal(chamadas.length, 0);
  });
});

test('envia e-mail em texto puro com reply_to e sem caracteres de controle', async () => {
  await comFetchFalso(200, async (chamadas) => {
    const r = await chamar({ corpo: { ...VALIDO, nome: 'Maria\u0000 <b>Teste</b>\u202E' } });
    assert.equal(r.status, 200);
    assert.equal(chamadas.length, 1);
    assert.equal(chamadas[0].url, 'https://api.resend.com/emails');
    assert.equal(chamadas[0].op.headers.Authorization, 'Bearer teste');
    const enviado = JSON.parse(chamadas[0].op.body);
    assert.equal(enviado.reply_to, VALIDO.email);
    assert.ok(enviado.text.includes('E-mail: maria@exemplo.com.br'));
    assert.equal(enviado.html, undefined);
    assert.ok(enviado.text.includes('Nome: Maria <b>Teste</b>'));
    assert.ok(!/[\u0000\u202E]/.test(enviado.text));
  });
});

test('sem RESEND_API_KEY responde 503', async () => {
  delete process.env.RESEND_API_KEY;
  assert.equal((await chamar()).status, 503);
});

test('falha no Resend vira 502 sem vazar detalhes', async () => {
  await comFetchFalso(500, async () => {
    const r = await chamar();
    assert.equal(r.status, 502);
    assert.deepEqual(r.corpo, { ok: false, erro: 'envio' });
  });
});

test('limita a 5 envios por IP em 10 minutos', async () => {
  await comFetchFalso(200, async () => {
    for (let i = 0; i < 5; i++) assert.equal((await chamar({ ip: '9.9.9.9' })).status, 200);
    const r = await chamar({ ip: '9.9.9.9' });
    assert.equal(r.status, 429);
    assert.ok(r.headers['retry-after']);
  });
});

test('o formulário usa opções clicáveis (sem lista suspensa) iguais às aceitas pelo servidor', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const form = html.slice(html.indexOf('<form'), html.indexOf('</form>')).replace(/<!--[\s\S]*?-->/g, '');
  // a lista suspensa nativa trava em alguns sistemas (Firefox no Linux com escala de fonte)
  assert.ok(!/<select\b/i.test(form), 'o formulário não deve ter <select>');
  const valores = [...form.matchAll(/<input[^>]*name="servico"[^>]*value="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(valores, [...SERVICOS]);
});

test('CSS, JS e código são sempre conferidos com o servidor e as páginas pedem a mesma versão', () => {
  // Cache longo sem versão no endereço deixou navegadores com o site.js antigo
  // junto com o HTML novo: o JavaScript quebrava e o formulário era enviado "cru".
  const raiz = path.join(__dirname, '..');
  const config = JSON.parse(fs.readFileSync(path.join(raiz, 'vercel.json'), 'utf8'));
  const cacheDe = (url) => {
    let valor = null;
    for (const regra of config.headers) {
      if (!new RegExp('^' + regra.source + '$').test(url)) continue;
      const h = regra.headers.find((x) => x.key.toLowerCase() === 'cache-control');
      if (h) valor = h.value; // a última regra que combina vence, como na Vercel
    }
    return valor;
  };
  for (const url of ['/assets/js/site.js', '/assets/css/site.css', '/assets/code/cracklab.json']) {
    const valor = cacheDe(url) || 'public, max-age=0, must-revalidate'; // padrão da Vercel
    assert.match(valor, /max-age=0\b/, `${url} não pode ficar em cache sem conferir: ${valor}`);
    assert.match(valor, /must-revalidate/, `${url} precisa de must-revalidate: ${valor}`);
  }
  const versoes = new Set();
  for (const pagina of ['index.html', 'politica-de-privacidade.html', '404.html', 'api/orcamento.js']) {
    const html = fs.readFileSync(path.join(raiz, pagina), 'utf8');
    for (const m of html.matchAll(/(?:href|src)="\/assets\/(?:css\/site\.css|js\/site\.js)(\?v=[\w.-]+)?"/g)) {
      assert.ok(m[1], `${pagina} pede ${m[0]} sem versão`);
      versoes.add(m[1]);
    }
  }
  assert.equal(versoes.size, 1, 'todas as páginas devem pedir a mesma versão: ' + [...versoes].join(', '));
});

test('envio sem JavaScript recebe uma página do site com o pedido pronto para mandar por e-mail', async () => {
  const campos = {
    nome: 'Maria "><script>alert(1)</script>',
    empresa: 'Loja da Maria',
    email: 'maria@exemplo.com.br',
    servico: 'Sistema web',
    descricao: 'Preciso de um sistema web para controlar o estoque & as vendas.',
    site: '',
  };
  await comFetchFalso(200, async (chamadas) => {
    // como o navegador envia o formulário quando o JavaScript não roda
    const r = await chamar({ corpo: new URLSearchParams(campos).toString(), tipo: 'application/x-www-form-urlencoded' });
    assert.equal(r.status, 415);
    assert.match(r.headers['content-type'], /^text\/html/);
    assert.ok(r.corpo.includes('<!DOCTYPE html>'));
    assert.ok(r.corpo.includes('href="/#contato"'), 'leva de volta ao formulário');
    const mailto = (r.corpo.match(/href="(mailto:[^"]+)"/) || [])[1];
    assert.ok(mailto, 'tem o link de e-mail');
    const url = mailto.replace(/&amp;/g, '&');
    assert.ok(url.startsWith('mailto:cybermota14@gmail.com?subject='));
    const corpoEmail = decodeURIComponent(url.split('&body=')[1]);
    assert.ok(corpoEmail.includes('E-mail: maria@exemplo.com.br'));
    assert.ok(corpoEmail.includes('estoque & as vendas'));
    assert.ok(!r.corpo.includes('<script>alert'), 'o que a pessoa digitou não vira HTML');
    assert.equal(chamadas.length, 0, 'nada é enviado sem o JavaScript');
  });
  // na Vercel o corpo do formulário já chega convertido em objeto
  const req = Readable.from([]);
  req.method = 'POST';
  req.headers = { 'content-type': 'application/x-www-form-urlencoded', host: 'cybermota-site.vercel.app' };
  req.body = { ...campos };
  const r2 = await new Promise((resolve) => {
    const res = { statusCode: 0, headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(b) { resolve({ status: this.statusCode, corpo: String(b) }); } };
    orcamento(req, res);
  });
  assert.equal(r2.status, 415);
  assert.ok(decodeURIComponent(r2.corpo.replace(/&amp;/g, '&')).includes('Serviço: Sistema web'));
});
