// Documentos Odisse — v1. Monta folhas A4 da marca a partir do conteúdo que cada ferramenta manda.
//
//   import { recursos, montar, imprimir } from 'https://marca.odisse.com.br/v1/documentos/documentos.js';
//   const rec = await recursos();                       // odisse.json + logos (guardados em memória)
//   const n = await montar(elemento, doc, rec);         // desenha as folhas dentro de `elemento` (precisa estar na página)
//   await imprimir(doc, rec, 'CA-2026-0001');           // abre a impressão (Salvar como PDF) só com as folhas
//   PDF direto (texto selecionável): pdf.js
//
// O documento (`doc`) diz só o conteúdo; a folha é decidida aqui:
//   {
//     modelo: 'padrao' | 'ficha',
//     miolo: 'texto' | 'vazio' | 'pontos',              // pontos = quadrícula de 5 mm (só na Ficha)
//     identificacao: { interlocutor, assunto, referencia, local, data, validade, tipo, codigo },   // folha padrão
//     campos: [{ rotulo: 'Para', valor: 'Nome\nCargo' }, { rotulo: 'Assunto', valor: '…', largo: true }],   // Ficha
//     codigo: 'CA-2026-0001',                           // Ficha: aparece nas folhas de continuação
//     titulo, saudacao, paragrafos: ['…'], fecho,       // titulo: só na Ficha (na padrão, é o assunto)
//     blocos: [ … ],                                    // opcional, depois dos parágrafos (ver abaixo)
//     assinaturas: [{ nome, cargo, registro, rubrica, linha }], anexos,   // linha: lugar para assinar à mão (só na padrão)
//       rubrica (opcional): endereço da imagem das iniciais, que sai abaixo da identificação; 'caixa' = só o
//       lugar dela, tracejado (prévia: o PNG entra só na emissão); ausente = nada abaixo.
//   }
// Texto em negrito: **trecho**, dentro de qualquer parágrafo, item, nota ou célula. `quebras: true` = as quebras de
// linha dentro do parágrafo valem (documentos escritos na folha); sem ele, viram espaço.
// Para quem edita na folha: cada peça sai com data-k (interlocutor, saudacao, fecho, anexos, assunto, referencia, local,
// data, tipo, codigo) ou data-b (o `id` do bloco); um parágrafo partido entre folhas repete o data-b.
// Folha padrão: todos os documentos de texto (cartas, propostas, contratos, balanços, folha em branco). A identificação
// não tem rótulos e segue uma ordem: 1 interlocutor (abre a coluna do texto); na lateral, 2 assunto, 3 referência,
// 4 local, data e validade, 5 tipo e código. Item vazio não aparece, e o seguinte toma o lugar dele. `data` em
// AAAA-MM-DD sai como 16/Dezembro/2026; outro texto sai como veio. Nas páginas seguintes, a lateral traz só o código.
// 'coluna' é o nome antigo da padrão; `campos` sem `identificacao` são classificados pelo rótulo (identificacaoDe).
// Blocos (todos opcionais; texto simples também vale como parágrafo):
//   { tipo: 'secao', texto }                            título de seção; não fica sozinho na base da folha
//   { tipo: 'paragrafo', texto, negrito }
//   { tipo: 'lista', itens: ['…'], numerada }           travessão ou 1. 2. 3.; quebra entre itens e dentro deles
//   { tipo: 'tabela', colunas: [{ titulo, alinhar, largura }], linhas: [['…', '…']], total: ['…'] }
//       alinhar: 'esquerda' | 'centro' | 'direita'; largura em px (número) ou '30%'; quebra entre linhas,
//       repete o cabeçalho, nunca deixa o cabeçalho com menos de duas linhas nem o total sozinho;
//       na padrão, tabela de até 10 linhas não se parte
//   { tipo: 'clausula', numero, titulo, paragrafos: ['…'], itens: ['…'] }   cabeçalho preso ao primeiro parágrafo
//   { tipo: 'nota', texto }                             texto pequeno (observações, ressalvas)
// Ficha: o primeiro campo ocupa o espaço livre, os outros têm 132 px; os largos viram uma linha inteira.
// Texto longo continua em novas folhas (quebra entre parágrafos e, se preciso, dentro do parágrafo).
//
// Regra de versão: ajustes de desenho compatíveis entram aqui; mudar o formato de `doc` = v2/.

