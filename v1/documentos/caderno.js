// Cadernos Odisse — v1. Folhas A4 na vertical (794 × 1123 px), para ler sem ninguém explicando: release, material para
// corretores, dossiê. Entre o documento (texto que corre) e a apresentação (páginas montadas com modelos).
//
//   <link rel="stylesheet" href="https://marca.odisse.com.br/v1/documentos/caderno.css">
//   import { MODELOS, novaPagina, desenharPagina, medir } from 'https://marca.odisse.com.br/v1/documentos/caderno.js';
//   const el = desenharPagina(pagina, ctx, 'final');   // .odc-folhas com uma ou mais .odc-pagina dentro
//   PDF: pdfDasPaginas(folhas, { orientacao: 'portrait' }), em pdf.js
//
// A página é a mesma das apresentações (apresentacao.js): { id, modelo, variante, fundo, abre, campos, listas, fotos }.
// Nos modelos de texto corrido (`fluxo`: abertura e texto) ela ocupa quantas folhas precisar. O texto são blocos, em
// listas.blocos: { id, tipo, texto, lat, modo }
//   tipo   texto · item · numero · nota · citacao · imagem (foto em fotos[id]; larga, alta)
//          tabela (cols, tab, total; titulo e nota saem quando existem; forte = primeira coluna em negrito)
//          caixa: item de verificação (feito = marcado; nota = a explicação, menor)
//          trecho: texto pronto para copiar, num fundo claro; os seguidos, sem lateral, formam um só, com a conta de letras ao lado
//   lat    o que fica na lateral, ao lado do bloco; modo 'nota' = apoio, sem modo = subtítulo. Na imagem é a legenda.
// Quantas folhas cada página ocupa só se sabe desenhando: medir(paginas, ctx) antes de pedir o índice ou os números.
//
// A página Núcleos precisa de ctx.rec.nucleos: rec.nucleos = await lerNucleos(), de documentos.js.
//
// Estilos de texto: os da marca; Cad_citação (Coda 22/32) em caderno.css. Grade: três módulos de 222 px, 24 px entre eles.

import { rico, cortar } from './documentos.js';
import { pecas, vestir, contato, colunas, nomeDaSecao, idNovo, itensDaLista as itensApr } from './apresentacao.js';

