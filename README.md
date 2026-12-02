# Bingo da Toca do Roshan (site próprio)

Bingo entre amigos com cartelas digitais marcadas ao vivo. Fica hospedado no **GitHub Pages** e guarda os dados no **Firebase** (plano grátis, que não pausa por falta de uso). Não aparece a barra de login do Claude.

- **Jogadores:** entram com o telefone (DDD + número). Na primeira vez fazem um cadastro com nome e sobrenome. Cada um vê só as próprias cartelas.
- **Organizador:** entra com e-mail e senha pelo link "Área do organizador", no rodapé do site, ou abrindo o endereço com `#organizador` no final. Tem as abas **Sorteio** (cantar números, rodadas, todas as cartelas) e **Cadastro** (eventos, jogadores, cartelas, histórico). Quando uma rodada é encerrada, a cartela premiada sai sozinha das próximas rodadas daquele evento. Para devolver uma cartela, marque "Joga" de novo.
- Enquanto o Firebase não estiver configurado, o site abre em **modo demonstração**. Nesse modo os dados ficam só no navegador, e qualquer e-mail e senha entram como organizador.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | A página (visual da Toca) |
| `app.js` | Todo o funcionamento do bingo |
| `config.js` | **O único arquivo para editar**: dados do Firebase e e-mail do organizador |
| `firestore.rules` | Regras de segurança para colar no Firebase |

## Passo a passo (uma vez só, uns 15 minutos)

### 1. Criar o projeto no Firebase
1. Acesse https://console.firebase.google.com e entre com sua conta Google.
2. Clique em **Criar um projeto**, dê o nome `bingo-da-toca` e pode desligar o Google Analytics. O plano continua o grátis (Spark).

### 2. Ativar o banco de dados (Firestore)
1. No menu, abra **Firestore Database** e clique em **Criar banco de dados**.
2. Escolha o local `southamerica-east1 (São Paulo)` e o **modo de produção**.
3. Abra a aba **Regras**, apague tudo e cole o conteúdo de `firestore.rules`.
4. Troque `seu-email@gmail.com` pelo e-mail que você vai usar como organizador e clique em **Publicar**.

### 3. Ativar o login do organizador
1. No menu, abra **Authentication**, clique em **Vamos começar** e ative o provedor **E-mail/senha**.
2. Na aba **Usuários**, clique em **Adicionar usuário** e cadastre o mesmo e-mail das regras, com uma senha.

### 4. Ligar o site ao Firebase
1. Em **Configurações do projeto** (engrenagem) > **Seus apps**, clique no ícone **`</>`** (Web), dê um apelido e registre o app. Não precisa marcar o Hosting.
2. O Firebase mostra um bloco `const firebaseConfig = { ... }`. Copie só o que está entre as chaves.
3. Em `config.js`, troque `export const firebaseConfig = null;` por `export const firebaseConfig = { ...o que você copiou... };`.
4. Ainda em `config.js`, coloque o mesmo e-mail do organizador em `emailsOrganizadores`, em letras minúsculas.

### 5. Publicar no GitHub Pages
1. Crie um repositório, por exemplo `bingo-toca`, e envie os 4 arquivos para a raiz dele.
2. Em **Settings > Pages**, escolha **Deploy from a branch**, branch `main` e pasta `/ (root)`, e salve.
3. Em 1 ou 2 minutos o site fica em `https://SEU-USUARIO.github.io/bingo-toca/`.
4. No Firebase, abra **Authentication > Configurações > Domínios autorizados** e adicione `SEU-USUARIO.github.io`, sem `https://` e sem o `/bingo-toca`.

### 6. Primeiro uso
1. Abra o site, clique em **Área do organizador** e entre com o e-mail e a senha.
2. Na aba **Cadastro**, crie o evento (ex.: Bingo de Natal).
3. Mande o link para os amigos. Eles se cadastram pelo telefone.
4. Dê as cartelas com **+1 cartela** ou **1 cartela para quem ainda não tem**.
5. Na aba **Sorteio**, abra a rodada e cante os números.

## Segurança e privacidade
- O telefone funciona como acesso simples, sem código por SMS. Quem souber o número de alguém consegue ver as cartelas dessa pessoa, e só isso. Para um bingo entre amigos, esse risco foi aceito.
- Os telefones **não ficam expostos no código** da página. Ninguém consegue listar os jogadores, só o organizador logado. As regras do Firebase garantem isso, mesmo para quem tentar mexer no código.
- Só o organizador cria eventos, canta números e dá cartelas. Um jogador consegue apenas criar o próprio cadastro, sem cartelas.
- A `apiKey` do Firebase no `config.js` não é segredo: ela identifica o projeto, e quem protege os dados são as regras.

## Limites do plano grátis
O plano grátis aguenta 50 mil leituras e 20 mil gravações por dia. Um bingo com 30 pessoas e 75 números gasta poucas milhares de leituras, bem dentro do limite. O projeto não pausa por inatividade.
