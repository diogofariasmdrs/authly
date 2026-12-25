from flask import Flask, redirect, render_template, request, url_for

app = Flask(__name__,  #onde ta o html / css
template_folder="../frontend/templates",
static_folder="../frontend/static",
)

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
        email = request.form.get("email", "")
        senha = request.form.get("senha", "")
        print("Recebi:", nome, email)

    return render_template("register.html")

if __name__ == "__main__":
    app.run(debug=True)