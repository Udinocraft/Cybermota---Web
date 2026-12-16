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
      end(b) { resolve({ status: this.statusCode, headers: this.headers, corpo: JSON.parse(b) }); },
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
