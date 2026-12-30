#!/usr/bin/env python3
"""Reanalisa a fundo os candidatos de gerar-taticas.py antes de montar-taticas.py.

Para cada exercício: os melhores lances, a melhor linha de cada decisão, a melhor resposta do
adversário a cada lance legal (o site mostra a punição do lance errado) e a menor profundidade
em que o motor já escolhe a solução (ajuda a estimar a dificuldade).

Uso: python3 tools/conferir-taticas.py entrada.jsonl saida.jsonl [--processos 4]
Pode ser interrompido e repetido: o que já está na saída não é refeito.
"""
import argparse, json, shutil
from multiprocessing import Pool
from pathlib import Path
import chess, chess.engine

SF = shutil.which("stockfish") or "/usr/games/stockfish"
TOP, LINE, REPLY, MORE = 1_200_000, 700_000, 40_000, 150_000   # nós: melhores lances, cada decisão, cada resposta, fim da linha
N = lambda n: chess.engine.Limit(nodes=n)
eng = None

def setup():
    global eng
    eng = chess.engine.SimpleEngine.popen_uci(SF); eng.configure({"Threads": 1, "Hash": 64})

def extend(b, pv, size=16):
    """O Stockfish às vezes devolve a linha cortada: continua a análise do fim dela."""
    b = b.copy(); [b.push(m) for m in pv]
    while len(pv) < size and not b.is_game_over():
        more = eng.analyse(b, N(MORE), game=4)["pv"][:4]
        if not more: break
        pv = pv + more; [b.push(m) for m in more]
    return pv[:size]

def key(r): return r["fen"] + r["last"]

def check(r):
    b = chess.Board(r["fen"]); b.push_uci(r["last"])
    sc = lambda i: i["score"].pov(b.turn).score(mate_score=10000)
    # respostas a todos os lances
    ev, rep = {}, {}
    for m in b.legal_moves:
        a = b.copy(); a.push(m)
        if a.is_game_over(): ev[m.uci()] = 10000 if a.is_checkmate() else 0; continue
        i = eng.analyse(a, N(REPLY), game=1)
        ev[m.uci()] = -i["score"].pov(a.turn).score(mate_score=10000)
        rep[m.uci()] = [x.uci() for x in i["pv"][:6]]
    # melhores lances, bem mais fundo
    for i in eng.analyse(b, N(TOP), multipv=min(5, b.legal_moves.count()), game=2):
        m = i["pv"][0].uci(); ev[m] = sc(i); rep[m] = [x.uci() for x in i["pv"][1:7]]
    lines = {}
    for k, v in r["lines"].items():
        i = eng.analyse(b, N(LINE), root_moves=[chess.Move.from_uci(v["pv"][0])], game=3)
        lines[k] = {"cp": sc(i), "pv": [x.uci() for x in extend(b, i["pv"][:16])]}
        ev[v["pv"][0]] = sc(i); rep[v["pv"][0]] = lines[k]["pv"][1:7]
    sol, seen = r["lines"][r["cat"]]["pv"][0], 0
    for d in range(1, 13):
        i = eng.analyse(b, chess.engine.Limit(depth=d), game=100 + d)
        if i["pv"][0].uci() != sol: seen = d
    return {**r, "lines": lines, "evals": ev, "replies": rep, "seen": seen + 1}

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("entrada"); ap.add_argument("saida"); ap.add_argument("--processos", type=int, default=4)
    a = ap.parse_args()
    out = Path(a.saida)
    done = {key(json.loads(l)) for l in out.open()} if out.exists() else set()
    todo = [r for r in map(json.loads, open(a.entrada)) if key(r) not in done]
    with Pool(a.processos, setup) as p, out.open("a") as f:
        for r in p.imap_unordered(check, todo):
            f.write(json.dumps(r) + "\n"); f.flush()
    print(len(todo), "conferidos")
