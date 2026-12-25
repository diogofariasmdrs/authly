from flask import Flask

app = Flask(__name__,  #onde ta o html / css
template_folder="../frontend/templates",
static_folder="../frontend/static",
)

@app.route("/")
def home():
    return "Authly no ar"

if __name__ == "__main__":
    app.run(debug=True)