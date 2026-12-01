# NFQ4 Norte — Controle de vendas

Jeferson Rodrigues de Souza · Representante comercial · Unidade Pará
Versão 1.0.0

Aplicativo web instalável (PWA). Funciona no celular e no computador, **sem internet** depois de preparado uma vez. Não precisa de servidor nem de banco de dados: os registros ficam no próprio aparelho.

---

## 1. Publicar (uma vez)

O aplicativo precisa estar num endereço **https://** para funcionar sem internet. Basta copiar o conteúdo desta pasta para uma hospedagem de arquivos estáticos. Opções gratuitas:

**GitHub Pages**
1. Crie um repositório e envie todos os arquivos desta pasta (mantendo as subpastas `css`, `js`, `img`, `icons`).
2. Em *Settings → Pages*, escolha a branch principal e a pasta raiz.
3. O endereço será algo como `https://SEU-USUARIO.github.io/nfq4-norte/`.

**Netlify / Cloudflare Pages**
Arraste a pasta para o painel ("Deploy manually"). Funciona sem nenhuma configuração.

> **Privacidade:** nessas opções o *endereço* do aplicativo fica acessível a quem tiver o link. Isso expõe só as telas vazias do aplicativo. **Clientes e vendas nunca saem do celular**, porque não existe envio de dados para a hospedagem.
> Se quiser exigir login no endereço, a hospedagem precisa entregar o arquivo `sw.js` para quem já entrou. Foi a falta disso que causou o erro 401 no navegador interno do ChatGPT. Depois de ativar o login, teste no Chrome do Android: o indicador do aplicativo precisa mostrar "Pronto para usar sem internet".

**Ao publicar uma versão nova:** altere `NFQ4_VERSAO` em `js/arquivos.js` (ex.: `1.0.1`). O aplicativo avisa o usuário e só atualiza quando ele tocar em "Atualizar agora". Nunca atualiza com uma venda aberta e nunca apaga registros.

## 2. Abrir e instalar no celular

1. Abra o endereço no **Google Chrome**. Não use o navegador interno do WhatsApp, Instagram ou ChatGPT.
2. Espere o indicador no topo mostrar **"Pronto para usar sem internet"**. Se precisar, toque em **Dados → Preparar uso offline**.
3. Toque em **⋮ → Instalar app** (ou **Adicionar à tela inicial**). Também pode usar o botão **Instalar** da área Dados.
4. A partir daí, use sempre o ícone **NFQ4 Norte**.

O primeiro acesso e a preparação precisam de internet. Depois disso, o aplicativo abre, registra clientes e vendas, mostra as fotos e gera relatórios sem conexão.

### Indicador de uso sem internet

| Indicador | Significado |
|---|---|
| Preparando uso sem internet… | O aplicativo está baixando os próprios arquivos. Mantenha a conexão. |
| Pronto para usar sem internet | Todos os arquivos do aplicativo foram conferidos no aparelho. |
| Sem internet, pronto para vender | Está sem conexão e funcionando normalmente. |
| Preparação não concluída | Algo impediu a preparação. Toque no indicador para ver a orientação. |

## 3. Onde ficam os registros

- Os registros ficam **somente neste aparelho**, dentro do Chrome ou do aplicativo instalado por ele.
- **Não há sincronização** entre aparelhos nem cópia automática na nuvem.
- Entrar na mesma conta do Google em outro celular **não** traz os registros.
- Limpar os dados do Chrome ou desinstalá-lo apaga os registros. Por isso, faça cópias de segurança.

## 4. Cópia de segurança e restauração

**Fazer a cópia (recomendado toda semana):** em **Dados → Baixar cópia completa**, o aplicativo gera `NFQ4-copia-AAAA-MM-DD.json`. Também é possível usar **Enviar cópia** para mandar o arquivo pelo WhatsApp ou por e-mail. Guarde a cópia fora do celular.

**Restaurar em outro celular ou computador:**
1. Abra o aplicativo no aparelho novo.
2. Vá em **Dados → Restaurar cópia**.
3. Toque em **Escolher arquivo** e selecione o `.json`. A janela mostra quantos clientes e vendas foram encontrados.
4. Toque em **Restaurar dados**. Os registros atuais do aparelho são **substituídos**.

O aplicativo também aceita:
- cópias das versões antigas, inclusive as com uma venda por produto;
- arquivos com BOM ou espaços extras.

Se o seletor de arquivos não funcionar, abra a opção **"Colar o conteúdo do arquivo"**. O relatório do Excel (CSV) **não** serve para restaurar.

## 5. Relatório para Excel

- **Dados → Exportar todas as vendas** exporta o histórico completo.
- **Vendas → Exportar para Excel** exporta a seleção filtrada ou todas as vendas.

O arquivo CSV tem formato brasileiro: ponto e vírgula, vírgula decimal e acentos corretos. Cada produto ocupa uma linha, e o mesmo código se repete nos itens de uma venda. Para somar no Excel, use a coluna "Total do item".

## 6. Fotos dos produtos

As 17 embalagens usam as fotos do catálogo FQ4 (pasta `img/produtos`), recortadas uma a uma. Para trocar uma foto:
- **no aplicativo:** Produtos → toque no produto → Escolher foto;
- **para todos os aparelhos:** substitua o arquivo em `img/produtos` e aumente a versão.

## 7. Estrutura

```
index.html            telas
css/app.css           visual (azul, branco e amarelo)
js/core.js            regras: valores em centavos, filtros, CSV, cópia, migração
js/app.js             interface, gravação segura, uso sem internet
js/arquivos.js        versão e lista de arquivos guardados para uso offline
sw.js                 service worker (guarda os arquivos, nunca os dados)
manifest.webmanifest  instalação no celular
icons/  img/          ícones, logotipo e fotos
```

Os registros ficam no armazenamento do navegador, na chave `nfq4-vendas-v1`, a mesma da versão anterior. Dados no formato antigo são convertidos automaticamente. Antes da conversão, o aplicativo guarda uma cópia do formato antigo em `nfq4-vendas-v1-antes-da-migracao`.