const BASE = new URL('../../', import.meta.url).href; // raiz da marca (marca.odisse.com.br/)

// ---- medidas (px, folha de 794 × 1123) --------------------------------------
const L = 794, A = 1123, M = 56, UTIL = L - 2 * M; // 682
const PONTO_X = [28, 766];
const PADRAO = { m: 40, logo: 180, topo: 150, lateral: 200, x: 264, larg: 474, fim: 960, base: 37, mao: 73 };
const FICHA = { assinatura: 330, respiro: 48, entre: 42 };

// ---- recursos -----------------------------------------------------------------
let cache = null;
export async function recursos(base = BASE) {
  if (cache) return cache;
  const ler = (c) => fetch(base + c).then((r) => { if (!r.ok) throw new Error(`marca: ${c} (${r.status})`); return r; });
  const marca = await (await ler('odisse.json')).json();
  // os logos são achados pela atribuição, nunca pelo nome
  const logos = marca.nucleos.find((n) => n.marca_mae).logos;
  const logo = async (atribuicao) => limparSvg(await (await ler(logos.find((l) => l.atribuicao === atribuicao).arquivo)).text());
  const [vertical, horizontal, mao, completo] = await Promise.all(['assinatura_vertical', 'assinatura_horizontal', 'avatar', 'completo'].map(logo));
  cache = { marca, vertical, completo, assinatura: horizontal, mao };
  return cache;
}

// os núcleos da Marca, na ordem dela e com a marca-mãe primeiro: [{ id, nome, descricao, link, esquema, avatar }]. À parte de
// recursos() porque só a página Núcleos precisa deles. O esquema é o principal do núcleo; o da mãe é o secundário, como nas
// capas, porque o principal é o do próprio papel.
let nucleosLidos = null;
export const lerNucleos = (base = BASE) => (nucleosLidos ||= (async () => {
  const { marca: m } = await recursos(base), mae = m.nucleos.find((n) => n.marca_mae);
  return Promise.all([mae, ...m.nucleos.filter((n) => n !== mae)].map(async (n) => {
    const peca = n.logos.find((l) => l.atribuicao === 'avatar') || n.logos[0];
    const link = n === mae ? m.sites.institucional : n.sites.map((k) => m.sites[k]).concat(n.redes.map((k) => m.redes[k])).find(Boolean) || '';
    const avatar = peca ? await fetch(base + peca.arquivo).then((r) => (r.ok ? r.text() : null)).then((t) => t && limparSvg(t), () => null) : null;
    return { id: n.id, nome: n.nome, descricao: n.descricao || '', link, esquema: (n === mae ? n.esquemas.secundario : n.esquemas.principal) || mae.esquemas.principal, avatar };
  }));
})().catch((e) => { nucleosLidos = null; throw e; }));

function limparSvg(t) {
  const doc = new DOMParser().parseFromString(t, 'image/svg+xml');
  const s = doc.documentElement;
  s.removeAttribute('width'); s.removeAttribute('height');
  s.setAttribute('fill', 'currentColor');
  s.setAttribute('aria-hidden', 'true');
  return s;
}

