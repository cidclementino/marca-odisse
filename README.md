# Marca Odisse

Fonte única da marca do **Odisse, Estúdio de Arquitetura e Design**: logos, favicon, cores, tipografia e dados institucionais. Todos os sites e ferramentas leem daqui, inclusive os públicos (odisse.com.br, projetos, Herma) e o Universo.

Publicado em **https://marca.odisse.com.br** (GitHub Pages). A página inicial mostra tudo e serve de consulta.

## O que tem aqui

| Caminho | Conteúdo |
|---|---|
| `odisse.json` | Dados institucionais (nome, descrição, contato, endereço, redes, sites e, em `nomes_canais`, o nome dos canais que a chave não diz), paleta (dez cores), esquemas (as cores por papel), tipografia (os oito estilos do Odisse e os da Hyperendoxa) e núcleos (sigla, descrição, esquema principal e secundário, canais e logos). Textos que se traduzem têm a versão `_en` ao lado |
| `v1/marca.css` | Cores (`--odisse-<nome>`), esquemas (`data-esquema`), estilos de texto (`data-estilo`) e as fontes Coda e Public Sans. Os valores seguem o `odisse.json`: quando a paleta muda pelo Universo, o mesmo commit reescreve estas linhas |
| `v1/fontes/` | Coda 800 e Public Sans variável (woff2), carregadas pelo `marca.css`; Public Sans e Coda em TTF, para o PDF dos documentos; `hyperendoxa/`, só para as amostras da página inicial |
| `logos/` | Logos dos núcleos, em `nucleos[].logos` do `odisse.json`. **Quem manda é a atribuição:** a lista fixa `atribuicoes` (logo principal, logo com avatar, assinatura horizontal, assinatura vertical, avatar) diz quais logos cada núcleo precisa ter, um por atribuição. Para usar um logo, ache a peça pela `atribuicao` e leia o `arquivo`; o endereço não muda quando o desenho é trocado. O `nome` é livre e não serve para achar nada. Nas assinaturas, `data-topo-maiusculas` e `data-altura-maiusculas` dizem onde está a altura das maiúsculas dentro do viewBox. O avatar (Estúdio: a Mão) é a única forma do símbolo de cada núcleo: o quadro é quadrado, com o desenho centrado e respiro em volta (7% no envio pelo Universo). Quem precisa do símbolo numa altura certa aumenta o quadro ou lê a caixa do desenho em `data-caixa`; não se cria outro arquivo. Peça nova nasce em `logos/odisse-<núcleo>-<atribuição>.svg` |
| `v1/documentos/` | Folhas A4 da marca (Padrão e Ficha), páginas de apresentação e cadernos, montados a partir do conteúdo que cada ferramenta manda. Ver "Documentos" abaixo |
| `favicon/` | Conjunto de favicons. O `favicon.svg` é refeito pelo Universo quando o avatar do Estúdio ou a paleta muda; os PNG e o `.ico` saem dele (`.github/workflows/favicon.yml`) |

## Como usar

```html
<link rel="stylesheet" href="https://marca.odisse.com.br/v1/marca.css">
<link rel="icon" href="https://marca.odisse.com.br/favicon/favicon.svg" type="image/svg+xml">
```

```js
const odisse = await fetch('https://marca.odisse.com.br/odisse.json').then(r => r.json());
```

Os sites públicos usam só esta camada (marca). As ferramentas internas do Universo usam esta camada mais a camada de interface do próprio Universo.

## Esquemas e estilos

Um site não escolhe cores: escolhe um **esquema** e usa os **papéis**. Trocar o nome do esquema repinta tudo o que está dentro dele.

```html
<body data-esquema="branco"> … <section data-esquema="azul"> … </section></body>
```

| Papel | Variável | Uso |
|---|---|---|
| Fundo | `--fundo` | Área dominante |
| Texto | `--texto` | Títulos, corpo e logos de uma cor |
| Superfície | `--superficie` | Caixas, painéis e o lugar da imagem que ainda carrega |
| Acento | `--acento` | Botões e marcações. Não usar em texto pequeno: alguns pares ficam perto de 3:1 |
| Texto sobre acento | `--sobre-acento` | Dentro do acento |
| Texto secundário | `--texto-secundario` | Legendas e apoio |
| Contorno | `--contorno` | Linhas e divisões (cor do texto a 25%) |
| Sobreposição | `--sobreposicao` | Sobre imagens (75%) |

Esquemas: `branco`, `azul`, `bege`, `laranja`, `amarelo`, `preto`, `marrom`, `azul-e-azul-claro`, `azul-escuro`, `azul-claro`, `azul-odisse`.

Estilos de texto: `titulo-pagina`, `titulo-secao`, `subtitulo`, `introducao`, `corpo`, `apoio`, `rotulo`, `botao`, aplicados com `data-estilo`. **Rótulo orienta** (menus, categorias); **Apoio informa** (lugar, ficha, legendas). Links dentro do texto são Corpo.

## Botões

**Todo botão com texto tem os cantos levemente boleados**, em todos os sites: `border-radius: var(--odisse-raio-botao)` (4 px). O estilo `data-estilo="botao"` já traz o boleamento; um botão sem esse estilo usa a variável. Nenhum site escreve o valor: mudou no `marca.css`, mudou em todos. O principal é cheio (`--acento` com `--sobre-acento`). O secundário não tem preenchimento: contorno de 1 px **na cor do texto** (`border: 1px solid var(--texto)`, com `color: var(--texto)`), em todos os esquemas. É uma exceção só do botão secundário: as demais linhas seguem o papel `--contorno`. Botões só de ícone continuam em círculo.

## Documentos

