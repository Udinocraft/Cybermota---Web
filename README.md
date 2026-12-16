# CyberMota — Website oficial

<p align="center">
  <img src="assets/readme/cybermota-home.webp" alt="Página inicial do site CyberMota, com o emblema triangular e os ramos de louro" width="850">
</p>

<p align="center">
  <strong>CyberMota — Security and Development</strong><br>
  Desenvolvimento web, software e soluções digitais com foco em qualidade, desempenho e segurança.
</p>

<p align="center">
  <a href="https://cybermota-site.vercel.app/">Acessar o site</a>
</p>

---

## Sobre o projeto

Site institucional e comercial da CyberMota. Apresenta os serviços, o portfólio, o processo de trabalho, a forma de cálculo do preço e um formulário de orçamento que envia os pedidos por e-mail.

## Seções

1. **Início** — título, chamadas para o portfólio e para o orçamento, e o emblema com a animação dos ramos de louro.
2. **Serviços** — sites institucionais, landing pages, sistemas web, desenvolvimento de software, análise de segurança de aplicações e consultoria.
3. **Portfólio** — projetos próprios (CrackLab, Simulador Linux), experimentais (WebAtlas) e um espaço para projetos de clientes. Os projetos próprios têm um visualizador de código embutido.
4. **Como funciona** — as seis etapas, do primeiro contato à publicação e manutenção.
5. **Segurança e confiabilidade** — as práticas adotadas e como o próprio site as aplica.
6. **Por que a CyberMota** — diferenciais e o vídeo de apresentação.
7. **Perguntas frequentes** — inclui a fórmula de preço `P = (H × V) + R + M` e o vídeo que a explica.
8. **Solicite um orçamento** — formulário com validação e proteção contra spam, mais os links de e-mail e Instagram. O contato é feito por e-mail: o formulário pede o e-mail do visitante, e um botão flutuante abre um e-mail para a CyberMota.
9. **Rodapé** — marca, navegação, contato, redes sociais, política de privacidade e direitos autorais.

Também há `politica-de-privacidade.html` (LGPD) e `404.html`.

<p align="center">
  <img src="assets/readme/portfolio.webp" alt="Seção de portfólio com os projetos CrackLab e Simulador Linux" width="850">
</p>

## Identidade visual

| Cor | Hex | Uso |
|---|---|---|
| Preto | `#000000` | fundo principal (o mesmo preto do logotipo) |
| Amarelo | `#FDD906` | destaques, botões principais, foco do teclado |
| Verde | `#45AE24` / `#6FCB4A` | tecnologia e segurança (o tom claro é usado em texto pequeno, por contraste) |
| Branco | `#FEFEFE` | títulos e textos de contraste |

- **Logo principal** (emblema triangular com o jacaré, o globo e os ramos de louro): início do site, rodapé, imagem de compartilhamento.
- **Logo secundário** (jacaré no círculo): navegação, favicon, ícones do celular e marca-d'água dos vídeos.
- **Tipografia:** Saira (títulos, larga e pesada como o letreiro do emblema) e IBM Plex Sans (textos). As duas são hospedadas no próprio site, em `assets/fonts/`, sob a licença SIL Open Font License.

Os arquivos oficiais dos logotipos ficam em `brand/` e não são alterados.

### Animação dos ramos de louro

Ao abrir o site, o emblema surge, os ramos se formam embaixo e as folhas nascem uma a uma, de baixo para cima, nos dois lados. A animação roda uma vez e o emblema fica estático. Com "reduzir movimento" ativado no sistema, o emblema já aparece completo, sem animação.

Como ela é feita, sem redesenhar o logo:

1. `tools/build_brand.py` encontra cada folha no emblema oficial (as áreas brancas do louro, separadas das letras "CYBER") e a vetoriza com o potrace a partir dos próprios pixels do logo.
2. O script gera uma imagem-base do emblema sem o louro (`assets/brand/emblema-base-*.webp`).
3. No `index.html`, o SVG das folhas fica por trás da imagem-base. Cada folha é uma `<path>` animada só com CSS. No fim, o conjunto reproduz o emblema original (diferença média de 2 em 255 por pixel).

## Tecnologias

