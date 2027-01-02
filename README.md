# Authly

Sistema de login feito com Python e Flask.

## Funcionalidades

- Cadastro, login, área protegida e logout
- Página "Minha conta", com troca de senha e exclusão da conta
- Verificação em duas etapas opcional, com código enviado por e-mail
- Reenvio do código e opção de lembrar o navegador por 30 dias

## Segurança

- Senhas e códigos guardados com hash, nunca em texto puro
- Consultas SQL parametrizadas
- Validação dos dados no backend
- Proteção CSRF: cada formulário envia um token que o servidor compara com o da sessão
- Login bloqueado por 5 minutos após 5 senhas erradas para o mesmo e-mail
- Código de 6 números válido por 10 minutos, com no máximo 5 tentativas
- Senhas fáceis de adivinhar são recusadas
- Modo de depuração desativado

A contagem de tentativas de login fica em memória e zera quando o servidor reinicia.

## Tecnologias

Python, Flask, SQLite, SMTP do Gmail, HTML, CSS e JavaScript.

## Como rodar

Os comandos são para o PowerShell, no Windows.

1. Clone o repositório e entre na pasta:

   ```powershell
   git clone https://github.com/diogofariasmdrs/authly.git
   cd authly
   ```

2. Crie o ambiente virtual e instale o Flask:

   ```powershell
   py -m venv .venv
   .venv\Scripts\python.exe -m pip install -r requirements.txt
   ```

3. Gere uma chave secreta:

   ```powershell
   .venv\Scripts\python.exe -c "import secrets; print(secrets.token_hex(32))"
   ```

4. Crie a pasta `backend/instance` e, dentro dela, o arquivo `config.py` com a chave gerada:

   ```python
   SECRET_KEY = "cole a chave aqui"

   # usados para enviar o código da verificação em duas etapas
   EMAIL_REMETENTE = "seuemail@gmail.com"
   EMAIL_SENHA = "senha de app do Gmail, sem espaços"
   ```

   A [senha de app](https://myaccount.google.com/apppasswords) é criada na conta Google e exige a verificação em duas etapas do próprio Google. Sem esses dois valores o site funciona, mas a verificação em duas etapas não envia o código.

5. Inicie o servidor:

   ```powershell
   .venv\Scripts\python.exe backend\app.py
   ```

6. Abra http://127.0.0.1:5000 no navegador.

A `SECRET_KEY` assina os cookies de sessão. Ela não vai para o GitHub, porque quem tiver a chave consegue falsificar um login. O mesmo vale para a senha de app, que dá acesso ao envio de e-mails da conta.

Com o modo de depuração desativado, é preciso reiniciar o servidor depois de alterar o código.

## Estrutura

```
backend/
  app.py         rotas e validações
  database.py    acesso ao banco de dados
frontend/
  templates/     páginas HTML
  static/        CSS, JavaScript e imagens
```