export { nomeDaSecao, idNovo };
export const L = 794, A = 1123, VAO = 24;
const X = (c) => 40 + (c - 1) * 246, W = (n) => n * 246 - 24;
const FIM = 1044; // até onde o texto corre; abaixo, o número da folha
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dois = (n) => String(n).padStart(2, '0');
const limpo = (t) => String(t ?? '').replace(/\*\*([\s\S]+?)\*\*/g, '$1');
const cheio = (v) => String(v ?? '').trim();
const endereco = (u) => String(u || '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

const rot = (...r) => r.map((rotulo) => ({ rotulo }));
const vazios = (n) => Array.from({ length: n }, () => ({}));
export const LISTAS = {
  blocos: { um: 'bloco', min: 1, max: 400, itens: [{ id: 'b0', tipo: 'texto' }] },
  linhas: { um: 'linha', min: 0, max: 8, itens: rot('Local', 'Área', 'Ano', 'Fase') },
  numeros: { um: 'número', min: 1, max: 4, itens: vazios(3) },
  etapas: { um: 'etapa', min: 2, max: 8, itens: vazios(4) },
  perguntas: { um: 'pergunta', min: 1, max: 8, itens: vazios(5) },
  equipe: { um: 'pessoa', min: 1, max: 4, itens: vazios(2) },
};
export const itensDaLista = (pag, k) => (LISTAS[k] ? pag.listas?.[k] || LISTAS[k].itens : itensApr(pag, k));
// modelos em que a quantidade de itens se escolhe no painel
export const QUANTIDADE = { etapas: 'etapas', numeros: 'numeros', perguntas: 'perguntas' };

// ---- folhas, números e seções ---------------------------------------------------
const medidas = new Map(); // id da página → { chave, n }
export const quantasFolhas = (p) => medidas.get(p.id)?.n || 1;
export const numeroDe = (paginas, i) => 1 + paginas.slice(0, i).reduce((s, p) => s + quantasFolhas(p), 0);
export function secoes(paginas) {
  const s = [];
  paginas.forEach((p, i) => { if (p.abre) s.push({ numero: s.length + 1, nome: nomeDaSecao(p), pagina: numeroDe(paginas, i), indice: i }); });
  return s;
}
// conta as folhas das páginas de texto que mudaram; true se algum número mudou de lugar
export function medir(paginas, ctx) {
  let mudou = false;
  for (const p of paginas) {
    if (!modelo(p.modelo).fluxo) { if (medidas.get(p.id)?.n > 1) mudou = true; medidas.delete(p.id); continue; }
    const chave = JSON.stringify([p.modelo, p.variante, p.campos, p.listas?.blocos, Object.keys(p.fotos || {}).filter((k) => p.fotos[k]?.arq)]), antes = medidas.get(p.id);
    if (antes?.chave === chave) continue;
    const n = desenharPagina(p, { ...ctx, paginas: [], n: 1, foto: () => '' }, 'final').children.length;
    if (n !== (antes?.n || 1)) mudou = true;
    medidas.set(p.id, { chave, n });
  }
  return mudou;
}
const GRADE = { k: 1, X, W, LISTAS, itensDaLista, secoes, semTitulo: 'Título do caderno' };

// ---- peças comuns ----------------------------------------------------------------
const topo = (p, n = 2) => p.cx({ c: 1, n, topo: 37 }, p.fixo('rotulo', p.tituloCapa.replace(/\s+/g, ' '), 'oda-sec'));
function daSecao(p) {
  const s = p.ss.filter((x) => x.pagina <= p.ctx.n).at(-1);
  return p.cx({ c: 3, n: 1, topo: 37, cls: 'oda-dir' }, p.fixo('rotulo', s ? `${dois(s.numero)} — ${esc(s.nome)}` : '', 'oda-sec'));
}
const num = (p, cls = 'oda-sec') => p.cx({ c: 3, n: 1, base: 34, cls: 'oda-dir' }, p.fixo('apoio', dois(p.ctx.n), cls));
const tem = (p, k = 'foto1') => p.modo !== 'final' || p.ctx.pagina.fotos?.[k]?.arq;
const linha = (tt) => `<div class="oda-linha">${tt('rotulo', 'rotulo', 'Rótulo', { uma: true, cls: 'oda-sec' })}${tt('texto', 'corpo', 'Texto')}</div>`;
// o Coda não tem o ² alto: ele sobe à mão
const alto = (h) => h.replace(/[²³]/g, (c) => `<sup>${c === '²' ? 2 : 3}</sup>`);
const meta = (p) => [p.ctx.para && `Para ${esc(p.ctx.para).replace(/\n/g, '<br>')}`, esc(p.ctx.tipo), esc(p.ctx.ano)].filter(Boolean).join('<br>');

// ---- modelos de uma folha ---------------------------------------------------------
export const GRUPOS = ['Estrutura', 'Texto', 'Respiro', 'Estúdio e projeto'];
export const MODELOS = [
  { id: 'capa', nome: 'Capa', fundo: 'secundario', grupo: GRUPOS[0], desenho: (p) => {
    const f = tem(p), y = f ? 600 : 40;
    return p.foto('foto1', 0, 0, L, 560) + p.svg(p.ctx.rec.completo, 40, `top:${y}px`, 200)
      + p.cx({ c: 3, n: 1, topo: y + 4, cls: 'oda-dir' }, p.fixo('rotulo', meta(p), 'oda-sec'))
      + p.cx({ c: 1, n: 1, topo: y + 98, ate: 900 }, p.t('texto', 'corpo', 'O que é, e para quem, em até três linhas'))
      + p.cx({ c: 1, n: 3, base: 34, desde: f ? 780 : 260 }, p.fixo('capa', p.tituloCapa));
  } },
  { id: 'abertura', nome: 'Abertura', fluxo: true, grupo: GRUPOS[0] },
  { id: 'indice', nome: 'Índice', automatico: true, grupo: GRUPOS[0], desenho: (p) => {
    const s = p.modo === 'exemplo' ? ['O estúdio', 'Projetos', 'Como trabalhamos', 'Contato'].map((nome, i) => ({ numero: i + 1, nome, pagina: i * 3 + 3 })) : p.ss;
    return topo(p) + p.cx({ c: 1, n: 1, topo: 83 }, p.t('titulo', 'titulo', 'Índice', { valor: p.ctx.pagina.campos?.titulo || 'Índice' }))
      + p.cx({ c: 2, n: 2, topo: 87, ate: tem(p) ? 580 : 1040 }, s.map((x) => `<div class="odc-ind${s.length > 8 ? ' is-cheio' : ''}"><span class="oda-sec">${dois(x.numero)}</span><b>${esc(x.nome)}</b><span class="oda-sec">${dois(x.pagina)}</span></div>`).join('')
        || (p.editar ? '<div class="oda-aviso">O índice se monta sozinho: marque “Abre seção” nas páginas que começam uma parte.</div>' : ''))
      + p.foto('foto1', 286, 600, 508, 523) + p.cx({ c: 1, n: 1, base: 34 }, p.fixo('apoio', dois(p.ctx.n), 'oda-sec'));
  } },
  { id: 'contato', nome: 'Contato', grupo: GRUPOS[0], desenho: (p) => {
    const y = tem(p) ? 600 : 83;
    return p.foto('foto1', 0, 0, L, 560) + p.cx({ c: 1, n: 3, topo: y, ate: y + 420, cls: 'odc-vai' }, p.t('titulo', 'titulo', 'Chamada final em até duas linhas')
      + `<div class="odc-fil"><div></div><div class="odc-vai">${p.t('texto', 'intro', 'Próximo passo para quem leu')}<div>${contato(p)}</div></div></div>`)
      + p.svg(p.ctx.rec.mao, 41, 'bottom:37px', 44);
  } },

  { id: 'texto', nome: 'Texto', fluxo: true, grupo: GRUPOS[1], variantes: [{ id: 'a', nome: 'Título' }, { id: 'b', nome: 'Imagem' }, { id: 'c', nome: 'Continua' }] },
  { id: 'perguntas', nome: 'Perguntas', grupo: GRUPOS[1], desenho: (p) => {
    const l = p.lista('perguntas', (tt) => tt('nome', 'sub', 'Pergunta?') + tt('texto', 'corpo', 'Resposta, em duas a quatro linhas'));
    return topo(p) + daSecao(p) + p.cx({ c: 1, n: 3, topo: 83, ate: 170 }, p.t('titulo', 'titulo', 'Título das perguntas')) + p.cx({ c: 1, n: 3, topo: 190, ate: 1040, cls: 'odc-perguntas' }, l.html) + num(p);
  } },

  { id: 'frase', nome: 'Frase', grupo: GRUPOS[2], bege: true, desenho: (p) => topo(p).replace(' oda-sec', '')
    + p.cx({ c: 1, n: 3, topo: 230, ate: 900 }, p.t('titulo', 'capa', 'Uma afirmação curta, que se lê de longe')) + p.cx({ c: 2, n: 2, base: 78, desde: 880 }, p.t('texto', 'corpo', 'O que sustenta a frase, em duas ou três linhas')) + num(p, '') },
  { id: 'imagem', nome: 'Imagem', grupo: GRUPOS[2], variantes: [{ id: 'a', nome: 'Uma' }, { id: 'b', nome: 'Duas' }], desenho: (p, v) => (v === 'b'
    ? p.foto('foto1', 0, 0, L, 502) + p.foto('foto2', 0, 521, L, 502) + p.cx({ c: 1, n: 1, topo: 1045, ate: 1095 }, p.t('legenda', 'apoio', 'Legenda de cima')) + p.cx({ c: 2, n: 1, topo: 1045, ate: 1095 }, p.t('legenda2', 'apoio', 'Legenda de baixo'))
    : p.foto('foto1', 0, 0, L, 1026) + p.cx({ c: 1, n: 2, topo: 1045, ate: 1095 }, p.t('legenda', 'apoio', 'Legenda, em uma ou duas linhas'))) + num(p) },

  { id: 'projeto', nome: 'Projeto', grupo: GRUPOS[3], desenho: (p) => {
    const f = tem(p), y = f ? 680 : 83;
    return p.foto('foto1', 0, 0, L, 640) + (f ? '' : topo(p) + daSecao(p)) + p.cx({ c: 1, n: 3, topo: y, ate: y + 42 }, p.t('titulo', 'titulo', 'Nome do projeto'))
      + p.cx({ c: 1, n: 1, topo: y + 72, ate: 1060, cls: 'odc-ficha' }, p.lista('linhas', linha).html)
      + p.cx({ c: 2, n: 2, topo: y + 80, ate: 1060 }, p.t('texto', 'corpo', 'Síntese do projeto: o que foi pedido, qual foi a resposta e o que ela resolve. Até três parágrafos curtos.'))
      + p.cx({ c: 2, n: 1, base: 34 }, p.t('nota', 'apoio', 'Prêmio ou publicação', { cls: 'oda-sec' })) + num(p);
  } },
  { id: 'numeros', nome: 'Números', grupo: GRUPOS[3], desenho: (p) => {
    const l = p.lista('numeros', (tt) => `<div>${tt('nome', 'sub', 'O que é', { uma: true })}${tt('texto', 'apoio', 'O que este número conta', { cls: 'oda-sec' })}</div>${p.editar ? tt('v', 'capa', '00', { uma: true }) : alto(tt('v', 'capa', '00'))}`);
    return topo(p) + daSecao(p) + p.cx({ c: 1, n: 3, topo: 83, ate: 170 }, p.t('titulo', 'titulo', 'Título em até duas linhas')) + p.cx({ c: 1, n: 3, topo: 190, ate: 606, cls: 'odc-numeros' }, l.html)
      + p.foto('foto1', 0, 610, L, 413) + p.cx({ c: 1, n: 2, topo: 1045, ate: 1095 }, p.t('legenda', 'apoio', 'Legenda da imagem')) + num(p);
  } },
  { id: 'etapas', nome: 'Etapas', grupo: GRUPOS[3], variantes: [{ id: 'a', nome: 'Com número' }, { id: 'b', nome: 'Sem número' }], desenho: (p, v) => {
    const l = p.lista('etapas', (tt, i) => (v === 'b' ? '' : p.fixo('titulo', String(i + 1))) + `<div class="odc-passo">${tt('nome', 'sub', 'Nome da etapa', { uma: true })}${tt('texto', 'corpo', 'O que acontece nesta etapa')}${tt('prazo', 'apoio', 'Prazo ou condição', { uma: true, cls: 'oda-sec' })}</div>`);
    return '<div class="odc-painel"></div>' + p.cx({ c: 1, larg: 206, topo: 37 }, p.fixo('rotulo', p.tituloCapa.replace(/\s+/g, ' '))) + daSecao(p)
      + p.cx({ c: 1, larg: 206, topo: 96, ate: 800 }, p.t('titulo', 'titulo', 'Título das etapas')) + p.cx({ c: 1, larg: 198, base: 78, desde: 800 }, p.t('texto', 'corpo', 'O que vale para todas'))
      + p.cx({ c: 2, n: 2, topo: 96 }, `<div class="odc-etapas${v === 'b' ? ' sem-numero' : ''}${l.itens.length > 6 ? ' is-cheio' : ''}">${l.html}</div>`) + num(p);
  } },
  // os núcleos que existirem na Marca, com o que está escrito lá; a altura de cada faixa se divide entre eles
  { id: 'nucleos', nome: 'Núcleos', grupo: GRUPOS[3], daMarca: true, desenho: (p) => {
    const ns = p.ctx.rec.nucleos || [], y = 263, alt = (A - y) / (ns.length || 1), lado = Math.min(112, Math.round(alt * 0.56));
    const avatar = (no) => {
      if (!no) return '';
      const s = no.cloneNode(true), q = (no.getAttribute('data-caixa') || no.getAttribute('viewBox')).trim().split(/[\s,]+/).map(Number), k = lado / Math.max(q[2], q[3]);
      s.setAttribute('viewBox', q.join(' ')); s.setAttribute('style', `width:${Math.round(q[2] * k * 10) / 10}px;height:${Math.round(q[3] * k * 10) / 10}px`);
      return s.outerHTML;
    };
    return topo(p) + daSecao(p) + p.cx({ c: 1, n: 3, topo: 83, ate: 140 }, p.t('titulo', 'titulo', 'Título dos núcleos')) + p.cx({ c: 2, n: 2, topo: 147, ate: 250 }, p.t('texto', 'intro', 'O que eles têm em comum, em até três linhas'))
      + ns.map((n, i) => { const t = Math.round(y + i * alt), h = Math.round(y + (i + 1) * alt) - t;
        return `<div class="odc-faixa" data-esquema="${esc(n.esquema)}" style="top:${t}px;height:${h}px">${avatar(n.avatar)}</div>`
          + p.cx({ c: 2, n: 2, topo: t, ate: t + h, cls: `odc-nucleo${alt < 165 ? ' is-cheio' : ''}` }, p.fixo('sub', esc(n.nome)) + (p.fixo('corpo', esc(n.descricao)) || (p.editar ? p.fixo('corpo', 'Sem texto na Marca', 'oda-sec') : '')) + p.fixo('apoio', esc(endereco(n.link)), 'oda-sec')); }).join('') + num(p);
  } },
  { id: 'equipe', nome: 'Equipe', grupo: GRUPOS[3], desenho: (p) => {
    const y = tem(p) ? 600 : 83;
    return p.foto('foto1', 0, 0, L, 560) + (tem(p) ? '' : topo(p) + daSecao(p)) + p.cx({ c: 1, n: 3, topo: y, ate: y + 42 }, p.t('titulo', 'titulo', 'Quem responde pelo projeto'))
      + p.cx({ c: 1, n: 1, topo: y + 68, ate: 1060, cls: 'odc-pessoas' }, p.lista('equipe', (tt) => tt('nome', 'sub', 'Nome da pessoa', { uma: true }) + tt('cargo', 'corpo', 'Cargo', { uma: true }) + tt('texto', 'apoio', 'Registro ou formação', { cls: 'oda-sec' })).html)
      + p.cx({ c: 2, n: 2, topo: y + 68, ate: 1060 }, p.t('texto', 'corpo', 'Quem são e o que fazem, em até três parágrafos')) + num(p);
  } },
];
export const modelo = (id) => MODELOS.find((m) => m.id === id) || MODELOS.find((m) => m.id === 'texto');
export const doGrupo = (g) => MODELOS.filter((m) => m.grupo === g);
export const novoBloco = (tipo = 'texto', extra = {}) => ({ id: idNovo().replace('p', 'b'), tipo, ...(tipo === 'tabela' ? { titulo: '', forte: true, cols: [{ t: '' }, { t: '' }, { t: '' }], tab: [['', '', ''], ['', '', '']] } : { texto: '' }), ...extra });
export const novaPagina = (id, extra = {}) => ({ id: idNovo(), modelo: id, variante: 'a', fundo: modelo(id).fundo || 'principal', abre: null, campos: {},
  listas: modelo(id).fluxo ? { blocos: [novoBloco()] } : {}, fotos: {}, ...extra });

// ---- texto corrido -----------------------------------------------------------------
const EXEMPLO = [
  { id: 'e1', tipo: 'texto', lat: 'Subtítulo', texto: 'Parágrafo de texto corrido. O subtítulo fica ao lado do trecho que ele nomeia, e o texto passa sozinho de uma folha para a outra quando não cabe.' },
  { id: 'e2', tipo: 'imagem', lat: 'Legenda da imagem' },
  { id: 'e3', tipo: 'texto', texto: 'Outro parágrafo, que continua depois da imagem, na mesma coluna. A leitura não para: imagem, lista, tabela e citação entram entre os parágrafos.' },
  { id: 'e4', tipo: 'texto', lat: 'Outro subtítulo', texto: 'Mais um trecho de texto, com duas ou três linhas, para mostrar a medida da coluna e a distância entre os blocos da página.' },
];
const ALTURA = { baixa: 0.5, media: 2 / 3, alta: 1.15 }; // da largura

// blocos → unidades de paginação: { el, texto?, faz? (refaz com um pedaço do texto), com (não fica sozinha na base) }
function unidades(p, pag) {
  const bs = p.modo === 'exemplo' ? EXEMPLO.slice(pag.modelo === 'abertura' ? 2 : 0) : itensDaLista(pag, 'blocos'), us = [], editar = p.modo === 'editar';
  const el = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; };
  const legenda = pag.modelo === 'abertura' ? p.t('legenda', 'apoio', 'Legenda da imagem', { cls: 'oda-sec is-legenda' }) : '';
  const semLat = (b) => ['citacao', 'tabela'].includes(b?.tipo) || (b?.tipo === 'imagem' && b.larga);
  if (legenda && semLat(bs[0])) us.push({ el: el(`<div class="odc-fil"><div class="odc-lat">${legenda}</div><div></div></div>`) });
  let n = 0;
  bs.forEach((b, i) => {
    const c = `blocos.${i}`, lat = (ph, cls = '') => (p.modo === 'exemplo' && !b.lat ? '' : p.t(`${c}.lat`, b.tipo === 'imagem' || b.modo === 'nota' ? 'apoio' : 'sub', ph, { valor: b.lat ?? '', cls: `${b.tipo === 'imagem' || b.modo === 'nota' ? 'oda-sec' : ''}${cls}`.trim() }));
    const marca = (x) => { x.dataset.b = b.id; return x; };
    n = b.tipo === 'numero' ? n + 1 : 0;
    if (b.tipo === 'imagem') {
      if (p.modo === 'final' && !pag.fotos?.[b.id]?.arq) return;
      const larg = b.larga ? W(3) : W(2), foto = p.foto(b.id, 0, 0, larg, Math.round((b.larga ? W(3) * 0.75 : W(2)) * (ALTURA[b.altura] || ALTURA.media)), { solta: true });
      us.push({ el: marca(el(b.larga ? `<div>${foto}<div class="odc-legenda">${lat('Legenda', ' is-legenda')}</div></div>`
        : `<div class="odc-fil"><div class="odc-lat">${!i ? legenda : ''}${lat('Legenda', ' is-legenda')}</div><div>${foto}</div></div>`)) });
      return;
    }
    if (b.tipo === 'tabela') {
      const cols = b.cols || [], linhas = (b.tab || []).map((r, l) => ({ r, l })).filter(({ r }) => p.modo !== 'final' || r.some(cheio));
      if (p.modo === 'final' && !linhas.length) return;
      const larg = cols.map((x, j) => Math.min(34, Math.max(9, cheio(x.t).length * 1.2, ...(b.tab || []).map((r) => limpo(r[j]).length))));
      const cel = (ch, j, estilo, ph, v) => p.t(`${c}.${ch}`, estilo, ph, { valor: v || '', cls: `${cols[j].dir ? 'oda-dir' : ''}${estilo === 'rotulo' ? ' oda-sec' : b.forte && !j ? ' oda-forte' : ''}`.trim() }) || '<div></div>';
      const fila = (cls, cels) => `<div class="odc-tl ${cls}" style="--cols:${colunas(larg, cols.map((x) => x.t), b.tab || [], W(3) - 24 * cols.length)}">${cels}</div>`;
      const cab = cols.some((x) => cheio(x.t)) || p.modo !== 'final' ? fila('is-cab', cols.map((x, j) => cel(`h${j}`, j, 'rotulo', 'Coluna', x.t)).join('')) : '';
      // título e nota: no editor aparecem quando a tabela os tem, mesmo vazios; na folha pronta, só escritos
      const tit = b.titulo != null && p.t(`${c}.titulo`, 'sub', 'Título da tabela', { valor: b.titulo, uma: true }), nota = b.nota != null && p.t(`${c}.nota`, 'apoio', 'Fonte, ressalva ou revisão', { valor: b.nota, cls: 'oda-sec' });
      if (tit) us.push({ el: marca(el(`<div class="odc-tt">${tit}</div>`)), com: true, abre: true });
      if (cab) us.push({ el: marca(el(cab)), com: true, abre: !tit });
      linhas.forEach(({ r, l }, k) => us.push({ cab, abre: !cab && !tit && !k, com: (b.total && k === linhas.length - 2) || (!!nota && k === linhas.length - 1), el: marca(el(fila(b.total && k === linhas.length - 1 ? 'is-total' : b.total && k === linhas.length - 2 ? 'is-antes' : '', cols.map((x, j) => cel(`r${l}c${j}`, j, 'corpo', 'Texto', r[j])).join('')))) }));
      if (nota) us.push({ el: marca(el(`<div class="odc-tn">${nota}</div>`)) });
      return;
    }
    if (p.modo === 'final' && !cheio(b.texto) && !cheio(b.lat) && !(b.tipo === 'caixa' && cheio(b.nota))) return;
    const junto = !cheio(b.lat) && bs[i - 1]?.tipo === b.tipo; // continua o grupo de cima
    if (b.tipo === 'caixa') {
      const quadro = `<span class="odc-caixa"${editar ? ` data-feito="${i}" title="${b.feito ? 'Desmarcar' : 'Marcar como feito'}"` : ''}><svg viewBox="0 0 16 16" role="img" aria-label="${b.feito ? 'Feito' : 'A fazer'}"><rect x=".75" y=".75" width="14.5" height="14.5" fill="${b.feito ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.5"/>${b.feito ? '<path d="M4.5 8.2l2.5 2.5 4.6-5.2" fill="none" stroke="var(--fundo)" stroke-width="1.8"/>' : ''}</svg></span>`;
      us.push({ el: marca(el(`<div class="odc-fil is-caixa${junto ? ' is-junto' : ''}"><div class="odc-lat">${(!i ? legenda : '') + lat('Subtítulo ou nota')}</div><div class="odc-txt">${quadro}<div>${p.t(`${c}.texto`, 'corpo', 'Item a verificar', { valor: b.texto ?? '' })}${p.t(`${c}.nota`, 'apoio', 'Explicação, se precisar', { valor: b.nota ?? '', cls: 'oda-sec odc-nota' })}</div></div></div>`)) });
      return;
    }
    let conta = '';
    if (b.tipo === 'trecho' && !junto) {
      let z = i, tam = 0; do { tam += limpo(bs[z].texto).trim().length + (z > i ? 1 : 0); z++; } while (bs[z]?.tipo === 'trecho' && !cheio(bs[z].lat));
      if (tam) conta = `<div class="oda-t oda-apoio oda-sec odc-conta">${tam.toLocaleString('pt-BR')} ${tam === 1 ? 'caractere' : 'caracteres'}</div>`;
    }
    if (b.tipo === 'citacao') { us.push({ el: marca(el(`<div class="odc-cita">${p.t(`${c}.texto`, 'citacao', 'Citação ou destaque', { valor: b.texto ?? '' })}</div>`)) }); return; }
    const item = b.tipo === 'item' || b.tipo === 'numero', estilo = b.tipo === 'nota' ? 'apoio' : 'corpo', todo = String(b.texto ?? '');
    const faz = (texto, continua = false) => {
      const t = p.t(`${c}.texto`, estilo, item ? 'Item da lista' : b.tipo === 'trecho' ? 'Texto pronto para copiar' : 'Escreva aqui', { valor: texto, cls: b.tipo === 'nota' ? 'oda-sec' : '' }) || `<div class="oda-t oda-${estilo}"></div>`;
      const x = marca(el(`<div class="odc-fil${item ? ' is-item' : ''}${b.tipo === 'trecho' ? ` is-trecho${junto && !continua ? ' is-junto' : ''}` : ''}${!continua && cheio(b.lat) && b.modo !== 'nota' ? ' is-novo' : ''}"><div class="odc-lat">${continua ? '' : (!i ? legenda : '') + lat('Subtítulo ou nota') + conta}</div><div class="odc-txt">${item ? `<div class="odc-item"><span class="odc-marca">${continua ? '' : b.tipo === 'numero' ? `${n0}.` : '–'}</span>${t}</div>` : t}</div></div>`));
      x._txt = x.querySelector('.odc-txt .oda-t');
      return x;
    }, n0 = n;
    us.push({ el: faz(todo), texto: todo, faz });
  });
  return us;
}

