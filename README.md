# OrchidStudio

(Antes chamado Estúdio do canal: a pasta, o ID do app e o nome interno do programa no Windows continuam com o nome antigo, para os dados, os atalhos fixados e as atualizações seguirem funcionando.)

Organizador de ideias, postagens e lançamentos para um canal do YouTube. Um só código em Expo e React Native: roda no Windows como programa (Electron), no iPhone como app instalado pelo Safari e no celular pelo Expo Go.

## Telas

- **Hoje:** o próximo lançamento, o que atrasou e a meta da semana.
- **Ideias:** escreva uma frase ou cole um link e aperte Enter. "Fazer" leva a ideia para Postagens.
- **Postagens:** Fazendo, Agendado e Publicado. No PC, arraste entre as colunas. Cada postagem tem a aba **Roteiro**: cole o texto inteiro e use **Ler para gravar** para ver em tela cheia, com letra grande (`+` e `-` mudam o tamanho, `Esc` fecha).
- **Calendário:** semana e mês.
- **Números:** visualizações, retenção e inscritos do YouTube (no PC e no app do iPhone).

## Onde ficam os seus dados

Os dados ficam no aparelho onde você usa o app. Nada dos seus dados vai para este repositório. Não existe servidor do app.

Com a **sincronização** ligada (ver abaixo), uma cópia também fica no **seu** Google Drive, numa pasta escondida que só este app enxerga (`appDataFolder`). Ela não aparece na lista de arquivos do Drive e ocupa o seu espaço do Google. Sem a sincronização, cada aparelho tem os próprios dados; para passar de um para o outro, use **Ajustes → Exportar backup** e **Restaurar backup**.

### Programa do Windows

