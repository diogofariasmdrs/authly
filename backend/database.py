import sqlite3
from pathlib import Path

PASTA = Path(__file__).parent / "instance"
CAMINHO_BANCO = PASTA / "users.db"

def conectar():
    conexao = sqlite3.connect(CAMINHO_BANCO)
    conexao.row_factory = sqlite3.Row 
    return conexao

def criar_tabela():
    PASTA.mkdir(exist_ok=True)
    conexao = conectar()
    conexao.execute("""
    CREATE TABLE IF NOT EXISTS usuarios ( 
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    senha_hash TEXT NOT NULL
    )
    
    """)

    conexao.execute("""
    CREATE TABLE IF NOT EXISTS duas_etapas (
    usuario_id INTEGER PRIMARY KEY
    )
    """)

    conexao.execute("""
    CREATE TABLE IF NOT EXISTS codigos (
    usuario_id INTEGER PRIMARY KEY,
    codigo_hash TEXT NOT NULL,
    expira_em REAL NOT NULL,
    tentativas INTEGER NOT NULL DEFAULT 0
    )
    """)

    

    conexao.commit()
    conexao.close()



def cadastrar_usuario(nome, email, senha_hash):
    conexao = conectar()
    try:
        conexao.execute(
            "INSERT INTO usuarios (nome, email, senha_hash) VALUES (?, ?, ?)",
            (nome, email, senha_hash),
        )
        conexao.commit()
        return True
    except sqlite3.IntegrityError:
        return False
    finally:
        conexao.close()

def buscar_por_email(email):
    conexao = conectar()
    usuario = conexao.execute("SELECT * FROM usuarios WHERE email = ?", (email,)).fetchone()
    conexao.close()
    return usuario



def buscar_por_id(usuario_id):
    conexao = conectar()
    usuario = conexao.execute("SELECT * FROM usuarios WHERE id = ?", (usuario_id,)).fetchone()
    conexao.close()
    return usuario

# senha nova

def atualizar_senha(usuario_id, senha_hash):
    conexao = conectar()
    conexao.execute("UPDATE usuarios SET senha_hash = ? WHERE id = ?", (senha_hash, usuario_id))
    conexao.commit()
    conexao.close()

# verificacao em duas etapas

# verificação em duas etapas

def duas_etapas_ativa(usuario_id):
    conexao = conectar()
    linha = conexao.execute("SELECT * FROM duas_etapas WHERE usuario_id = ?", (usuario_id,)).fetchone()
    conexao.close()
    return linha is not None

def ativar_duas_etapas(usuario_id):
    conexao = conectar()
    conexao.execute("INSERT OR IGNORE INTO duas_etapas (usuario_id) VALUES (?)", (usuario_id,))
    conexao.commit()
    conexao.close()

def desativar_duas_etapas(usuario_id):
    conexao = conectar()
    conexao.execute("DELETE FROM duas_etapas WHERE usuario_id = ?", (usuario_id,))
    conexao.commit()
    conexao.close()

def salvar_codigo(usuario_id, codigo_hash, expira_em):
    conexao = conectar()
    conexao.execute(
        "INSERT OR REPLACE INTO codigos (usuario_id, codigo_hash, expira_em) VALUES (?, ?, ?)",
        (usuario_id, codigo_hash, expira_em),
    )
    # codigo novo apaga o antigo, tentativa = 0
    conexao.commit()
    conexao.close()

def buscar_codigo(usuario_id):
    conexao = conectar()
    codigo = conexao.execute("SELECT * FROM codigos WHERE usuario_id = ?", (usuario_id,)).fetchone()
    conexao.close()
    return codigo

def somar_tentativa(usuario_id):
    conexao = conectar()
    conexao.execute("UPDATE codigos SET tentativas = tentativas + 1 WHERE usuario_id = ?", (usuario_id,))
    conexao.commit()
    conexao.close()

def apagar_codigo(usuario_id):
    conexao = conectar()
    conexao.execute("DELETE FROM codigos WHERE usuario_id = ?", (usuario_id,))
    conexao.commit()
    conexao.close()


def excluir_usuario(usuario_id):
    conexao = conectar()
    conexao.execute("DELETE FROM codigos WHERE usuario_id = ?", (usuario_id,))
    conexao.execute("DELETE FROM duas_etapas WHERE usuario_id = ?", (usuario_id,))
    conexao.execute("DELETE FROM usuarios WHERE id = ?", (usuario_id,))
    conexao.commit()
    conexao.close()