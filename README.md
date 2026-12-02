# Bingo da Toca do Roshan (site próprio)

Bingo entre amigos com cartelas digitais marcadas ao vivo. Fica hospedado no **GitHub Pages** e guarda os dados no **Firebase**, no plano grátis, que não pausa por falta de uso. Não aparece a barra de login do Claude.

- **Site:** https://santiagoferreira1.github.io/bingo-toca/
- **Área do organizador:** https://santiagoferreira1.github.io/bingo-toca/#organizador

## Como funciona

### Para os jogadores
- Entram com o telefone (DDD + número). Na primeira vez fazem um cadastro com nome e sobrenome.
- O cadastro vale para a plataforma inteira e pode ser feito mesmo sem nenhum bingo marcado. Em cada evento, o organizador usa esses mesmos cadastros.
- Cada um vê só as próprias cartelas, marcadas ao vivo conforme os números são cantados, com o aviso de quanto falta para ganhar.
- **Pedir cartelas:** depois de entrar, a pessoa escolhe a quantidade e toca em **Pedir pelo WhatsApp**. O WhatsApp da loja abre com a mensagem pronta, com nome, telefone, quantidade e evento. O site não libera cartelas sozinho: o organizador confere o pedido e dá as cartelas.

### Para o organizador
Entre com e-mail e senha pelo link **Área do organizador**, no rodapé do site, ou pelo endereço com `#organizador`. Aparecem duas abas:

- **Sorteio**
  - Abrir rodada, com nome, prêmio e o que vale para ganhar: linha, quatro cantos ou cartela cheia.
  - Cantar números digitando ou tocando no painel de 1 a 75. Tem **Desfazer último**.
  - O aviso de **BINGO!** aparece sozinho quando alguém completa.
  - **Encerrar rodada** guarda os ganhadores no histórico.
  - Embaixo ficam todas as cartelas do evento, das mais perto de ganhar para as mais longe.
- **Cadastro**
  - **Eventos:** criar, escolher qual está valendo (é o que os jogadores veem) e apagar.
  - **Jogadores:** cadastrar alguém manualmente. Cada jogador é um bloco que abre ao tocar no nome. Dentro dele:
    - quantidade + **Adicionar** para dar cartelas;
    - a lista das cartelas do evento, com **Joga** (tira ou devolve a cartela do jogo, salva na hora) e **Excluir**;
    - corrigir nome e sobrenome;
    - **Remover jogador**.
  - **Achar cartela:** digite o número e o site abre o dono, com a cartela destacada.
  - **1 cartela para quem ainda não tem:** distribui de uma vez.
  - **Histórico** das rodadas encerradas, com os ganhadores.

### Regras do jogo
- As cartelas são do evento e são fixas: os números não mudam de uma rodada para outra, e a marcação começa limpa a cada rodada.
- **Cartela premiada:** quando uma rodada é encerrada, a cartela que ganhou sai sozinha das próximas rodadas daquele evento e aparece com a etiqueta "premiada · nome da rodada". Para devolver, marque **Joga** de novo.
- Um evento novo começa com cartelas novas.

## Arquivos

| Arquivo | O que é | Vai no GitHub? |
|---|---|---|
| `index.html` | A página, com o visual da Toca | Sim |
| `app.js` | Todo o funcionamento do bingo | Sim |
| `config.js` | Dados do Firebase, e-mail do organizador e, se quiser, o WhatsApp da loja | Sim |
| `firestore.rules` | Regras de segurança, coladas no Firebase | Opcional, como cópia |
| `README.md` | Este guia | Opcional |

Os arquivos ficam na **raiz** do repositório, fora de qualquer pasta, com os nomes em minúsculas.