Arquivos na pasta `%APPDATA%\Estúdio do canal\dados\` (cole esse endereço na barra do Explorador):

| Arquivo | O que guarda |
|---|---|
| `dados.txt` | Ideias, postagens, ajustes e o último resumo do YouTube, em JSON |
| `dados.bak` | A versão anterior de `dados.txt`, para o caso de o arquivo se corromper |
| `img-*.txt` | Capas e avatar que você escolheu, como imagem embutida no texto |
| `youtube.bin` | ID e chave secreta do cliente do Google e as duas autorizações (YouTube e Drive), **criptografados pelo Windows** para a sua conta de usuário |
| `dados-versao-1.txt` | Só existe se você usou a primeira versão: cópia dos dados antigos antes da conversão |
| `dados-antes-2-5.txt` | Cópia dos dados antes da mudança de formato da 2.5 (datas por campo) |

Cada gravação vai primeiro para um arquivo temporário e só então substitui o anterior, então uma queda de energia não corrompe os dados. O programa salva sozinho, cerca de meio segundo depois de cada mudança.

Na primeira vez que abre, o `.exe` se copia já descompactado para `%LOCALAPPDATA%\Programs\Estudio do canal` e cria o atalho **Estúdio do canal** na Área de Trabalho e no Iniciar; dali em diante abre pelo atalho, em 1 ou 2 segundos. Apagar essa pasta, os atalhos ou o `.exe` baixado não apaga os dados. Para começar do zero, feche o programa e apague a pasta `Estúdio do canal` dentro de `%APPDATA%`.

### App do iPhone (pelo Safari)

No armazenamento do próprio app (IndexedDB, banco `estudio`), separado do Safari. Os acessos ao Google (Drive e YouTube) ficam guardados ali também e duram cerca de 1 hora; ao abrir o app depois disso, ele renova sozinho, sem pedir nada. Apagar o app da Tela de Início apaga essa cópia; com a sincronização ligada, basta instalar de novo e entrar no Google.

### Na nuvem (só com a sincronização ligada)

Na pasta escondida do app no seu Google Drive:

| Arquivo | O que guarda |
|---|---|
| `dados.json` | Postagens, ideias, roteiros, ajustes, o último resumo do YouTube e a lista do que foi apagado (por 120 dias) |
| `img-*.txt` | Capas e avatar |

Filtros e rascunhos de cada tela não vão para a nuvem. A chave secreta e a autorização do Google nunca vão.

### Celular (Expo Go)

Arquivos com os mesmos nomes, na pasta `estudio/` dos documentos do app. Dentro do Expo Go, essa pasta é do Expo Go: desinstalar o Expo Go apaga os dados. Exporte um backup antes.

### Navegador (`npm run web`)

No IndexedDB do navegador, banco `estudio`, tabela `kv`. Os dados ficam presos àquele navegador e àquele endereço; limpar os dados do site apaga tudo.

### O que sai do aparelho

- **YouTube:** o app conversa direto com as APIs do Google, só para leitura. No PC, a chave nunca chega à tela do app nem a outro servidor.
- **Sincronização:** só com ela ligada, a cópia descrita acima vai para o seu Google Drive.
- **Aviso de atualização:** o programa do PC consulta as versões publicadas deste repositório no GitHub. Não envia nenhum dado seu.
- **Miniaturas:** as imagens dos vídeos vêm de `i.ytimg.com`.
- **Link do YouTube colado na captura:** o app pede o título público do vídeo a `youtube.com/oembed` (só o link vai junto).

Nada mais é enviado.

## Atalhos de teclado (PC)

- **Ctrl+K**: buscar fichas ou fazer uma ação (setas para escolher, Enter para fazer; sem resultado, Enter salva o texto como ideia)
- **Ctrl+1** a **Ctrl+6**: Hoje, Ideias, Postagens, Calendário, Números e Ajustes
- **Ctrl+Enter** na captura: salvar a ideia
- **Esc**: fechar o painel aberto
- **Ctrl+Alt+I** (com o programa aberto, mesmo em outro programa): janelinha de nova ideia. Dá para trocar por Ctrl+Shift+Espaço ou desligar em Ajustes
- **Botão direito** num cartão (no celular, toque longo): abrir, mudar etapa, adiar, fixar, criar continuação, mesclar ou excluir

## AutoEdit

No programa do Windows, o Estúdio conversa com o AutoEdit (o editor de vídeo do canal) por arquivos na pasta `%APPDATA%\dakrooy\ponte\` (contrato em `PONTE-DAKROOY.md`; código em `electron/ponte.cjs`, `src/lib/ponte.ts` e `src/ui/autoedit.tsx`). Nada sai do PC. No celular e no navegador essa parte não aparece.

## Usar

Precisa do [Node.js LTS](https://nodejs.org). Na primeira vez, rode `npm install` na pasta.

- **Celular:** `abrir-no-celular.bat` abre o servidor; leia o código QR com o Expo Go. Se o Expo pedir login, use `entrar-no-expo.bat`.
- **Windows:** `npm run windows` abre o programa; `npm run windows:portatil` gera o `.exe` em `release/`.

## Sincronizar com o iPhone

Cada campo de cada postagem (título, roteiro, anotações, data…) guarda quando foi editado. Ao sincronizar, vale a edição mais recente **de cada campo**, então mudar o roteiro no PC e a anotação no iPhone mantém as duas; os números do YouTube são juntados à parte, para uma atualização automática não desfazer o que você escreveu. Apagar vale só se foi depois da última edição. O app sincroniza ao abrir, ao voltar para ele, uns segundos depois de cada mudança e a cada minuto.

São dois logins do Google, separados: o **YouTube** usa a conta do canal (que pode ser uma Conta de Marca) e a **sincronização** usa a sua **conta pessoal** (a do Gmail), porque Contas de Marca não têm Google Drive.

**No PC:** em **Ajustes → Sincronizar com o iPhone**, toque em **Ligar a sincronização**. Na tela do Google, escolha a conta pessoal e marque a caixa do Drive. Se aparecer o aviso de ativar a API, ative a **Google Drive API** no mesmo projeto do Google Cloud.

**Uma vez, no Google Cloud** (mesmo projeto do YouTube), para o app do iPhone:

1. Em **APIs e serviços → Biblioteca**, ative a **Google Drive API**.
2. Em **Google Auth Platform → Clientes**, crie um cliente do tipo **Aplicativo da Web**.
3. Em **Origens JavaScript autorizadas**, adicione `https://dakrooy-commits.github.io`.
4. Em **URIs de redirecionamento autorizados**, adicione `https://dakrooy-commits.github.io/dakrooystudio/`.
5. Coloque o **ID do cliente** em `web-config.json` (`googleWebClient`). O ID do cliente web não é segredo; a chave secreta não é usada e não deve ir para o repositório.

