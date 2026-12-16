#!/usr/bin/env python3
"""Gera os ativos de marca do site a partir dos logotipos oficiais em brand/.

Nada aqui redesenha o logo. O script:

1. Encontra no emblema oficial os ramos de louro (as áreas brancas fora do
   triângulo, sem as letras "CYBER") como componentes conectados da imagem.
2. Vetoriza cada folha com o potrace, a partir dos pixels do próprio logo,
   gerando o SVG usado na animação do louro (uma <path> por folha).
3. Cria a imagem-base do emblema sem o louro: o SVG das folhas fica por trás
   dela e, ao final da animação, o conjunto reproduz o emblema original.
4. Exporta o emblema completo, o logo circular, favicons, ícones do manifesto
   e a imagem de compartilhamento (Open Graph).

Uso (na raiz do repositório):
    pip install pillow numpy opencv-python-headless potracer fonttools brotli
    python3 tools/build_brand.py

Depois de rodar, o SVG do louro é reescrito dentro do index.html, entre os
marcadores <!-- louro:inicio --> e <!-- louro:fim -->.
"""
from __future__ import annotations

import math
import os
import re
import sys

import cv2
import numpy as np
import potrace
from PIL import Image, ImageDraw, ImageFont

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ORIGEM = os.path.join(RAIZ, "brand")
SAIDA = os.path.join(RAIZ, "assets", "brand")
INDEX = os.path.join(RAIZ, "index.html")

# Componentes conectados do emblema (rótulos do cv2 em 8-vizinhança, área > 40 px):
# - folhas: faixas brancas fora do triângulo e os trechos delas que aparecem
#   por dentro dos cantos inferiores;
# - ramos: as hastes e a fita cruzada embaixo do triângulo;
# - base (não animados): as letras C-Y-B-E-R, os continentes, o arco do topo
#   e o olho do mascote.


def carregar(nome: str) -> np.ndarray:
    return np.array(Image.open(os.path.join(ORIGEM, nome)).convert("RGB")).astype(np.int16)


def dentro_triangulo(x, y, a, b, c):
    def lado(p1, p2, px, py):
        return (px - p2[0]) * (p1[1] - p2[1]) - (p1[0] - p2[0]) * (py - p2[1])
    d1, d2, d3 = lado(a, b, x, y), lado(b, c, x, y), lado(c, a, x, y)
    neg = (d1 < 0) | (d2 < 0) | (d3 < 0)
    pos = (d1 > 0) | (d2 > 0) | (d3 > 0)
    return ~(neg & pos)


def classificar(rgb: np.ndarray):
    """Separa os componentes brancos em folhas, ramos e o que fica na base."""
    mx, mn = rgb.max(-1), rgb.min(-1)
    branco = (mn > 150) & ((mx - mn) < 40)
    n, lab, st, cen = cv2.connectedComponentsWithStats(branco.astype(np.uint8), 8)

    # Vértices do triângulo (linha verde externa), medidos no emblema 1536 px.
    apice, esq, dir_ = (768, 61), (72, 1118), (1462, 1118)
    inclinacao = (apice[0] - esq[0]) / (esq[1] - apice[1])
    folhas, ramos = [], []
    for i in range(1, n):
        x, y, w, h, area = st[i]
        if area <= 40:
            continue
        cx, cy = cen[i]
        if cy > 1110:                       # hastes e fita embaixo do triângulo
            ramos.append(i)
            continue
        fora = not dentro_triangulo(np.array([cx]), np.array([cy]), apice, esq, dir_)[0]
        # As letras "CYBER" correm junto ao lado esquerdo, a menos de 130 px
        # (na horizontal) da linha verde; as folhas ficam mais afastadas.
        borda_x = apice[0] - (cy - apice[1]) * inclinacao
        letra = fora and cx < 768 and cy < 800 and (borda_x - cx) < 130
        # trechos do louro vistos por dentro dos cantos inferiores
        canto = cy > 900 and (cx < 470 or cx > 1060) and area > 600
        if (fora and not letra) or canto:
            folhas.append(i)
    return lab, st, cen, folhas, ramos