// ---- peças --------------------------------------------------------------------
const el = (tag, cls, estilo = {}, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  Object.assign(e.style, estilo);
  if (html !== undefined) e.innerHTML = html;
  return e;
};
const px = (n) => `${Math.round(n * 100) / 100}px`;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// texto com **negrito** → HTML; e o corte de um texto em duas partes sem deixar o negrito aberto
export const rico = (t) => esc(t).replace(/\*\*([\s\S]+?)\*\*/g, '<b>$1</b>');
export function cortar(pedacos, n) {
  let a = pedacos.slice(0, n).join('').replace(/\s+$/, ''), b = pedacos.slice(n).join('').replace(/^\s+/, '');
  if ((a.match(/\*\*/g) || []).length % 2) { a += '**'; b = '**' + b; }
  return [a, b];
}
const site = (u) => String(u || '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

function svg(no, x, y, larg, alt) {
  const s = no.cloneNode(true);
  Object.assign(s.style, { position: 'absolute', left: px(x), top: px(y), width: px(larg), height: px(alt) });
  return s;
}
// Medidas de um logo, lidas do próprio arquivo: o quadro (viewBox) e, dentro dele, o desenho (data-caixa, anotada pelo
// Universo no envio; sem ela, o quadro inteiro). As posições e os tamanhos abaixo são sempre do desenho, não do quadro.
function medidas(no) {
  const ler = (k) => (no.getAttribute(k) || '').trim().split(/[\s,]+/).map(Number);
  const boa = (m) => m.length === 4 && m.every(Number.isFinite) && m[2] > 0 && m[3] > 0;
  const vb = ler('viewBox'), c = ler('data-caixa');
  return { vb, caixa: boa(c) ? c : vb };
}
// o quadro posto de modo que o desenho comece em (x, y), na escala k
const noLugar = (no, { vb, caixa }, x, y, k) => svg(no, x - (caixa[0] - vb[0]) * k, y - (caixa[1] - vb[1]) * k, vb[2] * k, vb[3] * k);
function mao(rec, x, y, alt) {
  const m = medidas(rec.mao);
  return noLugar(rec.mao, m, x, y, alt / m.caixa[3]);
}
function assinaturaH(rec, x, topoMaiusc, larg) {
  const s = rec.assinatura, m = medidas(s), k = larg / m.caixa[2];
  // topo e altura das maiúsculas, quando o arquivo diz (a partir do topo do quadro); sem isso, as do desenho inteiro
  const num = (a, padrao) => (s.hasAttribute(a) ? Number(s.getAttribute(a)) : padrao);
  const desce = num('data-topo-maiusculas', m.caixa[1] - m.vb[1]) - (m.caixa[1] - m.vb[1]);
  return { no: noLugar(s, m, x, topoMaiusc - desce * k, k), alturaMaiusc: num('data-altura-maiusculas', m.caixa[3]) * k };
}
function pontos(folha, ys) {
  for (const x of PONTO_X) for (const y of ys) folha.append(el('div', 'odd-ponto', { left: px(x - 3.5), top: px(y - 3.5) }));
}
const dados = (rec) => {
  const o = rec.marca, e = o.endereco || {}, c = o.contato || {};
  return {
    endereco: [e.logradouro, [e.bairro, [e.cidade, e.uf].filter(Boolean).join(' – ')].filter(Boolean).join(', '), e.cep && 'CEP ' + e.cep].filter(Boolean),
    contato: [c.telefone, c.email, site(o.sites?.institucional)].filter(Boolean),
    cidade: [e.bairro, [e.cidade, e.uf].filter(Boolean).join(' – ')].filter(Boolean).join(', '),
  };
};
const campoHtml = (c) => `<div class="odd-rotulo">${esc(c.rotulo)}</div><div class="odd-valor">${esc(c.valor)}</div>`;

// as folhas usam o esquema Branco da marca: fundo, texto e texto secundário vêm dele
const novaFolha = () => { const f = el('div', 'odd-folha'); f.dataset.esquema = 'branco'; return f; };

// Estilos de texto da folha padrão: os da marca (odisse.json), na menor medida de cada um, porque a folha não muda com
// a tela. O título é a exceção: Doc_título, variante do Título de seção para a proporção do A4 (documentos.css).
function estilosDaMarca(folha, rec) {
  const t = rec.marca.tipografia?.find((x) => x.id === 'odisse');
  for (const e of t?.estilos || []) {
    if (!['subtitulo', 'corpo', 'apoio', 'rotulo'].includes(e.id)) continue;
    folha.style.setProperty(`--doc-${e.id}`, `${e.peso} ${e.corpo[0]}px/${e.entrelinha / 100} '${e.fonte}', Arial, sans-serif`);
  }
}

// ---- identificação (folha padrão) -------------------------------------------------
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const dataDaFolha = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? `${+m[3]}/${MESES[m[2] - 1]}/${m[1]}` : d || ''; };
const ROTULO_ITEM = { para: 'interlocutor', cliente: 'interlocutor', contratante: 'interlocutor', assunto: 'assunto', 'referência': 'referencia',
  projeto: 'referencia', proposta: 'referencia', data: 'data', validade: 'validade', 'nº': 'codigo' };
