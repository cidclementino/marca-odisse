// Documentos Odisse — v1 · desenhista de PDF.
// Desenha em PDF (texto selecionável) as mesmas folhas que o montador (documentos.js) monta na tela:
// monta o documento fora da vista, lê a posição de cada linha de texto, filete, ponto e logo, e repete tudo
// num PDF A4. Por ler as folhas já montadas, acompanha sozinho qualquer ajuste de desenho feito aqui na Marca.
//
//   import { pdf } from 'https://marca.odisse.com.br/v1/documentos/pdf.js';
//   const blob = await pdf(doc, rec, { jsPDF });
//
// `doc` é o mesmo do montador (modelo, campos, blocos, assinaturas…). jsPDF vem de quem chama (a ferramenta
// já o carrega). A Public Sans e a Coda em TTF vêm daqui mesmo (v1/fontes/). Public Sans de peso 600 ou mais sai em negrito.
// A página precisa carregar documentos.css (o desenho das folhas).
//
//   import { pdfDasPaginas } from '…/pdf.js';          // apresentação: páginas já desenhadas (apresentacao.js)
//   const blob = await pdfDasPaginas(elementos, { jsPDF, titulo });

import { montar, recursos, MEDIDAS } from './documentos.js';

const K = 595.28 / MEDIDAS.L;          // px da folha → pt do A4
const FONTES = [['Public Sans', 'normal', 'public-sans-400.ttf'], ['Public Sans', 'bold', 'public-sans-700.ttf'], ['Coda', 'bold', 'coda-800.ttf']];
const METRICAS = { 'Public Sans': { caixa: 1.175, sobe: 0.95 }, Coda: { caixa: 1.42, sobe: 1.037 } }; // caixa da fonte e ascendente, em corpos
const ESCALA_IMG = 4;                  // logos e rubricas em 4× (nítidos na impressão)

let ttf = null;                        // a fonte em base64, baixada uma vez só
const base64 = async (arquivo) => {
  const r = await fetch(new URL('../fontes/' + arquivo, import.meta.url));
  if (!r.ok) throw new Error(`pdf: não consegui ler a fonte (${r.status})`);
  const b = new Uint8Array(await r.arrayBuffer());
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s);
};

function rgba(cor) {
  // color-mix() chega como color(srgb 0.07 0.07 0.07 / 0.22)
  const c = String(cor).match(/color\(srgb ([^)]+)\)/);
  if (c) { const q = c[1].split(/[\s/]+/).filter(Boolean).map(Number); return { r: Math.round(q[0] * 255), g: Math.round(q[1] * 255), b: Math.round(q[2] * 255), a: q.length > 3 ? q[3] : 1 }; }
  const m = String(cor).match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
}
// cor com transparência vira a cor já misturada com o papel (o PDF não precisa de camadas)
function solida(cor, fundo) {
  const c = rgba(cor);
  if (!c || c.a === 0) return null;
  if (c.a >= 1 || !fundo) return [c.r, c.g, c.b];
  return [0, 1, 2].map((i) => Math.round([c.r, c.g, c.b][i] * c.a + fundo[i] * (1 - c.a)));
}

async function imagemDe(no, larg, alt, cor) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(larg * ESCALA_IMG)); c.height = Math.max(1, Math.round(alt * ESCALA_IMG));
  const g = c.getContext('2d');
  let src;
  if (no.tagName.toLowerCase() === 'svg') {
    const s = no.cloneNode(true);
    s.setAttribute('width', c.width); s.setAttribute('height', c.height);
    s.removeAttribute('style');
    s.setAttribute('fill', cor);
    s.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(s).replace(/currentColor/g, cor).replace(/var\((--[\w-]+)\)/g, (_, v) => getComputedStyle(no).getPropertyValue(v).trim()));
  } else src = no.currentSrc || no.src;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise((ok, erro) => { img.onload = ok; img.onerror = erro; img.src = src; });
  if (no.tagName.toLowerCase() === 'img') {
    // object-fit: contain, à esquerda (rubrica)
    const r = Math.min(c.width / img.naturalWidth, c.height / img.naturalHeight);
    g.drawImage(img, 0, (c.height - img.naturalHeight * r) / 2, img.naturalWidth * r, img.naturalHeight * r);
  } else g.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}

