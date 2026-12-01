/* NFQ4 Norte — interface do aplicativo */
(function () {
  'use strict';
  var N = window.NFQ;
  var KEY = N.STORAGE_KEY, KEYF = N.FOTOS_KEY;
  var KEY_ULTIMA_COPIA = 'nfq4-ultima-copia';

  var hoje = N.hojeISO();
  var S = {
    dados: null, fotos: {}, view: 'inicio',
    inicio: { ano: hoje.slice(0, 4), mes: hoje.slice(5, 7) },
    filtros: { ano: hoje.slice(0, 4), mes: hoje.slice(5, 7), cliente: '', empresa: '', cidade: '', produto: '', embalagem: '' },
    maisFiltros: false, buscaCli: '', cliArquivados: false, prodInativos: false,
    camadas: [], formularios: 0, ignorarPop: 0, salvando: false,
    form: null, reg: null, atualizacao: null, recarregarAoTrocar: false,
    offline: 'preparando', offlineDetalhe: '', instalar: null, mudouFora: false,
    persistente: null, restaurar: null, avisoVendas: ''
  };

  /* ================= utilidades ================= */
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pl(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }
  function rs(c) { return N.formatarCent(c); }
  function distintos(lista) {
    var m = {};
    lista.forEach(function (s) { s = (s || '').trim(); if (!s) return; var k = N.norm(s); if (!m[k]) m[k] = s; });
    return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); });
  }
  function volume(e) {
    var m = N.normEmb(e).match(/^([\d.]+)(ml|l)$/);
    if (!m) return 0;
    return parseFloat(m[1]) * (m[2] === 'l' ? 1000 : 1);
  }
  function porVolume(a, b) { return volume(b) - volume(a) || a.localeCompare(b, 'pt-BR'); }
  function cliente(id) { return S.dados.clientes.filter(function (c) { return c.id === id; })[0] || null; }
  function produto(id) { return S.dados.produtos.filter(function (p) { return p.id === id; })[0] || null; }
  function produtosOrdenados(incluirInativos) {
    return S.dados.produtos.filter(function (p) { return incluirInativos || p.ativo; })
      .slice().sort(function (a, b) { return a.ordem - b.ordem || a.nome.localeCompare(b.nome, 'pt-BR') || porVolume(a.embalagem, b.embalagem); });
  }
  function linhas(incluirInativos) {
    var vistas = {}, out = [];
    produtosOrdenados(incluirInativos).forEach(function (p) {
      var k = N.norm(p.nome);
      if (!vistas[k]) { vistas[k] = { nome: p.nome, produtos: [] }; out.push(vistas[k]); }
      vistas[k].produtos.push(p);
    });
    return out;
  }
  function vendasDoCliente(id) { return S.dados.vendas.filter(function (v) { return v.clienteId === id; }).length; }
  function vendasDoProduto(id) {
    return S.dados.vendas.filter(function (v) { return v.itens.some(function (i) { return i.produtoId === id; }); }).length;
  }
  function temFoto(id) { return !!(S.fotos[id] || (self.NFQ4_FOTOS || {})[id]); }
  function fotoDe(id) { return S.fotos[id] || (self.NFQ4_FOTOS || {})[id] || 'img/sem-foto.svg'; }
  function fotoLinha(nome) {
    var ps = produtosOrdenados(true).filter(function (p) { return N.norm(p.nome) === N.norm(nome); });
    for (var i = 0; i < ps.length; i++) if (temFoto(ps[i].id)) return fotoDe(ps[i].id);
    return 'img/sem-foto.svg';
  }
  function fotoItem(it) {
    var p = it.produtoId ? produto(it.produtoId) : null;
    return p ? fotoDe(p.id) : fotoLinha(it.produto);
  }

  var toastTimer;
  function toast(msg, ok) {
    var t = $('#toast');
    t.textContent = msg; t.className = 'mostra' + (ok ? ' ok' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = ''; }, 3200);
  }
  function setAviso(id, html) {
    var box = $('#avisos'), el = document.getElementById(id);
    if (!html) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = id; box.appendChild(el); }
    el.innerHTML = html;
  }

  /* ================= armazenamento ================= */
  function lerArmazenamento() {
    var t = localStorage.getItem(KEY);
    if (t == null) return null;
    var obj;
    try { obj = JSON.parse(t); } catch (e) { var err = new Error('danificado'); err.bruto = t; throw err; }
    var migrar = !(obj && obj.formato === N.FORMATO && obj.versaoDados === N.VERSAO_DADOS);
    var r = N.normalizarDados(obj);
    return { dados: r.dados, migrar: migrar, bruto: t };
  }
  function gravar(dados) {
    var t = JSON.stringify(dados);
    localStorage.setItem(KEY, t);
    if (localStorage.getItem(KEY) !== t) throw new Error('verificacao');
  }
  function ehFaltaDeEspaco(e) {
    return e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014 || /quota/i.test(e.message || ''));
  }
  function msgErroGravacao(e) {
    if (ehFaltaDeEspaco(e)) return 'Não há espaço suficiente no armazenamento do navegador. Nada do que já estava salvo foi perdido. Baixe uma cópia de segurança e remova fotos de produtos que não sejam necessárias.';
    return 'Não foi possível gravar no armazenamento deste aparelho. Nada foi alterado. Tente de novo; se continuar, confira se o navegador não está em modo anônimo.';
  }

  /* Grava sempre sobre a versão MAIS RECENTE guardada (outra aba pode ter salvo antes).
     mutar(d) altera d; pode devolver {erro:'…'} para cancelar. */
  function salvar(mutar) {
    var base;
    try {
      var r = lerArmazenamento();
      base = r ? r.dados : N.clonar(S.dados);
    } catch (e) {
      return { ok: false, erro: e.message === 'danificado'
        ? 'Os registros guardados estão danificados. Use “Restaurar cópia” na área Dados.' : msgErroGravacao(e) };
    }
    var externo = base.rev !== S.dados.rev;
    var novo = N.clonar(base);
    var res = mutar(novo) || {};
    if (res.erro) { if (externo) { S.dados = base; S.mudouFora = true; } return { ok: false, erro: res.erro, externo: externo }; }
    novo.rev = (novo.rev || 0) + 1;
    novo.alteradoEm = new Date().toISOString();
    try { gravar(novo); } catch (e) { return { ok: false, erro: msgErroGravacao(e) }; }
    S.dados = novo;
    if (externo) S.mudouFora = true;
    return { ok: true, externo: externo, res: res };
  }

  function iniciarDados() {
    try { localStorage.setItem('nfq4-teste', '1'); localStorage.removeItem('nfq4-teste'); }
    catch (e) {
      $('#tela').innerHTML = '<div class="aviso erro"><b>Não é possível guardar os registros neste navegador.</b><br>Ele pode estar em modo anônimo ou com o armazenamento bloqueado. Abra o NFQ4 Norte no Google Chrome, fora do modo anônimo.</div>';
      return false;
    }
    var r;
    try { r = lerArmazenamento(); }
    catch (e) {
      var chave = KEY + '-danificado-' + Date.now(), guardou = false;
      try { localStorage.setItem(chave, e.bruto); guardou = true; } catch (x) { /* sem espaço */ }
      if (!guardou) {
        $('#tela').innerHTML = '<div class="aviso erro"><b>Os registros deste navegador estão danificados.</b><br>Para não apagar nada, o aplicativo não continuou. Peça ajuda técnica antes de limpar os dados do navegador.</div>';
        return false;
      }
      S.dados = N.dadosVazios();
      try { gravar(S.dados); } catch (x) { /* segue em memória */ }
      setAviso('aviso-danificado', '<div class="aviso erro">Os registros que estavam neste navegador estavam danificados e não puderam ser abertos. Eles foram guardados à parte, sem apagar. Se você tem uma cópia de segurança, use <b>Dados → Restaurar cópia</b>.</div>');
      return true;
    }
    if (!r) {
      S.dados = N.dadosVazios();
      try { gravar(S.dados); } catch (e) { setAviso('aviso-gravacao', '<div class="aviso erro">' + esc(msgErroGravacao(e)) + '</div>'); }
    } else {
      S.dados = r.dados;
      if (r.migrar) {
        try { if (localStorage.getItem(KEY + '-antes-da-migracao') == null) localStorage.setItem(KEY + '-antes-da-migracao', r.bruto); } catch (e) { /* sem espaço para a cópia extra */ }
        try { gravar(S.dados); }
        catch (e) { setAviso('aviso-gravacao', '<div class="aviso erro">Seus registros foram abertos, mas não foi possível atualizar o formato de armazenamento. ' + esc(msgErroGravacao(e)) + '</div>'); }
      }
    }
    carregarFotos();
    return true;
  }
  function recarregarDoArmazenamento() {
    try { var r = lerArmazenamento(); if (r) S.dados = r.dados; } catch (e) { /* mantém o que está na tela */ }
    carregarFotos();
  }
  function carregarFotos() {
    try { var t = localStorage.getItem(KEYF); S.fotos = t ? (JSON.parse(t) || {}) : {}; } catch (e) { S.fotos = {}; }
  }
  function salvarFotos(novas) {
    try {
      var t = JSON.stringify(novas);
      localStorage.setItem(KEYF, t);
      if (localStorage.getItem(KEYF) !== t) throw new Error('verificacao');
    } catch (e) { return ehFaltaDeEspaco(e) ? 'Não há espaço para guardar esta foto. Use uma foto menor ou remova outras.' : 'Não foi possível guardar a foto.'; }
    S.fotos = novas;
    return null;
  }

  /* ================= camadas (janelas) ================= */
  function topo() { return S.camadas[S.camadas.length - 1]; }
  function abrirCamada(o) {
    var fundo = document.createElement('div');
    fundo.className = 'fundo';
    fundo.innerHTML = '<div class="janela' + (o.cheia ? ' cheia' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(o.titulo) + '">' +
      '<div class="janela-topo"><h2>' + esc(o.titulo) + '</h2><button class="fechar" data-acao="fechar-camada" aria-label="Fechar">×</button></div>' +
      '<div class="janela-corpo">' + o.corpo + '</div>' + (o.rodape ? '<div class="janela-rodape">' + o.rodape + '</div>' : '') + '</div>';
    $('#camadas').appendChild(fundo);
    o.el = fundo;
    S.camadas.push(o);
    if (o.formulario) { S.formularios++; mostrarAtualizacao(); }
    document.body.style.overflow = 'hidden';
    try { history.pushState({ camada: S.camadas.length }, ''); } catch (e) { /* ignora */ }
    if (o.aoAbrir) o.aoAbrir(fundo);
    return o;
  }
  function removerCamada(o, semHistorico) {
    var i = S.camadas.indexOf(o);
    if (i === -1) return;
    S.camadas.splice(i, 1);
    o.el.remove();
    if (o.formulario) {
      S.formularios--;
      if (S.formularios === 0) aoLiberarFormularios();
    }
    if (!S.camadas.length) document.body.style.overflow = '';
    if (!semHistorico) { S.ignorarPop++; history.back(); }
  }
  function pedirFechar() {
    var o = topo();
    if (!o) return;
    if (!o.aoFechar) { removerCamada(o); return; }
    Promise.resolve(o.aoFechar()).then(function (ok) { if (ok) removerCamada(o); });
  }
  window.addEventListener('popstate', function () {
    if (S.ignorarPop > 0) { S.ignorarPop--; return; }
    var o = topo();
    if (!o) return;
    if (o.aoFechar) {
      try { history.pushState({ camada: S.camadas.length }, ''); } catch (e) { /* ignora */ }
      Promise.resolve(o.aoFechar()).then(function (ok) { if (ok) removerCamada(o); });
    } else removerCamada(o, true);
  });
  function aoLiberarFormularios() {
    if (S.mudouFora) { S.mudouFora = false; recarregarDoArmazenamento(); }
    render();
    mostrarAtualizacao();
  }
  function confirmar(titulo, texto, rotuloSim, perigo, rotuloNao) {
    return new Promise(function (resolve) {
      var feito = false;
      var o = abrirCamada({
        titulo: titulo,
        corpo: '<div class="confirma"><p>' + texto + '</p></div>',
        rodape: '<div class="bts"><button class="bt bt-claro" data-acao="conf-nao">' + esc(rotuloNao || 'Voltar') + '</button>' +
          '<button class="bt ' + (perigo ? 'bt-perigo' : 'bt-primario') + '" data-acao="conf-sim">' + esc(rotuloSim) + '</button></div>',
        aoFechar: function () { if (!feito) { feito = true; resolve(false); } return true; }
      });
      o.resolver = function (v) { if (feito) return; feito = true; removerCamada(o); resolve(v); };
    });
  }

  /* ================= navegação e telas ================= */
  function ir(view) { S.view = view; render(); window.scrollTo(0, 0); }
  function render() {
    $$('.nav-bt').forEach(function (b) { b.classList.toggle('ativo', b.getAttribute('data-ir') === S.view); });
    var h = '';
    if (S.view === 'inicio') h = telaInicio();
    else if (S.view === 'vendas') h = telaVendas();
    else if (S.view === 'clientes') h = telaClientes();
    else if (S.view === 'produtos') h = telaProdutos();
    else h = telaDados();
    $('#tela').innerHTML = h;
    if (S.view === 'clientes') renderListaClientes();
  }

  function opcoesAnos(sel, rotuloTodos) {
    var anos = distintos(S.dados.vendas.map(function (v) { return (v.data || '').slice(0, 4); }).concat([N.hojeISO().slice(0, 4), sel || '']))
      .filter(function (a) { return /^\d{4}$/.test(a); }).sort().reverse();
    return (rotuloTodos ? '<option value="">' + rotuloTodos + '</option>' : '') +
      anos.map(function (a) { return '<option value="' + a + '"' + (a === sel ? ' selected' : '') + '>' + a + '</option>'; }).join('');
  }
  function opcoesMeses(sel, rotuloTodos) {
    return (rotuloTodos ? '<option value="">' + rotuloTodos + '</option>' : '') +
      N.MESES.map(function (m, i) {
        var v = (i < 9 ? '0' : '') + (i + 1);
        return '<option value="' + v + '"' + (v === sel ? ' selected' : '') + '>' + m + '</option>';
      }).join('');
  }
  function nomePeriodo(ano, mes) {
    if (!ano && !mes) return 'todo o período';
    if (mes && ano) return N.MESES[+mes - 1].toLowerCase() + ' de ' + ano;
    if (mes) return N.MESES[+mes - 1].toLowerCase() + ' (todos os anos)';
    return ano;
  }

  function cartaoVenda(r, porItem) {
    var v = r.venda;
    var itens = r.itens;
    var local = [v.empresa, v.cidade].filter(Boolean).map(esc).join(' · ');
    var lis = itens.map(function (it) {
      return '<li><img class="mini" src="' + esc(fotoItem(it)) + '" alt="" loading="lazy">' +
        '<div class="desc"><b>' + esc(it.produto) + '</b> · ' + esc(it.embalagem) +
        '<br><span class="suave">' + pl(it.qtd, 'unidade', 'unidades') + ' × ' + rs(it.precoCent) + '</span></div>' +
        '<b>' + rs(N.totalItem(it)) + '</b></li>';
    }).join('');
    return '<article class="venda">' +
      '<div class="venda-topo"><div><div class="venda-pessoa">' + esc(v.pessoa || 'Sem cliente') + '</div>' +
      '<div class="venda-info">' + N.dataBR(v.data) + (local ? ' · ' + local : '') + '</div></div>' +
      '<div class="venda-valor">' + rs(r.totalCent) + '</div></div>' +
      '<div class="venda-info">' + pl(itens.length, 'item', 'itens') + ' · ' + pl(r.unidades, 'unidade', 'unidades') +
      (porItem ? ' <span class="etiqueta">itens filtrados</span>' : '') + '</div>' +
      (porItem ? '<div class="venda-info pequeno">Venda completa: ' + rs(N.totalVenda(v)) + ' (' + pl(v.itens.length, 'item', 'itens') + ')</div>' : '') +
      '<div class="venda-acoes"><details><summary>Ver produtos</summary><ul class="itens-lista">' + lis + '</ul></details>' +
      '<button class="bt bt-claro bt-pq" data-acao="editar-venda" data-id="' + esc(v.id) + '">Editar</button></div>' +
      '</article>';
  }

  /* ---------- Início ---------- */
  function telaInicio() {
    var f = { ano: S.inicio.ano, mes: S.inicio.mes };
    var r = N.filtrarVendas(S.dados, f);
    var h = '<h1>Início</h1>' +
      '<div class="periodo"><select data-inicio="mes" aria-label="Mês">' + opcoesMeses(f.mes) + '</select>' +
      '<select data-inicio="ano" aria-label="Ano">' + opcoesAnos(f.ano) + '</select></div>' +
      '<div class="indicadores">' +
      '<div class="ind grande"><div class="rot">Total vendido</div><div class="val" id="ind-total">' + rs(r.totalCent) + '</div></div>' +
      '<div class="ind"><div class="rot">Vendas</div><div class="val" id="ind-vendas">' + r.vendas + '</div></div>' +
      '<div class="ind"><div class="rot">Unidades</div><div class="val" id="ind-unidades">' + r.unidades + '</div></div></div>' +
      '<button class="bt bt-amarelo bt-cheio" data-acao="nova-venda">+ Nova venda</button>' +
      '<div class="cabecalho" style="margin-top:22px"><h2 style="margin:0">Últimas vendas</h2>' +
      '<button class="bt-link" data-acao="historico-completo">Histórico completo</button></div>';
    if (!r.vendas) {
      var total = S.dados.vendas.length;
      if (total) {
        h += '<div class="aviso info">Nenhuma venda em ' + esc(nomePeriodo(f.ano, f.mes)) + '. Há ' + pl(total, 'venda registrada', 'vendas registradas') +
          ' em outros períodos — nada foi apagado.<div style="margin-top:10px"><button class="bt bt-primario bt-pq" data-acao="historico-completo">Ver todo o histórico</button></div></div>';
      } else {
        h += '<div class="vazio">Nenhuma venda registrada ainda.<br>Toque em <b>Nova venda</b> para começar.</div>';
      }
    } else {
      h += r.lista.slice(0, 5).map(function (x) { return cartaoVenda(x, false); }).join('');
    }
    return h;
  }

  /* ---------- Vendas ---------- */
  function opcoesSelect(lista, sel, rotuloTodos) {
    return '<option value="">' + rotuloTodos + '</option>' + lista.map(function (o) {
      var v = typeof o === 'string' ? o : o.v, t = typeof o === 'string' ? o : o.t;
      return '<option value="' + esc(v) + '"' + (v === sel ? ' selected' : '') + '>' + esc(t) + '</option>';
    }).join('');
  }
  function telaVendas() {
    var f = S.filtros;
    var r = N.filtrarVendas(S.dados, f);
    var ativos = ['cliente', 'empresa', 'cidade', 'produto', 'embalagem'].filter(function (k) { return f[k]; }).length;
    var clientesOp = S.dados.clientes.slice().sort(function (a, b) { return a.pessoa.localeCompare(b.pessoa, 'pt-BR'); })
      .map(function (c) { return { v: c.id, t: c.pessoa + (c.empresa ? ' — ' + c.empresa : '') }; });
    var empresas = distintos(S.dados.vendas.map(function (v) { return v.empresa; }).concat(S.dados.clientes.map(function (c) { return c.empresa; })));
    var cidades = distintos(S.dados.vendas.map(function (v) { return v.cidade; }).concat(S.dados.clientes.map(function (c) { return c.cidade; })));
    var itensTodos = [];
    S.dados.vendas.forEach(function (v) { itensTodos = itensTodos.concat(v.itens); });
    var produtosNomes = [];
    linhas(true).forEach(function (l) { produtosNomes.push(l.nome); });
    distintos(itensTodos.map(function (i) { return i.produto; })).forEach(function (n) {
      if (!produtosNomes.some(function (x) { return N.norm(x) === N.norm(n); })) produtosNomes.push(n);
    });
    var embs = distintos(S.dados.produtos.filter(function (p) { return !f.produto || N.norm(p.nome) === N.norm(f.produto); })
      .map(function (p) { return p.embalagem; })
      .concat(itensTodos.filter(function (i) { return !f.produto || N.norm(i.produto) === N.norm(f.produto); }).map(function (i) { return i.embalagem; })))
      .sort(porVolume);

    var h = '<div class="cabecalho"><h1>Vendas</h1><button class="bt bt-primario bt-pq" data-acao="nova-venda">+ Nova venda</button></div>';
    if (S.avisoVendas) { h += '<div class="aviso info">' + S.avisoVendas + '</div>'; }
    h += '<div class="periodo"><select data-filtro="mes" aria-label="Mês">' + opcoesMeses(f.mes, 'Todos os meses') + '</select>' +
      '<select data-filtro="ano" aria-label="Ano">' + opcoesAnos(f.ano, 'Todos os anos') + '</select></div>' +
      '<details class="mais" id="mais-filtros"' + (S.maisFiltros ? ' open' : '') + '><summary>Mais filtros' + (ativos ? ' (' + ativos + ' ativo' + (ativos > 1 ? 's' : '') + ')' : '') + '</summary><div>' +
      '<label class="campo"><span>Pessoa</span><select data-filtro="cliente">' + opcoesSelect(clientesOp, f.cliente, 'Todas') + '</select></label>' +
      '<div class="grade2"><label class="campo"><span>Posto ou empresa</span><select data-filtro="empresa">' + opcoesSelect(empresas, f.empresa, 'Todos') + '</select></label>' +
      '<label class="campo"><span>Cidade</span><select data-filtro="cidade">' + opcoesSelect(cidades, f.cidade, 'Todas') + '</select></label>' +
      '<label class="campo"><span>Produto</span><select data-filtro="produto">' + opcoesSelect(produtosNomes, f.produto, 'Todos') + '</select></label>' +
      '<label class="campo"><span>Embalagem</span><select data-filtro="embalagem">' + opcoesSelect(embs, f.embalagem, 'Todas') + '</select></label></div>' +
      '<button class="bt-link" data-acao="limpar-filtros">Limpar todos os filtros</button></div></details>';
    h += '<div class="resumo-filtro"><b>' + pl(r.vendas, 'venda', 'vendas') + '</b> · <b>' + rs(r.totalCent) + '</b> · ' + pl(r.unidades, 'unidade', 'unidades') +
      ' <span class="suave">— ' + esc(nomePeriodo(f.ano, f.mes)) + '</span></div>';
    if (r.porItem) {
      h += '<div class="aviso info pequeno">Os valores e unidades mostrados consideram <b>somente os itens</b> que correspondem ao produto/embalagem filtrados. Cada venda é contada uma vez. Toque em <b>Editar</b> para ver a venda completa.</div>';
    }
    h += '<div class="bts" style="margin-bottom:14px"><button class="bt bt-claro bt-pq" data-acao="exportar-escolha">Exportar para Excel</button></div>';
    if (!r.vendas) {
      var total = S.dados.vendas.length;
      h += '<div class="vazio">' + (total ? 'Nenhuma venda encontrada com estes filtros.<br>Há ' + pl(total, 'venda registrada', 'vendas registradas') + ' no total.' +
        '<div style="margin-top:12px"><button class="bt bt-primario bt-pq" data-acao="historico-completo">Ver todo o histórico</button></div>'
        : 'Nenhuma venda registrada ainda.') + '</div>';
    } else {
      h += r.lista.map(function (x) { return cartaoVenda(x, r.porItem); }).join('');
    }
    return h;
  }

  /* ---------- Clientes ---------- */
  function telaClientes() {
    return '<div class="cabecalho"><h1>Clientes</h1><button class="bt bt-primario bt-pq" data-acao="novo-cliente">+ Novo cliente</button></div>' +
      '<input type="search" id="busca-clientes" placeholder="Buscar por pessoa, empresa ou cidade" value="' + esc(S.buscaCli) + '" aria-label="Buscar clientes">' +
      '<label class="troca"><input type="checkbox" data-acao-troca="cli-arquivados"' + (S.cliArquivados ? ' checked' : '') + '> Mostrar arquivados</label>' +
      '<div id="lista-clientes"></div>';
  }
  function filtrarClientes(busca, incluirArquivados) {
    var q = N.norm(busca);
    return S.dados.clientes.filter(function (c) {
      if (c.arquivado && !incluirArquivados) return false;
      if (!q) return true;
      return N.norm(c.pessoa + ' ' + c.empresa + ' ' + c.cidade).indexOf(q) > -1;
    }).sort(function (a, b) { return a.pessoa.localeCompare(b.pessoa, 'pt-BR'); });
  }
  function renderListaClientes() {
    var el = $('#lista-clientes');
    if (!el) return;
    var lista = filtrarClientes(S.buscaCli, S.cliArquivados);
    if (!S.dados.clientes.length) { el.innerHTML = '<div class="vazio">Nenhum cliente cadastrado ainda.</div>'; return; }
    if (!lista.length) { el.innerHTML = '<div class="vazio">Nenhum cliente encontrado.</div>'; return; }
    el.innerHTML = lista.map(function (c) {
      var n = vendasDoCliente(c.id);
      return '<button class="item-lista' + (c.arquivado ? ' arquivado' : '') + '" data-acao="editar-cliente" data-id="' + esc(c.id) + '">' +
        '<div><div class="tit">' + esc(c.pessoa) + (c.arquivado ? ' <span class="etiqueta">arquivado</span>' : '') + '</div>' +
        '<div class="sub">' + esc(c.empresa) + ' · ' + esc(c.cidade) + (n ? ' · ' + pl(n, 'venda', 'vendas') : '') + '</div></div>' +
        '<span class="seta">›</span></button>';
    }).join('');
  }

  /* ---------- Produtos ---------- */
  function telaProdutos() {
    var semFoto = S.dados.produtos.filter(function (p) { return p.ativo && !temFoto(p.id); }).length;
    var h = '<div class="cabecalho"><h1>Produtos</h1><button class="bt bt-primario bt-pq" data-acao="novo-produto">+ Novo produto</button></div>';
    if (semFoto) h += '<div class="aviso info pequeno">' + pl(semFoto, 'produto ainda está', 'produtos ainda estão') + ' sem foto. Toque no produto para escolher a foto da embalagem.</div>';
    h += '<label class="troca"><input type="checkbox" data-acao-troca="prod-inativos"' + (S.prodInativos ? ' checked' : '') + '> Mostrar produtos desativados</label>';
    var ls = linhas(S.prodInativos);
    if (!ls.length) h += '<div class="vazio">Nenhum produto cadastrado.</div>';
    ls.forEach(function (l) {
      h += '<h2>' + esc(l.nome) + '</h2><div class="grade-produtos">' + l.produtos.map(function (p) {
        return '<button class="produto' + (p.ativo ? '' : ' inativo') + '" data-acao="editar-produto" data-id="' + esc(p.id) + '">' +
          '<img src="' + esc(fotoDe(p.id)) + '" alt="' + esc(p.nome + ' ' + p.embalagem) + '" loading="lazy">' +
          '<div class="info"><div class="emb">' + esc(p.embalagem) + '</div><div class="preco">' +
          (p.precoCent ? rs(p.precoCent) + ' / unidade' : 'Sem preço sugerido') + '</div>' +
          (p.ativo ? '' : '<span class="etiqueta">desativado</span>') + '</div></button>';
      }).join('') + '</div>';
    });
    return h;
  }

  /* ---------- Dados ---------- */
  var TXT_OFFLINE = {
    preparando: 'Preparando uso sem internet…',
    pronto: 'Pronto para usar sem internet',
    semnet: 'Sem internet, pronto para vender',
    falhou: 'Preparação não concluída',
    indisponivel: 'Uso sem internet indisponível aqui'
  };
  function htmlCartaoOffline() {
    return '<div class="rotulo">' + esc(TXT_OFFLINE[S.offline]) + '</div>' +
      (S.offlineDetalhe ? '<p class="pequeno">' + esc(S.offlineDetalhe) + '</p>' : '') +
      '<button class="bt bt-primario bt-cheio" data-acao="preparar-offline">Preparar uso offline</button>' +
      '<p class="pequeno suave">A preparação precisa de internet uma única vez. Depois, o aplicativo abre, registra vendas e guarda tudo mesmo sem conexão. Ao publicar uma versão nova, o aplicativo avisa e você escolhe quando atualizar — os registros são mantidos.</p>';
  }
  function telaDados() {
    var ultima = null;
    try { ultima = localStorage.getItem(KEY_ULTIMA_COPIA); } catch (e) { /* ignora */ }
    var podeCompartilhar = !!(navigator.canShare && window.File);
    var nItens = S.dados.vendas.reduce(function (s, v) { return s + v.itens.length; }, 0);
    return '<h1>Dados</h1>' +
      '<section class="cartao secao-dados"><h2>Uso sem internet</h2><div id="cartao-offline">' + htmlCartaoOffline() + '</div></section>' +
      '<section class="cartao secao-dados"><h2>Relatório para Excel</h2>' +
      '<p class="pequeno suave">Um produto por linha, com o código da venda repetido nos itens da mesma venda. ' + pl(S.dados.vendas.length, 'venda', 'vendas') + ', ' + pl(nItens, 'item', 'itens') + '.</p>' +
      '<button class="bt bt-claro bt-cheio" data-acao="exportar-todas">Exportar todas as vendas</button>' +
      '<p class="pequeno suave">Para exportar só uma seleção, use os filtros em <b>Vendas</b>. O relatório do Excel <b>não</b> substitui a cópia de segurança.</p></section>' +
      '<section class="cartao secao-dados"><h2>Cópia de segurança</h2>' +
      '<p class="pequeno">' + (ultima ? 'Última cópia baixada neste aparelho: <b>' + N.dataBR(ultima.slice(0, 10)) + '</b>.' : 'Nenhuma cópia baixada ainda neste aparelho.') + '</p>' +
      '<div class="bts"><button class="bt bt-primario" data-acao="baixar-copia">Baixar cópia completa</button>' +
      (podeCompartilhar ? '<button class="bt bt-claro" data-acao="compartilhar-copia">Enviar cópia (WhatsApp, e-mail…)</button>' : '') + '</div>' +
      '<div class="bts" style="margin-top:10px"><button class="bt bt-claro" data-acao="restaurar">Restaurar cópia</button></div>' +
      '<p class="pequeno suave">A cópia (arquivo NFQ4-copia-AAAA-MM-DD.json) contém clientes, produtos, fotos escolhidas no aplicativo e todas as vendas com seus itens. Faça uma cópia toda semana e guarde fora do celular.</p></section>' +
      '<section class="cartao secao-dados"><h2>Onde ficam os registros</h2><ul class="passos pequeno">' +
      '<li>Os registros ficam <b>somente neste aparelho</b>, dentro deste navegador (ou do aplicativo instalado por ele).</li>' +
      '<li><b>Não existe sincronização</b> automática entre aparelhos nem cópia na nuvem.</li>' +
      '<li>Entrar na mesma conta do Google em outro aparelho <b>não</b> traz estes registros. Para levar os dados, baixe a cópia aqui e use <b>Restaurar cópia</b> no outro aparelho.</li>' +
      '<li>Limpar os dados do navegador ou desinstalar o Chrome apaga os registros. Mantenha cópias.</li>' +
      (S.persistente === true ? '<li>O navegador confirmou armazenamento protegido contra limpeza automática.</li>' : '') +
      '</ul></section>' +
      '<section class="cartao secao-dados"><h2>Instalar no celular</h2>' +
      (S.instalar ? '<button class="bt bt-amarelo bt-cheio" data-acao="instalar">Instalar o NFQ4 Norte</button>' : '') +
      '<ol class="passos pequeno"><li>Abra o endereço do aplicativo no <b>Google Chrome</b> (não no navegador interno de outros aplicativos).</li>' +
      '<li>Toque no menu <b>⋮</b> e escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</li>' +
      '<li>Use sempre o ícone instalado ou o mesmo Chrome: os registros ficam ligados a ele.</li>' +
      '<li>O primeiro acesso e a preparação offline precisam de internet.</li></ol></section>' +
      '<p class="pequeno suave centro">NFQ4 Norte · versão ' + esc(self.NFQ4_VERSAO) + '<br>Jeferson Rodrigues de Souza · Unidade Pará</p>';
  }

  /* ================= nova venda / edição ================= */
  function itemNovo() { return { uid: N.novoId('u'), linha: '', produtoId: '', embalagem: '', qtd: '', preco: '' }; }
  function abrirVenda(id) {
    var v = id ? S.dados.vendas.filter(function (x) { return x.id === id; })[0] : null;
    if (id && !v) { toast('Venda não encontrada.'); return; }
    if (v) {
      S.form = {
        modo: 'editar', id: v.id, codigo: v.codigo, base: v.alteradoEm || v.criadoEm || '',
        data: v.data, clienteId: v.clienteId || '', empresa: v.empresa, cidade: v.cidade, obs: v.obs,
        itens: v.itens.map(function (it) {
          var p = it.produtoId ? produto(it.produtoId) : null;
          return { uid: N.novoId('u'), id: it.id, linha: p ? p.nome : it.produto, produtoId: it.produtoId || '',
            embalagem: it.embalagem, qtd: String(it.qtd), preco: N.centParaCampo(it.precoCent), extras: it.extras };
        }),
        alterado: false
      };
      if (!S.form.itens.length) S.form.itens.push(itemNovo());
    } else {
      // Nova venda SEMPRE em branco — nada da venda anterior
      S.form = { modo: 'nova', data: '', clienteId: '', empresa: '', cidade: '', obs: '', itens: [itemNovo()], alterado: false };
    }
    abrirCamada({
      id: 'venda', titulo: v ? 'Editar venda nº ' + v.codigo : 'Nova venda', cheia: true, formulario: true,
      corpo: '<div id="form-venda"></div>',
      rodape: '<div class="total-venda"><span>Total da venda</span><b id="fv-total">R$ 0,00</b></div>' +
        '<div class="bts"><button class="bt bt-claro" data-acao="fv-cancelar">Cancelar</button>' +
        '<button class="bt bt-primario" id="fv-salvar" data-acao="fv-salvar">Salvar venda</button></div>',
      aoFechar: function () {
        if (!S.form || !S.form.alterado) { S.form = null; return true; }
        return confirmar('Descartar?', 'As informações desta venda ainda não foram salvas.', 'Descartar', true, 'Continuar editando')
          .then(function (ok) { if (ok) S.form = null; return ok; });
      },
      aoAbrir: function () { renderFormVenda(); }
    });
  }
  function opcoesLocal(campo, atual) {
    var lista = distintos(S.dados.clientes.map(function (c) { return c[campo]; })
      .concat(S.dados.vendas.map(function (v) { return v[campo]; })).concat([atual]));
    return '<option value="">Selecione…</option>' + lista.map(function (x) {
      return '<option value="' + esc(x) + '"' + (N.norm(x) === N.norm(atual) && atual ? ' selected' : '') + '>' + esc(x) + '</option>';
    }).join('');
  }
  function renderFormVenda() {
    var f = S.form, el = $('#form-venda');
    if (!f || !el) return;
    var c = f.clienteId ? cliente(f.clienteId) : null;
    el.innerHTML = '<div id="fv-erros"></div>' +
      '<div class="campo" style="margin-bottom:14px"><label class="rotulo" for="fv-data">Data da venda <span class="obrig">*</span></label>' +
      '<div class="linha-data"><input type="date" id="fv-data" value="' + esc(f.data) + '">' +
      '<button type="button" class="bt bt-claro bt-pq" data-acao="fv-hoje">Hoje</button></div></div>' +
      '<div class="campo" style="margin-bottom:14px"><span class="rotulo">Pessoa <span class="obrig">*</span></span>' +
      '<button type="button" class="selecao-pessoa" id="fv-pessoa" data-acao="fv-pessoa">' +
      (c ? '<span><b>' + esc(c.pessoa) + '</b><span class="suave pequeno">' + esc(c.empresa) + ' · ' + esc(c.cidade) + '</span></span><span class="suave">Trocar</span>'
        : '<span class="vazio-txt">Escolher pessoa…</span><span class="suave">›</span>') + '</button></div>' +
      '<div class="grade2"><label class="campo"><span>Posto ou empresa <i class="obrig">*</i></span><select id="fv-empresa">' + opcoesLocal('empresa', f.empresa) + '</select></label>' +
      '<label class="campo"><span>Cidade <i class="obrig">*</i></span><select id="fv-cidade">' + opcoesLocal('cidade', f.cidade) + '</select></label></div>' +
      '<h2>Produtos</h2><div id="fv-itens"></div>' +
      '<button type="button" class="bt bt-claro bt-cheio" data-acao="fv-add-item">+ Adicionar outro item</button>' +
      '<label class="campo" style="margin-top:16px"><span>Observações</span><textarea id="fv-obs" rows="2">' + esc(f.obs) + '</textarea></label>' +
      (f.modo === 'editar' ? '<button type="button" class="bt bt-perigo bt-cheio" data-acao="fv-excluir" style="margin-top:8px">Excluir esta venda</button>' : '');
    renderItensVenda();
  }
  function renderItensVenda() {
    var f = S.form, el = $('#fv-itens');
    if (!f || !el) return;
    el.innerHTML = f.itens.map(function (it, i) {
      var p = it.produtoId ? produto(it.produtoId) : null;
      var foto = p ? fotoDe(p.id) : (it.linha ? fotoLinha(it.linha) : 'img/sem-foto.svg');
      var chips = '';
      if (it.linha) {
        var ops = produtosOrdenados(true).filter(function (x) { return N.norm(x.nome) === N.norm(it.linha) && (x.ativo || x.id === it.produtoId); });
        chips = '<div class="rotulo" style="margin-top:10px">Embalagem</div><div class="chips">' + ops.map(function (x) {
          return '<button type="button" class="chip' + (x.id === it.produtoId ? ' sel' : '') + '" data-acao="fv-emb" data-uid="' + it.uid + '" data-id="' + esc(x.id) + '">' +
            '<img src="' + esc(fotoDe(x.id)) + '" alt="">' + esc(x.embalagem) + '</button>';
        }).join('') + '</div>';
      }
      return '<div class="item-venda" data-uid="' + it.uid + '">' +
        '<div class="item-venda-topo"><b>Item ' + (i + 1) + '</b><button type="button" class="bt-remover" data-acao="fv-remover" data-uid="' + it.uid + '">Remover</button></div>' +
        '<button type="button" class="escolher-produto" data-acao="fv-escolher" data-uid="' + it.uid + '"><img src="' + esc(foto) + '" alt="">' +
        '<div><div class="tit">' + (it.linha ? esc(it.linha) : 'Escolher produto') + '</div><div class="suave pequeno">' +
        (it.linha ? (p ? 'Embalagem ' + esc(p.embalagem) + ' · trocar produto' : 'Agora escolha a embalagem') : 'Toque para ver o catálogo com fotos') + '</div></div></button>' +
        chips +
        '<div class="qtd-preco"><label class="campo"><span>Quantidade (unidades)</span><input type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" data-campo="qtd" data-uid="' + it.uid + '" value="' + esc(it.qtd) + '"></label>' +
        '<label class="campo"><span>Preço por unidade (R$)</span><input type="text" inputmode="decimal" autocomplete="off" placeholder="0,00" data-campo="preco" data-uid="' + it.uid + '" value="' + esc(it.preco) + '"></label></div>' +
        '<div class="subtotal">Subtotal: <span data-subtotal="' + it.uid + '">—</span></div></div>';
    }).join('');
    atualizarTotais();
  }
  function subtotalForm(it) {
    var q = N.parseQtd(it.qtd), c = N.parseValor(it.preco);
    if (isNaN(q) || isNaN(c) || c <= 0) return null;
    return q * c;
  }
  function atualizarTotais() {
    var f = S.form;
    if (!f) return;
    var total = 0;
    f.itens.forEach(function (it) {
      var s = subtotalForm(it);
      if (s != null) total += s;
      var el = document.querySelector('[data-subtotal="' + it.uid + '"]');
      if (el) el.textContent = s == null ? '—' : rs(s);
    });
    var t = $('#fv-total');
    if (t) t.textContent = rs(total);
  }
  function itemForm(uid) { return S.form ? S.form.itens.filter(function (i) { return i.uid === uid; })[0] : null; }
  function escolherEmbalagem(it, p) {
    it.produtoId = p.id; it.embalagem = p.embalagem; it.linha = p.nome;
    if (!N.txt(it.preco) && p.precoCent) it.preco = N.centParaCampo(p.precoCent);
  }
  function abrirEscolhaLinha(uid) {
    var ls = linhas(false);
    abrirCamada({
      titulo: 'Escolher produto',
      corpo: ls.length ? '<div class="grade-linhas">' + ls.map(function (l) {
        return '<button type="button" data-acao="fv-linha" data-uid="' + uid + '" data-linha="' + esc(l.nome) + '"><img src="' + esc(fotoLinha(l.nome)) + '" alt="">' +
          '<span>' + esc(l.nome) + '</span><small>' + l.produtos.map(function (p) { return esc(p.embalagem); }).join(' · ') + '</small></button>';
      }).join('') + '</div>' : '<div class="vazio">Nenhum produto ativo. Cadastre produtos na área Produtos.</div>'
    });
  }
  function abrirEscolhaCliente() {
    abrirCamada({
      titulo: 'Escolher pessoa',
      corpo: '<input type="search" id="busca-escolha" placeholder="Buscar por pessoa, empresa ou cidade" aria-label="Buscar">' +
        '<button type="button" class="bt bt-claro bt-cheio" data-acao="fv-novo-cliente" style="margin:10px 0">+ Cadastrar nova pessoa</button>' +
        '<div id="lista-escolha"></div>',
      aoAbrir: function () { renderEscolhaCliente(''); }
    });
  }
  function renderEscolhaCliente(q) {
    var el = $('#lista-escolha');
    if (!el) return;
    var lista = filtrarClientes(q, false);
    el.innerHTML = lista.length ? lista.map(function (c) {
      return '<button type="button" class="item-lista" data-acao="fv-sel-cliente" data-id="' + esc(c.id) + '"><div><div class="tit">' + esc(c.pessoa) +
        '</div><div class="sub">' + esc(c.empresa) + ' · ' + esc(c.cidade) + '</div></div><span class="seta">›</span></button>';
    }).join('') : '<div class="vazio">' + (S.dados.clientes.length ? 'Ninguém encontrado.' : 'Nenhum cliente cadastrado ainda.') + '</div>';
  }
  function selecionarCliente(c) {
    var f = S.form;
    if (!f) return;
    f.clienteId = c.id; f.empresa = c.empresa; f.cidade = c.cidade; f.alterado = true;
    renderFormVenda();
  }
  function mostrarErrosVenda(erros) {
    var box = $('#fv-erros');
    if (!box) return;
    box.innerHTML = erros.length ? '<div class="aviso erro"><b>Confira antes de salvar:</b><ul>' + erros.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul></div>' : '';
    if (erros.length) { var corpo = box.closest('.janela-corpo'); if (corpo) corpo.scrollTop = 0; }
  }
  function salvarVenda() {
    var f = S.form;
    if (!f || S.salvando) return;
    var val = N.validarVenda(f, S.dados.produtos);
    if (val.erros.length) { mostrarErrosVenda(val.erros); return; }
    S.salvando = true;
    var bt = $('#fv-salvar');
    if (bt) { bt.disabled = true; bt.textContent = 'Salvando…'; }
    var agora = new Date().toISOString();
    var res;
    try {
      res = salvar(function (d) {
        var c = d.clientes.filter(function (x) { return x.id === f.clienteId; })[0];
        if (!c) return { erro: 'A pessoa escolhida não foi encontrada (pode ter sido excluída em outra janela). Escolha a pessoa novamente.' };
        if (f.modo === 'editar') {
          var v = d.vendas.filter(function (x) { return x.id === f.id; })[0];
          if (!v) return { erro: 'Esta venda foi excluída em outra janela do aplicativo. Nada foi gravado.' };
          if ((v.alteradoEm || v.criadoEm || '') !== f.base) return { erro: 'Esta venda foi alterada em outra janela do aplicativo. Para não sobrescrever, feche esta tela e abra a venda novamente.' };
          v.data = f.data; v.clienteId = c.id; v.pessoa = c.pessoa; v.empresa = N.txt(f.empresa); v.cidade = N.txt(f.cidade);
          v.obs = N.txt(f.obs); v.itens = val.itens; v.alteradoEm = agora;
          return { codigo: v.codigo };
        }
        var cod = Math.max(d.proxCodigo || 1, 1);
        d.vendas.forEach(function (x) { if (x.codigo >= cod) cod = x.codigo + 1; });
        d.proxCodigo = cod + 1;
        d.vendas.push({ id: N.novoId('v'), codigo: cod, data: f.data, clienteId: c.id, pessoa: c.pessoa,
          empresa: N.txt(f.empresa), cidade: N.txt(f.cidade), obs: N.txt(f.obs), itens: val.itens,
          criadoEm: agora, alteradoEm: agora, extras: {} });
        return { codigo: cod };
      });
    } catch (e) {
      res = { ok: false, erro: 'Não foi possível salvar. Nada foi alterado. Tente novamente.' };
    }
    S.salvando = false;
    if (!res.ok) {
      if (bt) { bt.disabled = false; bt.textContent = 'Salvar venda'; }
      mostrarErrosVenda([res.erro]);
      return;
    }
    var modo = f.modo;
    S.form = null;
    var o = S.camadas.filter(function (x) { return x.id === 'venda'; })[0];
    if (o) removerCamada(o);
    toast(modo === 'editar' ? 'Venda nº ' + res.res.codigo + ' atualizada.' : 'Venda nº ' + res.res.codigo + ' salva.', true);
    render();
  }
  function excluirVenda() {
    var f = S.form;
    if (!f || f.modo !== 'editar') return;
    confirmar('Excluir venda?', 'A venda nº ' + f.codigo + ' e todos os seus itens serão excluídos. Esta ação não pode ser desfeita.', 'Excluir venda', true)
      .then(function (ok) {
        if (!ok) return;
        var res = salvar(function (d) {
          var i = d.vendas.map(function (v) { return v.id; }).indexOf(f.id);
          if (i === -1) return { erro: 'Esta venda já não existe.' };
          d.vendas.splice(i, 1);
        });
        if (!res.ok) { mostrarErrosVenda([res.erro]); return; }
        S.form = null;
        var o = S.camadas.filter(function (x) { return x.id === 'venda'; })[0];
        if (o) removerCamada(o);
        toast('Venda excluída.', true);
        render();
      });
  }

  /* ================= clientes ================= */
  function abrirCliente(id, aoSalvar) {
    var c = id ? cliente(id) : null;
    var n = c ? vendasDoCliente(c.id) : 0;
    var empresas = distintos(S.dados.clientes.map(function (x) { return x.empresa; }).concat(S.dados.vendas.map(function (v) { return v.empresa; })));
    var cidades = distintos(S.dados.clientes.map(function (x) { return x.cidade; }).concat(S.dados.vendas.map(function (v) { return v.cidade; })));
    var base = c ? JSON.stringify([c.pessoa, c.empresa, c.cidade, c.telefone, c.obs]) : JSON.stringify(['', '', '', '', '']);
    var o = abrirCamada({
      id: 'cliente', titulo: c ? 'Editar cliente' : 'Novo cliente', formulario: true, cheia: true,
      corpo: '<div id="fc-erros"></div>' +
        '<label class="campo"><span>Nome da pessoa <i class="obrig">*</i></span><input id="fc-pessoa" autocomplete="off" value="' + esc(c ? c.pessoa : '') + '"></label>' +
        '<label class="campo"><span>Posto ou empresa <i class="obrig">*</i></span><input id="fc-empresa" list="dl-empresas" autocomplete="off" value="' + esc(c ? c.empresa : '') + '"></label>' +
        '<datalist id="dl-empresas">' + empresas.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>' +
        '<label class="campo"><span>Cidade <i class="obrig">*</i></span><input id="fc-cidade" list="dl-cidades" autocomplete="off" value="' + esc(c ? c.cidade : '') + '"></label>' +
        '<datalist id="dl-cidades">' + cidades.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>' +
        '<label class="campo"><span>Telefone ou WhatsApp</span><input id="fc-telefone" type="tel" inputmode="tel" autocomplete="off" value="' + esc(c ? c.telefone : '') + '"></label>' +
        '<label class="campo"><span>Observações</span><textarea id="fc-obs" rows="2">' + esc(c ? c.obs : '') + '</textarea></label>' +
        (c ? '<div class="cartao pequeno">' + (n ? 'Esta pessoa tem ' + pl(n, 'venda vinculada', 'vendas vinculadas') + '. Para preservar o histórico, ela não pode ser excluída — mas pode ser arquivada (sai da lista de seleção e as vendas continuam no histórico).'
          : 'Sem vendas vinculadas.') +
          '<div class="bts" style="margin-top:10px">' +
          (n ? '<button type="button" class="bt bt-claro bt-pq" data-acao="fc-arquivar" data-id="' + esc(c.id) + '">' + (c.arquivado ? 'Reativar cliente' : 'Arquivar cliente') + '</button>'
            : '<button type="button" class="bt bt-perigo bt-pq" data-acao="fc-excluir" data-id="' + esc(c.id) + '">Excluir cliente</button>' +
              (c.arquivado ? '<button type="button" class="bt bt-claro bt-pq" data-acao="fc-arquivar" data-id="' + esc(c.id) + '">Reativar cliente</button>' : '')) +
          '</div></div>' : ''),
      rodape: '<div class="bts"><button class="bt bt-claro" data-acao="fechar-camada">Cancelar</button><button class="bt bt-primario" data-acao="fc-salvar">Salvar</button></div>',
      aoFechar: function () {
        var atual = JSON.stringify(['pessoa', 'empresa', 'cidade', 'telefone', 'obs'].map(function (k) { return ($('#fc-' + k) || {}).value || ''; }));
        if (atual === base) return true;
        return confirmar('Descartar?', 'As alterações deste cadastro ainda não foram salvas.', 'Descartar', true, 'Continuar editando');
      },
      aoAbrir: function (el) { if (!c) { var i = $('#fc-pessoa', el); if (i) i.focus({ preventScroll: true }); } }
    });
    o.clienteId = c ? c.id : null;
    o.aoSalvar = aoSalvar;
  }
  function salvarCliente() {
    var o = topo();
    if (!o || o.id !== 'cliente' || S.salvando) return;
    var v = {};
    ['pessoa', 'empresa', 'cidade', 'telefone', 'obs'].forEach(function (k) { v[k] = N.txt($('#fc-' + k).value).replace(/\s+/g, k === 'obs' ? ' ' : ' '); });
    var erros = [];
    if (!v.pessoa) erros.push('Informe o nome da pessoa.');
    if (!v.empresa) erros.push('Informe o posto ou empresa.');
    if (!v.cidade) erros.push('Informe a cidade.');
    // reaproveita a grafia já cadastrada de empresa e cidade
    ['empresa', 'cidade'].forEach(function (k) {
      var existente = distintos(S.dados.clientes.map(function (x) { return x[k]; })).filter(function (x) { return N.norm(x) === N.norm(v[k]); })[0];
      if (existente) v[k] = existente;
    });
    var dup = S.dados.clientes.filter(function (x) {
      return x.id !== o.clienteId && N.norm(x.pessoa) === N.norm(v.pessoa) && N.norm(x.empresa) === N.norm(v.empresa) && N.norm(x.cidade) === N.norm(v.cidade);
    })[0];
    if (dup) erros.push('Já existe um cadastro com esta pessoa, empresa e cidade.');
    var box = $('#fc-erros');
    if (erros.length) { box.innerHTML = '<div class="aviso erro"><ul>' + erros.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul></div>'; return; }
    S.salvando = true;
    var agora = new Date().toISOString(), novoId = o.clienteId || N.novoId('c');
    var res = salvar(function (d) {
      var c = d.clientes.filter(function (x) { return x.id === novoId; })[0];
      if (o.clienteId && !c) return { erro: 'Este cadastro foi excluído em outra janela.' };
      if (!c) { c = { id: novoId, arquivado: false, criadoEm: agora, extras: {} }; d.clientes.push(c); }
      var nomeMudou = c.pessoa && c.pessoa !== v.pessoa;
      c.pessoa = v.pessoa; c.empresa = v.empresa; c.cidade = v.cidade; c.telefone = v.telefone; c.obs = v.obs; c.alteradoEm = agora;
      if (nomeMudou) d.vendas.forEach(function (x) { if (x.clienteId === c.id) x.pessoa = v.pessoa; });
    });
    S.salvando = false;
    if (!res.ok) { box.innerHTML = '<div class="aviso erro">' + esc(res.erro) + '</div>'; return; }
    var aoSalvar = o.aoSalvar;
    removerCamada(o);
    toast('Cliente salvo.', true);
    var salvo = cliente(novoId);
    if (aoSalvar && salvo) aoSalvar(salvo);
    if (!S.formularios) render(); else if (S.view === 'clientes') render();
  }
  function arquivarCliente(id) {
    var res = salvar(function (d) {
      var c = d.clientes.filter(function (x) { return x.id === id; })[0];
      if (!c) return { erro: 'Cadastro não encontrado.' };
      c.arquivado = !c.arquivado;
    });
    if (!res.ok) { toast(res.erro); return; }
    var c = cliente(id);
    removerCamada(topo());
    toast(c.arquivado ? 'Cliente arquivado. As vendas continuam no histórico.' : 'Cliente reativado.', true);
    render();
  }
  function excluirCliente(id) {
    confirmar('Excluir cliente?', 'O cadastro será excluído. Esta ação não pode ser desfeita.', 'Excluir', true).then(function (ok) {
      if (!ok) return;
      var res = salvar(function (d) {
        if (d.vendas.some(function (v) { return v.clienteId === id; })) return { erro: 'Este cliente tem vendas vinculadas e não pode ser excluído. Use Arquivar.' };
        d.clientes = d.clientes.filter(function (c) { return c.id !== id; });
      });
      if (!res.ok) { toast(res.erro); return; }
      var o = topo();
      if (o && o.id === 'cliente') removerCamada(o);
      toast('Cliente excluído.', true);
      render();
    });
  }

  /* ================= produtos ================= */
  function lerImagem(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type || '')) { reject(new Error('tipo')); return; }
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var max = 640, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h));
        var cv = document.createElement('canvas');
        cv.width = Math.round(w * k); cv.height = Math.round(h * k);
        var cx = cv.getContext('2d');
        cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
        cx.drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        resolve(cv.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('imagem')); };
      img.src = url;
    });
  }
  function abrirProduto(id) {
    var p = id ? produto(id) : null;
    var n = p ? vendasDoProduto(p.id) : 0;
    var nomes = distintos(S.dados.produtos.map(function (x) { return x.nome; }));
    var embs = distintos(S.dados.produtos.map(function (x) { return x.embalagem; })).sort(porVolume);
    var o = abrirCamada({
      id: 'produto', titulo: p ? 'Editar produto' : 'Novo produto', formulario: true, cheia: true,
      corpo: '<div id="fp-erros"></div>' +
        '<div class="foto-edicao" style="margin-bottom:14px"><img id="fp-foto" src="' + esc(p ? fotoDe(p.id) : 'img/sem-foto.svg') + '" alt="Foto do produto">' +
        '<div><label class="bt bt-claro bt-pq" style="margin-bottom:8px">Escolher foto<input type="file" id="fp-arquivo" accept="image/*" class="sr"></label><br>' +
        '<button type="button" class="bt-link" data-acao="fp-remover-foto" id="fp-remover"' + (p && S.fotos[p.id] ? '' : ' hidden') + '>Remover foto</button>' +
        '<div class="pequeno suave">Use a foto da embalagem real.</div></div></div>' +
        '<label class="campo"><span>Nome do produto (linha) <i class="obrig">*</i></span><input id="fp-nome" list="dl-nomes" autocomplete="off" value="' + esc(p ? p.nome : '') + '" placeholder="Ex.: Flex"></label>' +
        '<datalist id="dl-nomes">' + nomes.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>' +
        '<label class="campo"><span>Tamanho da embalagem <i class="obrig">*</i></span><input id="fp-emb" list="dl-embs" autocomplete="off" value="' + esc(p ? p.embalagem : '') + '" placeholder="Ex.: 200 ml"></label>' +
        '<datalist id="dl-embs">' + embs.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>' +
        '<label class="campo"><span>Preço sugerido por unidade (R$) — opcional</span><input id="fp-preco" inputmode="decimal" autocomplete="off" placeholder="0,00" value="' + esc(p && p.precoCent ? N.centParaCampo(p.precoCent) : '') + '"></label>' +
        (p ? '<div class="cartao pequeno">' + (n ? 'Este produto aparece em ' + pl(n, 'venda', 'vendas') + '. Para preservar o histórico, ele não pode ser excluído — pode ser desativado (deixa de aparecer nas novas vendas).' : 'Não aparece em nenhuma venda.') +
          '<div class="bts" style="margin-top:10px">' +
          '<button type="button" class="bt bt-claro bt-pq" data-acao="fp-ativar" data-id="' + esc(p.id) + '">' + (p.ativo ? 'Desativar produto' : 'Reativar produto') + '</button>' +
          (n ? '' : '<button type="button" class="bt bt-perigo bt-pq" data-acao="fp-excluir" data-id="' + esc(p.id) + '">Excluir produto</button>') +
          '</div></div>' : ''),
      rodape: '<div class="bts"><button class="bt bt-claro" data-acao="fechar-camada">Cancelar</button><button class="bt bt-primario" data-acao="fp-salvar">Salvar</button></div>',
      aoFechar: function () {
        if (!o.mudou) return true;
        return confirmar('Descartar?', 'As alterações deste produto ainda não foram salvas.', 'Descartar', true, 'Continuar editando');
      }
    });
    o.produtoId = p ? p.id : null;
    o.foto = undefined; // undefined = sem mudança; null = remover; string = nova
    o.mudou = false;
  }
  function salvarProduto() {
    var o = topo();
    if (!o || o.id !== 'produto' || S.salvando) return;
    var nome = N.txt($('#fp-nome').value).replace(/\s+/g, ' ');
    var emb = N.txt($('#fp-emb').value).replace(/\s+/g, ' ');
    var precoTxt = N.txt($('#fp-preco').value);
    var preco = precoTxt ? N.parseValor(precoTxt) : null;
    var erros = [];
    if (!nome) erros.push('Informe o nome do produto.');
    if (!emb) erros.push('Informe o tamanho da embalagem.');
    if (precoTxt && (isNaN(preco) || preco <= 0)) erros.push('O preço sugerido deve ser maior que zero (ou deixe em branco).');
    var exNome = distintos(S.dados.produtos.map(function (x) { return x.nome; })).filter(function (x) { return N.norm(x) === N.norm(nome); })[0];
    if (exNome) nome = exNome;
    if (S.dados.produtos.some(function (x) { return x.id !== o.produtoId && N.norm(x.nome) === N.norm(nome) && N.normEmb(x.embalagem) === N.normEmb(emb); })) {
      erros.push('Já existe o produto ' + nome + ' ' + emb + '.');
    }
    var box = $('#fp-erros');
    if (erros.length) { box.innerHTML = '<div class="aviso erro"><ul>' + erros.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul></div>'; return; }
    S.salvando = true;
    var id = o.produtoId;
    if (!id) {
      id = 'p-' + N.slug(nome + ' ' + emb);
      if (S.dados.produtos.some(function (x) { return x.id === id; }) || S.dados.produtosExcluidos.indexOf(id) > -1) id = N.novoId('p');
    }
    // foto primeiro (se falhar, nada é gravado)
    if (o.foto !== undefined) {
      var novas = N.clonar(S.fotos);
      if (o.foto) novas[id] = o.foto; else delete novas[id];
      var erroFoto = salvarFotos(novas);
      if (erroFoto) { S.salvando = false; box.innerHTML = '<div class="aviso erro">' + esc(erroFoto) + '</div>'; return; }
    }
    var res = salvar(function (d) {
      var p = d.produtos.filter(function (x) { return x.id === id; })[0];
      if (o.produtoId && !p) return { erro: 'Este produto foi excluído em outra janela.' };
      if (!p) {
        var maxOrdem = d.produtos.reduce(function (m, x) { return Math.max(m, x.ordem || 0); }, 0);
        var mesmaLinha = d.produtos.filter(function (x) { return N.norm(x.nome) === N.norm(nome); });
        p = { id: id, ativo: true, inicial: false, extras: {},
          ordem: mesmaLinha.length ? Math.max.apply(null, mesmaLinha.map(function (x) { return x.ordem; })) + 0.5 : maxOrdem + 1 };
        d.produtos.push(p);
      }
      p.nome = nome; p.embalagem = emb; p.precoCent = preco;
    });
    S.salvando = false;
    if (!res.ok) { box.innerHTML = '<div class="aviso erro">' + esc(res.erro) + '</div>'; return; }
    removerCamada(o);
    toast('Produto salvo.', true);
    render();
  }
  function ativarProduto(id) {
    var res = salvar(function (d) {
      var p = d.produtos.filter(function (x) { return x.id === id; })[0];
      if (!p) return { erro: 'Produto não encontrado.' };
      p.ativo = !p.ativo;
    });
    if (!res.ok) { toast(res.erro); return; }
    var p = produto(id);
    removerCamada(topo());
    toast(p.ativo ? 'Produto reativado.' : 'Produto desativado. O histórico foi mantido.', true);
    render();
  }
  function excluirProduto(id) {
    confirmar('Excluir produto?', 'O produto será excluído do catálogo e não será recriado automaticamente.', 'Excluir', true).then(function (ok) {
      if (!ok) return;
      var res = salvar(function (d) {
        if (d.vendas.some(function (v) { return v.itens.some(function (i) { return i.produtoId === id; }); })) return { erro: 'Este produto aparece em vendas e não pode ser excluído. Use Desativar.' };
        d.produtos = d.produtos.filter(function (p) { return p.id !== id; });
        if (d.produtosExcluidos.indexOf(id) === -1) d.produtosExcluidos.push(id);
      });
      if (!res.ok) { toast(res.erro); return; }
      if (S.fotos[id]) { var nf = N.clonar(S.fotos); delete nf[id]; salvarFotos(nf); }
      var o = topo();
      if (o && o.id === 'produto') removerCamada(o);
      toast('Produto excluído.', true);
      render();
    });
  }

  /* ================= exportações ================= */
  function baixar(nome, conteudo, tipo) {
    var blob = new Blob([conteudo], { type: tipo });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = nome; a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 5000);
  }
  function exportarCSV(resultado, nome) {
    if (!resultado.lista.length) { toast('Não há vendas para exportar.'); return; }
    try {
      baixar(nome, N.gerarCSV(resultado), 'text/csv;charset=utf-8');
      toast('Relatório gerado: ' + pl(resultado.lista.length, 'venda', 'vendas') + '.', true);
    } catch (e) { toast('Não foi possível gerar o arquivo neste navegador.'); }
  }
  function exportarTodas() {
    exportarCSV(N.filtrarVendas(S.dados, {}), 'NFQ4-vendas-todas-' + N.hojeISO() + '.csv');
  }
  function exportarSelecao() {
    var r = N.filtrarVendas(S.dados, S.filtros);
    exportarCSV(r, 'NFQ4-vendas-selecao-' + N.hojeISO() + '.csv');
  }
  function abrirEscolhaExportacao() {
    var r = N.filtrarVendas(S.dados, S.filtros);
    abrirCamada({
      titulo: 'Exportar para Excel',
      corpo: '<p class="pequeno">O arquivo abre no Excel com um produto por linha. Itens da mesma venda repetem o mesmo código.</p>' +
        '<button class="bt bt-primario bt-cheio" data-acao="exportar-selecao" style="margin-bottom:10px">Somente a seleção atual (' + pl(r.vendas, 'venda', 'vendas') + ')</button>' +
        (r.porItem ? '<p class="pequeno suave">Com filtro de produto/embalagem, a seleção leva só os itens filtrados.</p>' : '') +
        '<button class="bt bt-claro bt-cheio" data-acao="exportar-todas">Todas as vendas (' + S.dados.vendas.length + ')</button>'
    });
  }
  function textoCopia() { return N.gerarCopia(S.dados, S.fotos); }
  function registrarCopia() { try { localStorage.setItem(KEY_ULTIMA_COPIA, new Date().toISOString().slice(0, 10)); } catch (e) { /* ignora */ } }
  function baixarCopia() {
    try {
      baixar(N.nomeCopia(), textoCopia(), 'application/json');
      registrarCopia();
      toast('Cópia completa gerada: ' + N.nomeCopia(), true);
      if (S.view === 'dados') setTimeout(render, 400);
    } catch (e) { toast('Não foi possível gerar a cópia neste navegador.'); }
  }
  function compartilharCopia() {
    try {
      var arq = new File([textoCopia()], N.nomeCopia(), { type: 'application/json' });
      if (!navigator.canShare || !navigator.canShare({ files: [arq] })) { toast('Este navegador não permite enviar arquivos. Use “Baixar cópia completa”.'); return; }
      navigator.share({ files: [arq], title: 'Cópia NFQ4 Norte' }).then(function () { registrarCopia(); toast('Cópia enviada.', true); })
        .catch(function (e) { if (e && e.name !== 'AbortError') toast('Não foi possível enviar. Use “Baixar cópia completa”.'); });
    } catch (e) { toast('Não foi possível enviar. Use “Baixar cópia completa”.'); }
  }

  /* ================= restauração ================= */
  function abrirRestauracao() {
    S.restaurar = null;
    abrirCamada({
      id: 'restaurar', titulo: 'Restaurar cópia', cheia: true,
      corpo: '<p>Escolha o arquivo da cópia completa: <b>NFQ4-copia-AAAA-MM-DD.json</b>.</p>' +
        '<label class="rotulo" for="rest-arquivo">Arquivo da cópia</label>' +
        '<input type="file" id="rest-arquivo" class="arquivo-visivel">' +
        '<div id="rest-status" class="info-arquivo suave">Nenhum arquivo selecionado.</div>' +
        '<div id="rest-resumo"></div>' +
        '<div class="aviso"><b>Atenção:</b> restaurar <b>substitui todos os registros atuais</b> deste aparelho pelos da cópia. Se tiver dúvida, cancele e baixe antes uma cópia dos dados atuais.</div>' +
        '<details class="mais"><summary>Alternativa: colar o conteúdo do arquivo</summary><div>' +
        '<p class="pequeno suave">Use se o seletor de arquivos não funcionar: abra o arquivo .json, copie todo o texto e cole abaixo.</p>' +
        '<textarea id="rest-texto" rows="6" placeholder="Cole aqui todo o conteúdo do arquivo .json"></textarea>' +
        '<button type="button" class="bt bt-claro bt-cheio" data-acao="rest-verificar-texto" style="margin-top:8px">Verificar conteúdo colado</button></div></details>',
      rodape: '<div class="bts"><button class="bt bt-claro" data-acao="fechar-camada">Cancelar</button>' +
        '<button class="bt bt-primario" id="rest-ok" data-acao="rest-executar" disabled>Restaurar dados</button></div>',
      aoFechar: function () { S.restaurar = null; return true; }
    });
  }
  function analisarCopia(texto, origem) {
    var r = N.lerCopia(texto);
    var status = $('#rest-status'), resumo = $('#rest-resumo'), bt = $('#rest-ok');
    if (!status) return;
    if (!r.ok) {
      S.restaurar = null;
      status.innerHTML = esc(origem);
      resumo.innerHTML = '<div class="aviso erro">' + esc(r.erro) + '</div>';
      bt.disabled = true;
      return;
    }
    S.restaurar = r;
    status.innerHTML = esc(origem) + ' — <b style="color:var(--ok)">cópia válida</b>';
    var conv = r.relatorio.vendasConvertidas;
    resumo.innerHTML = '<div class="contagem"><div><b>' + r.contagem.clientes + '</b>clientes</div><div><b>' + r.contagem.vendas + '</b>vendas</div><div><b>' + r.contagem.produtos + '</b>produtos</div></div>' +
      (conv ? '<p class="pequeno">' + pl(conv, 'venda antiga (um produto por venda) será convertida', 'vendas antigas (um produto por venda) serão convertidas') + ' para o formato com itens, sem perder dados.</p>' : '');
    bt.disabled = false;
  }
  function lerArquivoCopia(input) {
    var arq = input.files && input.files[0];
    var status = $('#rest-status'), resumo = $('#rest-resumo'), bt = $('#rest-ok');
    S.restaurar = null; bt.disabled = true; resumo.innerHTML = '';
    if (!arq) { status.textContent = 'Nenhum arquivo selecionado.'; return; }
    var desc = 'Arquivo: ' + arq.name + ' (' + (arq.size < 1024 ? arq.size + ' bytes' : Math.round(arq.size / 1024) + ' KB') + ')';
    if (/\.(csv|xlsx?|xls)$/i.test(arq.name)) {
      status.textContent = desc;
      resumo.innerHTML = '<div class="aviso erro">Este é um relatório do Excel. Ele não serve para restaurar. Escolha a cópia completa, cujo nome termina em .json (ex.: NFQ4-copia-2026-12-01.json).</div>';
      return;
    }
    if (arq.size > 40 * 1024 * 1024) { status.textContent = desc; resumo.innerHTML = '<div class="aviso erro">Arquivo grande demais para ser uma cópia do NFQ4.</div>'; return; }
    status.innerHTML = esc(desc) + ' — lendo arquivo…';
    var leitor = new FileReader();
    leitor.onload = function () { analisarCopia(String(leitor.result || ''), desc); };
    leitor.onerror = function () { status.textContent = desc; resumo.innerHTML = '<div class="aviso erro">Não foi possível ler o arquivo. Tente novamente ou use a alternativa de colar o conteúdo.</div>'; };
    leitor.readAsText(arq, 'utf-8');
  }
  function executarRestauracao() {
    var r = S.restaurar;
    if (!r || S.salvando) return;
    S.salvando = true;
    var bt = $('#rest-ok');
    if (bt) { bt.disabled = true; bt.textContent = 'Restaurando…'; }
    var copiaAuto = false;
    try { var atual = localStorage.getItem(KEY); if (atual) { localStorage.setItem(KEY + '-antes-da-restauracao', atual); copiaAuto = true; } } catch (e) { /* sem espaço para a cópia automática */ }
    function aplicar() {
      return salvar(function (d) {
        var revAtual = d.rev || 0;
        var novo = N.clonar(r.dados);
        Object.keys(d).forEach(function (k) { delete d[k]; });
        Object.keys(novo).forEach(function (k) { d[k] = novo[k]; });
        d.rev = Math.max(revAtual, novo.rev || 0);
      });
    }
    var res = aplicar();
    if (!res.ok && copiaAuto) { // libera espaço da cópia automática e tenta de novo
      try { localStorage.removeItem(KEY + '-antes-da-restauracao'); } catch (e) { /* ignora */ }
      res = aplicar();
    }
    S.salvando = false;
    if (!res.ok) {
      if (bt) { bt.disabled = false; bt.textContent = 'Restaurar dados'; }
      $('#rest-resumo').insertAdjacentHTML('afterbegin', '<div class="aviso erro">' + esc(res.erro) + ' Os registros atuais foram mantidos.</div>');
      return;
    }
    var avisoFoto = '';
    if (Object.keys(r.fotos).length) { var ef = salvarFotos(r.fotos); if (ef) avisoFoto = ' As fotos da cópia não couberam no armazenamento.'; }
    S.restaurar = null;
    var o = S.camadas.filter(function (x) { return x.id === 'restaurar'; })[0];
    if (o) removerCamada(o);
    ['ano', 'mes', 'cliente', 'empresa', 'cidade', 'produto', 'embalagem'].forEach(function (k) { S.filtros[k] = ''; });
    S.avisoVendas = '<b>Cópia restaurada com sucesso:</b> ' + pl(r.contagem.clientes, 'cliente', 'clientes') + ' e ' + pl(r.contagem.vendas, 'venda', 'vendas') + '. Abaixo, todo o histórico, sem filtro de período.' + esc(avisoFoto);
    S.view = 'vendas';
    render();
    window.scrollTo(0, 0);
    toast('Cópia restaurada com sucesso.', true);
  }

  /* ================= uso sem internet (service worker) ================= */
  function emNavegadorInterno() {
    return /; wv\)|FBAN|FBAV|Instagram|Line\/|GSA\/|ChatGPT|OpenAI/i.test(navigator.userAgent || '');
  }
  function traduzErroSW(e) {
    var m = String((e && e.message) || e || '');
    var fim = ' O aplicativo continua funcionando com internet e os registros são salvos normalmente neste aparelho.';
    if (/\b40[13]\b/.test(m)) return 'O endereço onde o aplicativo está hospedado exige login e recusou o arquivo de preparação offline (sw.js). Por isso ele não fica disponível sem internet aqui. Abra o link no Google Chrome ou publique o aplicativo numa hospedagem que entregue esse arquivo sem login.' + fim;
    if (/\b404\b/.test(m)) return 'O arquivo de preparação offline (sw.js) não foi encontrado na hospedagem. Confira se todos os arquivos foram publicados.' + fim;
    if (/secure|insecure|https|SSL|certificate/i.test(m)) return 'Para funcionar sem internet, o aplicativo precisa ser aberto por um endereço que começa com https://.' + fim;
    return 'Este navegador não permitiu preparar o uso sem internet.' + (emNavegadorInterno() ? ' Você parece estar no navegador interno de outro aplicativo — abra o endereço no Google Chrome.' : ' Abra o endereço no Google Chrome.') + fim;
  }
  function definirOffline(estado, detalhe) {
    S.offline = estado; S.offlineDetalhe = detalhe || '';
    var chip = $('#offline');
    chip.className = 'chip-offline ' + estado;
    $('span', chip).textContent = TXT_OFFLINE[estado];
    chip.title = TXT_OFFLINE[estado] + (detalhe ? ' — ' + detalhe : '');
    var card = $('#cartao-offline');
    if (card) card.innerHTML = htmlCartaoOffline();
  }
  function arquivosFaltando() {
    var nome = 'nfq4-app-' + self.NFQ4_VERSAO;
    return caches.has(nome).then(function (existe) {
      if (!existe) return self.NFQ4_ARQUIVOS.slice();
      return caches.open(nome).then(function (c) {
        return Promise.all(self.NFQ4_ARQUIVOS.map(function (u) {
          return c.match(new URL(u, location.href).href).then(function (r) { return r ? null : u; });
        })).then(function (l) { return l.filter(Boolean); });
      });
    });
  }
  var inicioPreparo = Date.now();
  function verificarOffline() {
    if (!S.reg || !window.caches) return Promise.resolve();
    return arquivosFaltando().then(function (falt) {
      var ativo = !!S.reg.active;
      if (ativo && !falt.length) {
        definirOffline(navigator.onLine ? 'pronto' : 'semnet', navigator.onLine ? 'Todos os ' + self.NFQ4_ARQUIVOS.length + ' arquivos do aplicativo estão guardados neste aparelho.' : 'Os registros feitos agora ficam guardados neste aparelho.');
      } else if (!navigator.onLine) {
        definirOffline('falhou', 'Sem internet e a preparação ainda não terminou. Quando houver conexão, abra o aplicativo e toque em “Preparar uso offline”.');
      } else if ((S.reg.installing || S.reg.waiting || !ativo) && Date.now() - inicioPreparo < 30000) {
        definirOffline('preparando', 'Baixando os arquivos do aplicativo para uso sem internet. Mantenha a conexão.');
      } else {
        definirOffline('falhou', 'Alguns arquivos não foram guardados (' + falt.length + '). Com internet, toque em “Preparar uso offline”.');
      }
    }).catch(function () {
      definirOffline('falhou', 'O navegador não permitiu verificar os arquivos guardados. Abra o endereço no Google Chrome.');
    });
  }
  function iniciarSW() {
    if (!('serviceWorker' in navigator) || !window.caches) {
      definirOffline('indisponivel', 'Este navegador não oferece o recurso de funcionar sem internet.' + (emNavegadorInterno() ? ' Você parece estar no navegador interno de outro aplicativo.' : '') + ' Abra o endereço no Google Chrome. Os registros continuam sendo salvos neste aparelho.');
      return;
    }
    if (!window.isSecureContext) {
      definirOffline('indisponivel', 'Para funcionar sem internet, o aplicativo precisa ser aberto por um endereço que começa com https://.');
      return;
    }
    inicioPreparo = Date.now();
    definirOffline('preparando', 'Baixando os arquivos do aplicativo para uso sem internet.');
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
      S.reg = reg;
      monitorarAtualizacoes(reg);
      verificarOffline();
      [1500, 4000, 9000, 18000, 31000].forEach(function (t) { setTimeout(verificarOffline, t); });
    }).catch(function (e) {
      definirOffline('falhou', traduzErroSW(e));
    });
    navigator.serviceWorker.addEventListener('message', function (ev) {
      var d = ev.data || {};
      if (d.tipo === 'preparado') {
        if (d.falhas && d.falhas.length) definirOffline('falhou', 'Não foi possível baixar ' + pl(d.falhas.length, 'arquivo', 'arquivos') + '. Verifique a internet e toque de novo em “Preparar uso offline”.');
        else verificarOffline();
      }
    });
  }
  function prepararOffline() {
    if (!navigator.onLine) { toast('Conecte-se à internet para preparar o uso offline.'); return; }
    if (!S.reg) { iniciarSW(); return; }
    inicioPreparo = Date.now();
    definirOffline('preparando', 'Baixando os arquivos do aplicativo para uso sem internet. Mantenha a conexão.');
    if (S.reg.active) S.reg.active.postMessage({ tipo: 'preparar' });
    else S.reg.update().catch(function (e) { definirOffline('falhou', traduzErroSW(e)); });
    setTimeout(verificarOffline, 8000);
  }
  function monitorarAtualizacoes(reg) {
    function marcar(w) { S.atualizacao = w; mostrarAtualizacao(); }
    if (reg.waiting && navigator.serviceWorker.controller) marcar(reg.waiting);
    reg.addEventListener('updatefound', function () {
      var w = reg.installing;
      if (!w) return;
      w.addEventListener('statechange', function () {
        if (w.state === 'installed' && navigator.serviceWorker.controller) marcar(w);
        verificarOffline();
      });
    });
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (S.recarregarAoTrocar) { location.reload(); return; }
      verificarOffline();
    });
    if (navigator.onLine) reg.update().catch(function () { /* sem conexão */ });
    setInterval(function () { if (navigator.onLine && !S.formularios) reg.update().catch(function () {}); }, 30 * 60 * 1000);
  }
  function mostrarAtualizacao() {
    if (!S.atualizacao || S.formularios > 0) { setAviso('aviso-atualizacao', ''); return; }
    setAviso('aviso-atualizacao', '<div class="aviso info"><b>Nova versão do aplicativo disponível.</b> Seus registros serão mantidos.' +
      '<div class="bts" style="margin-top:8px"><button class="bt bt-primario bt-pq" data-acao="aplicar-atualizacao">Atualizar agora</button>' +
      '<button class="bt bt-claro bt-pq" data-acao="adiar-atualizacao">Depois</button></div></div>');
  }

  /* ================= eventos ================= */
  document.addEventListener('click', function (e) {
    var irBt = e.target.closest('[data-ir]');
    if (irBt) { ir(irBt.getAttribute('data-ir')); return; }
    var b = e.target.closest('[data-acao]');
    if (!b) return;
    var a = b.getAttribute('data-acao'), id = b.getAttribute('data-id'), uid = b.getAttribute('data-uid');
    var it;
    switch (a) {
      case 'fechar-camada': pedirFechar(); break;
      case 'conf-sim': if (topo() && topo().resolver) topo().resolver(true); break;
      case 'conf-nao': if (topo() && topo().resolver) topo().resolver(false); break;
      case 'nova-venda': abrirVenda(null); break;
      case 'editar-venda': abrirVenda(id); break;
      case 'historico-completo':
        ['ano', 'mes', 'cliente', 'empresa', 'cidade', 'produto', 'embalagem'].forEach(function (k) { S.filtros[k] = ''; });
        S.avisoVendas = ''; ir('vendas'); break;
      case 'limpar-filtros':
        ['ano', 'mes', 'cliente', 'empresa', 'cidade', 'produto', 'embalagem'].forEach(function (k) { S.filtros[k] = ''; });
        render(); break;
      case 'exportar-escolha': abrirEscolhaExportacao(); break;
      case 'exportar-selecao': exportarSelecao(); pedirFechar(); break;
      case 'exportar-todas': exportarTodas(); if (topo()) pedirFechar(); break;
      // venda
      case 'fv-cancelar': pedirFechar(); break;
      case 'fv-salvar': salvarVenda(); break;
      case 'fv-excluir': excluirVenda(); break;
      case 'fv-hoje':
        if (S.form) { S.form.data = N.hojeISO(); S.form.alterado = true; $('#fv-data').value = S.form.data; } break;
      case 'fv-pessoa': abrirEscolhaCliente(); break;
      case 'fv-sel-cliente': { var c = cliente(id); removerCamada(topo()); if (c) selecionarCliente(c); break; }
      case 'fv-novo-cliente': removerCamada(topo()); abrirCliente(null, function (c) { selecionarCliente(c); }); break;
      case 'fv-add-item':
        if (S.form) {
          S.form.itens.push(itemNovo()); S.form.alterado = true; renderItensVenda();
          var corpo = b.closest('.janela-corpo'), novos = $$('.item-venda');
          if (corpo && novos.length) novos[novos.length - 1].scrollIntoView({ behavior: 'smooth', block: 'center' });
        } break;
      case 'fv-remover':
        if (S.form) {
          S.form.itens = S.form.itens.filter(function (x) { return x.uid !== uid; });
          if (!S.form.itens.length) S.form.itens.push(itemNovo());
          S.form.alterado = true; renderItensVenda();
        } break;
      case 'fv-escolher': abrirEscolhaLinha(uid); break;
      case 'fv-linha':
        it = itemForm(uid);
        if (it) {
          var nome = b.getAttribute('data-linha');
          if (N.norm(it.linha) !== N.norm(nome)) { it.linha = nome; it.produtoId = ''; it.embalagem = ''; }
          var ops = produtosOrdenados(false).filter(function (x) { return N.norm(x.nome) === N.norm(nome); });
          if (ops.length === 1) escolherEmbalagem(it, ops[0]);
          S.form.alterado = true;
        }
        removerCamada(topo()); renderItensVenda(); break;
      case 'fv-emb':
        it = itemForm(uid);
        var p = produto(id);
        if (it && p) { escolherEmbalagem(it, p); S.form.alterado = true; renderItensVenda(); } break;
      // clientes
      case 'novo-cliente': abrirCliente(null); break;
      case 'editar-cliente': abrirCliente(id); break;
      case 'fc-salvar': salvarCliente(); break;
      case 'fc-arquivar': arquivarCliente(id); break;
      case 'fc-excluir': excluirCliente(id); break;
      // produtos
      case 'novo-produto': abrirProduto(null); break;
      case 'editar-produto': abrirProduto(id); break;
      case 'fp-salvar': salvarProduto(); break;
      case 'fp-ativar': ativarProduto(id); break;
      case 'fp-excluir': excluirProduto(id); break;
      case 'fp-remover-foto': {
        var o = topo();
        if (o && o.id === 'produto') { o.foto = null; o.mudou = true; $('#fp-foto').src = (self.NFQ4_FOTOS || {})[o.produtoId] || 'img/sem-foto.svg'; b.hidden = true; }
        break;
      }
      // dados
      case 'preparar-offline': prepararOffline(); break;
      case 'baixar-copia': baixarCopia(); break;
      case 'compartilhar-copia': compartilharCopia(); break;
      case 'restaurar': abrirRestauracao(); break;
      case 'rest-executar': executarRestauracao(); break;
      case 'rest-verificar-texto': {
        var t = $('#rest-texto').value;
        if (!t.trim()) { toast('Cole o conteúdo do arquivo primeiro.'); break; }
        analisarCopia(t, 'Conteúdo colado (' + t.length + ' caracteres)');
        break;
      }
      case 'instalar':
        if (S.instalar) { S.instalar.prompt(); S.instalar.userChoice.then(function () { S.instalar = null; render(); }); } break;
      case 'aplicar-atualizacao':
        if (S.formularios) { toast('Salve ou cancele o formulário aberto antes de atualizar.'); break; }
        if (S.atualizacao) { S.recarregarAoTrocar = true; S.atualizacao.postMessage({ tipo: 'pular-espera' }); }
        break;
      case 'adiar-atualizacao': setAviso('aviso-atualizacao', ''); toast('A atualização ficará para depois.'); break;
    }
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'busca-clientes') { S.buscaCli = t.value; renderListaClientes(); return; }
    if (t.id === 'busca-escolha') { renderEscolhaCliente(t.value); return; }
    if (t.closest && t.closest('.janela') && topo() && topo().id === 'produto' && t.id && t.id.indexOf('fp-') === 0) topo().mudou = true;
    if (!S.form) return;
    var campo = t.getAttribute('data-campo');
    if (campo) {
      var it = itemForm(t.getAttribute('data-uid'));
      if (it) { it[campo] = t.value; S.form.alterado = true; atualizarTotais(); }
      return;
    }
    if (t.id === 'fv-obs') { S.form.obs = t.value; S.form.alterado = true; }
    if (t.id === 'fv-data') { S.form.data = t.value; S.form.alterado = true; }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    var k = t.getAttribute('data-filtro');
    if (k) { S.filtros[k] = t.value; S.avisoVendas = ''; render(); return; }
    k = t.getAttribute('data-inicio');
    if (k) { S.inicio[k] = t.value; render(); return; }
    k = t.getAttribute('data-acao-troca');
    if (k === 'cli-arquivados') { S.cliArquivados = t.checked; renderListaClientes(); return; }
    if (k === 'prod-inativos') { S.prodInativos = t.checked; render(); return; }
    if (t.id === 'rest-arquivo') { lerArquivoCopia(t); return; }
    if (t.id === 'fp-arquivo') {
      var o = topo(), arq = t.files && t.files[0];
      if (!o || o.id !== 'produto' || !arq) return;
      lerImagem(arq).then(function (url) {
        o.foto = url; o.mudou = true;
        $('#fp-foto').src = url;
        var rb = $('#fp-remover'); if (rb) rb.hidden = false;
      }).catch(function () { toast('Não foi possível abrir esta imagem. Escolha uma foto JPG ou PNG.'); });
      return;
    }
    if (!S.form) return;
    if (t.id === 'fv-data') { S.form.data = t.value; S.form.alterado = true; }
    if (t.id === 'fv-empresa') { S.form.empresa = t.value; S.form.alterado = true; }
    if (t.id === 'fv-cidade') { S.form.cidade = t.value; S.form.alterado = true; }
  });

  document.addEventListener('toggle', function (e) {
    if (e.target.id === 'mais-filtros') S.maisFiltros = e.target.open;
  }, true);
  document.addEventListener('click', function (e) {
    var s = e.target.closest('#mais-filtros > summary');
    if (s) S.maisFiltros = !s.parentNode.open;
  }, true);

  window.addEventListener('storage', function (e) {
    if (e.key === KEYF) { carregarFotos(); return; }
    if (e.key !== KEY) return;
    if (S.formularios > 0) { S.mudouFora = true; return; }
    recarregarDoArmazenamento();
    render();
    toast('Registros atualizados por outra janela do aplicativo.');
  });
  window.addEventListener('online', function () { verificarOffline(); });
  window.addEventListener('offline', function () { verificarOffline(); });
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); S.instalar = e;
    if (S.view === 'dados' && !S.formularios) render();
  });
  window.addEventListener('appinstalled', function () { S.instalar = null; toast('NFQ4 Norte instalado.', true); });
  window.addEventListener('beforeunload', function (e) {
    if (S.form && S.form.alterado) { e.preventDefault(); e.returnValue = ''; }
  });

  /* ================= início ================= */
  if (!iniciarDados()) { iniciarSW(); return; }
  render();
  iniciarSW();
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().then(function (p) { S.persistente = p; }).catch(function () {});
  }
  window.__nfq4 = { estado: S }; // usado pelos testes automáticos
})();
