// Apresentações Odisse — v1. Páginas A4 na horizontal (1123 × 794 px), montadas a partir de modelos fixos.
//
//   <link rel="stylesheet" href="https://marca.odisse.com.br/v1/documentos/apresentacao.css">
//   import { MODELOS, modelo, novaPagina, desenharPagina, secoes } from 'https://marca.odisse.com.br/v1/documentos/apresentacao.js';
//   const el = desenharPagina(pagina, ctx, 'final');    // o elemento da página, pronto para entrar no documento
//   PDF: pdfDasPaginas(), em pdf.js
//
// Página (só conteúdo; a posição de cada peça é decidida aqui):
//   { id, modelo: 'projeto', variante: 'a', fundo: 'principal' | 'secundario',
//     abre: { nome } | null,                  // abre uma seção: entra no índice e dá nome ao topo das páginas seguintes
//     campos: { titulo: '…', texto: '…' },    // **negrito** e quebras de linha valem
//     listas: { linhas: [{ rotulo, texto }] },
//     fotos: { foto1: { arq, x: 50, y: 50, z: 1, inteira: false, r } },   // r = largura / altura (só o Desenho precisa)
//     total: true }                           // Tabela: a última linha é o total
// Desenho: cada ambiente da lista pode ter x e y, em % do desenho: é a bolinha com o número dele.
// Cronograma: { nome, de, ate, quem: '' | 'terceiros', marco }; datas AAAA-MM-DD, sem `ate` = um marco; o eixo sai delas.
//   Os nomes se repetem entre os modelos (titulo, texto, foto1…): trocar de modelo leva o conteúdo junto.
// ctx: { rec, titulo, tipo, ano, para, paginas, n, foto: (arq) => endereço }   rec = recursos() de documentos.js
// modo: 'final' (só o que foi preenchido) · 'editar' (tudo, com data-c, data-ph e as ações das listas) ·
//       'exemplo' (os textos de apoio no lugar do conteúdo: miniaturas dos modelos)
//
// Estilos de texto: os da marca, como na folha padrão. Os títulos são variantes do Título de seção, com a entrelinha
// aberta para os acentos: Apr_título (Coda 32/40) e Apr_capa (Coda 56/72), em apresentacao.css.
// Grade: 12 colunas de 18,5 mm com 5 mm entre elas, margem de 10 mm. Medidas em mm.

import { rico } from './documentos.js';

export const L = 1123, A = 794;
const MM = 96 / 25.4;
const mm = (v) => `${Math.round(v * MM * 10) / 10}px`;
const X = (c) => 10 + (c - 1) * 23.5, W = (n) => n * 23.5 - 5;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dois = (n) => String(n).padStart(2, '0');

