
import secrets
import re
import time
import smtplib                          
from email.message import EmailMessage  
from itsdangerous import BadSignature, URLSafeTimedSerializer
from flask import Flask, flash, redirect, render_template, request, session, url_for
from werkzeug.security import generate_password_hash, check_password_hash
from database import atualizar_senha, buscar_por_email, buscar_por_id, cadastrar_usuario, criar_tabela
from database import duas_etapas_ativa, ativar_duas_etapas, desativar_duas_etapas
from database import salvar_codigo, buscar_codigo, somar_tentativa, apagar_codigo, excluir_usuario

app = Flask(__name__,  #onde ta o html / css
template_folder="../frontend/templates",
static_folder="../frontend/static",
)
app.config.from_pyfile("instance/config.py")
criar_tabela()

SENHAS_FRACAS = {"12345678", "123456789", "1234567890", "11111111", "password", "senha123", "qwertyui"}

MAXIMO_DE_ERROS = 5
TEMPO_BLOQUEADO = 5 * 60       
erros_de_login = {}           
def login_bloqueado(email):
    quantos, ultimo = erros_de_login.get(email, (0, 0))   # lê a anotação; se não tiver, 0

    if time.time() - ultimo > TEMPO_BLOQUEADO:   # já passou o tempo
        erros_de_login.pop(email, None)          # apaga a anotação
        return False

    return quantos >= MAXIMO_DE_ERROS            # True se chegou em 5

def registrar_erro(email):
    quantos, ultimo = erros_de_login.get(email, (0, 0))
    erros_de_login[email] = (quantos + 1, time.time())   # soma 1 e guarda a hora
TRINTA_DIAS = 30 * 24 * 60 * 60     

def assinador():                    
    return URLSafeTimedSerializer(app.config["SECRET_KEY"], salt="lembrar")

def navegador_lembrado(usuario_id):  
    try:
        lembrado = assinador().loads(request.cookies.get("lembrar", ""), max_age=TRINTA_DIAS) 
    except BadSignature:          
        return False
    return lembrado == usuario_id   


def gerar_token_csrf():
    if "csrf_token" not in session:
        session["csrf_token"] = secrets.token_hex(32)
    return session["csrf_token"]

def csrf_valido():
    enviado = request.form.get("csrf_token", "")
    return "csrf_token" in session and enviado == session["csrf_token"]


@app.route("/")
def home():
    return redirect(url_for("login"))

@app.route("/login", methods=["GET", "POST"])
def login():
    if buscar_por_id(session.get("usuario_id")):
        return redirect(url_for("dashboard"))
    
    email = '' 
    
    if request.method == "POST":
        if not csrf_valido():
            flash("Sua sessão expirou. Tente novamente.", "erro")
            return redirect(url_for("login"))
        email = request.form.get("email", "").strip().lower()
        senha = request.form.get("senha", "")
        if login_bloqueado(email):           
            faltam = int(erros_de_login[email][1] + TEMPO_BLOQUEADO - time.time()) + 1
            flash(f"Muitas tentativas. Espere {faltam} segundos.", "erro")
            return render_template("login.html", csrf_token=gerar_token_csrf(), email=email)   # nem confere a senha

        usuario = buscar_por_email(email)

        if usuario and check_password_hash(usuario["senha_hash"], senha):
            session.clear()
            erros_de_login.pop(email, None)  # acertou: zera os erros
            if duas_etapas_ativa(usuario["id"]) and not navegador_lembrado(usuario["id"]):   #
                criar_codigo(usuario["id"])         
                session["pendente_id"] = usuario["id"]   
                return redirect(url_for("login_codigo"))

            session["usuario_id"] = usuario["id"]
            return redirect(url_for("dashboard"))
        registrar_erro(email)                # anota mais um erro
        flash("E-mail ou senha incorretos.", "erro")

    return render_template("login.html", csrf_token=gerar_token_csrf(), email=email)

@app.route("/dashboard")
def dashboard():
    usuario = buscar_por_id(session.get("usuario_id"))

    if usuario is None:
        flash("Entre para acessar essa página.", "erro")
        return redirect(url_for("login"))

    return render_template("dashboard.html", usuario=usuario, csrf_token=gerar_token_csrf())


