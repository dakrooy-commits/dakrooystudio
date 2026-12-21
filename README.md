# Estúdio do canal

Organizador de ideias, postagens e lançamentos para um canal do YouTube. Um só código em Expo e React Native: roda no celular pelo Expo Go e no Windows como programa (Electron).

## Telas

- **Hoje:** o próximo lançamento, o que atrasou e a meta da semana.
- **Ideias:** escreva uma frase ou cole um link e aperte Enter. "Fazer" leva a ideia para Postagens.
- **Postagens:** Fazendo, Agendado e Publicado. No PC, arraste entre as colunas.
- **Calendário:** semana e mês.
- **Números:** visualizações, retenção e inscritos do YouTube (só no programa do PC).

## Onde ficam os seus dados

Tudo fica no aparelho onde você usa o app. **Não há nuvem do app**, não há conta e nada dos seus dados vai para este repositório. Cada aparelho tem os próprios dados; para passar de um para o outro, use **Ajustes → Exportar backup** e **Restaurar backup**.

### Programa do Windows

Arquivos na pasta `%APPDATA%\Estúdio do canal\dados\` (cole esse endereço na barra do Explorador):

| Arquivo | O que guarda |
|---|---|
| `dados.txt` | Ideias, postagens, ajustes e o último resumo do YouTube, em JSON |
| `dados.bak` | A versão anterior de `dados.txt`, para o caso de o arquivo se corromper |
| `img-*.txt` | Capas e avatar que você escolheu, como imagem embutida no texto |
| `youtube.bin` | ID e chave secreta do cliente do Google e a autorização do YouTube, **criptografados pelo Windows** para a sua conta de usuário |
| `dados-versao-1.txt` | Só existe se você usou a primeira versão: cópia dos dados antigos antes da conversão |

Cada gravação vai primeiro para um arquivo temporário e só então substitui o anterior, então uma queda de energia não corrompe os dados. O programa salva sozinho, cerca de meio segundo depois de cada mudança.

Apagar o `.exe` não apaga os dados. Para começar do zero, feche o programa e apague a pasta `Estúdio do canal` dentro de `%APPDATA%`.

### Celular (Expo Go)

Arquivos com os mesmos nomes, na pasta `estudio/` dos documentos do app. Dentro do Expo Go, essa pasta é do Expo Go: desinstalar o Expo Go apaga os dados. Exporte um backup antes.

### Navegador (`npm run web`)

No IndexedDB do navegador, banco `estudio`, tabela `kv`. Os dados ficam presos àquele navegador e àquele endereço; limpar os dados do site apaga tudo.

### O que sai do aparelho

- **YouTube:** o programa do PC conversa direto com as APIs do Google, só para leitura. A chave nunca chega à tela do app nem a outro servidor.
- **Aviso de atualização:** o programa do PC consulta as versões publicadas deste repositório no GitHub. Não envia nenhum dado seu.
- **Miniaturas:** as imagens dos vídeos vêm de `i.ytimg.com`.

Nada mais é enviado.

## AutoEdit

No programa do Windows, o Estúdio conversa com o AutoEdit (o editor de vídeo do canal) por arquivos na pasta `%APPDATA%\dakrooy\ponte\` (contrato em `PONTE-DAKROOY.md`; código em `electron/ponte.cjs`, `src/lib/ponte.ts` e `src/ui/autoedit.tsx`). Nada sai do PC. No celular e no navegador essa parte não aparece.

## Usar

Precisa do [Node.js LTS](https://nodejs.org). Na primeira vez, rode `npm install` na pasta.

- **Celular:** `abrir-no-celular.bat` abre o servidor; leia o código QR com o Expo Go. Se o Expo pedir login, use `entrar-no-expo.bat`.
- **Windows:** `npm run windows` abre o programa; `npm run windows:portatil` gera o `.exe` em `release/`.

## Conectar o YouTube

Em **Ajustes → Conectar o YouTube**, o app mostra o passo a passo do Google Cloud: ativar a YouTube Data API v3 e a YouTube Analytics API, configurar o login, publicar o app e criar um cliente do tipo **App para computador**. O app só lê dados; não publica nem muda nada no canal.

## Publicar uma versão nova

1. Aumente `version` em `package.json` (por exemplo, de `2.1.0` para `2.1.1`).
2. Escreva o que mudou em `NOVIDADES.md`.
3. Rode `publicar-versao.bat`. Ele gera o `.exe` e cria a versão no GitHub com o GitHub CLI.

O programa procura versões novas ao abrir e a cada 6 horas. Quando encontra, mostra **Atualizar** na barra lateral, com o que mudou. **Atualizar agora** baixa o `.exe` novo para a mesma pasta do atual, confere o tamanho e o hash do arquivo, abre a versão nova e fecha a antiga. Os dados continuam, porque ficam fora do programa. O arquivo da versão antiga pode ser apagado depois. Também dá para procurar na hora em **Ajustes → Versão**.

## Código

- `src/screens/`: as telas
- `src/store.ts` e `src/model.ts`: dados, salvamento, backup e conversão da versão 1
- `src/lib/youtube.ts`: leitura do YouTube e junção com as postagens
- `electron/`: janela do Windows, login do Google (`youtube.cjs`) e aviso de versão (`updates.cjs`)
- `src/theme.ts` e `src/ui/Mascot.tsx`: cores e mascote

## Testes

- `npm test`: regras de datas, links, junção com o YouTube e a ponte com o AutoEdit (`tests/ponte.test.ts`)
- `tests/fluxo.py`: interface no navegador
- `tests/youtube-electron.py` e `tests/atualizacao-electron.py`: programa do Windows contra um Google e um GitHub simulados (`tests/google-mock.cjs`)