- HTML, CSS e JavaScript puro, sem framework e sem etapa de build.
- Função serverless da Vercel (Node.js, sem dependências) em `api/orcamento.js` para o formulário.
- Publicação na Vercel, servindo os arquivos estáticos da raiz do repositório.

## Estrutura

```text
.
├── index.html                  Página principal
├── politica-de-privacidade.html
├── 404.html
├── api/orcamento.js            Recebe o formulário e envia por e-mail (Resend)
├── assets/
│   ├── brand/                  Logos gerados, favicons, ícones e imagem Open Graph
│   ├── code/                   Código dos projetos exibido no visualizador (carregado sob demanda)
│   ├── css/site.css
│   ├── fonts/                  Saira e IBM Plex Sans (woff2, subconjunto latino)
│   ├── js/site.js
│   ├── projetos/               Imagens do portfólio
│   ├── readme/                 Capturas deste README (não publicadas)
│   └── video/                  Vídeos de apresentação e de preço
├── brand/                      Logotipos oficiais (fonte; não publicados)
├── tools/                      Scripts de marca, servidor local e testes (não publicados)
├── vercel.json                 Cabeçalhos de segurança, cache e URLs limpas
├── .vercelignore               O que não vai para a publicação
├── site.webmanifest, favicon.ico, robots.txt, sitemap.xml
└── google577af8b2c034e5db.html Verificação do Google Search Console
```

## Configuração

### Formulário de orçamento (obrigatório para o envio funcionar)

