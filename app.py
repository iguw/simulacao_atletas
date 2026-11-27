"""Servidor local do seminário. Execute com Python 3.10 ou posterior."""
import json
import csv
import webbrowser
from functools import partial
from http.server import HTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Timer
from urllib.parse import urlsplit
from km import DATA, ler, painel, validar

RAIZ = Path(__file__).resolve().parent
LIMITE = 5_000_000


class Projeto(SimpleHTTPRequestHandler):
    def resposta(self, objeto, status=200):
        corpo = json.dumps(objeto, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(corpo)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(corpo)

    def do_GET(self):
        rota = urlsplit(self.path).path
        if rota == "/api/painel":
            self.resposta(painel(self.server.linhas, self.server.fonte))
        elif rota == "/api/modelo":
            conteudo = DATA.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/csv; charset=utf-8")
            self.send_header("Content-Disposition", 'attachment; filename="atletas_simulados.csv"')
            self.send_header("Content-Length", str(len(conteudo)))
            self.end_headers()
            self.wfile.write(conteudo)
        else:
            super().do_GET()

    def do_POST(self):
        rota = urlsplit(self.path).path
        if rota not in {"/api/usar-exemplo", "/api/upload", "/api/atleta"}:
            self.resposta({"erro": "Rota inexistente."}, 404)
            return
        try:
            if rota == "/api/usar-exemplo":
                linhas, fonte = base_exemplo()
            else:
                tamanho = int(self.headers.get("Content-Length", 0))
                if tamanho <= 0 or tamanho > LIMITE:
                    raise ValueError("Envie um arquivo de até 4 MB.")
                corpo = json.loads(self.rfile.read(tamanho))
                if not isinstance(corpo, dict):
                    raise ValueError("Solicitação inválida.")
                if rota == "/api/upload":
                    if not isinstance(corpo.get("texto"), str) or not isinstance(corpo.get("nome"), str):
                        raise ValueError("Selecione um arquivo CSV ou JSON.")
                    fonte = corpo["nome"]
                    linhas = ler(corpo["texto"].lstrip("\ufeff"), fonte)
                else:
                    novo = validar(corpo)
                    if any(r["id"] == novo["id"] for r in self.server.linhas):
                        raise ValueError(f"O ID {novo['id']} já existe na base.")
                    linhas, fonte = [*self.server.linhas, novo], self.server.fonte
            resultado = painel(linhas, fonte)
        except (ValueError, csv.Error, IndexError) as erro:
            self.resposta({"erro": "Não foi possível ler a base." if isinstance(erro, (csv.Error, IndexError, json.JSONDecodeError)) else str(erro)}, 400)
            return
        self.server.linhas, self.server.fonte = linhas, fonte
        self.resposta(resultado)


def base_exemplo():
    return ler(DATA.read_text(encoding="utf-8-sig"), DATA.name), "Base simulada · semente 42"


def servidor(porta=8000):
    app = HTTPServer(("127.0.0.1", porta), partial(Projeto, directory=RAIZ / "web"))
    app.linhas, app.fonte = base_exemplo()
    return app


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--porta", type=int, default=8000)
    parser.add_argument("--sem-abrir", action="store_true")
    opcoes = parser.parse_args()
    with servidor(opcoes.porta) as app:
        url = f"http://127.0.0.1:{app.server_port}"
        print(f"Painel: {url} (Ctrl+C para encerrar)", flush=True)
        if not opcoes.sem_abrir:
            Timer(0.5, webbrowser.open, args=(url,)).start()
        try:
            app.serve_forever()
        except KeyboardInterrupt:
            pass

