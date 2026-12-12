# Cybermota — Website Oficial

<p align="center">
  <img src="assets/cybermota-home.png" alt="Página inicial do site Cybermota" width="850">
</p>

<p align="center">
  <strong>Website oficial do Cybermota</strong><br>
  Desenvolvimento web, projetos de tecnologia e apresentação de serviços.
</p>

<p align="center">
  <a href="https://cybermota-site.vercel.app/">Acessar o site</a>
</p>

---

## Sobre o projeto

O Cybermota Website é o site institucional e comercial do Cybermota. Seu objetivo é apresentar a identidade da marca, divulgar serviços de criação de sites e reunir projetos próprios em um único espaço.

O site funciona como uma vitrine digital: visitantes podem conhecer a proposta do Cybermota, explorar projetos desenvolvidos e encontrar os canais de contato para solicitar informações ou um orçamento.

## Objetivos

- Apresentar a marca Cybermota e sua identidade visual.
- Divulgar serviços de criação e desenvolvimento de sites.
- Exibir projetos próprios como demonstração de habilidades técnicas.
- Facilitar o contato de potenciais clientes.
- Construir uma presença profissional na web.

## Identidade visual

A interface utiliza uma estética escura e minimalista, com contraste entre preto, branco, amarelo e verde.

- **Preto:** base visual e fundo da interface.
- **Branco:** textos principais e legibilidade.
- **Amarelo:** destaque da marca e chamadas para ação.
- **Verde:** detalhes associados à tecnologia e aos projetos.

O mascote jacaré do Cybermota reforça a personalidade da marca e aparece como elemento visual de reconhecimento. A identidade combina uma apresentação comercial direta com referências visuais ao universo de tecnologia e cibersegurança.

## Seções do site

### Início

Logo animado, o nome Cybermota, a proposta de criação de sites sob medida e atalhos para conhecer os projetos ou pedir um orçamento.

### Apresentação

Vídeo de apresentação do Cybermota.

### Serviços

Sites institucionais, landing pages, sistemas web, layouts responsivos, boas práticas de SEO e suporte. O escopo de cada trabalho é definido de acordo com as necessidades do cliente.

### Processo

As quatro etapas de um projeto: conversa e briefing, layout e identidade, desenvolvimento, entrega e suporte.

### Projetos em destaque

Projetos próprios que demonstram experiência prática de programação e tecnologia. Cada projeto tem um visualizador de código embutido, que mostra os arquivos do repositório sem sair do site.

#### Simulador Linux

Projeto educacional em Python e Tkinter que simula um sistema operacional Linux com interface gráfica: login, área de trabalho, terminal, rede, pastas, arquivos, navegador, relógio e calendário.

- Python 3 e Tkinter (só biblioteca padrão)
- Programação orientada a objetos
- Threads e `Canvas`
- Arquitetura modular

<p align="center">
  <img src="assets/projects-section.png" alt="Seção de projetos em destaque com o Simulador Linux" width="850">
</p>

#### CrackLab

Jogo educativo de cibersegurança com back-end em C e interface web. Em cada partida o jogador escolhe um lado, **Vítima** ou **Invasor**, e joga quatro modos: força bruta, SQL injection, DoS e engenharia social. Todo ataque é simulado.

- **Jogar online:** https://cracklab-two.vercel.app/
- **Repositório:** https://github.com/Udinocraft/CrackLab

Destaques apresentados no site:

- C11, com servidor HTTP próprio (sockets POSIX e threads) e API JSON
- Senhas guardadas com Argon2id e salt aleatório, comparadas com SHA-256
- Interface em HTML, CSS e JavaScript, em 16 idiomas (com árabe da direita para a esquerda)
- CMake e Docker
- Publicado com a interface na Vercel e o servidor em C no Render
- Evolução da versão 2.1 (terminal) para a 3.0 (web)

<p align="center">
  <img src="assets/cracklab-project.png" alt="Cartão do projeto CrackLab no site Cybermota" width="850">
