

from flask import Flask, flash, redirect, render_template, request, url_for
from database import criar_tabela

app = Flask(__name__,  #onde ta o html / css
template_folder="../frontend/templates",
static_folder="../frontend/static",
)
app.config.from_pyfile("instance/config.py")
criar_tabela()

@app.route("/")
def home():
    return redirect(url_for("login"))

@app.route("/login")
def login():
    return render_template("login.html")

@app.route("/register", methods=["GET", "POST"])
def register():
    if request.method == "POST":
        nome = request.form.get("nome", "")
        email = request.form.get("email", "").strip().lower()
        senha = request.form.get("senha", "")

        if not nome or not email or not senha:
            flash("Preencha todos os campos.", "erro")
        elif "@" not in email:
            flash("Digite um email válido", "erro")
        elif len(senha) < 8:
            flash("A senha precisa ter pelo menos 8 caracteres.", "erro")
        else:
            flash("Dados válidos!", "sucesso")

    return render_template("register.html")

if __name__ == "__main__":
    app.run(debug=True)