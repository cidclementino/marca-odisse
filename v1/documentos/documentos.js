// Documentos Odisse — v1. Monta folhas A4 da marca a partir do conteúdo que cada ferramenta manda.
//
//   import { recursos, montar, imprimir } from 'https://marca.odisse.com.br/v1/documentos/documentos.js';
//   const rec = await recursos();                       // odisse.json + logos (guardados em memória)
//   const n = await montar(elemento, doc, rec);         // desenha as folhas dentro de `elemento` (precisa estar na página)
//   await imprimir(doc, rec, 'CA-2026-0001');           // abre a impressão (Salvar como PDF) só com as folhas
//   MODELOS                                             // folhas disponíveis ({ id, nome, descricao }); PDF direto: pdf.js
//
// O documento (`doc`) diz só o conteúdo; a folha é decidida aqui:
//   {
//     modelo: 'coluna' | 'ficha',
//     miolo: 'texto' | 'vazio' | 'pontos',              // pontos = quadrícula de 5 mm (levantamentos)
//     codigo: 'CA-2026-0001',                           // aparece nas folhas de continuação
//     campos: [{ rotulo: 'Para', valor: 'Nome\nCargo' }, { rotulo: 'Assunto', valor: '…', largo: true }],
//     titulo, saudacao, paragrafos: ['…'], fecho,
//     blocos: [ … ],                                    // opcional, depois dos parágrafos (ver abaixo)
//     assinaturas: [{ nome, cargo, registro, rubrica }], anexos,
//       rubrica (opcional): endereço da imagem das iniciais, que sai abaixo da identificação; 'caixa' = só o
//       lugar dela, tracejado (prévia: o PNG entra só na emissão); ausente = nada abaixo.
//   }
// Blocos (todos opcionais; texto simples também vale como parágrafo):
//   { tipo: 'secao', texto }                            título de seção; não fica sozinho no pé da folha
//   { tipo: 'paragrafo', texto, negrito }
//   { tipo: 'lista', itens: ['…'], numerada }           travessão ou 1. 2. 3.; quebra entre itens e dentro deles
//   { tipo: 'tabela', colunas: [{ titulo, alinhar, largura }], linhas: [['…', '…']], total: ['…'] }
//       alinhar: 'esquerda' | 'centro' | 'direita'; largura em px (número) ou '30%'; quebra entre linhas,
//       repete o cabeçalho, nunca deixa o cabeçalho com menos de duas linhas nem o total sozinho
//   { tipo: 'clausula', numero, titulo, paragrafos: ['…'], itens: ['…'] }   cabeçalho preso ao primeiro parágrafo
//   { tipo: 'nota', texto }                             texto pequeno (observações, ressalvas)
// Coluna: o primeiro campo vai à esquerda, os outros empilhados à direita, os largos embaixo.
// Ficha: o primeiro campo ocupa o espaço livre, os outros têm 132 px; os largos viram uma linha inteira.
// Texto longo continua em novas folhas (quebra entre parágrafos e, se preciso, dentro do parágrafo).
//
// Regra de versão: ajustes de desenho compatíveis entram aqui; mudar o formato de `doc` = v2/.

const BASE = new URL('../../', import.meta.url).href; // raiz da marca (marca.odisse.com.br/)

// ---- medidas (px, folha de 794 × 1123) --------------------------------------
const L = 794, A = 1123, M = 56, UTIL = L - 2 * M; // 682
const PONTO_X = [28, 766];
const CORPO = { fonte: 15, linha: 23 };
// topo das maiúsculas da primeira linha do corpo, a partir do topo da caixa (Public Sans: caixa 1,175; ascendente 0,95; maiúscula 0,723)
const TOPO_MAIUSC = (CORPO.linha - CORPO.fonte * 1.175) / 2 + CORPO.fonte * (0.95 - 0.723); // ≈ 6,09
const COLUNA = { mao: 56, campos: 160, corpo: 360, esq: 168, x: 264, larg: 474, fimCorpo: 1006, pagina: 1039 };
const FICHA = { assinatura: 330, respiro: 48, entre: 42 };