</p>

### Contato

Links para GitHub, YouTube, Instagram e e-mail, para visitantes iniciarem uma conversa sobre possíveis projetos.

## Tecnologias

- Página única em HTML, CSS e JavaScript puro, sem framework e sem etapa de build.
- Fontes Space Grotesk e JetBrains Mono (Google Fonts).
- Imagens em WebP e vídeo em MP4 na pasta `assets/`.
- `robots.txt` e `sitemap.xml` para os buscadores.
- Publicação na Vercel, servindo os arquivos estáticos da raiz do repositório.

## Estrutura

```text
.
├── index.html          Página do site (estilos, conteúdo e scripts)
├── assets/             Logos, ícones, vídeo, imagens e capturas do README
├── robots.txt
├── sitemap.xml
└── google577af8b2c034e5db.html   Verificação do Google Search Console
```

O código dos projetos exibido no visualizador fica dentro do `index.html`, em blocos `<script type="text/plain" data-path="...">`.

## Executar localmente

Não há dependências para instalar. Clone o repositório e sirva a pasta com qualquer servidor estático:

```bash
git clone https://github.com/Udinocraft/Cybermota---Web.git
```

```bash
cd Cybermota---Web
```

```bash
python3 -m http.server 8000
```

Depois abra http://localhost:8000 no navegador.

Não publique tokens, chaves de API, credenciais ou arquivos `.env` no repositório.

## Uso de inteligência artificial

Ferramentas de inteligência artificial podem ser utilizadas como apoio durante etapas do desenvolvimento, por exemplo, para explorar ideias, auxiliar na escrita de código, revisar soluções e acelerar tarefas.

A implementação, integração, validação e responsabilidade pelo resultado final permanecem com o desenvolvedor. O uso de IA não substitui testes, revisão de código, acessibilidade, segurança ou manutenção.

## Imagens do projeto

As capturas de tela deste README ficam em `assets/`:

| Arquivo | Conteúdo |
|---|---|
| `cybermota-home.png` | Apresentação principal do site |
| `projects-section.png` | Seção de projetos em destaque |
| `cracklab-project.png` | Cartão do projeto CrackLab |

## Status

Projeto publicado e em evolução. Conteúdo, identidade visual, projetos apresentados e funcionalidades podem ser atualizados ao longo do desenvolvimento do Cybermota.

## Autor

Cybermota — https://cybermota-site.vercel.app/

---

# English (UK)

## About

Cybermota Website is the official website for Cybermota. It presents the brand, showcases web development services, highlights independent technology projects and provides contact information for prospective clients.

## Purpose

- Establish Cybermota's online presence.
- Present web design and development services.
- Showcase practical software and technology projects.
- Make it easier for visitors to get in touch.
- Provide a central portfolio for the brand.

## Design and identity

The website follows a dark, minimalist visual style, using black, white, yellow and green. The Cybermota alligator mascot adds a recognisable visual identity to the brand.

## Featured projects

- **Linux Simulator:** an educational Python and Tkinter project that simulates a Linux desktop, including login, a terminal, networking, folders, files, a browser, clock and calendar.
- **CrackLab:** an educational cybersecurity game with a C back-end and a web interface. Players pick a side, Victim or Attacker, and play four simulated modes: brute force, SQL injection, DoS and social engineering. Passwords are stored with Argon2id, and the game is available in 16 languages. Play it at https://cracklab-two.vercel.app/ ([source code](https://github.com/Udinocraft/CrackLab)).

## Technology and deployment

A single static page written in plain HTML, CSS and JavaScript, with no build step, deployed through Vercel.

- Live website: https://cybermota-site.vercel.app/

## Artificial intelligence

AI tools may support parts of the development workflow, including brainstorming, coding assistance and review. The developer remains responsible for implementation, testing, security, accessibility and the final result.

<p align="center">
  <sub>Cybermota — Código limpo, design direto ao ponto.</sub>
</p>