// ---- seções e índice ------------------------------------------------------------
export const nomeDaSecao = (p) => (p.abre ? String(p.abre.nome || p.campos?.titulo || '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim() || 'Seção sem nome' : '');
// [{ numero, nome, pagina }], na ordem das páginas
export function secoes(paginas) {
  const s = [];
  paginas.forEach((p, i) => { if (p.abre) s.push({ numero: s.length + 1, nome: nomeDaSecao(p), pagina: i + 1 }); });
  return s;
}

// ---- peças: cada modelo é uma função que recebe estas e devolve o HTML da página ----
// g = a grade de quem desenha: k = px por unidade, X e W = começo e largura das colunas, e as listas dos modelos. O Caderno
// (caderno.js) usa as mesmas peças com a grade dele.
export function pecas(pag, ctx, modo, g = GRADE) {
  const { X, W, k: MM, LISTAS, itensDaLista, secoes } = g, mm = (v) => `${Math.round(v * MM * 10) / 10}px`;
  const editar = modo === 'editar', exemplo = modo === 'exemplo';
  const ler = (c) => { const [k, i, f] = c.split('.'); return f ? pag.listas?.[k]?.[i]?.[f] ?? '' : pag.campos?.[c] ?? ''; };
  // texto: chave, estilo (capa, titulo, sub, corpo, apoio, rotulo), texto de apoio; uma: true = uma linha só
  const t = (c, estilo, ph, { uma = false, cls = '', valor } = {}) => {
    const v = valor ?? ler(c), classe = `oda-t oda-${estilo}${cls ? ' ' + cls : ''}`;
    if (exemplo) return `<div class="${classe}">${rico(String(v).trim() || ph)}</div>`;
    if (editar) return `<div class="${classe}" data-c="${c}" data-ph="${esc(ph)}"${uma ? ' data-uma' : ''}>${rico(v)}</div>`;
    return String(v).trim() ? `<div class="${classe}">${rico(v)}</div>` : '';
  };
  const fixo = (estilo, html, cls = '') => (html ? `<div class="oda-t oda-${estilo}${cls ? ' ' + cls : ''}">${html}</div>` : '');
  // caixa: c/n = coluna e largura em colunas (ou l/larg em mm); topo ou base em mm; ate/desde = até onde o texto pode ir
  const cx = ({ c, n, l, larg, topo, base, ate, desde, cls = '' }, html) => (html ? `<div class="oda-cx${cls ? ' ' + cls : ''}" style="left:${mm(l ?? X(c))};width:${mm(larg ?? W(n))};${
    topo != null ? `top:${mm(topo)}` : `bottom:${mm(base)}`}"${ate != null ? ` data-ate="${Math.round(ate * MM)}"` : ''}${desde != null ? ` data-desde="${Math.round(desde * MM)}"` : ''}>${html}</div>` : '');
  // fixa: entra inteira e se funde ao papel, sem recorte (desenhos e logos)
  // solta: sem posição, no meio do texto
  const foto = (k, l, topo, larg, alt, { fixa = false, cls = '', dados = '', solta = false } = {}) => {
    const f = pag.fotos?.[k], u = f?.arq && ctx.foto ? ctx.foto(f.arq) : '';
    if (!f?.arq && modo === 'final') return '';
    const pos = `${solta ? 'position:relative' : `left:${mm(l)};top:${mm(topo)}`};width:${mm(larg)};height:${mm(alt)}`;
    const x = f?.x ?? 50, y = f?.y ?? 50, z = f?.z ?? 1;
    const img = u ? `<img src="${esc(u)}" alt="" data-enquadro class="${fixa ? 'is-inteira is-funde' : f.inteira ? 'is-inteira' : ''}" style="--x:${x}%;--y:${y}%;--z:${z}">` : '';
    return `<div class="oda-foto${f?.arq ? '' : ' is-vazia'}${cls ? ' ' + cls : ''}" style="${pos}"${editar ? ` data-foto="${k}"${fixa ? ' data-fixa' : ''}${dados}` : ''}>${img}</div>`;
  };
  // lista: os itens vêm da página ou, se ela ainda não tem, do modelo. Na final, item sem conteúdo não sai.
  const lista = (k, um) => {
    const def = LISTAS[k], itens = itensDaLista(pag, k);
    const cheio = (x) => Object.entries(x).some(([c, v]) => !NAO_CONTA.includes(c) && String(v || '').trim());
    const saida = itens.map((x, i) => {
      const com = def.foto && pag.fotos?.[`${k}${i}`]?.arq;
      if (modo === 'final' && !cheio(x) && !com) return null;
      const tt = (f, estilo, ph, o = {}) => t(`${k}.${i}.${f}`, estilo, ph, { ...o, valor: x[f] ?? '' });
      return { i, html: um(tt, i), x };
    }).filter(Boolean);
    const acoes = (i) => (editar && itens.length > (def.min || 1) ? `<button type="button" class="oda-tirar" data-menos="${k}.${i}" aria-label="Tirar ${esc(def.um)}" title="Tirar ${esc(def.um)}">×</button>` : '');
    const mais = editar && itens.length < def.max ? `<button type="button" class="oda-mais" data-mais="${k}">+ ${esc(def.um)}</button>` : '';
    return { itens: saida, n: itens.length, acoes, mais, html: saida.map((s) => `<div class="oda-item">${s.html}${acoes(s.i)}</div>`).join('') + mais };
  };
  const ss = secoes(ctx.paginas || []), atual = ss.filter((s) => s.pagina <= ctx.n).at(-1);
  // o título aceita quebras de linha; elas valem na capa, e no topo das páginas ele corre numa linha só
  const tituloCapa = esc(ctx.titulo || (modo === 'final' ? '' : g.semTitulo)), titulo = tituloCapa.replace(/\s+/g, ' ');
  // n = colunas do título: 8 quando o topo é só dele e da seção; menos quando há imagem ou painel ao lado
  const topoEsq = (n = 8, claro = true) => cx({ c: 1, n, topo: 10, ate: 20 }, fixo('rotulo', titulo, claro ? 'oda-sec' : ''));
  // ao lado de um painel não há como alargar: se o título do topo passa de uma linha, o da página desce
  const abaixoDoTopo = titulo.length > 42 ? 28 : 22;
  const topoDir = () => cx({ c: 9, n: 4, topo: 10, ate: 20, cls: 'oda-dir' }, fixo('rotulo', atual ? `${dois(atual.numero)} — ${esc(atual.nome)}` : '', 'oda-sec'));
  const num = (o = { c: 11, n: 2, base: 9, cls: 'oda-dir' }) => cx(o, fixo('apoio', dois(ctx.n), 'oda-sec'));
  const svg = (no, l, pos, larg) => {
    const s = no.cloneNode(true), q = (no.getAttribute('data-caixa') || no.getAttribute('viewBox')).trim().split(/[\s,]+/).map(Number);
    s.setAttribute('viewBox', q.join(' '));
    s.setAttribute('class', 'oda-logo');
    s.setAttribute('style', `left:${mm(l)};${pos};width:${mm(larg)};height:${mm(larg * q[3] / q[2])}`);
    return s.outerHTML;
  };
  return { tituloCapa, abaixoDoTopo, t, fixo, cx, foto, lista, topoEsq, topoDir, num, svg, ss, ctx, modo, editar };
}

// o que não faz de um item um item preenchido
const NAO_CONTA = ['rotulo', 'g', 'x', 'y', 'de', 'ate', 'quem', 'marco', 'eqp', 'dir'];
// ---- listas: itens com que o modelo nasce, e quantos cabem -------------------------
const rot = (...r) => r.map((rotulo) => ({ rotulo }));
const vazios = (n) => Array.from({ length: n }, () => ({}));
const DIA = 864e5, iso = (d) => d.toISOString().slice(0, 10), utc = (s) => Date.parse(s + 'T00:00:00Z');
const mesQueVem = (n, dia = 1) => { const h = new Date(); return iso(new Date(Date.UTC(h.getFullYear(), h.getMonth() + 1 + n, dia))); };
export const LISTAS = {
  linhas: { um: 'linha', min: 0, max: 5, itens: rot('Cliente', 'Cidade', 'Ano') },
  ficha: { um: 'campo', min: 1, max: 6, itens: rot('Problema', 'O que entregamos', 'Técnicas', 'Prazo', 'Entregáveis', 'Formato do serviço') },
  grade: { um: 'item', min: 1, max: 8, foto: true, itens: vazios(8) },
  etapas: { um: 'etapa', min: 2, max: 5, itens: vazios(4) },
  criterios: { um: 'linha', min: 1, max: 5, itens: rot('O que é', 'Formato', 'Entrega', 'Valor') },
  niveis: { um: 'nível', min: 1, max: 5, itens: vazios(3) },
  termos: { um: 'definição', min: 0, max: 4, itens: vazios(3) },
  numeros: { um: 'número', min: 1, max: 6, itens: vazios(6) },
  marcos: { um: 'marco', min: 2, max: 6, foto: true, itens: vazios(5) },
  equipe: { um: 'pessoa', min: 1, max: 8, foto: true, itens: vazios(4) },
  registros: { um: 'linha', min: 1, max: 10, itens: [{ g: 'Prêmios' }, {}, {}, { g: 'Publicações' }, {}, {}] },
  clientes: { um: 'cliente', min: 1, max: 16, foto: true, itens: vazios(8) },
  ambientes: { um: 'ambiente', min: 0, max: 20, itens: vazios(5) },
  cols: { um: 'coluna', min: 2, max: 7, itens: [{}, {}, {}, { dir: true }] },
  tab: { um: 'linha', min: 1, max: 16, itens: vazios(5) },
  crono: { um: 'linha', min: 1, max: 14, itens: [{ de: mesQueVem(0), ate: mesQueVem(1, 0) }, { de: mesQueVem(1), ate: mesQueVem(3, 0), marco: true }, { de: mesQueVem(3), ate: mesQueVem(5, 0), marco: true }, { de: mesQueVem(4), ate: mesQueVem(7, 0), quem: 'terceiros' }] },
};

// os itens de uma lista da página ou, se ela ainda não tem, os do modelo
export const itensDaLista = (pag, k) => pag.listas?.[k] || (k === 'numeros' && pag.variante === 'b' ? LISTAS[k].itens.slice(0, 4) : LISTAS[k].itens);

const GRADE = { k: MM, X, W, LISTAS, itensDaLista, secoes, semTitulo: 'Título da apresentação' };

// ---- modelos --------------------------------------------------------------------
const linha = (tt) => `<div class="oda-linha">${tt('rotulo', 'rotulo', 'Rótulo', { uma: true, cls: 'oda-sec' })}${tt('texto', 'corpo', 'Texto')}</div>`;
const fichaTecnica = (p) => {
  const l = p.lista('ficha', (tt) => tt('rotulo', 'rotulo', 'Rótulo', { uma: true, cls: 'oda-sec' }) + tt('texto', 'apoio', 'Texto, em duas ou três linhas'));
  return p.cx({ l: 10, larg: 277, topo: 126, ate: 198, cls: 'oda-ficha' }, l.html);
};
function comparacao(p, n, caixa) {
  const cols = Array.from({ length: n }, (_, i) => i);
  const usa = cols.filter((i) => p.modo !== 'final' || p.ctx.pagina.campos?.[`opcao${i + 1}`] || (p.ctx.pagina.listas?.criterios || []).some((c) => c[`v${i + 1}`]));
  const l = p.lista('criterios', (tt) => usa.map((i) => `<div class="oda-campo">${i ? p.fixo('rotulo', '&nbsp;') : tt('rotulo', 'rotulo', 'Critério', { uma: true, cls: 'oda-sec' })}${tt(`v${i + 1}`, 'corpo', 'Texto')}</div>`).join(''));
  if (!usa.length) return '';
  // o rótulo é escrito uma vez, na primeira coluna, e se repete nas outras
  const html = l.itens.map((s) => `<div class="oda-grupo oda-item">${s.html.replaceAll('<div class="oda-t oda-rotulo">&nbsp;</div>', `<div class="oda-t oda-rotulo oda-sec" data-eco="criterios.${s.i}.rotulo">${rico(s.x.rotulo || '')}</div>`)}${l.acoes(s.i)}</div>`).join('');
  return p.cx({ ...caixa, cls: 'oda-comp' }, `<div class="oda-grupo">${usa.map((i) => `<div>${p.fixo('rotulo', dois(i + 1), 'oda-sec')}${p.t(`opcao${i + 1}`, 'sub', `Modalidade ${'ABC'[i]}`, { uma: true })}</div>`).join('')}</div>${html}${l.mais}`).replace('style="', `style="--n:${usa.length};`);
}
export const contato = (p) => {
  const o = p.ctx.rec.marca, c = o.contato || {}, e = o.endereco || {}, url = o.sites?.institucional || '';
  const item = (a, html) => (html ? `<div class="oda-linha">${p.fixo('rotulo', a, 'oda-sec')}${p.fixo('corpo', html)}</div>` : '');
  return item('WhatsApp', c.telefone && `<a href="${esc(c.whatsapp_link || '')}"><b>${esc(c.telefone)}</b></a>`)
    + item('E-mail', c.email && `<a href="mailto:${esc(c.email)}"><b>${esc(c.email)}</b></a>`)
    + item('Site', url && `<a href="${esc(url)}"><b>${esc(url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</b></a>`)
    + item('Endereço', [e.logradouro, [e.bairro, [e.cidade, e.uf].filter(Boolean).join(' – ')].filter(Boolean).join(', ')].filter(Boolean).map(esc).join('<br>'));
};

const linhaMais = (p, k, com, um) => (p.editar && (p.ctx.pagina.listas?.[k] || LISTAS[k].itens).length < LISTAS[k].max ? `<button type="button" class="oda-mais" data-mais="${k}" data-com="${com}">+ ${um}</button>` : '');

// pessoas: uma ou duas em retrato grande, ao lado do texto; três ou quatro numa fila; até oito em duas
function equipe(p) {
  const l = p.lista('equipe', (tt) => tt('nome', 'sub', 'Nome da pessoa', { uma: true }) + tt('cargo', 'corpo', 'Cargo', { uma: true }) + tt('texto', 'apoio', 'Registro ou formação', { cls: 'oda-sec' }));
  const n = l.itens.length, grande = n <= 2, duas = n > 4;
  const lugar = (i) => (grande ? [X(5 + 4 * i), 24, 89, 112] : duas ? [X(1 + 3 * (i % 4)), 50 + Math.floor(i / 4) * 72, 65.5, 44] : [X(1 + 3 * i), 66, 65.5, 82]);
  return p.topoEsq() + p.topoDir() + p.cx({ c: 1, n: grande ? 4 : 7, topo: 22 }, p.t('titulo', 'titulo', 'Título em até duas linhas'))
    + p.cx(grande ? { c: 1, n: 4, base: 20 } : { c: 9, n: 4, topo: 23, ate: duas ? 49 : 64 }, p.t('texto', 'corpo', 'Como a equipe se organiza, em duas ou três linhas'))
    + l.itens.map((s, pos) => { const [x, y, w, h] = lugar(pos); return p.foto(`equipe${s.i}`, x, y, w, h) + p.cx({ l: x, larg: w, topo: y + h + (duas ? 2.5 : 4), ate: duas ? y + 71 : 198, cls: 'oda-item' }, s.html + l.acoes(s.i)); }).join('')
    + (l.mais ? p.cx({ c: 1, n: 3, base: 9 }, l.mais) : '') + p.num();
}

// planta, corte ou fachada: a imagem entra inteira, e as bolinhas ficam presas a ela
function desenho(p) {
  const f = p.ctx.pagina.fotos?.foto1, [l, t, W0, H0] = [10, 42, 196, 146];
  const r = f?.arq ? f.r || W0 / H0 : W0 / H0, w = Math.min(W0, H0 * r), h = w / r;
  const li = p.lista('ambientes', (tt, i) => `<b class="${p.editar && (p.ctx.pagina.listas?.ambientes?.[i]?.x == null) ? 'oda-sec' : ''}">${i + 1}</b>${tt('nome', 'apoio', 'Ambiente', { uma: true })}${tt('area', 'apoio', 'Área', { uma: true, cls: 'oda-sec oda-dir' })}`);
  const pinos = f?.arq ? (p.ctx.pagina.listas?.ambientes || []).map((a, i) => (a.x == null ? '' : `<div class="oda-pino" data-pino="${i}" style="left:${a.x}%;top:${a.y}%"><svg viewBox="0 0 28 28" width="28" height="28"><circle cx="14" cy="14" r="14" fill="currentColor"/></svg><span>${i + 1}</span></div>`)).join('') : '';
  return p.topoEsq() + p.topoDir() + p.cx({ c: 1, n: 8, topo: 22, ate: 41 }, p.t('titulo', 'titulo', 'Título do desenho'))
    + p.foto('foto1', l, t, w, h, { fixa: true, cls: 'oda-planta', dados: ' data-planta' })
    + `<div class="oda-pinos" style="left:${mm(l)};top:${mm(t)};width:${mm(w)};height:${mm(h)}">${pinos}</div>`
    + (li.html ? p.cx({ c: 10, n: 3, topo: 42, ate: 196, cls: `oda-amb${li.itens.length > 14 ? ' is-cheio' : ''}` }, p.t('rotulo1', 'rotulo', 'Ambientes', { uma: true, cls: 'oda-sec', valor: p.ctx.pagina.campos?.rotulo1 ?? 'Ambientes' }) + li.html) : '')
    + p.cx({ c: 1, n: 8, base: 9 }, p.t('nota', 'apoio', 'Nota do desenho, se houver', { cls: 'oda-sec' })) + p.num();
}

// as colunas de uma tabela: cada uma toma o espaço do seu texto mais longo (larg) e nunca fica menor que a sua maior palavra
let regua = null;
export const colunas = (larg, cab, corpo, total) => larg.map((x, j) => {
  regua ||= document.createElement('canvas').getContext('2d');
  const maior = (t, fonte, folga = 0) => { regua.font = `${fonte} "Public Sans", Arial, sans-serif`; return Math.max(0, ...String(t || '').replace(/\*\*/g, '').split(/\s+/).map((w) => regua.measureText(w).width + w.length * folga)); };
  const min = Math.max(maior(String(cab[j] || '').toUpperCase(), '400 14px', 0.56), ...corpo.map((r) => maior(r[j], '700 16px')));
  return `minmax(${Math.ceil(Math.min(min + 1, (total / larg.length) * 0.85))}px, ${x}fr)`;
}).join(' ');
function tabela(p) {
  const g = p.ctx.pagina, cols = g.listas?.cols || LISTAS.cols.itens, todas = g.listas?.tab || LISTAS.tab.itens;
  const lado = g.variante === 'b', forte = g.forte ?? lado; // ao lado do título, a primeira coluna nasce em negrito
  const cheia = (r) => cols.some((c, j) => String(r[`c${j}`] || '').trim());
  const ls = todas.map((r, i) => ({ r, i })).filter((x) => p.modo !== 'final' || cheia(x.r));
  // cada coluna toma o espaço do seu texto mais longo, dentro de um limite
  const larg = cols.map((c, j) => Math.min(34, Math.max(8, String(c.t || '').length * 1.2, ...todas.map((r) => String(r[`c${j}`] || '').replace(/\*\*/g, '').length))));
  const cel = (chave, j, estilo, ph, v) => p.t(chave, estilo, ph, { valor: v || '', cls: `${cols[j].dir ? 'oda-dir' : ''}${estilo === 'rotulo' ? ' oda-sec' : forte && !j ? ' oda-forte' : ''}`.trim() }) || '<div></div>';
  const temCab = p.modo !== 'final' || cols.some((c) => String(c.t || '').trim());
  const h = (temCab ? `<div class="oda-tl oda-tcab">${cols.map((c, j) => cel(`cols.${j}.t`, j, 'rotulo', 'Coluna', c.t)).join('')}</div>` : '')
    + ls.map(({ r, i }, n) => `<div class="oda-tl oda-item${g.total && n === ls.length - 1 ? ' is-total' : ''}${g.total && n === ls.length - 2 ? ' is-antes' : ''}">${cols.map((c, j) => cel(`tab.${i}.c${j}`, j, 'corpo', 'Texto', r[`c${j}`])).join('')}${p.editar && todas.length > 1 ? `<button type="button" class="oda-tirar" data-menos="tab.${i}" aria-label="Tirar a linha" title="Tirar a linha">×</button>` : ''}</div>`).join('');
  const corpo = (onde) => p.cx({ ...onde, ate: 198, cls: `oda-tabela${ls.length > 12 ? ' is-cheia' : ls.length > 8 ? ' is-media' : ''}` }, h + linhaMais(p, 'tab', '', 'linha')).replace('style="', `style="--cols:${colunas(larg, cols.map((c) => c.t), todas.map((r) => cols.map((_, j) => r[`c${j}`])), (lado ? 183 : 277) * MM - 19 * cols.length)};`);
  if (lado) {
    return p.topoEsq() + p.topoDir() + p.cx({ c: 1, n: 4, topo: 22, ate: 185, cls: 'oda-ao-lado' }, p.t('titulo', 'titulo', 'Título da tabela') + p.t('texto', 'entrada', 'O que a tabela mostra, em duas ou três linhas') + p.t('texto2', 'corpo', 'Regra ou ressalva, se houver'))
      + corpo({ c: 5, n: 8, topo: 22 }) + p.cx({ c: 1, n: 8, base: 9 }, p.t('nota', 'apoio', 'Fonte ou ressalva, se houver', { cls: 'oda-sec' })) + p.num();
  }
  return p.topoEsq() + p.topoDir() + p.cx({ c: 1, n: 7, topo: 22 }, p.t('titulo', 'titulo', 'Título da tabela')) + p.cx({ c: 9, n: 4, topo: 23, ate: 54 }, p.t('texto', 'corpo', 'O que a tabela mostra, em uma ou duas linhas'))
    + corpo({ l: 10, larg: 277, topo: 56 })
    + p.cx({ c: 1, n: 8, base: 9 }, p.t('nota', 'apoio', 'Fonte ou ressalva, se houver', { cls: 'oda-sec' })) + p.num();
}

const MES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
// eixo do cronograma: meses, ou semanas quando tudo cabe em três meses. Devolve as marcas e a posição (0 a 1) de uma data.
function eixo(ls) {
  const ds = ls.flatMap((x) => [x.de, x.ate]).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '')).map(utc);
  const a = new Date(ds.length ? Math.min(...ds) : Date.now()), z = new Date(ds.length ? Math.max(...ds) : Date.now());
  const meses = (z.getUTCFullYear() - a.getUTCFullYear()) * 12 + z.getUTCMonth() - a.getUTCMonth() + 1;
  const marcas = []; let ini, fim;
  if (meses <= 3) {
    ini = +a - ((a.getUTCDay() + 6) % 7) * DIA; // segunda-feira
    const n = Math.max(2, Math.ceil((+z + DIA - ini) / (7 * DIA))); fim = ini + n * 7 * DIA;
    for (let i = 0; i < n; i++) { const d = new Date(ini + i * 7 * DIA); marcas.push({ em: i / n, t: `${dois(d.getUTCDate())}/${dois(d.getUTCMonth() + 1)}`, ano: i ? '' : d.getUTCFullYear() }); }
  } else {
    const passo = Math.ceil(meses / 14), tot = Math.ceil(meses / passo) * passo, de = (i) => Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + i, 1);
    ini = de(0); fim = de(tot);
    for (let i = 0; i < tot; i += passo) { const d = new Date(de(i)); marcas.push({ em: (de(i) - ini) / (fim - ini), t: MES[d.getUTCMonth()], ano: !i || d.getUTCMonth() < passo ? d.getUTCFullYear() : '' }); }
  }
  return { marcas, em: (d, depois) => (utc(d) + (depois ? DIA : 0) - ini) / (fim - ini) };
}
function cronograma(p) {
  const l = p.lista('crono', (tt) => tt('nome', 'corpo', 'Nome da etapa', { uma: true })), n = l.itens.length || 1;
  const xs = l.itens.map((s) => s.x), e = eixo(xs), E = 76, W1 = 287 - E, y0 = 67, alt = Math.min(15, 119 / n), bar = Math.min(6.8, alt * 0.46);
  const cx1 = (f) => E + f * W1, losango = (x, y) => `<svg class="oda-logo" viewBox="0 0 20 20" style="left:${mm(x - 2.6)};top:${mm(y - 2.6)};width:${mm(5.2)};height:${mm(5.2)}"><path d="M10 1.5L18.5 10L10 18.5L1.5 10Z" style="fill:var(--fundo)" stroke="currentColor" stroke-width="2"/></svg>`;
  const caixa = (x, y, w, h, cls, dados = '') => `<div class="${cls}" style="left:${mm(x)};top:${mm(y)};width:${mm(w)};height:${mm(h)}"${dados}></div>`;
  let h = e.marcas.map((m) => p.cx({ l: cx1(m.em), larg: Math.max(14, W1 / e.marcas.length), topo: y0 - 12, cls: 'oda-mes' }, p.fixo('rotulo', m.ano ? String(m.ano) : '&nbsp;', 'oda-sec') + p.fixo('rotulo', m.t))
    + `<div class="oda-fio" style="left:${mm(cx1(m.em))};top:${mm(y0)};height:${mm(alt * n)}"></div>`).join('') + `<div class="oda-fio" style="left:${mm(287)};top:${mm(y0)};height:${mm(alt * n)}"></div>`;
  let marco = false;
  l.itens.forEach((s, i) => {
    const y = y0 + i * alt, x = s.x, ok = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
    h += `<div class="oda-cl oda-item" style="left:${mm(10)};top:${mm(y)};width:${mm(277)};height:${mm(alt)}"><div style="width:${mm(E - 14)}">${s.html}</div>${l.acoes(s.i)}</div>`;
    if (!ok(x.de)) return;
    const a = cx1(e.em(x.de)), z = ok(x.ate) && x.ate >= x.de ? cx1(e.em(x.ate, true)) : null, meio = y + alt / 2;
    if (z) h += caixa(a, meio - bar / 2, Math.max(1, z - a), bar, `oda-barra${x.quem === 'terceiros' ? ' is-terceiros' : ''}`, p.editar ? ` data-crono="${s.i}"` : '');
    if (!z || x.marco) { marco = true; h += losango(z || a, meio); }
  });
  const usa = (q) => xs.some((x) => x.ate && (x.quem === 'terceiros') === q), leg = (cls, c, v) => `<span class="oda-leg">${cls === 'marco' ? `<svg viewBox="0 0 20 20" width="16" height="16"><path d="M10 1.5L18.5 10L10 18.5L1.5 10Z" fill="none" stroke="currentColor" stroke-width="2"/></svg>` : `<i class="oda-chave ${cls}"></i>`}${p.t(c, 'apoio', v, { uma: true, valor: p.ctx.pagina.campos?.[c] ?? v })}</span>`;
  return p.topoEsq() + p.topoDir() + p.cx({ c: 1, n: 7, topo: 22, ate: 52 }, p.t('titulo', 'titulo', 'Cronograma')) + p.cx({ c: 9, n: 4, topo: 23, ate: 53 }, p.t('texto', 'corpo', 'Duração total e o que ela considera')) + h
    + (l.mais ? p.cx({ c: 1, n: 3, topo: Math.min(y0 + n * alt, 187) }, l.mais) : '')
    + p.cx({ c: 1, n: 10, base: 9, cls: 'oda-legendas' }, (usa(false) ? leg('', 'quem1', 'Odisse') : '') + (usa(true) ? leg('is-terceiros', 'quem2', 'Terceiros') : '') + (marco ? leg('marco', 'quem3', 'Apresentação e aprovação') : '')) + p.num();
}

