# Authly

Sistema de cadastro e login feito com Python e Flask, com uma cena espacial em 3D nas telas.

## O que tem

- Cadastro, login, área protegida e logout
- Senhas guardadas com hash, nunca em texto puro
- Consultas SQL parametrizadas
- Validação dos dados no backend
- Proteção CSRF nos formulários
- Animações 3D feitas com JavaScript puro

## Tecnologias

Python, Flask, SQLite, HTML, CSS e JavaScript.

## Como rodar

Os comandos são para o PowerShell, no Windows.

1. Baixe o projeto e entre na pasta:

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
   ```

5. Inicie o servidor:

   ```powershell
   .venv\Scripts\python.exe backend\app.py
   ```

6. Abra http://127.0.0.1:5000 no navegador.

A `SECRET_KEY` assina os cookies de sessão. Ela não vai para o GitHub, porque quem tiver a chave consegue falsificar um login.

## Estrutura

```
backend/
  app.py         rotas e validações
  database.py    acesso ao banco de dados
frontend/
  templates/     páginas HTML
  static/        CSS, JavaScript e imagens
```
