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