export const GRUPOS = ['Estrutura', 'Conteúdo', 'Estúdio', 'Projeto', 'Dados'];
export const MODELOS = [
  { id: 'capa', nome: 'Capa', fundo: 'secundario', desenho: (p) => p.foto('foto1', 151, 0, 146.2, 113)
    + p.svg(p.ctx.rec.completo, 10, `top:${mm(10)}`, 58.2)
    + p.cx({ c: 1, n: 5, topo: 40, ate: 100 }, p.t('texto', 'corpo', 'O que é o documento e para quem, em até três linhas'))
    + p.cx({ c: 1, n: 9, base: 10, desde: 116 }, p.fixo('capa', p.tituloCapa))
    + p.cx({ c: 10, n: 3, base: 12, cls: 'oda-dir' }, p.fixo('rotulo', [p.ctx.para && `Para ${esc(p.ctx.para)}`, esc(p.ctx.tipo), esc(p.ctx.ano)].filter(Boolean).join('<br>'), 'oda-sec')) },

  { id: 'indice', nome: 'Índice', automatico: true, desenho: (p) => {
    const s = p.modo === 'exemplo' ? ['Apresentação', 'Repertório', 'Projetos', 'Processo', 'Contato'].map((nome, i) => ({ numero: i + 1, nome, pagina: i * 3 + 3 })) : p.ss;
    return p.topoEsq() + p.cx({ c: 1, n: 4, topo: 22 }, p.t('titulo', 'titulo', 'Índice', { valor: p.ctx.pagina.campos?.titulo || 'Índice' }))
      + p.cx({ c: 5, n: 8, topo: 24, ate: 186 }, s.map((x) => `<div class="oda-ind${s.length > 12 ? ' is-cheio' : ''}"><span class="oda-sec">${dois(x.numero)}</span><b>${esc(x.nome)}</b><span class="oda-sec">${dois(x.pagina)}</span></div>`).join('')
        || (p.editar ? '<div class="oda-aviso">O índice se monta sozinho: marque “Abre seção” nas páginas que começam uma parte.</div>' : ''))
      + p.cx({ c: 1, n: 3, base: 9 }, p.t('nota', 'apoio', 'Nota, se houver', { cls: 'oda-sec' })) + p.num();
  } },

  { id: 'texto', nome: 'Texto', variantes: [{ id: 'a', nome: 'Corrido' }, { id: 'b', nome: 'Frase' }], desenho: (p, v) => {
    if (v === 'b') return p.topoEsq() + p.topoDir() + p.cx({ c: 1, n: 12, topo: 62, ate: 168 }, p.t('titulo', 'capa', 'Uma afirmação curta, que dá para ler do outro lado da sala')) + p.cx({ c: 1, n: 5, base: 20, desde: 160 }, p.t('texto', 'corpo', 'O que sustenta a frase, em duas ou três linhas')) + p.num();
    const tem = p.modo !== 'final' || p.ctx.pagina.fotos?.foto1?.arq;
    return p.topoEsq() + p.topoDir() + p.cx({ c: 1, n: 9, topo: 22 }, p.t('titulo', 'titulo', 'Título da seção em até duas linhas'))
      + p.foto('foto1', 10, 118.3, 82.25, 71.7)
      + p.cx({ l: tem ? 104 : 57, larg: tem ? 183 : 230, base: 20, desde: 48, cls: 'oda-2col' }, p.t('texto', 'corpo', 'Texto corrido, em duas colunas que terminam juntas na base. O bloco cresce para cima conforme o texto aumenta.')) + p.num();
  } },

  { id: 'imagem', nome: 'Imagem', variantes: [{ id: 'a', nome: 'Uma' }, { id: 'b', nome: 'Duas' }], desenho: (p, v) => (v === 'b'
    ? p.foto('foto1', 0, 0, 146.1, 188) + p.foto('foto2', 151.1, 0, 146.1, 188) + p.cx({ c: 1, n: 5, topo: 193, ate: 206 }, p.t('legenda', 'apoio', 'Legenda da esquerda, em uma linha')) + p.cx({ c: 7, n: 4, topo: 193, ate: 206 }, p.t('legenda2', 'apoio', 'Legenda da direita, em uma linha'))
    : p.foto('foto1', 0, 0, 297.2, 188) + p.cx({ c: 1, n: 10, topo: 193, ate: 206 }, p.t('legenda', 'apoio', 'Legenda, em uma linha')))
    + p.num({ c: 11, n: 2, topo: 193, cls: 'oda-dir' }) },

  { id: 'divisor', nome: 'Divisor', abre: true, desenho: (p) => '<div class="oda-painel"></div>' + p.foto('foto1', 125, 0, 172.2, 210.1)
    + p.topoEsq(5, false)
    + p.cx({ c: 1, n: 5, topo: p.abaixoDoTopo, ate: 140 }, p.t('titulo', 'capa', 'Nome da seção')) + p.cx({ c: 1, n: 4, base: 20, desde: 145 }, p.t('texto', 'corpo', 'O que vem a seguir, em duas ou três linhas'))
    + p.cx({ c: 1, n: 2, base: 9 }, p.fixo('apoio', dois(p.ctx.n))) },

  { id: 'projeto', nome: 'Projeto', desenho: (p) => p.foto('foto1', 0, 0, 162.75, 210.1) + p.topoDir()
    + p.cx({ c: 8, n: 5, topo: 22, ate: 180 }, p.t('titulo', 'titulo', 'Nome do projeto') + `<div class="oda-linhas">${p.lista('linhas', linha).html}</div>`
      + `<div class="oda-sintese">${p.t('texto', 'corpo', 'Síntese do projeto em até dois parágrafos: o que foi pedido, qual foi a resposta e o que ela resolve')}</div>`)
    + p.cx({ c: 8, n: 4, base: 20 }, p.t('nota', 'apoio', 'Prêmio ou publicação, se houver', { cls: 'oda-sec' })) + p.num() },

  { id: 'processo', nome: 'Processo', variantes: [{ id: 'a', nome: 'Mosaico' }, { id: 'b', nome: 'Vertical' }], desenho: (p, v) => (v === 'b'
    ? p.foto('foto1', 10, 42, 136, 76) + p.foto('foto2', 151, 0, 65.5, 118) + p.foto('foto3', 221.5, 0, 75.7, 56.5) + p.foto('foto4', 221.5, 61.5, 75.7, 56.5)
    : p.foto('foto1', 10, 42, 136, 76) + p.foto('foto2', 151, 0, 146.2, 53) + p.foto('foto3', 151, 58, 65.5, 60) + p.foto('foto4', 221.5, 58, 75.7, 60))
    + p.topoEsq(6) + p.cx({ c: 1, n: 6, topo: 22, ate: 41 }, p.t('titulo', 'titulo', 'Processo')) + fichaTecnica(p) + p.num() },

  { id: 'grade', nome: 'Grade', desenho: (p) => {
    const l = p.lista('grade', (tt) => tt('nome', 'apoio', 'Nome do item', { uma: true, cls: 'oda-forte' }) + tt('texto', 'apoio', 'Descrição em até duas linhas', { cls: 'oda-sec' }));
    const lugar = (i) => [X(1 + 3 * (i % 4)), 52 + Math.floor(i / 4) * 70];
    return p.topoEsq() + p.topoDir() + p.cx({ c: 1, n: 7, topo: 22 }, p.t('titulo', 'titulo', 'Título da grade')) + p.cx({ c: 9, n: 4, topo: 23, ate: 50 }, p.t('texto', 'corpo', 'Texto curto, que explica o que a grade mostra'))
      + l.itens.map((s, pos) => { const [x, y] = lugar(pos); return p.foto(`grade${s.i}`, x, y, 65.5, 44) + p.cx({ l: x, larg: 65.5, topo: y + 46.5, ate: y + 66, cls: 'oda-item' }, s.html + l.acoes(s.i)); }).join('')
      + (l.mais ? p.cx({ l: lugar(l.n)[0], larg: 65.5, topo: lugar(l.n)[1] }, l.mais) : '') + p.num();
  } },

  { id: 'etapas', nome: 'Etapas', desenho: (p) => {
    const l = p.lista('etapas', (tt, i) => p.fixo('rotulo', dois(i + 1), 'oda-sec') + tt('nome', 'sub', 'Nome da etapa', { uma: true }) + tt('prazo', 'apoio', 'Prazo ou condição', { uma: true, cls: 'oda-sec' }) + tt('texto', 'corpo', 'O que acontece nesta etapa'));
    return p.foto('foto1', 162.75, 0, 134.5, 92) + p.topoEsq(6) + p.cx({ c: 1, n: 6, topo: 22, ate: 92 }, p.t('titulo', 'titulo', 'Título do processo em até duas linhas'))
      + p.cx({ l: 10, larg: 277, topo: 112, ate: 190, cls: 'oda-etapas' }, l.html).replace('style="', `style="--n:${l.itens.length};`)
      + p.cx({ c: 1, n: 8, base: 9 }, p.t('nota', 'apoio', 'Nota da página, se houver', { cls: 'oda-sec' })) + p.num();
  } },

  { id: 'comparacao', nome: 'Comparação', variantes: [{ id: 'a', nome: 'Duas' }, { id: 'b', nome: 'Três' }], desenho: (p, v) => (v === 'b'
    ? p.topoEsq() + p.topoDir() + p.cx({ c: 1, n: 9, topo: 22, ate: 64 }, p.t('titulo', 'titulo', 'Título em até duas linhas')) + comparacao(p, 3, { l: 10, larg: 277, topo: 70, ate: 196 })
    : '<div class="oda-painel"></div>' + p.topoEsq(5, false) + p.topoDir()
      + p.cx({ c: 1, n: 5, topo: p.abaixoDoTopo, ate: 140 }, p.t('titulo', 'titulo', 'Título em até três linhas')) + p.cx({ c: 1, n: 4, base: 20, desde: 145 }, p.t('texto', 'corpo', 'Como escolher entre as opções'))
      + comparacao(p, 2, { l: 136.75, larg: 150.25, topo: 24, ate: 196 })) + p.num() },

  { id: 'niveis', nome: 'Níveis', desenho: (p) => {
    const n = p.lista('niveis', (tt, i) => `<span class="oda-t oda-titulo">${i + 1}</span><div>${tt('nome', 'sub', 'Nome do nível', { uma: true })}${tt('texto', 'corpo', 'Descrição do nível')}</div>`);
    const d = p.lista('termos', (tt) => `<div class="oda-linha">${tt('rotulo', 'rotulo', 'Termo', { uma: true, cls: 'oda-sec' })}${tt('texto', 'corpo', 'Definição em uma ou duas linhas')}</div>`);
    return p.topoEsq() + p.topoDir() + p.cx({ c: 1, n: 5, topo: 22, ate: 70 }, p.t('titulo', 'titulo', 'Título em até três linhas')) + p.foto('foto1', 10, 74, 129.25, 116)
      + p.cx({ c: 7, n: 6, topo: 24, ate: 196 }, `<div class="oda-niveis">${p.t('rotulo1', 'rotulo', 'Níveis', { uma: true, cls: 'oda-sec' })}${n.html}</div>`
        + (d.html ? `<div class="oda-linhas">${p.t('rotulo2', 'rotulo', 'Definições', { uma: true, cls: 'oda-sec' })}${d.html}</div>` : '')) + p.num();
  } },

  { id: 'numeros', nome: 'Números', variantes: [{ id: 'a', nome: 'Grade' }, { id: 'b', nome: 'Com imagem' }], desenho: (p, v) => {
    const l = p.lista('numeros', (tt) => `${tt('v', 'capa', '00', { uma: true })}<div>${tt('nome', 'sub', 'O que é', { uma: true })}${tt('texto', 'apoio', 'O que este número conta, em uma linha', { cls: 'oda-sec' })}</div>`);
    if (v === 'b') return p.foto('foto1', 0, 0, 139.25, 210.1) + p.topoDir() + p.cx({ l: 146, larg: 141, topo: 22, ate: 60 }, p.t('titulo', 'titulo', 'Título em até três linhas')) + p.cx({ l: 146, larg: 141, base: 20, desde: 64, cls: 'oda-nums' }, l.html) + p.num();
    return p.topoEsq() + p.topoDir() + p.cx({ c: 1, n: 7, topo: 22 }, p.t('titulo', 'titulo', 'Título em até duas linhas')) + p.cx({ c: 9, n: 4, topo: 23, ate: 60 }, p.t('texto', 'corpo', 'O que estes números mostram'))
      + p.cx({ l: 10, larg: 277, base: 24, desde: 62, cls: 'oda-numg' }, l.html) + p.num();
  } },

  { id: 'linha', nome: 'Linha do tempo', desenho: (p) => {
    const l = p.lista('marcos', (tt) => tt('ano', 'titulo', '0000', { uma: true }) + tt('nome', 'sub', 'Nome do marco') + tt('texto', 'apoio', 'O que aconteceu, em até três linhas', { cls: 'oda-sec' }));
    const n = l.itens.length, w = (277 - 5 * (n - 1)) / n;
    return p.topoEsq() + p.topoDir() + p.cx({ c: 1, n: 7, topo: 22 }, p.t('titulo', 'titulo', 'Título em até duas linhas')) + p.cx({ c: 9, n: 4, topo: 23, ate: 58 }, p.t('texto', 'corpo', 'Texto curto, que resume o percurso'))
      + (n ? `<div class="oda-eixo" style="left:${mm(10)};top:${mm(112.7)}"></div>` : '')
      + l.itens.map((s, i) => { const x = 10 + i * (w + 5), h = Math.min(44, w * 0.78); return p.foto(`marcos${s.i}`, x, 104 - h, w, h) + `<div class="oda-no" style="left:${mm(x)};top:${mm(111.4)}"></div>` + p.cx({ l: x, larg: w, topo: 121, ate: 190, cls: 'oda-item oda-marco' }, s.html + l.acoes(s.i)); }).join('')
      + (l.mais ? p.cx({ c: 1, n: 3, base: 9 }, l.mais) : '') + p.num();
  } },

  { id: 'equipe', nome: 'Equipe', desenho: equipe },

  { id: 'lista', nome: 'Lista', desenho: (p) => {
    const l = p.lista('registros', (tt) => tt('ano', 'corpo', '0000', { uma: true, cls: 'oda-sec' }) + `<div>${tt('nome', 'corpo', 'Nome', { uma: true, cls: 'oda-forte' })}${tt('texto', 'apoio', 'Projeto ou categoria', { uma: true, cls: 'oda-sec' })}</div>` + tt('onde', 'apoio', 'Onde', { uma: true, cls: 'oda-dir' }));
    // na final, o grupo cuja primeira linha ficou vazia passa para a próxima
    const todos = p.ctx.pagina.listas?.registros || LISTAS.registros.itens;
    let dado = '';
    const h = l.itens.map((s) => {
      let k = s.i; while (k >= 0 && todos[k].g === undefined) k--;
      const g = k >= 0 && `${k}` !== dado ? p.t(`registros.${k}.g`, 'rotulo', 'Grupo', { uma: true, cls: 'oda-sec oda-grupo-nome', valor: todos[k].g }) : '';
      if (k >= 0) dado = `${k}`;
      return `${g}<div class="oda-reg oda-item">${s.html}${l.acoes(s.i)}</div>`;
    }).join('');
    return p.topoEsq() + p.topoDir() + p.cx({ c: 1, n: 4, topo: 22 }, p.t('titulo', 'titulo', 'Título em até três linhas')) + p.cx({ c: 1, n: 3, base: 20 }, p.t('texto', 'corpo', 'De que trata a lista, em uma ou duas linhas'))
      + p.cx({ c: 5, n: 8, topo: 24, ate: 197 }, h + l.mais + linhaMais(p, 'registros', 'g', 'grupo')) + p.num();
  } },

  { id: 'clientes', nome: 'Clientes', desenho: (p) => {
    const l = p.lista('clientes', (tt, i) => (p.ctx.pagina.fotos?.[`clientes${i}`]?.arq ? '' : tt('nome', 'sub', 'ou o nome', { uma: true })));
    const passo = l.itens.length > 12 ? 34 : 44, temFoto = (i) => p.ctx.pagina.fotos?.[`clientes${i}`]?.arq, temNome = (s) => String(s.x.nome || '').trim();
    return p.topoEsq() + p.topoDir() + p.cx({ c: 1, n: 7, topo: 22 }, p.t('titulo', 'titulo', 'Título em até duas linhas')) + p.cx({ c: 9, n: 4, topo: 23, ate: 60 }, p.t('texto', 'corpo', 'Com quem o estúdio trabalha, e em que tipo de projeto'))
      + l.itens.map((s, pos) => { const x = X(1 + 3 * (pos % 4)), y = 62 + Math.floor(pos / 4) * passo, so = !temNome(s);
        return `<div class="oda-cli oda-item" style="left:${mm(x)};top:${mm(y)};width:${mm(65.5)};height:${mm(passo - 5)}"><div${so && !temFoto(s.i) ? ' class="is-baixo"' : ''}>${s.html}</div>${l.acoes(s.i)}</div>` + (so || temFoto(s.i) ? p.foto(`clientes${s.i}`, x + 10.75, y + (passo - 5) / 2 - (temFoto(s.i) ? 10 : 13), 44, temFoto(s.i) ? 20 : 16, { fixa: true, cls: 'oda-logocli' }) : ''); }).join('')
      + (l.mais ? p.cx({ c: 1, n: 3, base: 9 }, l.mais) : '') + p.num();
  } },

  { id: 'desenho', nome: 'Desenho', desenho },
  { id: 'tabela', nome: 'Tabela', variantes: [{ id: 'a', nome: 'Em cima' }, { id: 'b', nome: 'Ao lado' }], desenho: tabela },
  { id: 'crono', nome: 'Cronograma', desenho: cronograma },

  { id: 'contato', nome: 'Contato', desenho: (p) => p.foto('foto1', 0, 0, 162.75, 210.1)
    + p.cx({ c: 8, n: 5, topo: 22, ate: 110 }, p.t('titulo', 'titulo', 'Chamada final em até duas linhas') + p.t('texto', 'corpo', 'Próximo passo para quem leu', { cls: 'oda-abaixo' }))
    + p.cx({ c: 8, n: 5, base: 48 }, `<div class="oda-linhas">${contato(p)}</div>`) + p.svg(p.ctx.rec.completo, X(8), `bottom:${mm(20)}`, 53) },
];
// em que grupo cada um aparece, e em que ordem, ao escolher
const ORDEM = { Estrutura: 'capa indice divisor contato', 'Conteúdo': 'texto imagem grade lista', 'Estúdio': 'numeros linha equipe clientes', Projeto: 'projeto desenho processo', Dados: 'tabela crono etapas comparacao niveis' };
for (const [g, ids] of Object.entries(ORDEM)) ids.split(' ').forEach((id) => { MODELOS.find((m) => m.id === id).grupo = g; });
export const doGrupo = (g) => ORDEM[g].split(' ').map(modelo);
export const modelo = (id) => MODELOS.find((m) => m.id === id) || MODELOS[2];