// campos com rótulo (documentos no formato antigo e materiais do PGT) → identificação; rótulo sem lugar vai à referência
function identificacaoDe(doc) {
  if (doc.identificacao) return doc.identificacao;
  const d = { codigo: doc.codigo || '' }, refs = [];
  for (const c of doc.campos || []) {
    const v = String(c.valor ?? '').trim(), item = ROTULO_ITEM[String(c.rotulo || '').trim().toLowerCase()];
    if (!v) continue;
    if (!item) refs.push(`${c.rotulo}: ${v}`);
    else if (item === 'referencia') refs.push(v);
    else if (!d[item]) d[item] = v;
  }
  return { ...d, assunto: doc.titulo || d.assunto || '', referencia: refs.join('\n') };
}

// ---- folhas -------------------------------------------------------------------
function folhaPadrao(rec, doc, primeira) {
  const P = PADRAO, f = novaFolha();
  f.classList.add('odd-padrao');
  if (doc.quebras) f.classList.add('odd-quebras');
  estilosDaMarca(f, rec);
  const mv = medidas(rec.vertical);
  f.append(noLugar(rec.vertical, mv, P.m, P.m, P.logo / mv.caixa[2]));
  f.append(mao(rec, P.m, A - P.m - P.mao, P.mao));
  const o = rec.marca, e = o.endereco || {}, c = o.contato || {};
  const cidade = [e.bairro, [e.cidade, e.uf].filter(Boolean).join(' – ')].filter(Boolean).join(', ');
  f.append(el('div', 'odd-abs odd-apoio', { left: px(P.x), bottom: px(P.base) },
    [e.logradouro, [cidade, e.cep && `CEP ${e.cep}`].filter(Boolean).join('. '), c.telefone, c.email].filter(Boolean).map(esc).join('<br>')));
  if (doc.miolo !== 'vazio') {
    const d = identificacaoDe(doc);
    const itens = (primeira ? [['referencia'], ['local', 'data', 'validade'], ['tipo', 'codigo']] : [['codigo']])
      .map((ks) => ks.map((k) => [k, k === 'data' ? dataDaFolha(d[k]) : d[k]]).filter(([, v]) => v)).filter((x) => x.length);
    const lat = el('div', 'odd-abs odd-lateral', { left: px(P.m), top: px(P.topo), width: px(P.lateral) });
    if (primeira && d.assunto) { const h = el('h1', 'odd-doc-titulo', {}, esc(d.assunto)); h.dataset.k = 'assunto'; lat.append(h); }
    for (const x of itens) lat.append(el('div', 'odd-apoio', {}, x.map(([k, v]) => `<div data-k="${k}">${esc(v)}</div>`).join('')));
    f._corpo = el('div', 'odd-corpo', { left: px(P.x), width: px(P.larg), top: px(P.topo), height: px(P.fim - P.topo) });
    f.append(lat, f._corpo);
  }
  f._numerar = (n, total) => {
    if (total > 1) f.append(el('div', 'odd-abs odd-apoio', { right: px(L - P.x - P.larg), bottom: px(P.base), textAlign: 'right' }, `Página ${n} de ${total}`));
  };
  return f;
}