// ---- recursos -----------------------------------------------------------------
let cache = null;
export async function recursos(base = BASE) {
  if (cache) return cache;
  const texto = (c) => fetch(base + c).then((r) => { if (!r.ok) throw new Error(`marca: ${c} (${r.status})`); return r.text(); });
  const [marca, logotipo, assinatura, mao] = await Promise.all([
    fetch(base + 'odisse.json').then((r) => r.json()),
    texto('logos/odisse-estudio-01.svg'),
    texto('logos/odisse-estudio-04.svg'),
    texto('logos/odisse-estudio-02.svg'),
  ]);
  cache = { marca, logotipo: limparSvg(logotipo), assinatura: limparSvg(assinatura), mao: limparSvg(mao) };
  return cache;
}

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
function logotipo(rec, x, topoMaiusc, larg) {
  const m = medidas(rec.logotipo), k = larg / m.caixa[2];
  return { no: noLugar(rec.logotipo, m, x, topoMaiusc, k), base: topoMaiusc + m.caixa[3] * k };
}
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

// ---- folhas -------------------------------------------------------------------
function folhaColuna(rec, doc, primeira) {
  const f = novaFolha();
  pontos(f, [COLUNA.mao + 28, A / 2, COLUNA.pagina]);
  f.append(mao(rec, M, COLUNA.mao, 56));
  let topoCorpo = COLUNA.campos;
  if (primeira) {
    const topoLogo = COLUNA.corpo + TOPO_MAIUSC;
    const lg = logotipo(rec, M, topoLogo, COLUNA.esq);
    f.append(lg.no);
    f._logo = lg.no;
    const d = dados(rec);
    f._endereco = el('div', 'odd-abs odd-pequeno', { left: px(M), top: px(Math.round(lg.base + 24)), width: '200px' },
      esc(d.endereco.join('\n')).replace(/\n/g, '<br>') + '<div style="height:17px"></div>' + esc(d.contato.join('\n')).replace(/\n/g, '<br>'));
    f.append(f._endereco);
    const campos = doc.campos || [];
    if (campos.length) {
      const curtos = campos.filter((c) => !c.largo), largos = campos.filter((c) => c.largo);
      const g = el('div', 'odd-abs odd-pequeno odd-campos-coluna', { left: px(COLUNA.x), top: px(COLUNA.campos), width: px(COLUNA.larg) });
      if (curtos[0]) g.append(el('div', '', {}, campoHtml(curtos[0])));
      if (curtos.length > 1) {
        const p = el('div', 'odd-pilha');
        curtos.slice(1).forEach((c) => p.append(el('div', '', {}, campoHtml(c))));
        g.append(p);
      }
      largos.forEach((c) => g.append(el('div', 'odd-largo', {}, campoHtml(c))));
      f._campos = g;
      f.append(g);
    }
    topoCorpo = COLUNA.corpo;
  }
  const corpo = el('div', 'odd-corpo', { left: px(COLUNA.x), width: px(COLUNA.larg), top: px(topoCorpo), height: px(COLUNA.fimCorpo - topoCorpo) });
  f._corpo = corpo;
  if (doc.miolo === 'texto') f.append(corpo);
  f._numerar = (n, total) => {
    const linhas = [];
    if (n > 1 && doc.codigo) linhas.push(esc(doc.codigo));
    if (doc.miolo === 'texto' || total > 1) linhas.push(`Página ${n} de ${total}`);
    if (!linhas.length) return;
    f.append(el('div', 'odd-abs odd-pequeno', { left: px(M), top: px(COLUNA.pagina + 8.5 - 17 * linhas.length), width: '180px' }, linhas.join('<br>')));
  };
  return f;
}