def mascara_folha(rgb, lab, i):
    """Máscara da folha no limiar de 50% (mantém o contorno anti-aliased fiel)."""
    regiao = cv2.dilate((lab == i).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    mn = rgb.min(-1)
    sat = rgb.max(-1) - mn
    return regiao & (mn > 128) & (sat < 60)


def tracar(mask: np.ndarray) -> str:
    # o potracer considera "preenchido" o valor falso, então invertemos
    bmp = potrace.Bitmap(~mask)
    caminho = bmp.trace(turdsize=4, alphamax=1.0, opticurve=True, opttolerance=0.2)
    partes = []
    for curva in caminho:
        s = curva.start_point
        d = [f"M{s.x:.1f} {s.y:.1f}"]
        for seg in curva.segments:
            if seg.is_corner:
                d.append(f"L{seg.c.x:.1f} {seg.c.y:.1f}L{seg.end_point.x:.1f} {seg.end_point.y:.1f}")
            else:
                d.append(
                    f"C{seg.c1.x:.1f} {seg.c1.y:.1f} {seg.c2.x:.1f} {seg.c2.y:.1f} "
                    f"{seg.end_point.x:.1f} {seg.end_point.y:.1f}"
                )
        d.append("Z")
        partes.append("".join(d))
    return re.sub(r"\.0(?=[^\d])", "", "".join(partes))


def alfa_preto(rgb: np.ndarray, transparente: np.ndarray) -> np.ndarray:
    """Converte o preto em transparência só onde `transparente` é verdadeiro.

    Fora dessa região (o interior do triângulo e do círculo) a imagem fica
    opaca, então o contorno preto do mascote continua preto em qualquer fundo.
    """
    f = rgb.astype(np.float32) / 255.0
    a = f.max(-1)
    cor = np.where(a[..., None] > 0, f / np.maximum(a[..., None], 1e-6), 0)
    borda = cv2.GaussianBlur(transparente.astype(np.float32), (5, 5), 0)
    alfa = a * borda + 1.0 * (1 - borda)
    cor = cor * borda[..., None] + f * (1 - borda[..., None])
    out = np.dstack([np.clip(cor, 0, 1), np.clip(alfa, 0, 1)])
    return (out * 255 + 0.5).astype(np.uint8)


def fundo_externo(rgb: np.ndarray) -> np.ndarray:
    escuro = (rgb.max(-1) < 70).astype(np.uint8)
    n, lab = cv2.connectedComponents(escuro, 8)
    bordas = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
    bordas.discard(0)
    externo = np.isin(lab, list(bordas))
    return cv2.dilate(externo.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0


def salvar(arr: np.ndarray, nome: str, lado: int | None = None, **kw):
    im = Image.fromarray(arr)
    if lado:
        im = im.resize((lado, lado), Image.LANCZOS)
    caminho = os.path.join(SAIDA, nome)
    if nome.endswith(".webp"):
        im.save(caminho, "WEBP", quality=kw.get("q", 82), alpha_quality=kw.get("aq", 80), method=6)
    else:
        im.save(caminho, optimize=True)
    print(f"  {nome:34s} {os.path.getsize(caminho) / 1024:7.1f} KB")
    return im


def ordem_animacao(cen, folhas, ramos):
    """Folhas nascem de baixo para cima, alternando lado esquerdo e direito."""
    meio = 768
    esq = sorted([i for i in folhas if cen[i][0] < meio], key=lambda i: -cen[i][1])
    dir_ = sorted([i for i in folhas if cen[i][0] >= meio], key=lambda i: -cen[i][1])
    # ramos: primeiro a fita cruzada (mais baixa), depois as hastes
    ramos = sorted(ramos, key=lambda i: -cen[i][1])
    return ramos, esq, dir_


def svg_louro(rgb, lab, cen, folhas, ramos) -> str:
    ramos_o, esq, dir_ = ordem_animacao(cen, folhas, ramos)
    linhas = []
    for passo, i in enumerate(ramos_o):
        linhas.append(f'<path class="rm r{passo}" d="{tracar(mascara_folha(rgb, lab, i))}"/>')
    for lado, lista in (("e", esq), ("d", dir_)):
        for passo, i in enumerate(lista):
            linhas.append(f'<path class="lf {lado} f{passo}" d="{tracar(mascara_folha(rgb, lab, i))}"/>')
    corpo = "\n".join(linhas)
    return (
        '<svg class="louro" viewBox="0 0 1536 1536" aria-hidden="true" focusable="false">\n'
        f"{corpo}\n</svg>"
    ), len(ramos_o), max(len(esq), len(dir_))


def emblema():
    print("Emblema principal")
    rgb = carregar("cybermota-emblema-oficial.webp")
    lab, st, cen, folhas, ramos = classificar(rgb)
    print(f"  folhas: {len(folhas)}  ramos: {len(ramos)}")

    # Região do louro com halo anti-aliased, só em pixels neutros (sem cor),
    # para não tocar nas linhas verde e amarela do triângulo.
    louro = np.isin(lab, folhas + ramos)
    halo = cv2.dilate(louro.astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
    neutro = (rgb.max(-1) - rgb.min(-1)) < 40
    remover = halo & neutro

    externo = fundo_externo(rgb)
    completo = alfa_preto(rgb, externo)
    salvar(completo, "emblema-1200.webp", 1200)
    salvar(completo, "emblema-480.webp", 480)
    salvar(completo, "emblema-512.png", 512)

    base = rgb.copy()
    base[remover] = 0
    base_alfa = alfa_preto(base, fundo_externo(base) | remover)
    for lado in (1200, 800, 480):
        salvar(base_alfa, f"emblema-base-{lado}.webp", lado)

    svg, n_ramos, n_folhas = svg_louro(rgb, lab, cen, folhas, ramos)
    with open(os.path.join(SAIDA, "louro.svg"), "w", encoding="utf-8") as fh:
        fh.write(svg.replace('class="louro"', 'xmlns="http://www.w3.org/2000/svg" class="louro" fill="#fff"'))
    print(f"  louro.svg                          {len(svg) / 1024:7.1f} KB ({n_ramos} ramos, {n_folhas} pares de folhas)")
    return svg, Image.fromarray(completo)


def circulo():
    print("Logo secundário (círculo)")
    rgb = carregar("cybermota-circulo-oficial.webp")
    amarelo = (rgb[..., 0] > 180) & (rgb[..., 1] > 130) & (rgb[..., 2] < 90)
    ys, xs = np.nonzero(amarelo)
    cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
    r = max(xs.max() - xs.min(), ys.max() - ys.min()) / 2 + 2
    lado = int(math.ceil(r * 2))
    x0, y0 = int(round(cx - r)), int(round(cy - r))
    corte = rgb[y0:y0 + lado, x0:x0 + lado].astype(np.uint8)
    # máscara circular anti-aliased (4x supersampling)
    m = Image.new("L", (lado * 4, lado * 4), 0)
    ImageDraw.Draw(m).ellipse([0, 0, lado * 4 - 1, lado * 4 - 1], fill=255)
    m = np.array(m.resize((lado, lado), Image.LANCZOS))
    rgba = np.dstack([corte, m])
    salvar(rgba, "circulo-512.webp", 512)
    salvar(rgba, "circulo-128.webp", 128)
    ic = Image.fromarray(rgba)
    ic.resize((32, 32), Image.LANCZOS).save(os.path.join(SAIDA, "favicon-32.png"), optimize=True)
    ic.save(os.path.join(RAIZ, "favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48)])
    # ícones com fundo preto opaco (iOS e Android não aceitam transparência bem)
    for px, nome in ((180, "apple-touch-icon.png"), (192, "icon-192.png"), (512, "icon-512.png")):
        fundo = Image.new("RGBA", (px, px), (0, 0, 0, 255))
        pad = int(px * 0.08)
        fundo.alpha_composite(ic.resize((px - 2 * pad, px - 2 * pad), Image.LANCZOS), (pad, pad))
        fundo.convert("RGB").save(os.path.join(SAIDA, nome), optimize=True)
    print("  favicon.ico, favicon-32.png, apple-touch-icon.png, icon-192/512.png")


def og(emblema_img: Image.Image):
    print("Imagem de compartilhamento")
    fontes = os.environ.get("FONTES_TTF", "")
    try:
        titulo = ImageFont.truetype(os.path.join(fontes, "saira-800-125.ttf"), 92)
        texto = ImageFont.truetype(os.path.join(fontes, "plex-500.ttf"), 34)
    except OSError:
        print("  (defina FONTES_TTF com saira-800-125.ttf e plex-500.ttf; pulando OG)")
        return
    W, H = 1200, 630
    img = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    e = emblema_img.resize((540, 540), Image.LANCZOS)
    img.alpha_composite(e, (40, 45))
    d = ImageDraw.Draw(img)
    d.text((610, 200), "Cyber", font=titulo, fill=(255, 255, 255))
    d.text((610, 300), "Mota", font=titulo, fill=(253, 217, 6))
    d.text((614, 418), "Security and Development", font=texto, fill=(111, 203, 74))
    d.text((614, 470), "Sites, sistemas web e software", font=texto, fill=(200, 204, 196))
    caminho = os.path.join(SAIDA, "og-cybermota.png")
    img.convert("RGB").save(caminho, optimize=True)
    print(f"  og-cybermota.png                   {os.path.getsize(caminho) / 1024:7.1f} KB")


def injetar_svg(svg: str):
    html = open(INDEX, encoding="utf-8").read()
    novo, n = re.subn(
        r"(<!-- louro:inicio -->)(.*?)(<!-- louro:fim -->)",
        lambda m: m.group(1) + "\n" + svg + "\n" + m.group(3),
        html,
        flags=re.S,
    )
    if n:
        open(INDEX, "w", encoding="utf-8").write(novo)
        print("index.html: SVG do louro atualizado")
    else:
        print("index.html: marcadores do louro não encontrados (nada alterado)")


def main():
    os.makedirs(SAIDA, exist_ok=True)
    svg, img = emblema()
    circulo()
    og(img)
    injetar_svg(svg)


if __name__ == "__main__":
    sys.exit(main())