function folhasDoFluxo(pag, ctx, modo, casa) {
  const abertura = pag.modelo === 'abertura', v = abertura ? 'ab' : pag.variante || 'a';
  let k = -1, p, corpo;
  const nova = () => {
    k++; p = pecas(pag, { ...ctx, pagina: pag, n: ctx.n + k }, modo, GRADE);
    const f = document.createElement('div'); f.className = `oda-pagina odc-pagina is-${modo}`; vestir(f, ctx.rec, pag.fundo);
    let y = 83, h = '';
    if (!k && abertura) { y = 150; h = p.svg(ctx.rec.completo, 40, 'top:38px', 200) + p.cx({ c: 3, n: 1, topo: 40, cls: 'oda-dir' }, p.fixo('rotulo', meta(p), 'oda-sec')); }
    else if (!k && v === 'b' && tem(p)) { const leg = p.t('legenda', 'apoio', 'Legenda da imagem', { cls: 'oda-sec' }); y = leg ? 516 : 480; h = p.foto('foto1', 0, 0, L, 440) + p.cx({ c: 1, n: 2, topo: 452, ate: 500 }, leg); }
    else h = topo(p) + daSecao(p);
    f.innerHTML = h + num(p) + `<div class="odc-corpo" style="top:${y}px;height:${FIM - y}px"></div>`;
    casa.append(f); corpo = f.querySelector('.odc-corpo');
  };
  nova();
  const por = (html) => { if (html) { const d = document.createElement('div'); d.innerHTML = html; corpo.append(...d.children); } };
  if (v !== 'c') {
    const t = p.t('titulo', 'titulo', abertura ? 'Título em até três linhas' : v === 'b' ? 'Título, se houver' : 'Título da seção em até duas linhas'), intro = p.t('texto', 'intro', 'Introdução, em duas a quatro linhas');
    por(t && `<div class="odc-titulo">${t}</div>`); por(intro && `<div class="odc-fil"><div></div>${intro}</div>`);
    if (abertura && tem(p)) por(p.foto('foto1', 0, 0, W(3), 330, { solta: true }));
  }
  const passou = () => { const u = corpo.lastElementChild; return u.offsetTop + u.offsetHeight > corpo.clientHeight + 0.5; };
  const fila = unidades(p, pag);
  while (fila.length) {
    const u = fila.shift();
    if (u.abre) u.el.classList.add('is-abre');
    corpo.append(u.el); u.el._u = u;
    if (!passou()) continue;
    if (modo === 'exemplo') { u.el.remove(); break; } // a miniatura é de uma folha só
    const sozinha = corpo.childElementCount === 1;
    if (u.faz && u.texto.trim()) { // parte do texto que cabe nesta folha
      u.el.remove();
      const palavras = u.texto.match(/\s*\S+\s*/g) || [], de = u.de || 0;
      const x = u.faz('', u.continua); corpo.append(x);
      let a = 0, z = palavras.length;
      while (a < z) { const m = Math.ceil((a + z) / 2); x._txt.innerHTML = rico(cortar(palavras, m)[0]); if (passou()) z = m - 1; else a = m; }
      let [fica, segue] = cortar(palavras, a); x._txt.innerHTML = rico(fica);
      // nem uma linha só no começo da folha seguinte: uma linha desta vai com ela
      const prova = u.faz(segue, true); corpo.append(prova);
      const curta = prova._txt.offsetHeight < 30, h0 = x._txt.offsetHeight; prova.remove();
      while (curta && a > 1 && x._txt.offsetHeight === h0) { [fica, segue] = cortar(palavras, --a); x._txt.innerHTML = rico(fica); }
      if (a && (sozinha || x._txt.offsetHeight > 40)) { // nunca uma linha só na base
        x._txt.dataset.de = de; x._u = u;
        let d = de + limpo(fica).length; const todo = limpo(u.todo ?? u.texto); while (/\s/.test(todo[d] || '')) d++;
        const y = u.faz(segue, true); y._txt.dataset.de = d;
        fila.unshift({ ...u, el: y, texto: segue, todo: u.todo ?? u.texto, de: d, continua: true });
        nova(); continue;
      }
      x.remove(); corpo.append(u.el);
    }
    if (sozinha) { if (fila.length) nova(); continue; } // nem numa folha vazia cabe: vai assim mesmo
    const antes = corpo, leva = [u.el]; u.el.remove();
    while (antes.childElementCount > 1 && antes.lastElementChild._u?.com) { leva.unshift(antes.lastElementChild); antes.lastElementChild.remove(); }
    nova();
    if (u.cab && !leva.some((x) => x.classList.contains('is-cab'))) { const d = document.createElement('div'); d.innerHTML = u.cab; d.querySelectorAll('[data-c]').forEach((x) => x.removeAttribute('data-c')); corpo.append(d.firstElementChild); }
    const resto = leva.map((x) => x._u); fila.unshift(...resto);
  }
}