// foto de uma apresentação: o recorte que aparece na moldura, em até 2,5× (a moldura é o elemento pai)
async function fotoDe(img, moldura) {
  await img.decode().catch(() => {});
  const q = img.getBoundingClientRect(), k = Math.min(img.classList.contains('is-funde') ? 3.5 : 2.5, Math.max(1, img.naturalWidth / q.width, img.naturalHeight / q.height));
  const c = document.createElement('canvas');
  c.width = Math.round(moldura.width * k); c.height = Math.round(moldura.height * k);
  const g = c.getContext('2d');
  g.fillStyle = getComputedStyle(img.parentElement).getPropertyValue('--fundo').trim() || '#FFFFFF';
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = 'high';
  // desenho e logo se fundem ao papel (o branco do arquivo some), como na tela
  const est = getComputedStyle(img), funde = est.mixBlendMode === 'multiply';
  if (funde) g.globalCompositeOperation = 'multiply';
  if (est.filter !== 'none') g.filter = est.filter;
  // object-fit e object-position refeitos à mão (q já vem com a aproximação)
  const nw = img.naturalWidth, nh = img.naturalHeight, cs = getComputedStyle(img);
  const e = Math[cs.objectFit === 'contain' ? 'min' : 'max'](q.width / nw, q.height / nh);
  const [x, y] = cs.objectPosition.split(' ').map((v) => parseFloat(v) / 100);
  g.drawImage(img, (q.left - moldura.left + (q.width - nw * e) * x) * k, (q.top - moldura.top + (q.height - nh * e) * y) * k, nw * e * k, nh * e * k);
  return c.toDataURL('image/jpeg', img.classList.contains('is-funde') ? 0.93 : 0.86);
}

// linhas de um nó de texto: agrupa as palavras pela altura em que caíram na folha
function linhasDe(no) {
  const texto = no.nodeValue;
  const r = document.createRange();
  const linhas = [];
  const re = /\S+/g;
  let m;
  while ((m = re.exec(texto))) {
    r.setStart(no, m.index); r.setEnd(no, m.index + m[0].length);
    const rects = [...r.getClientRects()].filter((x) => x.width > 0);
    if (!rects.length) continue;
    const q = rects[0];
    const ult = linhas[linhas.length - 1];
    if (ult && Math.abs(ult.top - q.top) < 2 && q.left - ult.right < q.height * 2) { ult.fim = m.index + m[0].length; ult.right = q.right; }
    else linhas.push({ ini: m.index, fim: m.index + m[0].length, left: q.left, right: q.right, top: q.top, height: q.height });
  }
  return linhas.map((l) => ({ ...l, texto: texto.slice(l.ini, l.fim).replace(/\s+/g, ' ') }));
}

// Sinal que a fonte do PDF não tem (→ ✓ ☐…): sem isto ele sumiria sem aviso. A linha se divide, e o sinal entra como imagem,
// do jeito que o navegador o mostra. Devolve os pedaços [{ texto, left, falta }] ou null, se a fonte tem tudo.
const INVISIVEL = /[\s\u00ad\u200b-\u200d\u2011\u2060\ufe0e\ufe0f]/;
function pedacosDaLinha(pdf, no, l, modo) {
  const m = pdf.getFont().metadata, tem = (c) => INVISIVEL.test(c) || [...transformar(c, modo)].every((x) => m.characterToGlyph(x.codePointAt(0)));
  if (!m?.characterToGlyph || [...l.texto].every(tem)) return null;
  const out = [], r = document.createRange(); let i = l.ini;
  for (const c of no.nodeValue.slice(l.ini, l.fim)) {
    const falta = !tem(c), u = out.at(-1);
    if (u && u.falta === falta) { u.texto += c; u.fim += c.length; } else if (c.trim()) out.push({ texto: c, falta, ini: i, fim: i + c.length });
    i += c.length;
  }
  for (const x of out) { r.setStart(no, x.ini); r.setEnd(no, x.fim); const q = r.getBoundingClientRect(); x.left = q.left; x.larg = q.width; x.texto = x.texto.replace(/\s+/g, ' ').trimEnd(); }
  return out;
}
function sinal(texto, cs, tam, cor, larg, alt, base) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = Math.ceil((larg + 2) * ESCALA_IMG); c.height = Math.ceil(alt * ESCALA_IMG);
  g.scale(ESCALA_IMG, ESCALA_IMG); g.font = `${cs.fontStyle} ${cs.fontWeight} ${tam}px ${cs.fontFamily}`; g.fillStyle = `rgb(${cor.join()})`; g.fillText(texto, 1, base);
  return c.toDataURL('image/png');
}

const transformar = (t, modo) => modo === 'uppercase' ? t.toLocaleUpperCase('pt-BR') : modo === 'lowercase' ? t.toLocaleLowerCase('pt-BR') : t;

