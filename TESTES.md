# Testes realizados — NFQ4 Norte 1.0.0

Todos os testes usaram dados fictícios ("João Teste", "Maria Teste" etc.) num perfil de navegador separado. O aplicativo entregue começa sem nenhum cliente ou venda.

## 1. Regras de negócio — 22 de 22 aprovados (`node testes/core.test.js`)

Os testes cobrem:
- valores em centavos e formatos de preço em real;
- quantidades e datas;
- catálogo inicial;
- exemplo de venda com dois itens (R$ 233,20);
- validações;
- filtros por produto e embalagem no mesmo item;
- CSV (BOM, separador, proteção contra fórmulas);
- cópia atual e cópia antiga com campos de recebimento preservados;
- arquivos inválidos;
- produtos excluídos que não voltam.

## 2. Fluxo completo no Chrome — 91 de 91 verificações aprovadas (`python3 testes/e2e.py`)

O teste usou o Chrome com tela de celular emulada (Android, 412×915) e servidor local:

- ✅ Abre e mostra o Início
- ✅ Indicador chega a "Pronto para usar sem internet"
- ✅ Todos os arquivos guardados no aparelho
- ✅ Catálogo inicial com 17 embalagens
- ✅ Nenhum cliente ou venda fictícia no app
- ✅ Cadastra cliente 1
- ✅ Cadastra cliente 2 (outra empresa)
- ✅ Cadastra cliente 3 reaproveitando empresa com grafia diferente
- ✅ Empresa/cidade reaproveitadas com a grafia já cadastrada
- ✅ Busca por cidade
- ✅ Cliente sem campos obrigatórios é recusado
- ✅ Nova venda abre totalmente em branco
- ✅ Salvar vazio mostra orientações (sem gravar)
- ✅ Ao escolher a pessoa, empresa e cidade são preenchidas
- ✅ Subtotal item 1 = R$ 153,00
- ✅ Total = R$ 233,20
- ✅ Confirmação só depois de gravar
- ✅ Gerou UMA venda com DOIS itens
- ✅ Valores gravados em centavos
- ✅ Próxima venda começa em branco (nada da anterior)
- ✅ 3 itens: total R$ 429,00
- ✅ Alterar quantidade e preço recalcula
- ✅ Remover item recalcula
- ✅ Segunda venda gravada com 2 itens
- ✅ Linha com uma embalagem já vem selecionada
- ✅ Três toques geram uma única venda
- ✅ Edição carrega data, pessoa e todos os itens
- ✅ Edição gravada (7 × 25,50 + 2 × 40,10 = 258,70)
- ✅ Depois de editar, nova venda continua em branco
- ✅ Cancelar sem alterações fecha direto
- ✅ Cancelar com alterações pede confirmação
- ✅ Descartar não grava nada
- ✅ Dezembro: 3 vendas (venda com vários itens conta uma vez)
- ✅ "Mais filtros" começa recolhido
- ✅ Diesel + 200 ml: só a venda que tem esse item (não a que tem Flex 200 ml + Diesel 1 L)
- ✅ Aviso de que os totais consideram os itens filtrados
- ✅ Diesel + 1 L: encontra a venda nº 1
- ✅ Filtro por pessoa
- ✅ Limpar filtros mostra todo o histórico (4 vendas, inclusive novembro)
- ✅ Mais recentes primeiro
- ✅ Início mostra no máximo 5 vendas e os 3 indicadores
- ✅ Mês sem vendas avisa que há registros em outros períodos
- ✅ "Ver todo o histórico" abre Vendas sem filtro de período
- ✅ Expandir produtos da venda
- ✅ CSV com BOM UTF-8
- ✅ CSV: cabeçalho + 1 linha por item (2+2+1+1 = 6)
- ✅ CSV: mesmo código nos itens da mesma venda
- ✅ CSV: separador ; e vírgula decimal, acentos corretos
- ✅ CSV filtrado: só itens Flex (2 itens)
- ✅ Nome NFQ4-copia-AAAA-MM-DD.json
- ✅ Cópia contém clientes, produtos, vendas, itens e versão
- ✅ Janela de restauração abre com campo de arquivo visível
- ✅ Arquivo inválido é recusado e botão continua desabilitado
- ✅ Escolher o CSV explica que precisa da cópia JSON
- ✅ Cancelar restauração não altera nada
- ✅ Cópia antiga (com BOM): mostra 1 cliente e 2 vendas, habilita botão
- ✅ Informa conversão das vendas antigas
- ✅ Restauração substitui os registros
- ✅ Venda antiga convertida sem perder cliente, id, data, produto, embalagem, qtd, preço, obs
- ✅ Campos antigos de recebimento preservados (sem aparecer na tela)
- ✅ Após restaurar: abre Vendas, sem filtro de período, com confirmação
- ✅ Restauração anterior guardada à parte
- ✅ Restaura a cópia atual: volta a 3 clientes e 4 vendas
- ✅ Vendas restauradas idênticas às exportadas
- ✅ Alternativa de colar o conteúdo valida a cópia
- ✅ Falha: mostra orientação, não confirma sucesso
- ✅ Falha: formulário continua preenchido
- ✅ Falha: registros anteriores intactos
- ✅ Depois de liberar, o mesmo formulário salva
- ✅ Aba antiga não sobrescreve venda salva na outra aba (7 vendas)
- ✅ Mesma venda editada nas duas abas: conflito detectado e explicado
- ✅ A edição da outra aba foi preservada
- ✅ Catálogo mostra a foto real das 17 embalagens
- ✅ Foto e preço sugerido salvos
- ✅ Produto com vendas não pode ser excluído (só desativado)
- ✅ Produto excluído não é recriado ao reabrir
- ✅ Seleção de itens mostra fotos do catálogo
- ✅ Preço sugerido aparece ao escolher a embalagem (editável)
- ✅ Reabre sem internet
- ✅ Indicador: "Sem internet, pronto para vender"
- ✅ Fechar e reabrir offline: cliente e venda continuam
- ✅ Fotos do catálogo abrem offline
- ✅ Conexão de volta: registros iguais (sem apagar nem duplicar)
- ✅ Com formulário aberto, a atualização NÃO aparece nem recarrega
- ✅ Formulário fechado: oferece "Atualizar agora"
- ✅ Versão nova ativa (1.0.1)
- ✅ Atualização sem perder dados
- ✅ Nova versão também fica pronta offline
- ✅ Erro 401 vira mensagem simples em português
- ✅ No computador a navegação fica na lateral
- ✅ Nenhum erro de JavaScript durante os testes

## 3. O que NÃO foi testado (limitação real)

- **Celular Android de verdade:** não tive acesso a um aparelho. O teste emulou um celular no Chrome.
- **Endereço publicado:** não havia hospedagem disponível para publicar. O teste usou um servidor local.
- O erro 401 do navegador interno do ChatGPT foi **simulado** (hospedagem que nega o `sw.js`). O aplicativo agora mostra uma mensagem clara em português. Isso não prova que o problema foi resolvido no celular.
- **Abertura do CSV no Excel:** a conferência foi feita no conteúdo do arquivo (BOM UTF-8, `;`, vírgula decimal). O Excel em si não foi aberto.

Depois de publicar, faça no Chrome do Android:
1. Abra o endereço e espere "Pronto para usar sem internet".
2. Ative o modo avião.
3. Feche e reabra o aplicativo.
4. Registre uma venda.
5. Feche e reabra de novo e confira se a venda continua lá.