// ---- desenhar -------------------------------------------------------------------------
export function desenharPagina(pag, ctx, modo = 'final') {
  const m = modelo(pag.modelo), el = document.createElement('div');
  el.className = 'odc-folhas';
  if (!m.fluxo) {
    const f = document.createElement('div'); f.className = `oda-pagina odc-pagina is-${modo}${m.bege && pag.fundo !== 'secundario' ? ' odc-bege' : ''}`;
    vestir(f, ctx.rec, pag.fundo);
    f.innerHTML = m.desenho(pecas(pag, { ...ctx, pagina: pag }, modo, GRADE), pag.variante || 'a');
    el.append(f); return el;
  }
  // o texto precisa ser medido: monta fora da vista e devolve pronto
  const fora = document.createElement('div'); fora.style.cssText = `position:fixed;left:-20000px;top:0;width:${L}px;visibility:hidden;pointer-events:none`;
  fora.setAttribute('aria-hidden', 'true'); fora.append(el); document.body.append(fora);
  try { folhasDoFluxo(pag, ctx, modo, el); } finally { el.remove(); fora.remove(); }
  return el;
}

// caixas que passaram do espaço do modelo (o elemento precisa estar na página); marca cada uma com is-estoura
export function conferirPagina(el) {
  return [...el.querySelectorAll('.odc-pagina')].flatMap((f) => {
    const b = f.getBoundingClientRect(), k = b.height / A || 1;
    return [...f.querySelectorAll('.oda-cx')].filter((c) => {
      const q = c.getBoundingClientRect(), y = (q.top - b.top) / k, z = (q.bottom - b.top) / k;
      const passou = (c.dataset.ate && z > +c.dataset.ate + 2) || (c.dataset.desde && y < +c.dataset.desde - 2);
      c.classList.toggle('is-estoura', !!passou);
      return passou;
    });
  });
}