### O que dá para mudar no `config.js`
- `firebaseConfig`: dados do projeto Firebase. Enquanto estiver `null`, o site roda em **modo demonstração**: os dados ficam só no navegador, e qualquer e-mail e senha entram como organizador.
- `emailsOrganizadores`: e-mail(s) de quem organiza, em minúsculas. Tem que ser o mesmo das regras do Firestore e do usuário criado em Authentication.
- `whatsappLoja` (opcional): o número que recebe os pedidos de cartelas. Sem essa linha, o site usa o da loja, (88) 92187-5345. Para trocar, acrescente:
  ```js
  export const whatsappLoja = "5588999999999";
  ```

## Atualizar o site
1. No repositório, abra o arquivo que mudou, clique no lápis, cole o conteúdo novo e clique em **Commit changes**. Ou apague o arquivo e suba o novo arrastando.
2. Em 1 ou 2 minutos o site atualiza.
3. Cada versão do `app.js` carrega com um número de versão (`?v=…`), então o navegador pega a nova sozinho. Quem mexer no código precisa aumentar esse número no `index.html` e no import do `config.js`, dentro do `app.js`.

## Se algo não funcionar
- **Fica parado em "Carregando o bingo…"** ou aparece "O bingo não abriu":
  - Confira se o endereço é o `.github.io`. O site **não funciona** aberto direto do computador (duplo clique no `index.html`) nem pela visualização de arquivos do github.com.
  - Recarregue com **Ctrl+F5**, reinicie o navegador ou teste numa aba anônima.
  - Se acabou de colar código, confira se o fim do `app.js` termina com um único `start();`.
- **"Sem permissão"** ao criar evento ou dar cartelas: o e-mail precisa ser o mesmo em três lugares: `config.js`, regras do Firestore e usuário em Authentication.
- **O login do organizador é recusado:** confira em Authentication > Configurações > Domínios autorizados se `santiagoferreira1.github.io` está na lista.

## Configuração do zero (já feita, fica de referência)

### 1. Projeto no Firebase
1. Acesse https://console.firebase.google.com e clique em **Criar um projeto**. O plano é o grátis (Spark).

### 2. Banco de dados (Firestore)
1. Abra **Firestore Database** e clique em **Criar banco de dados**. Escolha `southamerica-east1 (São Paulo)` e o **modo de produção**.
2. Na aba **Regras**, cole o conteúdo de `firestore.rules`, com o e-mail do organizador, e clique em **Publicar**.

### 3. Login do organizador
1. No console novo, abra **Segurança > Authentication**, clique em **Vamos começar** e ative **E-mail/senha**.
2. Na aba **Usuários**, adicione o e-mail do organizador com uma senha.
3. Em **Configurações > Domínios autorizados**, adicione `santiagoferreira1.github.io`.

### 4. Ligar o site
1. Em **Configurações do projeto > Seus apps**, registre um app **Web** (`</>`) e copie o `firebaseConfig` para o `config.js`.

### 5. GitHub Pages
1. Suba `index.html`, `app.js` e `config.js` para a raiz do repositório `bingo-toca`.
2. Em **Settings > Pages**, escolha **Deploy from a branch**, branch `main` e pasta `/ (root)`.

## Segurança e privacidade
- O telefone funciona como acesso simples, sem código por SMS. Quem souber o número de alguém consegue ver as cartelas dessa pessoa, e só isso. Para um bingo entre amigos, esse risco foi aceito.
- Os telefones **não ficam expostos no código** da página. Ninguém consegue listar os jogadores, só o organizador logado. As regras do Firebase garantem isso, mesmo para quem tentar mexer no código.
- Só o organizador cria eventos, canta números e dá cartelas. Um jogador consegue apenas criar o próprio cadastro, sem cartelas.
- A `apiKey` do Firebase no `config.js` não é segredo: ela identifica o projeto, e quem protege os dados são as regras.

## Limites do plano grátis
O plano grátis aguenta 50 mil leituras e 20 mil gravações por dia. Um bingo com 30 pessoas e 75 números gasta poucos milhares de leituras, bem dentro do limite. O projeto não pausa por inatividade.
