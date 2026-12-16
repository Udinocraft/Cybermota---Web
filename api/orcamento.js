/**
 * POST /api/orcamento — recebe o formulário de orçamento e envia por e-mail.
 *
 * Função serverless da Vercel (Node.js, sem dependências). O envio usa a API
 * HTTP do Resend (https://resend.com). Configure na Vercel, em
 * Settings > Environment Variables:
 *
 *   RESEND_API_KEY   (obrigatória) chave da API do Resend. Nunca vai para o navegador.
 *   CONTATO_PARA     (opcional)    destino dos pedidos. Padrão: cybermota14@gmail.com
 *   CONTATO_DE       (opcional)    remetente. Padrão: "Site CyberMota <onboarding@resend.dev>"
 *                                  (o remetente de teste do Resend só entrega para o
 *                                  e-mail dono da conta; com domínio próprio verificado,
 *                                  use algo como "Site CyberMota <site@seudominio.com.br>")
 *   ORIGENS_PERMITIDAS (opcional)  lista separada por vírgulas de origens extras aceitas,
 *                                  ex.: "https://cybermota.com.br"
 *
 * Sem JavaScript, o navegador manda o formulário "cru": a função responde com
 * uma página do site e um link de e-mail já preenchido, sem enviar nada.
 *
 * Proteções: só POST com JSON, conferência de origem, limite de tamanho,
 * campo-armadilha, tempo mínimo de preenchimento, limite de envios por IP,
 * validação e limpeza de todos os campos e e-mail em texto puro (sem HTML).
 */
'use strict';

const LIMITE_CORPO = 10 * 1024; // bytes
const JANELA_MS = 10 * 60 * 1000; // 10 minutos
const MAX_POR_JANELA = 5;
const TEMPO_MINIMO_MS = 3000;
const SERVICOS = new Set([
  'Site institucional',
  'Landing page',
  'Sistema web',
  'Desenvolvimento de software',
  'Análise de segurança de aplicações',
  'Consultoria e soluções tecnológicas',
  'Ainda não sei, quero ajuda para decidir',
]);
const RX_EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i;

// Limite por IP em memória: vale por instância da função (melhor esforço).
// Para um limite global, use também uma regra de rate limit no Firewall da Vercel.
const envios = new Map();

function responder(res, status, corpo, extras) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (extras) Object.keys(extras).forEach((k) => res.setHeader(k, extras[k]));
  res.end(JSON.stringify(corpo));
}

function lerCorpo(req) {
  // Na Vercel o corpo JSON já chega em req.body; localmente lemos o fluxo.
  if (req.body !== undefined) {
    if (typeof req.body === 'string') return Promise.resolve(req.body);
    if (Buffer.isBuffer(req.body)) return Promise.resolve(req.body.toString('utf8'));
    return Promise.resolve(JSON.stringify(req.body));
  }
  return new Promise((resolve, reject) => {
    let tamanho = 0;
    const partes = [];
    req.on('data', (c) => {
      tamanho += c.length;
      if (tamanho > LIMITE_CORPO) { reject(new Error('grande')); req.destroy(); return; }
      partes.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(partes).toString('utf8')));
    req.on('error', reject);
  });
}

function limpar(valor, max) {
  if (typeof valor !== 'string') return '';
  return valor
    .normalize('NFC')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u2028-\u202E\u2066-\u2069]/g, '')
    .replace(/\r\n?/g, '\n')
    .trim()
    .slice(0, max);
}

function umaLinha(valor) {
  return valor.replace(/\s+/g, ' ');
}

// ---------- envio sem JavaScript ----------
// Se o JavaScript do site não rodar (desativado, bloqueado por extensão ou uma
// cópia antiga presa no cache), o navegador envia o formulário direto, como
// application/x-www-form-urlencoded. Nesse caso nada é enviado, porque faltam as
// checagens contra robôs feitas pelo JavaScript. A pessoa recebe uma página do
// site com o pedido já preenchido num link de e-mail, para não perder o que digitou.
const EMAIL_PUBLICO = 'cybermota14@gmail.com';