// ---- só o texto ------------------------------------------------------------------------
// O caderno sem o desenho, para colar num e-mail ou mandar à imprensa: [{ t: 'h1' | 'h2' | 'h3' | 'p' | 'li' | 'ol' | 'tr', texto | cels }]
export function soTexto(paginas, rec) {
  const out = [], por = (t, texto) => { if (cheio(texto)) out.push({ t, texto: String(texto).trim() }); };
  for (const p of paginas) {
    const c = p.campos || {}, l = (k) => p.listas?.[k] || [];
    if (['capa', 'indice', 'contato'].includes(p.modelo)) continue;
    if (p.modelo === 'imagem') { por('p', c.legenda); por('p', c.legenda2); continue; }
    if (!(p.modelo === 'texto' && p.variante === 'c')) { por(p.modelo === 'abertura' ? 'h1' : p.modelo === 'frase' ? 'p' : 'h2', String(c.titulo || '').replace(/\s+/g, ' ')); por('p', c.texto); }
    if (modelo(p.modelo).fluxo) for (const b of l('blocos')) {
      if (b.tipo !== 'imagem' && b.lat) por(b.modo === 'nota' ? 'p' : 'h3', b.lat);
      if (b.tipo === 'caixa') { por('p', cheio(b.texto) && `${b.feito ? '☑' : '☐'} ${cheio(b.texto)}${cheio(b.nota) ? ` (${cheio(b.nota)})` : ''}`); continue; }
      if (b.tipo === 'tabela') por('h3', b.titulo);
      if (b.tipo === 'tabela') { const r = [(b.cols || []).map((x) => x.t || ''), ...(b.tab || [])].filter((x) => x.some(cheio)); r.forEach((cels) => out.push({ t: 'tr', cels })); por('p', b.nota); } else if (b.tipo !== 'imagem') por({ item: 'li', numero: 'ol' }[b.tipo] || 'p', b.texto);
    }
    for (const x of l('linhas')) if (cheio(x.texto)) por('p', `${x.rotulo || ''}: ${x.texto}`);
    for (const x of l('numeros')) if (cheio(x.v)) por('p', [x.v, x.nome, x.texto].filter(Boolean).join(' · '));
    for (const k of ['etapas', 'perguntas']) if (p.modelo === k) for (const x of l(k)) { por('h3', x.nome); por('p', x.texto); por('p', x.prazo); }
    if (p.modelo === 'nucleos') for (const x of rec?.nucleos || []) { por('h3', x.nome); por('p', x.descricao); por('p', endereco(x.link)); }
    if (p.modelo === 'equipe') for (const x of l('equipe')) por('p', [x.nome, x.cargo, x.texto].filter(Boolean).join(', '));
    por('p', c.nota);
  }
  return out;
}