**No iPhone:** abra https://dakrooy-commits.github.io/dakrooystudio/ no Safari, toque em **Compartilhar → Adicionar à Tela de Início**, abra o app pela Tela de Início e toque em **Entrar com o Google**, com a mesma conta pessoal. Para ver os números no iPhone, conecte também o YouTube em Ajustes, escolhendo o canal.

**Publicar a versão do iPhone:** `node scripts/pagina-web.mjs` gera `dist-web/`; o conteúdo vai para a branch `gh-pages` (em **Settings → Pages**, a origem é essa branch). O app do iPhone se atualiza sozinho na próxima vez que abrir com internet.

## Famílias: vídeo longo e Shorts

Os Shorts são cortes dos vídeos longos. Na ficha do longo, **Shorts deste vídeo** cria um Short ligado (herda tema e referências, não o roteiro), liga um que já existe ou desliga. O vínculo fica no campo `parentId` da ficha do Short e sincroniza como os outros campos. Cada ficha em produção tem passos opcionais (longo: Roteiro, Gravação, Edição, Thumbnail, Envio; Short: Produção, Preparação, Envio) e **Pronto para publicar**; o cartão mostra a próxima ação.

## Constância

- **Estoque de Shorts** (Hoje): agendados (com data a partir de hoje), prontos sem data e em produção, sem contar o mesmo Short duas vezes. "Pronto" é marcado como pronto, com todos os passos feitos, ou agendado. Semanas de estoque = (agendados + prontos sem data) ÷ meta semanal de Shorts.
- **Distribuir Shorts** e **Preencher dias vazios** só sugerem; nada muda sem confirmar, e só no app (a integração com o YouTube é só de leitura).
- **Ritmo**: cada formato conta até a sua meta; Shorts a mais não cobrem a meta do longo.
- **Voltou a crescer**: o app anota as visualizações de cada vídeo uma vez por dia (até 40 dias, em `youtube.hist`) e compara os últimos 7 dias com os 7 anteriores. Sem duas semanas de anotações, não afirma nada.

## Rotina

- **Preparar publicação** (ficha em Fazendo ou Agendado): título, descrição (as Anotações sem as hashtags), hashtags sem repetir e data, cada um com botão de copiar, e um botão para abrir o YouTube Studio. O app não envia nada ao YouTube.
- **Adiar**: Amanhã, Próximo dia de postar ou Próxima semana, mantendo o horário; dá para desfazer.
- **Fixar**: a ficha aparece em **Fixadas**, no topo de Hoje. O Ctrl+K mostra primeiro as últimas fichas abertas.
- **Nova ideia pelo iPhone**: o endereço do app com `?nova=texto` no fim salva o texto como ideia (útil num Atalho do iPhone).
- **Colagem**: um link do YouTube sozinho vira ideia com o título do vídeo; um texto longo com quebras de linha pode ir direto para a aba Roteiro.
- **Sons e animações** (Ajustes): efeitos sonoros gerados na hora pelo Web Audio (sem arquivos), com volume e clique dos botões opcionais; faíscas, confete e molas em CSS e Web Animations. Só reage ao que você fez no último segundo, então a sincronização fica em silêncio. Reduzir animações tira o movimento, e o som continua. A vibração não funciona no app do iPhone pelo Safari, porque o iOS não deixa.

## Números

