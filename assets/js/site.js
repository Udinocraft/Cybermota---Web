/* CyberMota — comportamento do site.
   Sem dependências. O site funciona sem JavaScript; este arquivo adiciona
   menu móvel, realce da seção atual, revelação ao rolar, envio do formulário
   com validação, botões de WhatsApp e o visualizador de código. */
(function () {
  'use strict';

  /* ---------------------------------------------------------------------
     Configuração de contato
     WhatsApp: número com DDI e DDD, só dígitos (ex.: '5511912345678').
     Enquanto estiver vazio, todos os botões de WhatsApp ficam ocultos, para
     não existir botão que não leva a lugar nenhum.
     --------------------------------------------------------------------- */
  var CONTATO = {
    whatsapp: '',
    mensagemWhatsapp: 'Olá, CyberMota! Vim pelo site e gostaria de um orçamento.',
    email: 'cybermota14@gmail.com'
  };

  var movimentoReduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- ano no rodapé ---------- */
  document.querySelectorAll('[data-ano]').forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });

  /* ---------- WhatsApp ---------- */
  (function () {
    var numero = String(CONTATO.whatsapp || '').replace(/\D/g, '');
    if (numero.length < 12) return;
    var url = 'https://wa.me/' + numero + '?text=' + encodeURIComponent(CONTATO.mensagemWhatsapp);
    document.querySelectorAll('[data-whatsapp-link]').forEach(function (a) { a.href = url; });
    document.querySelectorAll('[data-whatsapp]').forEach(function (el) { el.hidden = false; });
    var visivel = numero.replace(/^55(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3');
    document.querySelectorAll('[data-whatsapp-numero]').forEach(function (el) { el.textContent = visivel; });
  })();

  /* ---------- navegação ---------- */
  var topo = document.getElementById('topo');
  var botaoMenu = topo.querySelector('.abrir-menu');
  var menu = document.getElementById('menu');

  function abrirMenu(abrir) {
    topo.classList.toggle('aberto', abrir);
    botaoMenu.setAttribute('aria-expanded', String(abrir));
    botaoMenu.setAttribute('aria-label', abrir ? 'Fechar menu' : 'Abrir menu');
  }
  botaoMenu.addEventListener('click', function () { abrirMenu(!topo.classList.contains('aberto')); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) abrirMenu(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && topo.classList.contains('aberto')) { abrirMenu(false); botaoMenu.focus(); }
  });
  document.addEventListener('click', function (e) {
    if (topo.classList.contains('aberto') && !topo.contains(e.target)) abrirMenu(false);
  });

  var agendado = false;
  function aoRolar() {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(function () { agendado = false; topo.classList.toggle('rolou', window.scrollY > 8); });
  }
  window.addEventListener('scroll', aoRolar, { passive: true });
  aoRolar();

  // realça no menu a seção que está na tela
  if ('IntersectionObserver' in window) {
    var links = {};
    menu.querySelectorAll('a[href^="#"]').forEach(function (a) {
      if (!a.classList.contains('btn')) links[a.getAttribute('href').slice(1)] = a;
    });
    var observaSecao = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (!en.isIntersecting) return;
        Object.keys(links).forEach(function (id) { links[id].removeAttribute('aria-current'); });
        if (links[en.target.id]) links[en.target.id].setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    document.querySelectorAll('main section[id]').forEach(function (s) { observaSecao.observe(s); });
  }

  /* ---------- revelação discreta ao rolar ---------- */
  if ('IntersectionObserver' in window && !movimentoReduzido) {
    // Só esconde o que ainda está abaixo da dobra: o primeiro retorno do
    // observador diz o que já está na tela, sem forçar cálculo de layout.
    var observaRevela = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        var el = en.target;
        if (!el.dataset.visto) {
          el.dataset.visto = '1';
          if (en.isIntersecting || en.boundingClientRect.top < 0) { el.classList.add('visivel'); observaRevela.unobserve(el); }
          else el.classList.add('revela-ativa');
          return;
        }
        if (en.isIntersecting) { el.classList.add('visivel'); observaRevela.unobserve(el); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    document.querySelectorAll('.revela').forEach(function (el) { observaRevela.observe(el); });
  }

  /* ---------- vídeos: só um tocando por vez ---------- */
  var videos = document.querySelectorAll('video');
  videos.forEach(function (v) {
    v.addEventListener('play', function () {
      videos.forEach(function (outro) { if (outro !== v) outro.pause(); });
    });
  });

  /* ---------- formulário de orçamento ---------- */
  var form = document.getElementById('orcamento');
  if (form) {
    var status = document.getElementById('form-status');
    var enviar = form.querySelector('button[type="submit"]');
    var abertoEm = Date.now();
    var RX_EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i;

    function contatoValido(v) {
      if (RX_EMAIL.test(v)) return true;
      var digitos = v.replace(/\D/g, '');
      return /^[\d\s()+.-]+$/.test(v) && digitos.length >= 10 && digitos.length <= 13;
    }

    var regras = {
      nome: function (v) { return v.length < 2 ? 'Informe o seu nome.' : ''; },
      contato: function (v) {
        if (!v) return 'Informe um e-mail ou número de WhatsApp para a resposta.';
        return contatoValido(v) ? '' : 'Use um e-mail válido ou um telefone com DDD.';
      },
      servico: function (v) { return v ? '' : 'Escolha o serviço que mais se aproxima do que você precisa.'; },
      descricao: function (v) {
        if (v.length < 20) return 'Descreva o projeto em pelo menos 20 caracteres.';
        return '';
      }
    };

    function validarCampo(nome) {
      var campo = form.elements[nome];
      var msg = regras[nome](campo.value.trim());
      var erro = document.getElementById('e-' + nome);
      if (msg) { campo.setAttribute('aria-invalid', 'true'); } else { campo.removeAttribute('aria-invalid'); }
      if (erro) erro.textContent = msg;
      return !msg;
    }

    Object.keys(regras).forEach(function (nome) {
      var campo = form.elements[nome];
      campo.addEventListener('blur', function () { if (campo.value.trim()) validarCampo(nome); });
      campo.addEventListener('input', function () {
        if (campo.getAttribute('aria-invalid') === 'true') validarCampo(nome);
      });
    });

    function mostrarStatus(tipo, html) {
      status.className = 'status ' + tipo;
      status.innerHTML = html;
    }

    function linkEmail(dados) {
      var corpo = 'Nome: ' + dados.nome + '\nEmpresa: ' + (dados.empresa || '-') + '\nContato: ' + dados.contato +
        '\nServiço: ' + dados.servico + '\n\n' + dados.descricao;
      return 'mailto:' + CONTATO.email + '?subject=' + encodeURIComponent('Orçamento: ' + dados.servico) +
        '&body=' + encodeURIComponent(corpo);
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true;
      var primeiroErro = null;
      Object.keys(regras).forEach(function (nome) {
        if (!validarCampo(nome)) { ok = false; if (!primeiroErro) primeiroErro = form.elements[nome]; }
      });
      if (!ok) {
        mostrarStatus('falha', 'Confira os campos destacados antes de enviar.');
        primeiroErro.focus();
        return;
      }

      var dados = {
        nome: form.elements.nome.value.trim(),
        empresa: form.elements.empresa.value.trim(),
        contato: form.elements.contato.value.trim(),
        servico: form.elements.servico.value,
        descricao: form.elements.descricao.value.trim(),
        site: form.elements.site.value,
        tempo: Date.now() - abertoEm
      };

      enviar.disabled = true;
      enviar.textContent = 'Enviando…';
      mostrarStatus('', '');

      fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(dados),
        credentials: 'same-origin'
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (corpo) { return { status: r.status, corpo: corpo }; });
      }).then(function (res) {
        if (res.status === 200 && res.corpo.ok) {
          form.reset();
          abertoEm = Date.now();
          mostrarStatus('ok', '<strong>Pedido enviado.</strong> A CyberMota vai responder pelo contato que você informou.');
          return;
        }
        if (res.status === 400 && res.corpo.campos) {
          Object.keys(res.corpo.campos).forEach(function (nome) {
            var erro = document.getElementById('e-' + nome);
            if (erro) erro.textContent = res.corpo.campos[nome];
            if (form.elements[nome]) form.elements[nome].setAttribute('aria-invalid', 'true');
          });
          mostrarStatus('falha', 'Confira os campos destacados antes de enviar.');
          return;
        }
        if (res.status === 429) {
          mostrarStatus('falha', 'Muitos envios em pouco tempo. Aguarde alguns minutos ou <a href="' + linkEmail(dados) + '">envie por e-mail</a>.');
          return;
        }
        throw new Error('envio');
      }).catch(function () {
        mostrarStatus('falha', 'O pedido não foi enviado. Tente de novo em instantes ou <a href="' + linkEmail(dados) +
          '">envie por e-mail</a>, com os dados já preenchidos.');
      }).then(function () {
        enviar.disabled = false;
        enviar.textContent = 'Enviar pedido de orçamento';
      });
    });
  }

  /* ---------- visualizador de código ---------- */
  var visor = document.getElementById('visor');
  if (visor) {
    var arvore = document.getElementById('visor-arvore');
    var fonte = document.getElementById('visor-fonte');
    var caminho = document.getElementById('visor-caminho');
    var titulo = document.getElementById('visor-titulo');
    var fechar = document.getElementById('visor-fechar');
    var copiar = document.getElementById('visor-copiar');
    var PROJETOS = {
      linux: { nome: 'Simulador Linux', arquivo: '/assets/code/simulador-linux.json' },
      cracklab: { nome: 'CrackLab', arquivo: '/assets/code/cracklab.json' }
    };
    var cache = {};
    var atual = null;
    var arquivoAtual = '';
    var voltarPara = null;

    function esc(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

    // realce de sintaxe simples: grupo 1 = comentário, 2 = texto, resto = palavra-chave
    var PY = 'import|from|class|def|return|if|elif|else|while|for|in|not|and|or|try|except|break|continue|True|False|None|self|cls|lambda|with|as|is|pass|raise|finally|yield|del|assert|global|nonlocal|async|await';
    var CK = 'if|else|for|while|do|switch|case|default|break|continue|return|static|const|typedef|struct|enum|void|int|char|unsigned|long|double|size_t|uint32_t|uint64_t|uint8_t|int64_t|bool|true|false|sizeof|extern|NULL|FILE|time_t|clock_t|define|goto';
    var MODOS = {
      py: new RegExp('(#.*$)|([fF]?"""[\\s\\S]*?"""|[fF]?"(?:\\\\.|[^"\\\\\\n])*"|[fF]?\'(?:\\\\.|[^\'\\\\\\n])*\')|\\b(' + PY + ')\\b', 'gm'),
      c: new RegExp('(\\/\\*[\\s\\S]*?\\*\\/|\\/\\/.*$)|("(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\')|(^[ \\t]*#[ \\t]*\\w+)|\\b(' + CK + ')\\b', 'gm'),
      js: /(\/\*[\s\S]*?\*\/|\/\/.*$)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\b(import|export|from|const|let|var|function|return|if|else|for|while|do|switch|case|default|break|continue|new|class|extends|this|async|await|try|catch|finally|throw|typeof|instanceof|of|in|null|undefined|true|false)\b/gm,
      css: /(\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(@[\w-]+|--[\w-]+|#[0-9a-fA-F]{3,8}\b)/gm,
      json: /((?!))|("(?:\\.|[^"\\\n])*")|\b(true|false|null)\b/gm,
      html: /(&lt;!--[\s\S]*?--&gt;)|("[^"\n]*")|(&lt;\/?[\w-]+|\/?&gt;)/gm,
      outro: /((?:^|[ \t])#.*$)|("(?:\\.|[^"\\\n])*")|(^[A-Z]+\b|^[ \t]*-?[ \t]*[\w-]+:(?=\s|$)|\b(?:add_executable|add_library|target_\w+|find_package|set|if|endif|project|cmake_minimum_required)\b)/gm
    };
    function modo(p) {
      if (/\.py$/.test(p)) return MODOS.py;
      if (/\.[ch]$/.test(p)) return MODOS.c;
      var m = /\.(js|css|json|html)$/.exec(p);
      return m ? MODOS[m[1]] : MODOS.outro;
    }
    function realcar(t, p) {
      var rx = modo(p);
      rx.lastIndex = 0;
      return esc(t).replace(rx, function (m, c, s) {
        if (c) return '<span class="c">' + c + '</span>';
        if (s) return '<span class="s">' + s + '</span>';
        return '<span class="k">' + m + '</span>';
      });
    }

    // monta a árvore de pastas a partir dos caminhos dos arquivos
    function montarArvore(dados) {
      var raiz = { pastas: {}, arquivos: [] };
      Object.keys(dados.arquivos).forEach(function (p) {
        var partes = p.split('/');
        var no = raiz;
        for (var i = 0; i < partes.length - 1; i++) {
          no = no.pastas[partes[i]] = no.pastas[partes[i]] || { pastas: {}, arquivos: [] };
        }
        no.arquivos.push(p);
      });
      arvore.innerHTML = '';
      function linha(cls, nivel, texto) {
        var el = document.createElement('div');
        el.className = cls + ' n' + Math.min(nivel, 5);
        el.textContent = texto;
        arvore.appendChild(el);
      }
      function desenhar(no, nivel, prefixo) {
        no.arquivos.forEach(function (p) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'n' + Math.min(nivel, 5);
          b.textContent = p.split('/').pop();
          b.dataset.p = p;
          b.addEventListener('click', function () { mostrar(p); });
          arvore.appendChild(b);
        });
        Object.keys(no.pastas).forEach(function (nome) {
          var cam = prefixo + nome + '/';
          linha('d', nivel, nome + '/');
          desenhar(no.pastas[nome], nivel + 1, cam);
          if (dados.notas[cam]) linha('n', nivel + 1, dados.notas[cam]);
        });
      }
      linha('d', 0, dados.raiz);
      desenhar(raiz, 1, '');
    }

    function mostrar(p) {
      arquivoAtual = p;
      caminho.textContent = cache[atual].raiz + p;
      fonte.innerHTML = realcar(cache[atual].arquivos[p] || '', p);
      fonte.scrollTop = 0;
      arvore.querySelectorAll('button').forEach(function (b) {
        if (b.dataset.p === p) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      });
    }

    function abrir(chave, origem) {
      var proj = PROJETOS[chave];
      if (!proj) return;
      voltarPara = origem || document.activeElement;
      atual = chave;
      titulo.textContent = 'Código do ' + proj.nome;
      visor.classList.add('aberto');
      document.body.style.overflow = 'hidden';
      fechar.focus();
      if (cache[chave]) { montarArvore(cache[chave]); mostrar(cache[chave].inicio); return; }
      arvore.innerHTML = '';
      caminho.textContent = 'Carregando…';
      fonte.textContent = 'Carregando o código do ' + proj.nome + '…';
      fetch(proj.arquivo).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      }).then(function (dados) {
        cache[chave] = dados;
        if (atual !== chave) return;
        montarArvore(dados);
        mostrar(dados.inicio);
      }).catch(function () {
        caminho.textContent = '';
        fonte.textContent = 'Não foi possível carregar o código agora. Ele também está no repositório do projeto no GitHub.';
      });
    }

    function fecharVisor() {
      if (!visor.classList.contains('aberto')) return;
      visor.classList.remove('aberto');
      document.body.style.overflow = '';
      if (voltarPara && voltarPara.focus) voltarPara.focus();
    }

    document.querySelectorAll('[data-codigo]').forEach(function (b) {
      b.addEventListener('click', function () { abrir(b.getAttribute('data-codigo'), b); });
    });
    fechar.addEventListener('click', fecharVisor);
    visor.addEventListener('click', function (e) { if (e.target === visor) fecharVisor(); });
    document.addEventListener('keydown', function (e) {
      if (!visor.classList.contains('aberto')) return;
      if (e.key === 'Escape') { fecharVisor(); return; }
      if (e.key === 'Tab') {
        var focaveis = visor.querySelectorAll('button, [tabindex="0"]');
        var primeiro = focaveis[0];
        var ultimo = focaveis[focaveis.length - 1];
        if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
        else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
      }
    });
    copiar.addEventListener('click', function () {
      if (!navigator.clipboard || !atual || !cache[atual]) return;
      navigator.clipboard.writeText(cache[atual].arquivos[arquivoAtual] || '').then(function () {
        copiar.textContent = 'Copiado';
        setTimeout(function () { copiar.textContent = 'Copiar'; }, 1500);
      });
    });
  }
})();