```html
<link rel="stylesheet" href="https://marca.odisse.com.br/v1/documentos/documentos.css">
<script type="module">
  import { recursos, montar, imprimir } from 'https://marca.odisse.com.br/v1/documentos/documentos.js';
  const rec = await recursos();
  await montar(elemento, doc, rec);   // prévia (o elemento precisa estar na página)
  await imprimir(doc, rec, 'CA-2026-0001 Assunto');   // janela de impressão: "Salvar como PDF"
</script>
```

O desenho mora aqui; o conteúdo, em cada ferramenta (cartas, ofícios, declarações, memorandos, propostas, contratos, balanços e materiais do PGT, todos no Universo). O formato de `doc` está no topo do `documentos.js`:

- **Padrão**: todos os documentos de texto, do ofício ao contrato, e a folha em branco. Assinatura vertical no topo; na base, a Mão, endereço e contatos num bloco só e, com mais de uma página, o contador à direita. A identificação não tem rótulos e segue uma ordem: interlocutor (abre a coluna do texto) e, na lateral, assunto, referência, local, data e validade, tipo e código. Item vazio não aparece. Nas páginas seguintes, a lateral traz só o código.
- **Estilos de texto** da padrão: Subtítulo, Corpo, Apoio e Rótulo, lidos do `odisse.json` na menor medida. O assunto usa **Doc_título**, variante do Título de seção para o A4 (Coda 18/24), definida no `documentos.css`.
- **Ficha**: assinatura horizontal no topo, tabela de campos fechada (o primeiro campo ocupa o espaço livre; os largos viram uma linha inteira), corpo ou quadrícula de pontos de 5 mm, contatos e a Mão na base; seis pontos laterais.
- Texto longo continua em novas folhas: quebra entre parágrafos e, se preciso, dentro do parágrafo.
- **Blocos** (`doc.blocos`): seção, parágrafo (com opção negrito), lista (travessão ou numerada), tabela (alinhamento e largura por coluna, linha de total), cláusula (número, título, parágrafos e itens) e nota. A tabela quebra entre linhas e repete o cabeçalho; título de seção e de cláusula não ficam sozinhos na base, e a assinatura leva o último parágrafo com ela.
- **Edição na folha**: cada peça sai marcada (`data-k` = item da identificação, `data-b` = bloco), para o Universo escrever direto nela. `doc.quebras` faz valer as quebras de linha dentro do parágrafo; `**trecho**` é negrito.
- **Apresentações** (`apresentacao.js` e `apresentacao.css`): páginas A4 na horizontal (1123 × 794 px), em 20 modelos, separados em Estrutura, Conteúdo, Estúdio, Projeto e Dados (a lista está em `MODELOS`). No Desenho, as bolinhas dos ambientes ficam presas à imagem, em % dela; no Cronograma, o eixo sai das datas (semanas até três meses, meses depois disso). Grade de 12 colunas de 18,5 mm com 5 mm entre elas e margem de 10 mm; fundo Branco ou Azul (os esquemas da marca). Na Capa e no Contato, o logo com avatar (atribuição `completo`). Títulos em **Apr_capa** (Coda 56/72) e **Apr_título** (Coda 32/40), variantes do Título de seção; o resto, os mesmos estilos da folha. O índice, o número da página, a seção no topo e os contatos saem sozinhos.
- **Cadernos** (`caderno.js` e `caderno.css`): folhas A4 na vertical para ler sem ninguém explicando (release, material para corretores, dossiê), com as peças das apresentações. Treze modelos, em Estrutura, Texto, Respiro e Estúdio e projeto. **Núcleos** sai da própria Marca: nome, avatar, texto, link e esquema de cada um, quantos existirem (`rec.nucleos = await lerNucleos()`). Em **Abertura** e **Texto** o texto corre por quantas folhas precisar, com imagem, lista, tabela (com título e nota, se quiser), citação, nota, lista de verificação e trecho pronto para copiar no meio; nenhuma folha começa ou termina com uma linha só, e a tabela repete o cabeçalho. Grade de três módulos de 222 px com 24 px entre eles e margem de 40 px: o texto ocupa dois, e a lateral recebe o subtítulo, a legenda ou a nota do trecho ao lado. `medir()` conta as folhas antes do índice e dos números; `soTexto()` devolve o conteúdo sem o desenho. Títulos em Apr_capa e Apr_título; a citação é **Cad_citação** (Coda 22/32).
- Os modelos são vistos e conferidos no Universo, em Biblioteca › Modelos de documentos; este site não mostra os documentos.
- Folha de 794 × 1123 px (A4 a 96 px/pol). Na impressão, `@page { size: A4; margin: 0 }`.

## Regras

- **Versão no caminho do CSS.** A marca tem uma versão só, `v1/`, para não acumular definições. Em dezembro de 2026 a paleta, as fontes e os papéis foram trocados ali mesmo. Antes de renomear ou remover uma variável, migrar os sites que a usam.
- **Só arquivos prontos para a web.** Originais (`.ai`, `.psd`, PDF da paleta) ficam no Drive, em `[Imagem]/0-marca`.
- **SVGs limpos.** Sem scripts, sem links externos, sem metadados de editor.
- **Fotos e vídeos não entram aqui.** Vão para o acervo do Universo (armazenamento de arquivos), não para o git.
- Edição pelo Universo (página Marca): dados, cores e envio de logos viram commits neste repositório, com histórico. O Estúdio é a própria marca-mãe (`marca_mae: true`).
- Ids de núcleo e de cor não mudam (os sites dependem deles); nomes de cor também ficam fixos, porque viram variáveis do CSS.

As fontes são distribuídas sob a SIL Open Font License 1.1 (ver `v1/fontes/LICENCAS.md`).