O formulário envia para `/api/orcamento`, que confere os dados de novo no servidor e encaminha o pedido por e-mail usando o [Resend](https://resend.com). Nenhuma chave fica no navegador.

1. Crie uma conta no Resend com o e-mail que vai receber os pedidos (por exemplo, `cybermota14@gmail.com`) e gere uma chave de API.
2. Na Vercel, abra o projeto e vá em **Settings > Environment Variables**. Adicione:

| Variável | Obrigatória | Valor |
|---|---|---|
| `RESEND_API_KEY` | sim | a chave do Resend |
| `CONTATO_PARA` | não | destino dos pedidos (padrão: `cybermota14@gmail.com`) |
| `CONTATO_DE` | não | remetente (padrão: `Site CyberMota <onboarding@resend.dev>`) |
| `ORIGENS_PERMITIDAS` | não | origens extras aceitas, separadas por vírgula (ex.: um domínio próprio) |

3. Publique de novo (Redeploy) para a variável valer.

Com o remetente padrão `onboarding@resend.dev`, o Resend só entrega para o e-mail dono da conta, o que basta para receber os pedidos. Com um domínio próprio verificado no Resend, use um remetente desse domínio em `CONTATO_DE`.

Sem `RESEND_API_KEY`, a função responde que o envio não está disponível e o site oferece ao visitante enviar o mesmo pedido por e-mail, já preenchido.

Proteções do formulário: validação no navegador e no servidor, conferência de origem, limite de tamanho, campo-armadilha contra robôs, tempo mínimo de preenchimento, limite de 5 envios por IP a cada 10 minutos (por instância; para um limite global, crie uma regra de rate limit no Firewall da Vercel) e e-mail em texto puro.

Sem JavaScript (desativado ou bloqueado por extensão), o navegador envia o formulário direto. A função não envia nada nesse caso, porque faltam as checagens contra robôs, e responde com uma página do site que traz o pedido já preenchido num link de e-mail.

### Cache e versão do CSS e do JavaScript

O HTML, o CSS, o JavaScript e os arquivos de `assets/code/` são sempre conferidos com o servidor (`max-age=0, must-revalidate`): se nada mudou, o navegador recebe só um "304", sem baixar de novo. Assim o HTML novo nunca roda com um JavaScript antigo guardado no navegador. As páginas pedem `site.css?v=2` e `site.js?v=2`; o número só precisa mudar se um dia o cache desses arquivos voltar a ser longo. Fontes ficam em cache por 1 ano e imagens e vídeos por 1 dia: para trocar uma imagem na hora, use um nome de arquivo novo.

### E-mail de contato

O site usa `cybermota14@gmail.com` em quatro lugares: nos links `mailto:` do `index.html` (canais de contato, rodapé e botão flutuante), na constante `EMAIL_CYBERMOTA` de `assets/js/site.js` (link de reserva quando o envio falha), no destino padrão de `api/orcamento.js` (ou na variável `CONTATO_PARA`) e na política de privacidade. Para trocar o e-mail, atualize todos.

### Adicionar um projeto ao portfólio

No `index.html`, na seção `#portfolio`, copie um bloco `<article class="projeto">` e troque a imagem (em `assets/projetos/`, WebP com cerca de 1200 px de largura), o selo, o nome, a descrição, o objetivo, as tecnologias e os links. Selos: `selo-proprio`, `selo-experimental` e `selo-comercial`. Projetos de clientes entram no grupo "Projetos para clientes", no lugar do bloco `.vazio`, sempre com autorização do cliente.

### Regenerar os ativos de marca

Necessário só se os logotipos oficiais em `brand/` mudarem.

```bash
pip install pillow numpy opencv-python-headless potracer fonttools brotli
```

```bash
python3 tools/build_brand.py
```

O script recria `assets/brand/`, `favicon.ico` e o SVG do louro dentro do `index.html` (entre `<!-- louro:inicio -->` e `<!-- louro:fim -->`). A imagem de compartilhamento precisa das fontes em TTF: defina `FONTES_TTF` com a pasta que contém `saira-800-125.ttf` e `plex-500.ttf`.

## Executar localmente

```bash
git clone https://github.com/Udinocraft/Cybermota---Web.git
```

```bash
cd Cybermota---Web
```

```bash
node tools/servidor-local.js
```

Abra http://localhost:8000. O servidor local imita a Vercel: URLs limpas, cabeçalhos do `vercel.json`, página 404 e a função `/api/orcamento`. Para testar o formulário sem enviar e-mail de verdade:

```bash
SIMULAR_ENVIO=1 node tools/servidor-local.js
```

Testes da função do formulário:

```bash
node --test tools/test-orcamento.js
```

## Segurança

- Cabeçalhos em `vercel.json`: Content-Security-Policy sem scripts de terceiros, HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` e `Cross-Origin-Opener-Policy`.
- Nenhum script, fonte ou rastreador de terceiros.
- Segredos só em variáveis de ambiente da Vercel. Não publique tokens, chaves de API, credenciais ou arquivos `.env` no repositório.
- Sem dependências npm no site nem na função.

## Uso de inteligência artificial

Ferramentas de inteligência artificial podem ser utilizadas como apoio durante etapas do desenvolvimento, por exemplo, para explorar ideias, auxiliar na escrita de código, revisar soluções e acelerar tarefas.

A implementação, integração, validação e responsabilidade pelo resultado final permanecem com o desenvolvedor. O uso de IA não substitui testes, revisão de código, acessibilidade, segurança ou manutenção.

## Status

Projeto publicado e em evolução.

---

# English (UK)

## About

The official website of CyberMota, a web development, software and application security studio. It presents the services, portfolio, process, pricing formula and a quote request form that delivers requests by e-mail.

## Highlights

- New visual identity: the triangular emblem (alligator, globe and laurel branches) as the main logo and the round alligator badge as the secondary logo.
- A one-time laurel animation in the hero: the leaves are vectorised from the official emblem by `tools/build_brand.py` and animated with SVG and CSS. It is skipped when the system asks for reduced motion.
- Static HTML, CSS and JavaScript with no build step, plus one dependency-free Vercel serverless function (`api/orcamento.js`) that validates the form server-side and sends it through Resend.
- Security headers (CSP, HSTS and others) in `vercel.json`, self-hosted fonts and no third-party scripts.

## Setup

Set `RESEND_API_KEY` in the Vercel project's environment variables for the quote form to deliver e-mails (see the Portuguese section for the optional variables). Contact is by e-mail only: the form asks for the visitor's e-mail and sets it as reply-to.

Run locally with `node tools/servidor-local.js` and test the form function with `node --test tools/test-orcamento.js`.

- Live website: https://cybermota-site.vercel.app/

<p align="center">
  <sub>CyberMota — Security and Development.</sub>
</p>
