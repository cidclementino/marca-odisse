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
//     fotos: { foto1: { arq, x: 50, y: 50, z: 1, inteira: false } } }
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
function pecas(pag, ctx, modo) {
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
  const foto = (k, l, topo, larg, alt) => {
    const f = pag.fotos?.[k], u = f?.arq && ctx.foto ? ctx.foto(f.arq) : '';
    if (!f?.arq && modo === 'final') return '';
    const pos = `left:${mm(l)};top:${mm(topo)};width:${mm(larg)};height:${mm(alt)}`;
    const x = f?.x ?? 50, y = f?.y ?? 50, z = f?.z ?? 1;
    const img = u ? `<img src="${esc(u)}" alt="" data-enquadro class="${f.inteira ? 'is-inteira' : ''}" style="--x:${x}%;--y:${y}%;--z:${z}">` : '';
    return `<div class="oda-foto${f?.arq ? '' : ' is-vazia'}" style="${pos}"${editar ? ` data-foto="${k}"` : ''}>${img}</div>`;
  };
  // lista: os itens vêm da página ou, se ela ainda não tem, do modelo. Na final, item sem conteúdo não sai.
  const lista = (k, um) => {
    const def = LISTAS[k], itens = pag.listas?.[k] || def.itens;
    const cheio = (x) => Object.entries(x).some(([c, v]) => c !== 'rotulo' && String(v || '').trim());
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
  const tituloCapa = esc(ctx.titulo || (modo === 'final' ? '' : 'Título da apresentação')), titulo = tituloCapa.replace(/\s+/g, ' ');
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

// ---- listas: itens com que o modelo nasce, e quantos cabem -------------------------
const rot = (...r) => r.map((rotulo) => ({ rotulo }));
const vazios = (n) => Array.from({ length: n }, () => ({}));
export const LISTAS = {
  linhas: { um: 'linha', min: 0, max: 5, itens: rot('Cliente', 'Cidade', 'Ano') },
  ficha: { um: 'campo', min: 1, max: 6, itens: rot('Problema', 'O que entregamos', 'Técnicas', 'Prazo', 'Entregáveis', 'Formato do serviço') },
  grade: { um: 'item', min: 1, max: 8, foto: true, itens: vazios(8) },
  etapas: { um: 'etapa', min: 2, max: 5, itens: vazios(4) },
  criterios: { um: 'linha', min: 1, max: 5, itens: rot('O que é', 'Formato', 'Entrega', 'Valor') },
  niveis: { um: 'nível', min: 1, max: 5, itens: vazios(3) },
  termos: { um: 'definição', min: 0, max: 4, itens: vazios(3) },
};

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
const contato = (p) => {
  const o = p.ctx.rec.marca, c = o.contato || {}, e = o.endereco || {}, url = o.sites?.institucional || '';
  const item = (a, html) => (html ? `<div class="oda-linha">${p.fixo('rotulo', a, 'oda-sec')}${p.fixo('corpo', html)}</div>` : '');
  return item('WhatsApp', c.telefone && `<a href="${esc(c.whatsapp_link || '')}"><b>${esc(c.telefone)}</b></a>`)
    + item('E-mail', c.email && `<a href="mailto:${esc(c.email)}"><b>${esc(c.email)}</b></a>`)
    + item('Site', url && `<a href="${esc(url)}"><b>${esc(url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</b></a>`)
    + item('Endereço', [e.logradouro, [e.bairro, [e.cidade, e.uf].filter(Boolean).join(' – ')].filter(Boolean).join(', ')].filter(Boolean).map(esc).join('<br>'));
};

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

  { id: 'texto', nome: 'Texto', desenho: (p) => {
    const tem = p.modo !== 'final' || p.ctx.pagina.fotos?.foto1?.arq;
    return p.topoEsq() + p.topoDir() + p.cx({ c: 1, n: 9, topo: 22 }, p.t('titulo', 'titulo', 'Título da seção em até duas linhas'))
      + p.foto('foto1', 10, 118.3, 82.25, 71.7)
      + p.cx({ l: tem ? 104 : 57, larg: tem ? 183 : 230, base: 20, desde: 48, cls: 'oda-2col' }, p.t('texto', 'corpo', 'Texto corrido, em duas colunas que terminam juntas na base. O bloco cresce para cima conforme o texto aumenta.')) + p.num();
  } },

  { id: 'imagem', nome: 'Imagem', desenho: (p) => p.foto('foto1', 0, 0, 297.2, 188)
    + p.cx({ c: 1, n: 10, topo: 193, ate: 206 }, p.t('legenda', 'apoio', 'Legenda, em uma linha')) + p.num({ c: 11, n: 2, topo: 193, cls: 'oda-dir' }) },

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

  { id: 'contato', nome: 'Contato', desenho: (p) => p.foto('foto1', 0, 0, 162.75, 210.1)
    + p.cx({ c: 8, n: 5, topo: 22, ate: 110 }, p.t('titulo', 'titulo', 'Chamada final em até duas linhas') + p.t('texto', 'corpo', 'Próximo passo para quem leu', { cls: 'oda-abaixo' }))
    + p.cx({ c: 8, n: 5, base: 48 }, `<div class="oda-linhas">${contato(p)}</div>`) + p.svg(p.ctx.rec.completo, X(8), `bottom:${mm(20)}`, 53) },
];
export const modelo = (id) => MODELOS.find((m) => m.id === id) || MODELOS[2];

let conta = 0;
export const idNovo = () => `p${Date.now().toString(36)}${(conta++).toString(36)}`;
export const novaPagina = (id, extra = {}) => ({ id: idNovo(), modelo: id, variante: 'a', fundo: modelo(id).fundo || 'principal', abre: modelo(id).abre ? { nome: '' } : null, campos: {}, listas: {}, fotos: {}, ...extra });

// ---- desenhar -------------------------------------------------------------------
export function desenharPagina(pag, ctx, modo = 'final') {
  const m = modelo(pag.modelo), el = document.createElement('div');
  const mae = ctx.rec.marca.nucleos.find((n) => n.marca_mae);
  el.className = `oda-pagina is-${modo}`;
  el.dataset.esquema = mae.esquemas[pag.fundo === 'secundario' ? 'secundario' : 'principal'];
  for (const e of ctx.rec.marca.tipografia?.find((x) => x.id === 'odisse')?.estilos || []) {
    if (['subtitulo', 'corpo', 'apoio', 'rotulo'].includes(e.id)) el.style.setProperty(`--doc-${e.id}`, `${e.peso} ${e.corpo[0]}px/${e.entrelinha / 100} '${e.fonte}', Arial, sans-serif`);
  }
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