function escaparHtml(texto) {
  return String(texto).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

async function lerFormulario(req) {
  // na Vercel o corpo do formulário já chega convertido em objeto
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  try { return Object.fromEntries(new URLSearchParams(await lerCorpo(req))); } catch (e) { return {}; }
}

function paginaSemJavascript(res, entrada) {
  const d = {
    nome: umaLinha(limpar(entrada.nome, 80)),
    empresa: umaLinha(limpar(entrada.empresa, 100)),
    email: umaLinha(limpar(entrada.email, 120)),
    servico: umaLinha(limpar(entrada.servico, 80)),
    descricao: limpar(entrada.descricao, 1500), // links mailto muito longos falham em alguns programas
  };
  const texto = `Nome: ${d.nome}\nEmpresa: ${d.empresa || '-'}\nE-mail: ${d.email}\nServiço: ${d.servico}\n\n${d.descricao}`;
  const mailto = `mailto:${EMAIL_PUBLICO}?subject=${encodeURIComponent('Orçamento: ' + (d.servico || 'site'))}` +
    `&body=${encodeURIComponent(texto)}`;
  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Pedido ainda não enviado | CyberMota</title>
<meta name="robots" content="noindex">
<meta name="theme-color" content="#000000">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="stylesheet" href="/assets/css/site.css?v=2">
</head>
<body>
<main class="pagina erro-404">
  <div class="wrap">
    <img src="/assets/brand/circulo-512.webp" width="512" height="512" alt="O jacaré da CyberMota de chapéu amarelo">
    <h1>Seu pedido ainda não foi enviado</h1>
    <p>O formulário precisa do JavaScript do navegador, que está desativado ou não carregou. Mande o mesmo pedido por e-mail, já preenchido, ou volte ao formulário e atualize a página.</p>
    <div class="acoes">
      <a class="btn btn-p" href="${escaparHtml(mailto)}">Enviar por e-mail</a>
      <a class="btn btn-s" href="/#contato">Voltar ao formulário</a>
    </div>
  </div>
</main>
</body>
</html>
`;
  res.statusCode = 415;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(html);
}

function validar(entrada) {
  const dados = {
    nome: umaLinha(limpar(entrada.nome, 80)),
    empresa: umaLinha(limpar(entrada.empresa, 100)),
    email: umaLinha(limpar(entrada.email, 120)),
    servico: umaLinha(limpar(entrada.servico, 80)),
    descricao: limpar(entrada.descricao, 3000),
  };
  const campos = {};
  if (dados.nome.length < 2) campos.nome = 'Informe o seu nome.';
  if (!RX_EMAIL.test(dados.email)) campos.email = 'Use um e-mail válido, como voce@empresa.com.br.';
  if (!SERVICOS.has(dados.servico)) campos.servico = 'Escolha um dos serviços da lista.';
  if (dados.descricao.length < 20) campos.descricao = 'Descreva o projeto em pelo menos 20 caracteres.';
  else if ((dados.descricao.match(/https?:\/\//gi) || []).length > 3) campos.descricao = 'Use no máximo 3 links na descrição.';
  return { dados, campos };
}

function origemPermitida(req) {
  const origem = req.headers.origin;
  if (!origem) return true; // navegadores enviam Origin em POST; clientes sem Origin passam pelas outras checagens
  let host;
  try { host = new URL(origem).host; } catch (e) { return false; }
  if (host === req.headers.host) return true;
  const extras = String(process.env.ORIGENS_PERMITIDAS || '')
    .split(',').map((s) => s.trim()).filter(Boolean);
  return extras.includes(origem);
}

function ipDe(req) {
  const xff = String(req.headers['x-forwarded-for'] || '');
  return xff.split(',')[0].trim() || (req.socket && req.socket.remoteAddress) || 'desconhecido';
}

function excedeuLimite(ip, agora) {
  const lista = (envios.get(ip) || []).filter((t) => agora - t < JANELA_MS);
  if (lista.length >= MAX_POR_JANELA) { envios.set(ip, lista); return true; }
  lista.push(agora);
  envios.set(ip, lista);
  if (envios.size > 5000) envios.clear(); // evita crescer sem limite
  return false;
}

async function enviarEmail(d) {
  const texto = [
    'Novo pedido de orçamento pelo site da CyberMota',
    '',
    `Nome: ${d.nome}`,
    `Empresa: ${d.empresa || '-'}`,
    `E-mail: ${d.email}`,
    `Serviço: ${d.servico}`,
    '',
    'Descrição do projeto:',
    d.descricao,
  ].join('\n');

  const corpo = {
    from: process.env.CONTATO_DE || 'Site CyberMota <onboarding@resend.dev>',
    to: [process.env.CONTATO_PARA || 'cybermota14@gmail.com'],
    subject: `Orçamento: ${d.servico} (${d.nome})`.slice(0, 150),
    text: texto,
    reply_to: d.email, // "Responder" no seu e-mail já vai direto para o visitante
  };

  const resposta = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(corpo),
    signal: AbortSignal.timeout(8000),
  });
  if (!resposta.ok) throw new Error(`Resend respondeu ${resposta.status}`);
}

module.exports = async function orcamento(req, res) {
  if (req.method !== 'POST') {
    return responder(res, 405, { ok: false, erro: 'metodo' }, { Allow: 'POST' });
  }
  const tipoConteudo = String(req.headers['content-type'] || '').toLowerCase();
  if (tipoConteudo.startsWith('application/x-www-form-urlencoded')) {
    return paginaSemJavascript(res, await lerFormulario(req));
  }
  if (!tipoConteudo.startsWith('application/json')) {
    return responder(res, 415, { ok: false, erro: 'formato' });
  }
  if (!origemPermitida(req)) {
    return responder(res, 403, { ok: false, erro: 'origem' });
  }

  let entrada;
  try {
    const bruto = await lerCorpo(req);
    if (Buffer.byteLength(bruto) > LIMITE_CORPO) return responder(res, 413, { ok: false, erro: 'grande' });
    entrada = JSON.parse(bruto);
    if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) throw new Error('json');
  } catch (e) {
    return responder(res, e.message === 'grande' ? 413 : 400, { ok: false, erro: 'corpo' });
  }

  // Robôs: campo-armadilha preenchido ou envio rápido demais. Respondemos
  // como sucesso para não ensinar o robô a contornar a checagem.
  const tempo = Number(entrada.tempo);
  if ((typeof entrada.site === 'string' && entrada.site.trim() !== '') ||
      !Number.isFinite(tempo) || tempo < TEMPO_MINIMO_MS) {
    return responder(res, 200, { ok: true });
  }

  const agora = Date.now();
  if (excedeuLimite(ipDe(req), agora)) {
    return responder(res, 429, { ok: false, erro: 'limite' }, { 'Retry-After': String(JANELA_MS / 1000) });
  }

  const { dados, campos } = validar(entrada);
  if (Object.keys(campos).length) {
    return responder(res, 400, { ok: false, erro: 'validacao', campos });
  }

  if (!process.env.RESEND_API_KEY) {
    console.error('[orcamento] RESEND_API_KEY não configurada: pedido não enviado');
    return responder(res, 503, { ok: false, erro: 'indisponivel' });
  }

  try {
    await enviarEmail(dados);
    return responder(res, 200, { ok: true });
  } catch (e) {
    // registra só o motivo técnico, nunca os dados pessoais do pedido
    console.error('[orcamento] falha no envio:', e.message);
    return responder(res, 502, { ok: false, erro: 'envio' });
  }
};

// exportado para os testes locais (tools/test-orcamento.js)
module.exports._interno = { validar, limpar, envios, SERVICOS };