@app.route("/register", methods=["GET", "POST"])
def register():
    if buscar_por_id(session.get("usuario_id")):
        return redirect(url_for("dashboard"))

    nome = ""
    email = ""

    if request.method == "POST":
        if not csrf_valido():
            flash("Sua sessão expirou. Tente novamente.", "erro")
            return redirect(url_for("login"))
        nome = " ".join(request.form.get("nome", "").split())
        email = request.form.get("email", "").strip().lower()
        senha = request.form.get("senha", "")
        confirmar = request.form.get("confirmar", "")

        if not nome or not email or not senha:
            flash("Preencha todos os campos.", "erro")
        elif not re.fullmatch(r"[A-Za-zÀ-ÖØ-öø-ÿ ]{2,50}", nome):
            flash("O nome deve ter de 2 a 50 letras, sem números ou símbolos.", "erro")
        elif not re.fullmatch(r"[^@\s]+@([a-z]+\.)+(com|net|org|br)", email):
            flash("Digite um email válido", "erro")
        elif len(senha) < 8:
            flash("A senha precisa ter pelo menos 8 caracteres.", "erro")
        elif senha != confirmar:
            flash("As senhas não são iguais.", "erro")
        elif senha.lower() in SENHAS_FRACAS:
            flash("Essa senha é muito fácil de adivinhar. Escolha outra.", "erro")        
        elif not cadastrar_usuario(nome, email, generate_password_hash(senha)):
            flash("Este e-mail já está cadastrado.", "erro")
        else:
            flash("Conta criada! Agora é só entrar.", "sucesso")
            return redirect(url_for("login"))

    return render_template("register.html", csrf_token=gerar_token_csrf(), nome = nome, email = email)

@app.route("/trocar-senha", methods=["GET", "POST"])
def trocar_senha():
    usuario = buscar_por_id(session.get("usuario_id"))

    if usuario is None:
        flash("Entre para acessar essa página.", "erro")
        return redirect(url_for("login"))

    if request.method == "POST":
        if not csrf_valido():
            flash("Sua sessão expirou. Tente novamente.", "erro")
            return redirect(url_for("trocar_senha"))
        atual = request.form.get("atual", "")
        senha = request.form.get("senha", "")
        confirmar = request.form.get("confirmar", "")

        if not check_password_hash(usuario["senha_hash"], atual):
            flash("A senha atual está incorreta.", "erro")
        elif len(senha) < 8:
            flash("A senha precisa ter pelo menos 8 caracteres.", "erro")
        elif senha != confirmar:
            flash("As senhas não são iguais.", "erro")
        elif senha.lower() in SENHAS_FRACAS:
            flash("Essa senha é muito fácil de adivinhar. Escolha outra.", "erro")
        else:
            atualizar_senha(usuario["id"], generate_password_hash(senha))
            flash("Senha trocada!", "sucesso")
            return redirect(url_for("dashboard"))

    return render_template("trocar_senha.html", csrf_token=gerar_token_csrf())

@app.route("/conta")
def conta():
    usuario = buscar_por_id(session.get("usuario_id"))

    if usuario is None:
        flash("Entre para acessar essa página.", "erro")
        return redirect(url_for("login"))

    return render_template("conta.html", usuario=usuario)

def enviar_codigo(destino, codigo):
    mensagem = EmailMessage()                               
    mensagem["Subject"] = "Verificação 2FA do Authly"          
    mensagem["From"] = app.config["EMAIL_REMETENTE"]        
    mensagem["To"] = destino                              
    mensagem.set_content(f"O código de autenticação é: {codigo} \nEle vale por 10 minutos.") 

    with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=10) as servidor:  
        servidor.login(app.config["EMAIL_REMETENTE"], app.config["EMAIL_SENHA"])   
        servidor.send_message(mensagem)                     

def criar_codigo(usuario_id):
    codigo = f"{secrets.randbelow(1000000):06d}" #sorteia 
    salvar_codigo(usuario_id, generate_password_hash(codigo), time.time() + 600)
    usuario = buscar_por_id(usuario_id)        

    try:                                       
        enviar_codigo(usuario["email"], codigo)
    except (smtplib.SMTPException, OSError):   
        flash("Não consegui enviar o e-mail. Tente de novo.", "erro")

def codigo_correto(usuario_id, digitado):
    salvo = buscar_codigo(usuario_id)

    if salvo is None or time.time() > salvo["expira_em"] or salvo["tentativas"] >= 5:
        return False

    if not check_password_hash(salvo["codigo_hash"], digitado):
        somar_tentativa(usuario_id)
        return False

    apagar_codigo(usuario_id)
    return True