- **Fora da curva**: cada vídeo é comparado com os do mesmo formato na mesma idade (visualizações nas primeiras 48 horas e em 7 dias, buscadas na YouTube Analytics) e na retenção. Precisa de pelo menos 5 vídeos com esses dados.
- **Por família** e **Por tema**: medianas de visualizações, 7 dias, retenção e inscritos. Ideias com um tema que costuma ir bem ganham um selo.
- **O que os números dizem**: até 4 sugestões, cada uma com os números que a sustentam e o limite dela (amostra pequena, diferença que pode ser acaso).
- **Experimentos**: uma hipótese, os vídeos do teste e o restante do formato como padrão. Sincroniza com o iPhone. O app mostra a diferença, mas não afirma causa.
- **Criar continuação**: nova ideia a partir de um vídeo publicado, com o mesmo tema e o link do original.

## Jornada do criador

XP, níveis e títulos tirados do trabalho real (`src/lib/jornada.ts`). Cada recompensa é um evento com chave fixa (`passo:<ficha>:<passo>`, `publicado:yt:<vídeo>`, `meta:<semana>`...) guardado em `journey.events`. Depois de toda mudança, `reconcile` compara o estado das fichas com o registro: dá o que é novo, religa o que voltou e desliga o que foi desmarcado (a ficha ainda existe). Excluir não tira XP. Na primeira vez, tudo que já existia vira histórico, sem XP; vídeos antigos importados do YouTube depois também não contam. Cada evento guarda o próprio XP e a versão das regras, então mudar os valores não mexe no que já foi ganho. Na sincronização, vale por evento a mudança mais recente, e XP de verdade vence o registro de histórico do outro aparelho. O modo jogo só esconde ou mostra; o registro é o mesmo.

## Telas Hoje e Números

- **Hoje** mostra o cartaz do que fazer agora, a agenda (uma coluna) e a semana com avisos de uma linha (`NoteRow` em `src/ui/constancia.tsx`).
- **Missões no canto** (`src/ui/dock.tsx`): botão de tinta que abre o painel com mola ao passar o mouse (ou ao tocar). Abas Diárias, Semanais e Objetivos. As animações ficam em `src/ui/motion.ts` (`e-mola`, `e-mrow`).
- **Números** em três abas (Resumo, Vídeos e Análises). O total de 28 dias soma os dias fechados do Analytics com o que cada vídeo ganhou depois (`src/lib/visualizacoes.ts`); os dias ainda não fechados aparecem tracejados. As explicações ficam escondidas no "?" (`InfoHead` em `src/ui/base.tsx`).

## Missões, campanhas, conquistas e chefões

- **Missões** (`src/lib/missoes.ts`): calculadas na hora a partir das fichas, metas e estoque; não são guardadas. Só as dispensadas e o dia comemorado ficam na jornada.
- **Campanhas** (`src/lib/campanha.ts`): vídeo longo + Shorts ligados. Concluída quando o longo está publicado e os Shorts planejados saíram, ou quando você encerra à mão. Rende a recompensa `campanha:<longo>` uma vez, e só para vídeos publicados depois do início da jornada.
- **Conquistas** (`src/lib/conquistas.ts`) e **chefões** (`src/lib/chefes.ts`): avaliados junto com o XP depois de toda mudança, a partir dos fatos do canal (`src/lib/fatos.ts`). Desbloqueio é permanente. Na primeira avaliação, o que já valia fica marcado como histórico (sem festa). Na sincronização, vale o desbloqueio de verdade sobre o reconhecimento do outro aparelho.

## Aparência