function folhaFicha(rec, doc, primeira) {
  const f = novaFolha();
  const as = assinaturaH(rec, M, M, FICHA.assinatura);
  f.append(as.no);
  const meio = M + as.alturaMaiusc / 2, baixo = A - meio;
  pontos(f, [meio, A / 2, baixo]);
  // rodapé centrado no ponto de baixo
  const d = dados(rec), rt = baixo - 17;
  f.append(el('div', 'odd-filete', { left: px(M), top: px(Math.round(rt - 16)), width: px(UTIL) }));
  const o = rec.marca;
  f.append(el('div', 'odd-abs odd-pequeno', { left: px(M), top: px(rt), width: '220px' }, `${esc(o.nome)}<br>${esc(site(o.sites?.institucional))}`));
  f.append(el('div', 'odd-abs odd-pequeno', { left: '300px', top: px(rt), width: '220px' }, `${esc(o.endereco?.logradouro)}<br>${esc(d.cidade)}`));
  f.append(el('div', 'odd-abs odd-pequeno', { left: '520px', top: px(rt), width: '180px' }, `${esc(o.contato?.telefone)}<br>${esc(o.contato?.email)}`));
  const [, , larguraMao, alturaMao] = medidas(rec.mao).caixa;
  f.append(mao(rec, L - M - 34 * larguraMao / alturaMao, rt, 34));
  const topoTabela = Math.round(M + as.alturaMaiusc + FICHA.respiro);
  const fim = Math.round(rt - 16 - FICHA.respiro);
  let campos = doc.campos || [];
  if (!primeira) campos = [{ rotulo: 'Nº', valor: doc.codigo || '' }, { rotulo: 'Continuação', valor: '' }];
  let topoCorpo = topoTabela;
  if (campos.length) {
    const curtos = campos.filter((c) => !c.largo), largos = campos.filter((c) => c.largo);
    const t = el('div', 'odd-abs odd-tabela', { left: px(M), top: px(topoTabela), width: px(UTIL),
      gridTemplateColumns: curtos.length ? ['1fr', ...curtos.slice(1).map(() => '132px')].join(' ') : '1fr' });
    curtos.forEach((c) => t.append(el('div', '', {}, campoHtml(c))));
    largos.forEach((c) => t.append(el('div', 'odd-largo', {}, campoHtml(c))));
    f.append(t);
    f._tabela = t;
    f._continua = !primeira ? t.lastChild.querySelector('.odd-valor') : null;
  }
  f._ajustar = () => { // depois de medir a tabela
    const tb = f._tabela ? f._tabela.offsetHeight : 0;
    topoCorpo = topoTabela + (tb ? tb + FICHA.entre : 0);
    if (f._corpo) Object.assign(f._corpo.style, { top: px(topoCorpo), height: px(fim - topoCorpo) });
    if (f._grade) {
      const c = 18.9, n = Math.floor((fim - topoCorpo) / c), larg = c * 36, alt = c * n;
      Object.assign(f._grade.style, { left: px(M + (UTIL - larg) / 2 - 0.5), top: px(topoCorpo), width: px(larg + 1), height: px(alt + 1),
        backgroundSize: `${c * 5}px ${c * 5}px, ${c}px ${c}px`, backgroundPosition: `${-(c * 2.5 - 0.5)}px ${-(c * 2.5 - 0.5)}px, ${-(c / 2 - 0.5)}px ${-(c / 2 - 0.5)}px` });
    }
  };
  if (doc.miolo === 'pontos') { f._grade = el('div', 'odd-pontos'); f.append(f._grade); }
  else f._corpo = el('div', 'odd-corpo', { left: px(M), width: px(UTIL) });
  if (f._corpo) f.append(f._corpo);
  f._numerar = (n, total) => {
    if (f._continua) f._continua.textContent = `Página ${n} de ${total}`;
    else if (total > 1) f.append(el('div', 'odd-abs odd-pequeno', { right: px(M), top: px(Math.round(rt - 16 - 26)), textAlign: 'right' }, `Página ${n} de ${total}`));
  };
  return f;
}

// ---- texto em blocos ------------------------------------------------------------
// Cada bloco do documento vira uma ou mais "unidades" de paginação:
//   { texto, cls, marca }        texto que pode quebrar entre palavras (parágrafo, item de lista, nota)
//   { html, inteiro, comProximo } peça que não quebra (títulos, assinaturas); comProximo = não fica sozinha na base
//   { tabela, linhas }           tabela: quebra entre linhas e repete o cabeçalho na folha seguinte
function blocos(doc, padrao) {
  const b = [];
  if (padrao) { const d = identificacaoDe(doc); if (d.interlocutor) b.push({ k: 'interlocutor', texto: String(d.interlocutor).trim(), cls: 'odd-linhas' }); }
  else if (doc.titulo) b.push({ html: `<h1 class="odd-titulo">${esc(doc.titulo)}</h1>`, inteiro: true, comProximo: true });
  if (doc.saudacao) b.push({ k: 'saudacao', texto: doc.saudacao });
  for (const p of doc.paragrafos || []) if (String(p).trim()) b.push({ texto: String(p).trim() });
  for (const x of doc.blocos || []) b.push(...unidades(x).map((u) => (x?.id ? { ...u, b: x.id } : u)));
  const ass = (doc.assinaturas || []).filter((a) => a && (a.nome || a.cargo || a.linha));
  if (doc.fecho || ass.length) {
    const nome = (n) => (!n ? '' : padrao ? `${esc(n)}<br>` : `<b>${esc(n)}</b><br>`);
    const html = (doc.fecho ? `<p class="odd-fecho" data-k="fecho">${esc(doc.fecho)}</p>` : '') +
      (ass.length ? `<div class="odd-assinaturas">${ass.map((a) => `<div${a.linha ? ' class="odd-assina"' : ''}>${nome(a.nome)}${[a.cargo, a.registro].filter(Boolean).map(esc).join(padrao ? ' — ' : ' · ')}${rubrica(a)}</div>`).join('')}</div>` : '');
    b.push({ inteiro: true, assinatura: true, html: padrao ? `<div class="odd-final">${html}</div>` : html });
  }
  if (doc.anexos) {
    if (padrao) b.push({ k: 'anexos', texto: `Anexos: ${String(doc.anexos).split('\n').map((x) => x.trim()).filter(Boolean).join(', ')}`, cls: 'odd-nota' });
    else b.push({ inteiro: true, html: `<div class="odd-anexos"><b>Anexos</b>\n${esc(doc.anexos)}</div>` });
  }
  // na padrão, a linha em negrito apresenta o que vem depois: não fica sozinha na base da folha
  if (padrao) for (const x of b) if (x.cls === 'odd-negrito') x.comProximo = true;
  return b;
}
const limpo = (t) => String(t ?? '').trim();
const itensDe = (itens, numerada, inicio = 1) => (itens || []).map(limpo).filter(Boolean)
  .map((t, i) => ({ texto: t, cls: 'odd-item', marca: numerada ? `${i + inicio}.` : '–' }));
