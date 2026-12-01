/* NFQ4 Norte — regras de negócio (sem acesso à tela).
   Usado pelo aplicativo no navegador e pelos testes automáticos (Node). */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'nfq4-vendas-v1';      // chave já usada pela versão anterior — preservada
  var FOTOS_KEY = 'nfq4-fotos-v1';
  var FORMATO = 'nfq4-norte';
  var VERSAO_DADOS = 2;

  var LINHAS_INICIAIS = [
    ['Diesel', ['20 L', '5 L', '1 L', '200 ml', '100 ml']],
    ['Flex', ['20 L', '5 L', '1 L', '200 ml', '100 ml']],
    ['Náutica', ['1 L', '200 ml', '100 ml']],
    ['Moto', ['40 ml']],
    ['Dose Única', ['40 ml']],
    ['DPF Diesel', ['500 ml']],
    ['DPF Flex', ['250 ml']]
  ];

  var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho',
    'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

  /* ---------- utilidades de texto ---------- */
  function semAcento(s) {
    return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '');
  }
  function slug(s) {
    return semAcento(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  function norm(s) {
    return semAcento(s).toLowerCase().replace(/\s+/g, ' ').trim();
  }
  function normEmb(s) {
    return norm(s).replace(/\s+/g, '').replace(',', '.');
  }
  function txt(v) {
    if (v == null) return '';
    if (typeof v === 'object') return '';
    return String(v).trim();
  }
  function novoId(prefixo) {
    var r = Math.random().toString(36).slice(2, 8);
    return prefixo + '-' + Date.now().toString(36) + '-' + r;
  }
  function clonar(o) { return JSON.parse(JSON.stringify(o)); }

  /* ---------- dinheiro (sempre em centavos inteiros) ---------- */
  function parseValor(v) {
    if (v == null) return NaN;
    if (typeof v === 'number') return isFinite(v) ? Math.round(v * 100) : NaN;
    var s = String(v).replace(/R\$/gi, '').replace(/\s/g, '');
    if (!s) return NaN;
    if (!/^-?[\d.,]+$/.test(s)) return NaN;
    var neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    var iv = s.lastIndexOf(','), ip = s.lastIndexOf('.');
    if (iv > -1 && ip > -1) {
      if (iv > ip) s = s.replace(/\./g, '').replace(',', '.');
      else s = s.replace(/,/g, '');
    } else if (iv > -1) {
      if ((s.match(/,/g) || []).length > 1) return NaN;
      s = s.replace(',', '.');
    } else if (ip > -1) {
      var partes = s.split('.');
      if (partes.length > 2) s = partes.join('');
      else if (partes[1].length === 3 && partes[0].length >= 1 && partes[0] !== '0') s = partes.join('');
    }
    if (!/^\d+(\.\d+)?$/.test(s) && !/^\.\d+$/.test(s)) return NaN;
    var p = s.split('.');
    var inteiro = p[0] ? parseInt(p[0], 10) : 0;
    var frac = p[1] || '';
    var cent;
    if (frac.length > 2) {
      cent = Math.round(Number('0.' + frac) * 100);
      cent = inteiro * 100 + cent;
    } else {
      cent = inteiro * 100 + parseInt((frac + '00').slice(0, 2), 10);
    }
    return neg ? -cent : cent;
  }
  function milhar(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
  function formatarCent(c) {
    if (c == null || isNaN(c)) return 'R$ 0,00';
    var neg = c < 0, a = Math.abs(Math.round(c));
    var r = Math.floor(a / 100), cc = a % 100;
    return (neg ? '-' : '') + 'R$ ' + milhar(r) + ',' + (cc < 10 ? '0' : '') + cc;
  }
  function centParaCampo(c) { // "25,50" — para campos de edição e CSV
    if (c == null || isNaN(c)) return '';
    var neg = c < 0, a = Math.abs(Math.round(c));
    var r = Math.floor(a / 100), cc = a % 100;
    return (neg ? '-' : '') + r + ',' + (cc < 10 ? '0' : '') + cc;
  }
  function parseQtd(v) {
    if (typeof v === 'number') return (Number.isInteger(v) && v > 0) ? v : NaN;
    var s = String(v == null ? '' : v).trim();
    if (!/^\d+$/.test(s)) return NaN;
    var n = parseInt(s, 10);
    return n > 0 && n <= 1000000 ? n : NaN;
  }

  /* ---------- datas (horário local do aparelho) ---------- */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function hojeISO(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function dataValida(iso) {
    if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
    var a = +iso.slice(0, 4), m = +iso.slice(5, 7), d = +iso.slice(8, 10);
    if (a < 2000 || a > 2100 || m < 1 || m > 12 || d < 1) return false;
    var dt = new Date(a, m - 1, d);
    return dt.getFullYear() === a && dt.getMonth() === m - 1 && dt.getDate() === d;
  }
  function normData(v) {
    var s = txt(v);
    if (!s) return '';
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[1] + '-' + m[2] + '-' + m[3];
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) return m[3] + '-' + pad2(+m[2]) + '-' + pad2(+m[1]);
    return '';
  }
  function dataBR(iso) {
    if (!iso || iso.length < 10) return 'Sem data';
    return iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4);
  }

  /* ---------- produtos iniciais ---------- */
  function idProdutoInicial(linha, emb) { return 'p-' + slug(linha + ' ' + emb); }
  function produtosIniciais() {
    var out = [], ordem = 0;
    LINHAS_INICIAIS.forEach(function (l) {
      l[1].forEach(function (e) {
        out.push({ id: idProdutoInicial(l[0], e), nome: l[0], embalagem: e, precoCent: null,
          ativo: true, inicial: true, ordem: ordem++, extras: {} });
      });
    });
    return out;
  }

  function dadosVazios() {
    return {
      formato: FORMATO, versaoDados: VERSAO_DADOS, rev: 0, proxCodigo: 1,
      produtosIniciaisCriados: true, produtosExcluidos: [],
      clientes: [], produtos: produtosIniciais(), vendas: [], extras: {}
    };
  }

  /* ---------- normalização / migração ---------- */
  function extrasDe(obj, conhecidas) {
    var ex = {};
    if (obj && typeof obj.extras === 'object' && obj.extras && !Array.isArray(obj.extras)) {
      Object.keys(obj.extras).forEach(function (k) { ex[k] = obj.extras[k]; });
    }
    Object.keys(obj || {}).forEach(function (k) {
      if (conhecidas.indexOf(k) === -1 && k !== 'extras') ex[k] = obj[k];
    });
    return ex;
  }
  function primeiro(obj, chaves) {
    for (var i = 0; i < chaves.length; i++) {
      var v = obj[chaves[i]];
      if (v != null && v !== '' && typeof v !== 'object') return v;
    }
    return null;
  }

  var K_CLI = ['id', 'codigo', 'pessoa', 'nome', 'name', 'cliente', 'empresa', 'posto', 'postoEmpresa',
    'company', 'cidade', 'city', 'telefone', 'whatsapp', 'fone', 'phone', 'obs', 'observacoes',
    'observacao', 'arquivado', 'criadoEm', 'alteradoEm'];
  function normCliente(c) {
    c = c || {};
    return {
      id: txt(primeiro(c, ['id', 'codigo'])) || novoId('c'),
      pessoa: txt(primeiro(c, ['pessoa', 'nome', 'name', 'cliente'])),
      empresa: txt(primeiro(c, ['empresa', 'posto', 'postoEmpresa', 'company'])),
      cidade: txt(primeiro(c, ['cidade', 'city'])),
      telefone: txt(primeiro(c, ['telefone', 'whatsapp', 'fone', 'phone'])),
      obs: txt(primeiro(c, ['obs', 'observacoes', 'observacao'])),
      arquivado: !!c.arquivado,
      criadoEm: txt(c.criadoEm) || null,
      alteradoEm: txt(c.alteradoEm) || null,
      extras: extrasDe(c, K_CLI)
    };
  }

  var K_PROD = ['id', 'nome', 'linha', 'produto', 'name', 'embalagem', 'tamanho', 'precoCent', 'preco',
    'precoSugerido', 'ativo', 'inicial', 'ordem', 'foto'];
  function normProduto(p, i) {
    p = p || {};
    var preco = p.precoCent != null && p.precoCent !== '' ? parseInt(p.precoCent, 10)
      : parseValor(primeiro(p, ['precoSugerido', 'preco']));
    return {
      id: txt(p.id) || novoId('p'),
      nome: txt(primeiro(p, ['nome', 'linha', 'produto', 'name'])),
      embalagem: txt(primeiro(p, ['embalagem', 'tamanho'])),
      precoCent: (isNaN(preco) || preco == null || preco <= 0) ? null : preco,
      ativo: p.ativo !== false,
      inicial: !!p.inicial,
      ordem: typeof p.ordem === 'number' ? p.ordem : 1000 + (i || 0),
      extras: extrasDe(p, K_PROD)
    };
  }

  var K_ITEM = ['id', 'produtoId', 'produto', 'nome', 'linha', 'embalagem', 'tamanho', 'qtd',
    'quantidade', 'precoCent', 'preco', 'precoUnitario', 'valorUnitario'];
  function normItem(it, produtos, rel) {
    it = it || {};
    var produtoId = txt(it.produtoId);
    var nome = txt(primeiro(it, ['produto', 'nome', 'linha']));
    var emb = txt(primeiro(it, ['embalagem', 'tamanho']));
    var qtd = parseQtd(primeiro(it, ['qtd', 'quantidade']));
    var preco = it.precoCent != null && it.precoCent !== '' ? parseInt(it.precoCent, 10)
      : parseValor(primeiro(it, ['precoUnitario', 'valorUnitario', 'preco']));
    var p = null;
    if (produtoId) p = produtos.filter(function (x) { return x.id === produtoId; })[0] || null;
    if (!p && nome) {
      p = produtos.filter(function (x) {
        return norm(x.nome) === norm(nome) && (emb ? normEmb(x.embalagem) === normEmb(emb) : false);
      })[0] || null;
      if (!p && !emb) { // nome antigo do tipo "Flex 200 ml"
        p = produtos.filter(function (x) { return normEmb(x.nome + x.embalagem) === normEmb(nome); })[0] || null;
        if (p) { nome = p.nome; emb = p.embalagem; }
      }
    }
    if (p) {
      produtoId = p.id;
      // mesma embalagem escrita de outro jeito ("200ml"): usa a grafia do catálogo
      if (!nome || norm(nome) === norm(p.nome)) nome = p.nome;
      if (!emb || normEmb(emb) === normEmb(p.embalagem)) emb = p.embalagem;
    }
    if (!p && nome && emb && rel) rel.produtosSemCatalogo.push({ nome: nome, embalagem: emb });
    return {
      id: txt(it.id) || novoId('i'),
      produtoId: produtoId || null,
      produto: nome,
      embalagem: emb,
      qtd: isNaN(qtd) ? 0 : qtd,
      precoCent: isNaN(preco) || preco == null ? 0 : preco,
      extras: extrasDe(it, K_ITEM)
    };
  }

  var K_VENDA = ['id', 'codigo', 'data', 'date', 'dataVenda', 'clienteId', 'cliente_id', 'idCliente',
    'cliente', 'pessoa', 'nome', 'empresa', 'posto', 'cidade', 'obs', 'observacoes', 'observacao',
    'itens', 'items', 'criadoEm', 'alteradoEm',
    // campos do formato antigo (um produto por venda) — convertidos em item
    'produto', 'produtoId', 'linha', 'embalagem', 'tamanho', 'quantidade', 'qtd', 'preco', 'precoCent',
    'precoUnitario', 'valorUnitario', 'total', 'valor', 'valorTotal'];

  function normalizarDados(raw) {
    if (!raw || typeof raw !== 'object') throw new Error('formato');
    if (Array.isArray(raw)) raw = { vendas: raw };
    var cliSrc = raw.clientes || raw.clients || raw.pessoas;
    var prodSrc = raw.produtos || raw.products || raw.catalogo;
    var venSrc = raw.vendas || raw.sales;
    if (!Array.isArray(cliSrc) && !Array.isArray(prodSrc) && !Array.isArray(venSrc)) throw new Error('vazio');
    cliSrc = Array.isArray(cliSrc) ? cliSrc : [];
    prodSrc = Array.isArray(prodSrc) ? prodSrc : [];
    venSrc = Array.isArray(venSrc) ? venSrc : [];

    var rel = { vendasConvertidas: 0, produtosSemCatalogo: [], clientesCriados: 0 };
    var excluidos = Array.isArray(raw.produtosExcluidos) ? raw.produtosExcluidos.slice() : [];

    var produtos = prodSrc.map(normProduto);
    if (!raw.produtosIniciaisCriados) {
      // primeira vez (ou cópia antiga sem catálogo): cria só os iniciais que faltam e não foram excluídos
      produtosIniciais().forEach(function (pi) {
        var existe = produtos.some(function (p) {
          return p.id === pi.id || (norm(p.nome) === norm(pi.nome) && normEmb(p.embalagem) === normEmb(pi.embalagem));
        });
        if (!existe && excluidos.indexOf(pi.id) === -1) produtos.push(pi);
      });
    }
    var vistosP = {};
    produtos = produtos.filter(function (p) { if (vistosP[p.id]) return false; vistosP[p.id] = 1; return true; });

    var clientes = cliSrc.map(normCliente);
    var vistosC = {};
    clientes = clientes.filter(function (c) { if (vistosC[c.id]) return false; vistosC[c.id] = 1; return true; });

    var vendas = venSrc.map(function (v, idx) {
      v = v || {};
      var venda = {
        id: txt(v.id) || novoId('v'),
        codigo: parseInt(v.codigo, 10) > 0 ? parseInt(v.codigo, 10) : null,
        data: normData(primeiro(v, ['data', 'date', 'dataVenda'])),
        clienteId: txt(primeiro(v, ['clienteId', 'cliente_id', 'idCliente'])) || null,
        pessoa: txt(primeiro(v, ['pessoa', 'cliente', 'nome'])),
        empresa: txt(primeiro(v, ['empresa', 'posto'])),
        cidade: txt(v.cidade),
        obs: txt(primeiro(v, ['obs', 'observacoes', 'observacao'])),
        itens: [],
        criadoEm: txt(v.criadoEm) || null,
        alteradoEm: txt(v.alteradoEm) || null,
        extras: extrasDe(v, K_VENDA),
        _ordem: idx
      };
      var dataOrig = primeiro(v, ['data', 'date', 'dataVenda']);
      if (dataOrig && !venda.data) venda.extras.dataOriginal = dataOrig;
      var lista = Array.isArray(v.itens) ? v.itens : (Array.isArray(v.items) ? v.items : null);
      if (lista) {
        venda.itens = lista.map(function (it) { return normItem(it, produtos, rel); });
      } else if (primeiro(v, ['produto', 'produtoId', 'linha', 'embalagem', 'tamanho', 'quantidade', 'qtd']) != null) {
        var precoAntigo = primeiro(v, ['precoCent', 'precoUnitario', 'valorUnitario', 'preco']);
        var item = normItem({
          produtoId: v.produtoId, produto: primeiro(v, ['produto', 'linha']),
          embalagem: primeiro(v, ['embalagem', 'tamanho']),
          quantidade: primeiro(v, ['quantidade', 'qtd']),
          precoCent: v.precoCent, preco: v.precoCent != null ? null : precoAntigo
        }, produtos, rel);
        if (!item.precoCent) { // só havia o total
          var tot = parseValor(primeiro(v, ['total', 'valorTotal', 'valor']));
          if (!isNaN(tot) && item.qtd > 0) item.precoCent = Math.round(tot / item.qtd);
        }
        ['total', 'valorTotal', 'valor'].forEach(function (k) { if (v[k] != null) venda.extras[k + 'Antigo'] = v[k]; });
        venda.itens = [item];
        rel.vendasConvertidas++;
      }
      // cliente
      var cli = venda.clienteId ? clientes.filter(function (c) { return c.id === venda.clienteId; })[0] : null;
      if (!cli && venda.pessoa) {
        cli = clientes.filter(function (c) {
          return norm(c.pessoa) === norm(venda.pessoa) && norm(c.empresa) === norm(venda.empresa) && norm(c.cidade) === norm(venda.cidade);
        })[0];
        if (!cli) {
          cli = normCliente({ id: venda.clienteId || undefined, pessoa: venda.pessoa, empresa: venda.empresa, cidade: venda.cidade });
          clientes.push(cli); rel.clientesCriados++;
        }
      }
      if (cli) {
        venda.clienteId = cli.id;
        if (!venda.pessoa) venda.pessoa = cli.pessoa;
        if (!venda.empresa) venda.empresa = cli.empresa;
        if (!venda.cidade) venda.cidade = cli.cidade;
      }
      return venda;
    });

    // produtos citados em vendas antigas sem correspondência no catálogo: incluir para poder editar
    rel.produtosSemCatalogo.forEach(function (x) {
      var existe = produtos.filter(function (p) { return norm(p.nome) === norm(x.nome) && normEmb(p.embalagem) === normEmb(x.embalagem); })[0];
      if (!existe) {
        var idBase = 'p-' + slug(x.nome + ' ' + x.embalagem);
        var novo = { id: produtos.some(function (p) { return p.id === idBase; }) ? novoId('p') : idBase,
          nome: x.nome, embalagem: x.embalagem, precoCent: null,
          ativo: excluidos.indexOf(idBase) === -1, inicial: false, ordem: 2000 + produtos.length, extras: {} };
        produtos.push(novo); existe = novo;
      }
    });
    vendas.forEach(function (v) {
      v.itens.forEach(function (it) {
        if (!it.produtoId) {
          var p = produtos.filter(function (x) { return norm(x.nome) === norm(it.produto) && normEmb(x.embalagem) === normEmb(it.embalagem); })[0];
          if (p) it.produtoId = p.id;
        }
      });
    });

    // ids de venda únicos e códigos sequenciais
    var vistosV = {};
    vendas.forEach(function (v) { if (vistosV[v.id]) v.id = novoId('v'); vistosV[v.id] = 1; });
    var maxCod = 0, codUsados = {};
    vendas.forEach(function (v) {
      if (v.codigo && !codUsados[v.codigo]) { codUsados[v.codigo] = 1; if (v.codigo > maxCod) maxCod = v.codigo; }
      else v.codigo = null;
    });
    vendas.slice().sort(function (a, b) {
      return (a.data || '').localeCompare(b.data || '') || a._ordem - b._ordem;
    }).forEach(function (v) { if (!v.codigo) v.codigo = ++maxCod; });
    vendas.forEach(function (v) { delete v._ordem; });

    var topo = ['formato', 'versaoDados', 'rev', 'proxCodigo', 'produtosIniciaisCriados', 'produtosExcluidos',
      'clientes', 'clients', 'pessoas', 'produtos', 'products', 'catalogo', 'vendas', 'sales', 'extras',
      'alteradoEm'];
    var prox = parseInt(raw.proxCodigo, 10);
    return {
      dados: {
        formato: FORMATO, versaoDados: VERSAO_DADOS,
        rev: parseInt(raw.rev, 10) > 0 ? parseInt(raw.rev, 10) : 0,
        proxCodigo: Math.max(prox > 0 ? prox : 1, maxCod + 1),
        produtosIniciaisCriados: true,
        produtosExcluidos: excluidos,
        clientes: clientes, produtos: produtos, vendas: vendas,
        alteradoEm: txt(raw.alteradoEm) || null,
        extras: extrasDe(raw, topo)
      },
      relatorio: rel
    };
  }

  /* ---------- vendas ---------- */
  function totalItem(it) { return (it.qtd || 0) * (it.precoCent || 0); }
  function totalVenda(v) { return v.itens.reduce(function (s, it) { return s + totalItem(it); }, 0); }
  function unidadesVenda(v) { return v.itens.reduce(function (s, it) { return s + (it.qtd || 0); }, 0); }

  function itemVazio(it) {
    return !it.produtoId && !it.linha && !txt(it.qtd) && !txt(it.preco);
  }

  /* Valida o formulário de venda. form.itens: [{linha, produtoId, embalagem, qtd(texto), preco(texto)}] */
  function validarVenda(form, produtos) {
    var erros = [];
    if (!form.data) erros.push('Informe a data da venda.');
    else if (!dataValida(form.data)) erros.push('A data informada não é válida.');
    if (!form.clienteId) erros.push('Escolha a pessoa (cliente).');
    if (!txt(form.empresa)) erros.push('Escolha o posto ou empresa.');
    if (!txt(form.cidade)) erros.push('Escolha a cidade.');
    var itens = [], n = 0;
    (form.itens || []).forEach(function (it) {
      n++;
      if (itemVazio(it)) return;
      var p = it.produtoId ? produtos.filter(function (x) { return x.id === it.produtoId; })[0] : null;
      if (!it.linha && !p) { erros.push('Item ' + n + ': escolha o produto.'); return; }
      if (!p) { erros.push('Item ' + n + ': escolha a embalagem.'); return; }
      if (it.linha && norm(p.nome) !== norm(it.linha)) { erros.push('Item ' + n + ': a embalagem não corresponde ao produto escolhido.'); return; }
      var q = parseQtd(it.qtd);
      if (isNaN(q)) erros.push('Item ' + n + ': informe a quantidade em unidades (número inteiro maior que zero).');
      var c = parseValor(it.preco);
      if (isNaN(c) || c <= 0) erros.push('Item ' + n + ': informe o preço por unidade (maior que zero).');
      if (!isNaN(q) && !isNaN(c) && c > 0) {
        itens.push({ id: it.id || novoId('i'), produtoId: p.id, produto: p.nome, embalagem: p.embalagem,
          qtd: q, precoCent: c, extras: it.extras || {} });
      }
    });
    if (!erros.length && !itens.length) erros.push('Inclua pelo menos um produto completo na venda.');
    return { erros: erros, itens: itens };
  }

  /* ---------- filtros ---------- */
  function filtrarVendas(dados, f) {
    f = f || {};
    var porItem = !!(f.produto || f.embalagem);
    var lista = [], totalCent = 0, unidades = 0;
    dados.vendas.forEach(function (v) {
      var d = v.data || '';
      if (f.ano && d.slice(0, 4) !== f.ano) return;
      if (f.mes && d.slice(5, 7) !== f.mes) return;
      if (f.cliente && v.clienteId !== f.cliente) return;
      if (f.empresa && norm(v.empresa) !== norm(f.empresa)) return;
      if (f.cidade && norm(v.cidade) !== norm(f.cidade)) return;
      var itens = v.itens;
      if (porItem) {
        // produto e embalagem precisam bater no MESMO item
        itens = itens.filter(function (it) {
          return (!f.produto || norm(it.produto) === norm(f.produto)) &&
            (!f.embalagem || normEmb(it.embalagem) === normEmb(f.embalagem));
        });
        if (!itens.length) return;
      }
      var t = itens.reduce(function (s, it) { return s + totalItem(it); }, 0);
      var u = itens.reduce(function (s, it) { return s + (it.qtd || 0); }, 0);
      totalCent += t; unidades += u;
      lista.push({ venda: v, itens: itens, totalCent: t, unidades: u });
    });
    lista.sort(function (a, b) {
      return (b.venda.data || '').localeCompare(a.venda.data || '') || (b.venda.codigo || 0) - (a.venda.codigo || 0);
    });
    return { lista: lista, porItem: porItem, totalCent: totalCent, unidades: unidades, vendas: lista.length };
  }

  /* ---------- CSV para Excel brasileiro ---------- */
  function csvCampo(v, texto) {
    var s = v == null ? '' : String(v);
    if (texto && /^[=+\-@\t\r]/.test(s)) s = "'" + s; // impede que o Excel trate como fórmula
    if (/[;"\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  function gerarCSV(resultado) {
    var cab = ['Código da venda', 'Data', 'Pessoa', 'Posto ou empresa', 'Cidade', 'Produto', 'Embalagem',
      'Quantidade (unidades)', 'Preço unitário (R$)', 'Total do item (R$)', 'Observações'];
    var linhas = [cab.map(function (c) { return csvCampo(c, true); }).join(';')];
    resultado.lista.forEach(function (r) {
      var v = r.venda;
      r.itens.forEach(function (it) {
        linhas.push([
          csvCampo(v.codigo, false), csvCampo(dataBR(v.data), false), csvCampo(v.pessoa, true),
          csvCampo(v.empresa, true), csvCampo(v.cidade, true), csvCampo(it.produto, true),
          csvCampo(it.embalagem, true), csvCampo(it.qtd, false), csvCampo(centParaCampo(it.precoCent), false),
          csvCampo(centParaCampo(totalItem(it)), false), csvCampo(v.obs, true)
        ].join(';'));
      });
    });
    return '﻿' + linhas.join('\r\n') + '\r\n';
  }

  /* ---------- cópia completa (JSON) ---------- */
  function gerarCopia(dados, fotos, agora) {
    return JSON.stringify({
      formato: FORMATO, tipo: 'copia-completa', versaoDados: VERSAO_DADOS,
      aplicativo: 'NFQ4 Norte', geradoEm: (agora || new Date()).toISOString(),
      dados: dados, fotos: fotos || {}
    }, null, 1);
  }
  function nomeCopia(d) { return 'NFQ4-copia-' + hojeISO(d) + '.json'; }

  function lerCopia(texto) {
    function erro(m) { return { ok: false, erro: m }; }
    if (typeof texto !== 'string') return erro('Não foi possível ler o arquivo.');
    var t = texto.replace(/^﻿/, '').trim();
    if (!t) return erro('O arquivo está vazio.');
    if (t.charAt(0) !== '{' && t.charAt(0) !== '[') {
      var l1 = t.split(/\r?\n/)[0];
      if (l1.indexOf(';') > -1 || /^'?c[oó]digo/i.test(semAcento(l1)) || l1.indexOf(',') > -1) {
        return erro('Este arquivo é o relatório do Excel (CSV). Ele não serve para restaurar. Escolha a cópia completa, cujo nome termina em .json (ex.: NFQ4-copia-2026-12-01.json).');
      }
      return erro('Este arquivo não é uma cópia do NFQ4. Escolha o arquivo NFQ4-copia-....json.');
    }
    var obj;
    try { obj = JSON.parse(t); } catch (e) {
      return erro('O arquivo está incompleto ou danificado e não pode ser restaurado. Nada foi alterado.');
    }
    var raw = obj;
    if (obj && !Array.isArray(obj)) {
      if (obj.dados && typeof obj.dados === 'object') raw = obj.dados;
      else if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) raw = obj.data;
    }
    var res;
    try { res = normalizarDados(raw); } catch (e) {
      return erro('Não encontrei clientes, produtos ou vendas neste arquivo. Escolha a cópia completa do NFQ4.');
    }
    var fotos = {};
    if (obj && obj.fotos && typeof obj.fotos === 'object') {
      Object.keys(obj.fotos).forEach(function (k) {
        if (typeof obj.fotos[k] === 'string' && obj.fotos[k].indexOf('data:image/') === 0) fotos[k] = obj.fotos[k];
      });
    }
    var itens = res.dados.vendas.reduce(function (s, v) { return s + v.itens.length; }, 0);
    return {
      ok: true, dados: res.dados, fotos: fotos, relatorio: res.relatorio,
      contagem: { clientes: res.dados.clientes.length, vendas: res.dados.vendas.length,
        produtos: res.dados.produtos.length, itens: itens }
    };
  }

  var NFQ = {
    STORAGE_KEY: STORAGE_KEY, FOTOS_KEY: FOTOS_KEY, FORMATO: FORMATO, VERSAO_DADOS: VERSAO_DADOS,
    MESES: MESES, LINHAS_INICIAIS: LINHAS_INICIAIS,
    slug: slug, norm: norm, normEmb: normEmb, novoId: novoId, clonar: clonar, txt: txt,
    parseValor: parseValor, formatarCent: formatarCent, centParaCampo: centParaCampo, parseQtd: parseQtd,
    hojeISO: hojeISO, dataValida: dataValida, dataBR: dataBR, normData: normData,
    produtosIniciais: produtosIniciais, dadosVazios: dadosVazios, normalizarDados: normalizarDados,
    totalItem: totalItem, totalVenda: totalVenda, unidadesVenda: unidadesVenda, itemVazio: itemVazio,
    validarVenda: validarVenda, filtrarVendas: filtrarVendas,
    csvCampo: csvCampo, gerarCSV: gerarCSV, gerarCopia: gerarCopia, nomeCopia: nomeCopia, lerCopia: lerCopia
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = NFQ;
  else root.NFQ = NFQ;
})(typeof self !== 'undefined' ? self : this);