Ajustes → Aparência (`src/theme.ts`):
- **Cor de destaque**: 6 prontas (`ACCENTS`) ou uma cor livre (`#RRGGBB`). `applyAccent` calcula os tons claros, o tom de seleção (`tint`) e a cor do texto com contraste de 4,5:1 nos temas; `usable` ajusta cores quase brancas ou quase pretas. O Rosa mantém os tons originais.
- **Ícone na cor**: `src/ui/icone.ts` repinta o ícone (o mascote continua branco). No PC vai para `electron/icone.cjs`, que grava um `.ico` junto dos dados e troca a janela e os atalhos (Área de Trabalho, Menu Iniciar e barra de tarefas); na web, a aba do navegador.
- **Tema**: Claro, Escuro, Meia-noite (quase preto) ou Sistema.
- **Fundo**: liso, gotas ou bolhas (`InkBackdrop` em `src/ui/tinta.tsx`).
- **Espaçamento**: Confortável ou Compacto (`sp` e `tap` nos componentes de `src/ui/base.tsx`).
- **Animações** (em Sons e animações): Seguir o sistema, Todas ou Reduzidas (`motionReduced`). O CSS depende só da classe `reduz`, ligada pelo app.
- **Abertura**: `scripts/abertura.mjs` coloca no `index.html` a orquídea que se desenha enquanto o app carrega (usa a cor e o fundo da última vez).

Tudo sincroniza como os outros ajustes.

## Vídeos do YouTube e fichas repetidas

O vínculo entre ficha e vídeo é pelo ID do vídeo; depois de ligado, mudar o título no YouTube não cria outra ficha. Para ligar um vídeo novo a uma ficha ainda sem vínculo, o app compara título (igual ou parecido), formato e data. Com um candidato claro, liga sozinho; com dúvida, mostra **"vídeo do YouTube precisa de você"** em Hoje para você escolher a ficha ou criar uma nova. **Mesclar** (na ficha, ou em Ajustes → Procurar fichas duplicadas) junta duas fichas e pode ser desfeito.

## Conectar o YouTube

Em **Ajustes → Conectar o YouTube**, o app mostra o passo a passo do Google Cloud: ativar a YouTube Data API v3 e a YouTube Analytics API, configurar o login, publicar o app e criar um cliente do tipo **App para computador**. O app só lê dados; não publica nem muda nada no canal.

## Publicar uma versão nova

1. Aumente `version` em `package.json` e escreva o que mudou em `NOVIDADES.md`.
2. Gere o programa com `npm run windows:portatil`. Ele cria `release/OrchidStudio-VERSÃO.exe` e o `release/versao.json` (versão, nome do arquivo, tamanho, SHA-256 e novidades), com `scripts/versao-pasta.mjs`.

Pronto. O programa olha a pasta `release` do projeto no OneDrive a cada 2 minutos e o GitHub a cada 6 horas (`electron/updates.cjs`). Quando acha versão nova, avisa e prepara em segundo plano: copia o `.exe`, confere tamanho e hash e, ao fechar o programa, roda o `.exe` novo com `--atualizar --sem-abrir`, que se instala por cima em silêncio. **Atualizar agora** faz o mesmo na hora e reabre. Arquivo pela metade (o OneDrive ainda copiando) ou com hash diferente não é usado. Em **Ajustes → Versão** dá para escolher "Só quando eu pedir" e trocar a pasta.

`publicar-versao.bat` continua existindo só para quem quiser publicar também no GitHub (com o GitHub CLI).

## Código