function unidades(x) {
  if (x == null) return [];
  if (typeof x === 'string') return limpo(x) ? [{ texto: limpo(x) }] : [];
  switch (x.tipo || 'paragrafo') {
    case 'paragrafo': return limpo(x.texto) ? [{ texto: limpo(x.texto), cls: x.negrito ? 'odd-negrito' : '' }] : [];
    case 'nota': return limpo(x.texto) ? [{ texto: limpo(x.texto), cls: 'odd-nota' }] : [];
    case 'secao': return limpo(x.texto) ? [{ html: `<h2 class="odd-secao">${esc(limpo(x.texto))}</h2>`, inteiro: true, comProximo: true }] : [];
    case 'lista': return itensDe(x.itens, x.numerada, x.inicio);
    case 'clausula': {
      const cab = [x.numero ? `<span class="odd-num">${esc(limpo(x.numero))}</span>` : '', esc(limpo(x.titulo))].filter(Boolean).join(' – ');
      const corpo = [...(x.paragrafos || []).map(limpo).filter(Boolean).map((t) => ({ texto: t })), ...itensDe(x.itens, x.numerada)];
      return [...(cab ? [{ html: `<h3 class="odd-clausula">${cab}</h3>`, inteiro: true, comProximo: true }] : []), ...corpo];
    }
    case 'tabela': {
      const linhas = (x.linhas || []).map((c, i) => ({ c, i }));
      if (x.total) linhas.push({ c: x.total, total: true });
      return linhas.length ? [{ tabela: x, linhas }] : [];
    }
    default: return limpo(x.texto) ? [{ texto: limpo(x.texto) }] : [];
  }
}
// rubrica (iniciais) abaixo da identificação: imagem na emissão, caixa tracejada na prévia
const rubrica = (a) => {
  if (a.rubrica === 'caixa') return '<span class="odd-rubrica odd-rubrica-caixa">rubrica</span>';
  if (typeof a.rubrica === 'string' && /^(https?:|blob:|data:image\/)/.test(a.rubrica)) return `<img class="odd-rubrica" src="${esc(a.rubrica)}" alt="">`;
  return '';
};
// texto: <p class> [marca] <span>texto</span> — o span é o que encurta na quebra de folha
function pDe(bl, texto = bl.texto) {
  const p = el('p', bl.cls || '');
  if (bl.continua) p.classList.add('odd-continua');
  if (bl.marca && !bl.continua) p.append(el('span', 'odd-marca', {}, esc(bl.marca)));
  const s = document.createElement('span'); s.innerHTML = rico(texto); p.append(s);
  if (bl.b) p.dataset.b = bl.b;
  if (bl.k) p.dataset.k = bl.k;
  p._txt = s;
  return p;
}
// tabela: colunas [{ titulo, alinhar: 'esquerda' | 'centro' | 'direita', largura }], largura em px ou '30%'
const ALINHA = { direita: 'odd-dir', centro: 'odd-centro' };
function tabelaDe(t) {
  const tb = el('table', 'odd-tab');
  if (t.id) tb.dataset.b = t.id;
  const cols = t.colunas || [];
  if (cols.some((c) => c.largura)) {
    const cg = document.createElement('colgroup');
    cols.forEach((c) => { const col = document.createElement('col'); if (c.largura) col.style.width = typeof c.largura === 'number' ? px(c.largura) : c.largura; cg.append(col); });
    tb.append(cg); tb.style.tableLayout = 'fixed';
  }
  if (t.cabecalho || cols.some((c) => c.titulo)) {
    const th = document.createElement('thead');
    th.innerHTML = `<tr>${cols.map((c) => `<th class="${ALINHA[c.alinhar] || ''}">${esc(c.titulo)}</th>`).join('')}</tr>`;
    tb.append(th);
  }
  tb.append(document.createElement('tbody'));
  tb._cols = cols;
  return tb;
}
function linhaDe(tb, l) {
  const tr = document.createElement('tr');
  if (l.total) tr.className = 'odd-total';
  if (l.i != null) tr.dataset.l = l.i;
  const n = Math.max(tb._cols.length, l.c.length);
  for (let i = 0; i < n; i++) {
    const td = document.createElement('td');
    const cl = ALINHA[tb._cols[i]?.alinhar]; if (cl) td.className = cl;
    td.innerHTML = rico(l.c[i] ?? '');
    tr.append(td);
  }
  tb.tBodies[0].append(tr);
  return tr;
}
const noDe = (bl) => {
  if (bl.tabela) { const tb = tabelaDe(bl.tabela); bl.linhas.slice(0, 2).forEach((l) => linhaDe(tb, l)); return tb; }
  if (bl.html) { const d = el('div'); d.innerHTML = bl.html; const x = d.childElementCount === 1 ? d.firstElementChild : d; if (bl.b) x.dataset.b = bl.b; return x; }
  return pDe(bl);
};
const transborda = (c) => c.scrollHeight > c.clientHeight + 0.5;