let conta = 0;
export const idNovo = () => `p${Date.now().toString(36)}${(conta++).toString(36)}`;
export const novaPagina = (id, extra = {}) => ({ id: idNovo(), modelo: id, variante: 'a', fundo: modelo(id).fundo || 'principal', abre: modelo(id).abre ? { nome: '' } : null, campos: {}, listas: {}, fotos: {}, ...extra });

// ---- desenhar -------------------------------------------------------------------
// o esquema de cor do fundo e os estilos de texto da marca, na menor medida
export function vestir(el, rec, fundo) {
  const mae = rec.marca.nucleos.find((n) => n.marca_mae);
  el.dataset.esquema = mae.esquemas[fundo === 'secundario' ? 'secundario' : 'principal'];
  for (const e of rec.marca.tipografia?.find((x) => x.id === 'odisse')?.estilos || []) {
    if (['subtitulo', 'introducao', 'corpo', 'apoio', 'rotulo'].includes(e.id)) el.style.setProperty(`--doc-${e.id}`, `${e.peso} ${e.corpo[0]}px/${e.entrelinha / 100} '${e.fonte}', Arial, sans-serif`);
  }
}
export function desenharPagina(pag, ctx, modo = 'final') {
  const m = modelo(pag.modelo), el = document.createElement('div');
  el.className = `oda-pagina is-${modo}`;
  vestir(el, ctx.rec, pag.fundo);
  el.innerHTML = m.desenho(pecas(pag, { ...ctx, pagina: pag }, modo), pag.variante || 'a');
  return el;
}

// caixas de texto que passaram do espaço do modelo (o elemento precisa estar na página); marca cada uma com is-estoura
export function conferirPagina(el) {
  const base = el.getBoundingClientRect(), k = base.height / A || 1;
  return [...el.querySelectorAll('.oda-cx')].filter((c) => {
    const q = c.getBoundingClientRect(), topo = (q.top - base.top) / k, fim = (q.bottom - base.top) / k;
    const passou = (c.dataset.ate && fim > Number(c.dataset.ate) + 2) || (c.dataset.desde && topo < Number(c.dataset.desde) - 2);
    c.classList.toggle('is-estoura', !!passou);
    return passou;
  });
}