- `src/screens/`: as telas
- `src/store.ts` e `src/model.ts`: dados, salvamento, backup e conversão da versão 1
- `src/lib/youtube.ts`: leitura do YouTube e junção com as postagens
- `src/lib/google.ts`: login do Google (no PC, pelo programa; na web, por redirecionamento)
- `src/lib/constancia.ts` e `src/ui/constancia.tsx`: estoque, distribuição, ritmo, resumo e reaproveitamento
- `src/lib/analise.ts` e `src/ui/analise.tsx`: fora da curva, famílias, temas, sugestões e experimentos
- `src/lib/acoes.ts` e `src/ui/acoes.tsx`: adiar, preparar publicação, fixar e menu do cartão
- `src/lib/jornada.ts` e `src/ui/jornada.tsx`: jornada do criador (XP, níveis, painel e subir de nível)
- `src/lib/missoes.ts`, `src/lib/campanha.ts`, `src/lib/conquistas.ts`, `src/lib/chefes.ts`, `src/lib/fatos.ts`: regras das missões, campanhas, conquistas e chefões
- `src/ui/missoes.tsx` e `src/ui/conquistas.tsx`: missões, campanha, resultados, medalhas, monstros e as festas
- `src/ui/tinta.tsx`: formas de tinta (blocos que escorrem, manchas, barra líquida e o fundo de gotas e bolhas)
- `src/ui/icone.ts` e `electron/icone.cjs`: ícone na cor escolhida
- `scripts/abertura.mjs` e `src/ui/abertura.ts`: tela de abertura com a orquídea
- `src/lib/colar.ts`: colagem inteligente
- `src/lib/som.ts` (sons sintetizados: notas de marimba entre 330 e 990 Hz, filtros de saída e ganho medido por som) e `src/ui/juice.ts`: efeitos sonoros, faíscas, voo até o menu e o que reage a cada ação; as animações em CSS ficam em `src/ui/motion.ts`
- `src/lib/familia.ts` e `src/ui/familia.tsx`: famílias (longo + Shorts), passos e próxima ação
- `src/cloud.ts` e `src/cloudMerge.ts`: sincronização pelo Drive e as regras de junção
- `scripts/pagina-web.mjs`: versão para iPhone (manifesto, ícones e funcionamento sem internet)
- `electron/`: janela do Windows, instalação na primeira vez (`instalar.cjs`), login do Google (`youtube.cjs`) e aviso de versão (`updates.cjs`); `captura.html` é a janelinha do atalho global
- `src/theme.ts` e `src/ui/Mascot.tsx`: cores e mascote

## Testes

- `npm test`: regras de datas, visualizações de 28 dias com o atraso do Analytics (`tests/visualizacoes.test.ts`), links, junção com o YouTube, duplicatas, mesclar e sincronização campo a campo e a ponte com o AutoEdit (`tests/ponte.test.ts`)
- `tests/fluxo.py`: interface no navegador
- `tests/youtube-electron.py` (também Números 3.0 e o atalho global) e `tests/atualizacao-electron.py`: programa do Windows contra um Google e um GitHub simulados (`tests/google-mock.cjs`)
- `tests/sincronizar.py`: programa do PC e app do iPhone sincronizando pelo Drive simulado
- `tests/duplicadas.py`: confirmar vídeo em dúvida, procurar duplicadas e mesclar fichas
- `tests/constancia.py`: estoque, preencher dias vazios, distribuir, comemoração da meta, resumo e calendário
- `tests/familias.py`: Shorts ligados ao longo, passos, agrupar, calendário e exclusão
- `tests/fluidez.py`: Ctrl+K com ações, Ctrl+1 a 6, animações, arrastar e animações reduzidas
- `tests/estetica.py`: abertura, cor livre, ícone da aba, meia-noite, fundo, compacto, troca de aba com tinta, passo que vira gota e os três níveis de animação
- `tests/pasta-electron.py`: atualização sozinha pela pasta release (arquivo pela metade, hash errado, instalar ao fechar, só quando eu pedir) e o ícone na cor (`.ico`)
- `tests/missoes.py` (também o painel de missões no canto) e `tests/conquistas.test.ts`: missões das fichas, campanha com resultados e +500 XP uma vez, conquistas e chefões (histórico sem festa, nunca voltam atrás), objetivo personalizado e sincronização
- `tests/jornada.py` e `tests/jornada.test.ts`: XP sem duplicar, desmarcar corrige, histórico sem XP, PC e iPhone juntos, subir de nível uma vez, modo produtividade
- `tests/cores.py`: nome OrchidStudio, cor de destaque que muda o app todo, fica salva e vale depois de abrir de novo
- `tests/suco.py`: sons (contados no Web Audio), botão afundando, faíscas, voo até o menu e os ajustes que desligam
- `tests/rotina.py`: preparar publicação, adiar, fixar, menu do cartão, recentes, `?nova=`, texto longo como roteiro e sons
- `tests/analise.test.ts` (no `npm test`): fora da curva, temas, sugestões, experimentos, adiar e preparar publicação