// a assinatura não vai sozinha para a folha seguinte: leva o último parágrafo e, se houver, o título dele
function levarParagrafo(de, para) {
  const p = de.lastElementChild;
  if (!p || p.tagName !== 'P' || p.classList.contains('odd-continua') || de.childElementCount < 3) return;
  para.prepend(p);
  while (/^H[23]$/.test(de.lastElementChild?.tagName) && de.childElementCount > 1) para.prepend(de.lastElementChild);
}

// o que apresenta uma tabela (título, linha em negrito, frase que termina em dois-pontos) vai com ela
const TABELA_INTEIRA = 10; // linhas
function levarApresentacao(de, para) {
  const apresenta = (n) => n && (/^H[23]$/.test(n.tagName) || n.classList.contains('odd-negrito') || (n.tagName === 'P' && /:$/.test(n.textContent.trim())));
  while (apresenta(de.lastElementChild) && !de.lastElementChild.classList.contains('odd-continua') && de.childElementCount > 1) para.prepend(de.lastElementChild);
}

// ---- montar ---------------------------------------------------------------------
export async function montar(alvo, doc, rec) {
  rec = rec || await recursos();
  if (document.fonts) {
    await Promise.all(['400 15px "Public Sans"', '700 15px "Public Sans"', '800 18px Coda'].map((f) => document.fonts.load(f).catch(() => {})));
  }
  alvo.replaceChildren();
  const padrao = doc.modelo !== 'ficha'; // 'coluna' é o nome antigo da padrão
  const nova = (primeira) => {
    const f = (padrao ? folhaPadrao : folhaFicha)(rec, doc, primeira);
    alvo.append(f);
    if (f._ajustar) f._ajustar();
    return f;
  };
  const folhas = [nova(true)];
  if (doc.miolo === 'texto') {
    const fila = blocos(doc, padrao);
    let corpo = folhas[0]._corpo;
    while (fila.length) {
      const bl = fila.shift();
      if (bl.tabela) {
        // tabela: linha a linha; o cabeçalho nunca fica sozinho (pelo menos duas linhas com ele)
        const tb = tabelaDe(bl.tabela); corpo.append(tb);
        let k = 0;
        for (; k < bl.linhas.length; k++) {
          const tr = linhaDe(tb, bl.linhas[k]);
          if (transborda(corpo)) { tr.remove(); break; }
        }
        if (k === bl.linhas.length) continue;
        // na padrão, tabela curta não se parte: vai inteira, com o que a apresenta
        const inteira = padrao && !bl.partida && bl.linhas.length <= TABELA_INTEIRA;
        if ((inteira || k < Math.min(2, bl.linhas.length)) && corpo.childElementCount > 1) {
          tb.remove(); fila.unshift({ ...bl, partida: true });
          const antes = corpo;
          corpo = proxima();
          if (padrao) levarApresentacao(antes, corpo);
          continue;
        }
        if (k === 0) { linhaDe(tb, bl.linhas[0]); k = 1; } // nem numa folha vazia cabe: vai assim mesmo
        // a última linha (o total, por exemplo) não vai sozinha para a folha seguinte
        if (bl.linhas.length - k === 1 && (padrao || bl.linhas[k].total) && k > 1) { tb.tBodies[0].lastChild.remove(); k--; }
        fila.unshift({ ...bl, partida: true, linhas: bl.linhas.slice(k) });
        corpo = proxima();
        continue;
      }
      const no = noDe(bl);
      corpo.append(no);
      if (!transborda(corpo)) {
        // título fica com o parágrafo seguinte
        if (bl.comProximo && fila.length) {
          const prox = noDe(fila[0]); corpo.append(prox);
          const cabe = !transborda(corpo); prox.remove();
          if (!cabe && corpo.childElementCount > 1) { no.remove(); fila.unshift(bl); corpo = proxima(); }
        }
        continue;
      }
      no.remove();
      if (bl.texto) {
        // parte do parágrafo que cabe nesta folha
        const palavras = bl.texto.match(/\S+\s*/g) || [];
        const p = pDe(bl, ''); corpo.append(p);
        let lo = 0, hi = palavras.length;
        while (lo < hi) {
          const meio = Math.ceil((lo + hi) / 2);
          p._txt.innerHTML = rico(cortar(palavras, meio)[0]);
          if (transborda(corpo)) hi = meio - 1; else lo = meio;
        }
        if (lo >= 3 || (lo > 0 && corpo.childElementCount === 1)) {
          const [fica, segue] = cortar(palavras, lo);
          p._txt.innerHTML = rico(fica);
          fila.unshift({ ...bl, texto: segue, continua: true });
        } else {
          p.remove();
          fila.unshift(bl);
        }
      } else {
        fila.unshift(bl);
      }
      if (corpo.childElementCount === 0) { corpo.append(noDe(fila.shift())); } // nem numa folha vazia cabe: vai assim mesmo
      const antes = corpo;
      corpo = proxima();
      if (padrao && bl.assinatura) levarParagrafo(antes, corpo);
    }
    function proxima() { const f = nova(false); folhas.push(f); return f._corpo; }
    // última folha vazia (sobrou só quebra): tira
    while (folhas.length > 1 && !folhas.at(-1)._corpo.childElementCount) folhas.pop().remove();
  }
  folhas.forEach((f, i) => f._numerar(i + 1, folhas.length));
  return folhas.length;
}

// ---- imprimir (Salvar como PDF) ---------------------------------------------------
export async function imprimir(doc, rec, nomeArquivo) {
  const caixa = el('div', 'odd-impressao');
  caixa.style.cssText = 'display:block;position:fixed;left:-10000px;top:0;';
  document.body.append(caixa);
  try {
    await montar(caixa, doc, rec);
    // as rubricas precisam estar carregadas antes de abrir a impressão
    await Promise.all([...caixa.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
    caixa.style.cssText = '';
    const titulo = document.title;
    if (nomeArquivo) document.title = nomeArquivo;
    document.body.classList.add('odd-imprimindo');
    await new Promise((ok) => {
      const fim = () => { window.removeEventListener('afterprint', fim); ok(); };
      window.addEventListener('afterprint', fim);
      window.print();
      setTimeout(fim, 60000); // navegadores que não disparam afterprint
    });
    document.title = titulo;
  } finally {
    document.body.classList.remove('odd-imprimindo');
    caixa.remove();
  }
}

export const MEDIDAS = { L, A, M, UTIL, PADRAO, FICHA };