async function desenharFolha(pdf, folha, fundoPapel) {
  const base = folha.getBoundingClientRect();
  const LARG = folha.offsetWidth, ALT = folha.offsetHeight;
  const X = (v) => (v - base.left) * K, Y = (v) => (v - base.top) * K;
  pdf.setFillColor(...fundoPapel);
  pdf.rect(0, 0, LARG * K + 1, ALT * K + 1, 'F');

  // caixas: fundos, bordas, pontos
  for (const e of folha.querySelectorAll('*')) {
    if (e.closest('svg') && e.tagName.toLowerCase() !== 'svg') continue;
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const q = e.getBoundingClientRect();
    if (!q.width || !q.height) continue;
    const op = Number(cs.opacity) < 1 ? Number(cs.opacity) : 1;
    const misturar = (cor) => { const c = solida(cor, fundoPapel); return c && op < 1 ? c.map((v, i) => Math.round(v * op + fundoPapel[i] * (1 - op))) : c; };
    const fundo = misturar(cs.backgroundColor);
    if (fundo && fundo.join() !== fundoPapel.join()) {
      pdf.setFillColor(...fundo);
      const raio = parseFloat(cs.borderTopLeftRadius);
      if (raio > 0 && raio >= q.width / 2 - 0.5) pdf.circle(X(q.left + q.width / 2), Y(q.top + q.height / 2), (q.width / 2) * K, 'F');
      else pdf.rect(X(q.left), Y(q.top), q.width * K, q.height * K, 'F');
    }
    for (const [lado, x1, y1, x2, y2] of [
      ['Top', q.left, q.top, q.right, q.top], ['Bottom', q.left, q.bottom, q.right, q.bottom],
      ['Left', q.left, q.top, q.left, q.bottom], ['Right', q.right, q.top, q.right, q.bottom]]) {
      const w = parseFloat(cs[`border${lado}Width`]);
      const estilo = cs[`border${lado}Style`];
      if (!w || estilo === 'none' || estilo === 'hidden') continue;
      const cor = misturar(cs[`border${lado}Color`]);
      if (!cor) continue;
      const meio = w / 2;
      const [a, b, c, d] = lado === 'Top' ? [x1, y1 + meio, x2, y2 + meio] : lado === 'Bottom' ? [x1, y1 - meio, x2, y2 - meio]
        : lado === 'Left' ? [x1 + meio, y1, x2 + meio, y2] : [x1 - meio, y1, x2 - meio, y2];
      pdf.setDrawColor(...cor); pdf.setLineWidth(w * K);
      pdf.setLineDashPattern(estilo === 'dashed' ? [3 * K, 2 * K] : estilo === 'dotted' ? [w * K, w * K] : [], 0);
      pdf.line(X(a), Y(b), X(c), Y(d));
    }
  }
  pdf.setLineDashPattern([], 0);

  // logos (svg) e rubricas (img)
  for (const e of folha.querySelectorAll('svg, img')) {
    if (e.tagName.toLowerCase() === 'svg' && e.parentElement.closest('svg')) continue;
    const q = e.getBoundingClientRect();
    if (!q.width || !q.height) continue;
    if (e.dataset?.enquadro != null) {
      const c = e.parentElement.getBoundingClientRect();
      try { pdf.addImage(await fotoDe(e, c), 'JPEG', X(c.left), Y(c.top), c.width * K, c.height * K, undefined, 'FAST'); } catch (err) { console.warn('pdf: foto', err); }
      continue;
    }
    const cs = getComputedStyle(e);
    const cor = solida(cs.color, fundoPapel) || [20, 20, 20];
    try {
      const png = await imagemDe(e, q.width, q.height, `rgb(${cor.join(',')})`);
      pdf.addImage(png, 'PNG', X(q.left), Y(q.top), q.width * K, q.height * K, undefined, 'FAST');
    } catch (err) { console.warn('pdf: imagem', err); }
  }

  // texto, linha a linha, na posição em que ficou na folha
  const andar = document.createTreeWalker(folha, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => n.nodeValue.trim() && !n.parentElement.closest('svg') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
  for (let n = andar.nextNode(); n; n = andar.nextNode()) {
    const cs = getComputedStyle(n.parentElement);
    if (cs.visibility === 'hidden') continue;
    const tam = parseFloat(cs.fontSize);
    const fonte = /^["']?Coda/.test(cs.fontFamily) ? 'Coda' : 'Public Sans', met = METRICAS[fonte];
    const peso = fonte === 'Coda' || Number(cs.fontWeight) >= 600 ? 'bold' : 'normal';
    const op = Number(cs.opacity) < 1 ? Number(cs.opacity) : 1;
    let cor = solida(cs.color, fundoPapel) || [20, 20, 20];
    if (op < 1) cor = cor.map((v, i) => Math.round(v * op + fundoPapel[i] * (1 - op)));
    const espaco = cs.letterSpacing === 'normal' ? 0 : parseFloat(cs.letterSpacing) || 0;
    pdf.setFont(fonte, peso); pdf.setFontSize(tam * K); pdf.setTextColor(...cor);
    for (const l of linhasDe(n)) {
      const texto = transformar(l.texto, cs.textTransform).replace(/\u2011/g, '-'); // a fonte do PDF não tem o hífen que não quebra
      // linha de base: topo da caixa da fonte + ascendente dela
      const meioCaixa = l.top + l.height / 2;
      const linhaBase = meioCaixa - (tam * met.caixa) / 2 + tam * met.sobe;
      const opcoes = { baseline: 'alphabetic' };
      if (espaco) opcoes.charSpace = espaco * K;
      const ps = pedacosDaLinha(pdf, n, l, cs.textTransform);
      if (ps) {
        for (const x of ps) {
          if (x.falta) { const alt = tam * 1.6, acima = tam * 1.2; pdf.addImage(sinal(x.texto, cs, tam, cor, x.larg, alt, acima), 'PNG', X(x.left - 1), Y(linhaBase - acima), Math.ceil((x.larg + 2) * ESCALA_IMG) / ESCALA_IMG * K, Math.ceil(alt * ESCALA_IMG) / ESCALA_IMG * K, undefined, 'FAST'); }
          else pdf.text(transformar(x.texto, cs.textTransform).replace(/\u2011/g, '-'), X(x.left), Y(linhaBase), opcoes);
        }
        continue;
      }
      // à direita, a linha encosta na borda (os algarismos do PDF não são tabulares como os da tela)
      const direita = cs.textAlign === 'right' || cs.textAlign === 'end';
      if (direita) opcoes.align = 'right';
      pdf.text(texto, X(direita ? l.right : l.left), Y(linhaBase), opcoes);
    }
  }

  // endereços (contato): o texto já foi desenhado; aqui só a área que se clica
  for (const a of folha.querySelectorAll('a[href]')) {
    for (const q of a.getClientRects()) pdf.link(X(q.left), Y(q.top), q.width * K, q.height * K, { url: a.href });
  }
}

async function comFontes(saida) {
  ttf = ttf || await Promise.all(FONTES.map(async (f) => [...f, await base64(f[2])]));
  for (const [familia, estilo, arquivo, dados] of ttf) { saida.addFileToVFS(arquivo, dados); saida.addFont(arquivo, familia, estilo); }
  return saida;
}

// Apresentação e Caderno: cada elemento é uma página A4 (deitada, ou 'portrait' no Caderno), já na página (fora da vista) e com
// as fotos carregadas.
export async function pdfDasPaginas(paginas, { jsPDF, titulo = '', orientacao = 'landscape' }) {
  if (!jsPDF) throw new Error('pdf: falta o jsPDF');
  await Promise.all(paginas.flatMap((p) => [...p.querySelectorAll('img')]).map((i) => i.decode().catch(() => {})));
  const saida = await comFontes(new jsPDF({ unit: 'pt', format: 'a4', orientation: orientacao, compress: true }));
  for (const [i, p] of paginas.entries()) {
    if (i) saida.addPage('a4', orientacao);
    await desenharFolha(saida, p, solida(getComputedStyle(p).backgroundColor) || [255, 255, 255]);
  }
  if (titulo) saida.setProperties({ title: titulo, creator: 'Odisse' });
  return saida.output('blob');
}

export async function pdf(doc, rec, { jsPDF } = {}) {
  if (!jsPDF) throw new Error('pdf: falta o jsPDF');
  rec = rec || await recursos();
  const caixa = document.createElement('div');
  caixa.setAttribute('aria-hidden', 'true');
  caixa.style.cssText = 'position:fixed;left:-20000px;top:0;width:794px;pointer-events:none;';
  document.body.append(caixa);
  try {
    await montar(caixa, doc, rec);
    await Promise.all([...caixa.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
    const saida = await comFontes(new jsPDF({ unit: 'pt', format: 'a4', compress: true }));
    const folhas = [...caixa.querySelectorAll('.odd-folha')];
    const papel = solida(getComputedStyle(folhas[0]).backgroundColor) || [251, 248, 241];
    for (const [i, f] of folhas.entries()) {
      if (i) saida.addPage('a4', 'portrait');
      await desenharFolha(saida, f, papel);
    }
    const nome = doc.identificacao?.assunto || doc.titulo, codigo = doc.identificacao?.codigo || doc.codigo;
    if (nome || codigo) saida.setProperties({ title: [codigo, nome].filter(Boolean).join(' · '), creator: 'Odisse' });
    return saida.output('blob');
  } finally {
    caixa.remove();
  }
}