function folhaFicha(rec, doc, primeira) {
  const f = novaFolha();
  const as = assinaturaH(rec, M, M, FICHA.assinatura);
  f.append(as.no);
  const meio = M + as.alturaMaiusc / 2, pe = A - meio;
  pontos(f, [meio, A / 2, pe]);
  // rodapé centrado no ponto de baixo
  const d = dados(rec), rt = pe - 17;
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
//   { html, inteiro, comProximo } peça que não quebra (títulos, assinaturas); comProximo = não fica sozinha no pé
//   { tabela, linhas }           tabela: quebra entre linhas e repete o cabeçalho na folha seguinte
function blocos(doc) {
  const b = [];
  if (doc.titulo) b.push({ html: `<h1 class="odd-titulo">${esc(doc.titulo)}</h1>`, inteiro: true, comProximo: true });
  if (doc.saudacao) b.push({ texto: doc.saudacao });
  for (const p of doc.paragrafos || []) if (String(p).trim()) b.push({ texto: String(p).trim() });
  for (const x of doc.blocos || []) b.push(...unidades(x));
  const ass = (doc.assinaturas || []).filter((a) => a && (a.nome || a.cargo));
  if (doc.fecho || ass.length) {
    b.push({ inteiro: true, html: (doc.fecho ? `<p class="odd-fecho">${esc(doc.fecho)}</p>` : '') +
      (ass.length ? `<div class="odd-assinaturas">${ass.map((a) => `<div>${a.nome ? `<b>${esc(a.nome)}</b><br>` : ''}${[a.cargo, a.registro].filter(Boolean).map(esc).join(' · ')}${rubrica(a)}</div>`).join('')}</div>` : '') });
  }
  if (doc.anexos) b.push({ inteiro: true, html: `<div class="odd-anexos"><b>Anexos</b>\n${esc(doc.anexos)}</div>` });
  return b;
}
const limpo = (t) => String(t ?? '').trim();
const itensDe = (itens, numerada) => (itens || []).map(limpo).filter(Boolean)
  .map((t, i) => ({ texto: t, cls: 'odd-item', marca: numerada ? `${i + 1}.` : '–' }));
function unidades(x) {
  if (x == null) return [];
  if (typeof x === 'string') return limpo(x) ? [{ texto: limpo(x) }] : [];
  switch (x.tipo || 'paragrafo') {
    case 'paragrafo': return limpo(x.texto) ? [{ texto: limpo(x.texto), cls: x.negrito ? 'odd-negrito' : '' }] : [];
    case 'nota': return limpo(x.texto) ? [{ texto: limpo(x.texto), cls: 'odd-nota' }] : [];
    case 'secao': return limpo(x.texto) ? [{ html: `<h2 class="odd-secao">${esc(limpo(x.texto))}</h2>`, inteiro: true, comProximo: true }] : [];
    case 'lista': return itensDe(x.itens, x.numerada);
    case 'clausula': {
      const cab = [x.numero ? `<span class="odd-num">${esc(limpo(x.numero))}</span>` : '', esc(limpo(x.titulo))].filter(Boolean).join(' – ');
      const corpo = [...(x.paragrafos || []).map(limpo).filter(Boolean).map((t) => ({ texto: t })), ...itensDe(x.itens, x.numerada)];
      return [...(cab ? [{ html: `<h3 class="odd-clausula">${cab}</h3>`, inteiro: true, comProximo: true }] : []), ...corpo];
    }
    case 'tabela': {
      const linhas = (x.linhas || []).map((c) => ({ c }));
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
  const s = document.createElement('span'); s.textContent = texto; p.append(s);
  p._txt = s;
  return p;
}
// tabela: colunas [{ titulo, alinhar: 'esquerda' | 'centro' | 'direita', largura }], largura em px ou '30%'
const ALINHA = { direita: 'odd-dir', centro: 'odd-centro' };
function tabelaDe(t) {
  const tb = el('table', 'odd-tab');
  const cols = t.colunas || [];
  if (cols.some((c) => c.largura)) {
    const cg = document.createElement('colgroup');
    cols.forEach((c) => { const col = document.createElement('col'); if (c.largura) col.style.width = typeof c.largura === 'number' ? px(c.largura) : c.largura; cg.append(col); });
    tb.append(cg); tb.style.tableLayout = 'fixed';
  }
  if (cols.some((c) => c.titulo)) {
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
  const n = Math.max(tb._cols.length, l.c.length);
  for (let i = 0; i < n; i++) {
    const td = document.createElement('td');
    const cl = ALINHA[tb._cols[i]?.alinhar]; if (cl) td.className = cl;
    td.textContent = l.c[i] ?? '';
    tr.append(td);
  }
  tb.tBodies[0].append(tr);
  return tr;
}
const noDe = (bl) => {
  if (bl.tabela) { const tb = tabelaDe(bl.tabela); bl.linhas.slice(0, 2).forEach((l) => linhaDe(tb, l)); return tb; }
  if (bl.html) { const d = el('div'); d.innerHTML = bl.html; return d.childElementCount === 1 ? d.firstElementChild : d; }
  return pDe(bl);
};
const transborda = (c) => c.scrollHeight > c.clientHeight + 0.5;

// ---- montar ---------------------------------------------------------------------
export async function montar(alvo, doc, rec) {
  rec = rec || await recursos();
  if (document.fonts) {
    await Promise.all(['400 15px "Public Sans"', '700 15px "Public Sans"', '700 10px "Public Sans"'].map((f) => document.fonts.load(f).catch(() => {})));
  }
  alvo.replaceChildren();
  const nova = (primeira) => {
    const f = (doc.modelo === 'ficha' ? folhaFicha : folhaColuna)(rec, doc, primeira);
    alvo.append(f);
    if (f._ajustar) f._ajustar();
    // Coluna: campos altos empurram o corpo para baixo
    if (primeira && f._campos && f._corpo) {
      const fimCampos = COLUNA.campos + f._campos.offsetHeight + 40;
      if (fimCampos > COLUNA.corpo) {
        // o logotipo desce junto: o topo do ODISSE continua na linha do topo do corpo
        const desce = fimCampos - COLUNA.corpo;
        Object.assign(f._corpo.style, { top: px(fimCampos), height: px(COLUNA.fimCorpo - fimCampos) });
        for (const no of [f._logo, f._endereco]) no.style.top = px(parseFloat(no.style.top) + desce);
      }
    }
    return f;
  };
  const folhas = [nova(true)];
  if (doc.miolo === 'texto') {
    const fila = blocos(doc);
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
        if (k < Math.min(2, bl.linhas.length) && corpo.childElementCount > 1) { tb.remove(); fila.unshift(bl); corpo = proxima(); continue; }
        if (k === 0) { linhaDe(tb, bl.linhas[0]); k = 1; } // nem numa folha vazia cabe: vai assim mesmo
        // o total não vai sozinho para a folha seguinte
        if (bl.linhas.length - k === 1 && bl.linhas[k].total && k > 1) { tb.tBodies[0].lastChild.remove(); k--; }
        fila.unshift({ ...bl, linhas: bl.linhas.slice(k) });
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
        const palavras = bl.texto.split(/\s+/);
        const p = pDe(bl, ''); corpo.append(p);
        let lo = 0, hi = palavras.length;
        while (lo < hi) {
          const meio = Math.ceil((lo + hi) / 2);
          p._txt.textContent = palavras.slice(0, meio).join(' ');
          if (transborda(corpo)) hi = meio - 1; else lo = meio;
        }
        if (lo >= 3 || (lo > 0 && corpo.childElementCount === 1)) {
          p._txt.textContent = palavras.slice(0, lo).join(' ');
          fila.unshift({ ...bl, texto: palavras.slice(lo).join(' '), continua: true });
        } else {
          p.remove();
          fila.unshift(bl);
        }
      } else {
        fila.unshift(bl);
      }
      if (corpo.childElementCount === 0) { corpo.append(noDe(fila.shift())); } // nem numa folha vazia cabe: vai assim mesmo
      corpo = proxima();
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

export const MEDIDAS = { L, A, M, UTIL, COLUNA, FICHA, CORPO };

// Modelos de folha que um documento de texto pode usar. As ferramentas listam daqui (a proposta, por ex.,
// deixa escolher na prévia): modelo novo entra nesta lista e aparece em todas, sem mexer nelas.
export const MODELOS = [
  { id: 'coluna', nome: 'Coluna', descricao: 'Logotipo na coluna da esquerda; campos e texto à direita' },
  { id: 'ficha', nome: 'Ficha', descricao: 'Assinatura no topo e tabela de campos fechada' },
];