@app.route("/duas-etapas", methods=["GET", "POST"])
def duas_etapas():
    usuario = buscar_por_id(session.get("usuario_id"))

    if usuario is None:
        flash("Entre para acessar essa página.", "erro")
        return redirect(url_for("login"))

    ativa = duas_etapas_ativa(usuario["id"])

    if request.method == "POST":
        if not csrf_valido(): #só entra quem tiver logado
            flash("Sua sessão expirou. Tente novamente.", "erro")
            return redirect(url_for("duas_etapas"))

        if not ativa:
            criar_codigo(usuario["id"])
            return redirect(url_for("confirmar_duas_etapas"))

        if check_password_hash(usuario["senha_hash"], request.form.get("senha", "")):
            desativar_duas_etapas(usuario["id"])
            flash("Verificação em duas etapas desativada.", "sucesso")
            return redirect(url_for("dashboard"))

        flash("Senha incorreta.", "erro")

    return render_template("duas_etapas.html", ativa=ativa, csrf_token=gerar_token_csrf())

@app.route("/duas-etapas/confirmar", methods=["GET", "POST"])
def confirmar_duas_etapas():
    usuario = buscar_por_id(session.get("usuario_id"))

    if usuario is None:
        flash("Entre para acessar essa página.", "erro")
        return redirect(url_for("login"))

    if request.method == "POST":
        if not csrf_valido():
            flash("Sua sessão expirou. Tente novamente.", "erro")
            return redirect(url_for("duas_etapas"))

        if codigo_correto(usuario["id"], request.form.get("codigo", "").strip()):
            ativar_duas_etapas(usuario["id"])
            flash("Verificação em duas etapas ativada!", "sucesso")
            return redirect(url_for("dashboard"))

        flash("Código incorreto ou expirado.", "erro")

    return render_template("codigo.html", acao=url_for("confirmar_duas_etapas"), pode_lembrar=False, csrf_token=gerar_token_csrf())

@app.route("/login/codigo", methods=["GET", "POST"]) 
def login_codigo():
    usuario = buscar_por_id(session.get("pendente_id"))   
    if usuario is None:                         
        return redirect(url_for("login"))        

    if request.method == "POST":                 
        if not csrf_valido():                   
            flash("Sua sessão expirou. Tente novamente.", "erro")
            return redirect(url_for("login"))

        if codigo_correto(usuario["id"], request.form.get("codigo", "").strip()):   
            session.clear()                  
            session["usuario_id"] = usuario["id"]   
            resposta = redirect(url_for("dashboard"))  

            if request.form.get("lembrar"):           
                cookie = assinador().dumps(usuario["id"]) 
                resposta.set_cookie("lembrar", cookie, max_age=TRINTA_DIAS, httponly=True, samesite="Lax") 
            return resposta

        flash("Código incorreto ou expirado.", "erro")

    return render_template("codigo.html", acao=url_for("login_codigo"), pode_lembrar=True, csrf_token=gerar_token_csrf())   # mostra a tela do código

@app.route("/reenviar-codigo", methods=["POST"])    
def reenviar_codigo():
    pendente = session.get("pendente_id")          
    usuario_id = pendente or session.get("usuario_id")   

    if buscar_por_id(usuario_id) is None:          
        return redirect(url_for("login"))

    if not csrf_valido():                            
        flash("Sua sessão expirou. Tente novamente.", "erro")
        return redirect(url_for("login"))

    salvo = buscar_codigo(usuario_id)               
    if salvo and salvo["expira_em"] - time.time() > 540:   
        faltam = int(salvo["expira_em"] - time.time() - 540) + 1
        flash(f"Espere {faltam}s para pedir outro código.", "erro")
    else:
        criar_codigo(usuario_id)                     
        flash("Geramos um novo código. Confira seu e-mail e o spam.", "sucesso")

    if pendente:                                   
        return redirect(url_for("login_codigo"))
    return redirect(url_for("confirmar_duas_etapas"))

@app.route("/excluir-conta", methods=["GET", "POST"])     
def excluir_conta():
    usuario = buscar_por_id(session.get("usuario_id"))   

    if usuario is None:
        flash("Entre para acessar essa página.", "erro")  
        return redirect(url_for("login"))

    if request.method == "POST":
        if not csrf_valido():                             
            flash("Sua sessão expirou. Tente novamente.", "erro")   
            return redirect(url_for("excluir_conta"))

        if check_password_hash(usuario["senha_hash"], request.form.get("senha", "")):
            excluir_usuario(usuario["id"])                
            session.clear()
            flash("Sua conta foi excluída.", "sucesso")
            return redirect(url_for("login"))

        flash("Senha incorreta.", "erro")                 

    return render_template("excluir_conta.html", csrf_token=gerar_token_csrf())   # 4 espaços

@app.route("/logout", methods =["POST"])
def logout():
    if not csrf_valido():
        flash("Sua sessão expirou. Tente novamente.", "erro")
        return redirect(url_for("login"))
    session.clear()
    flash("Você saiu da sua conta.", "sucesso")
    return redirect(url_for("login"))


if __name__ == "__main__":
    app.run(debug=False)

