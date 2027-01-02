#!/usr/bin/env python3
"""Gera candidatos a exercícios de "tensão de peões" e grava em JSONL.

O Stockfish joga partidas contra si mesmo a partir de aberturas conhecidas. Em cada
posição, os lances de peão que oferecem uma troca (peão contra peão) são analisados em
todas as respostas. Só fica se uma das três decisões for claramente melhor:
  c = capturar com o peão, a = avançar o peão que podia capturar, i = ignorar.

Com --cursos, as partidas partem das linhas de src/data/courses.js e só valem posições em que joga a
cor treinada no curso: as estruturas são as que aparecem nas aberturas do usuário.

A análise aqui é rápida: passe a saída por conferir-taticas.py antes de montar.

Uso: pip install chess; python3 tools/gerar-taticas.py --minutos 20 --saida cand.jsonl [--cursos]
"""
import argparse, json, math, random, shutil, subprocess, time
from multiprocessing import Process, Lock
from pathlib import Path
import chess, chess.engine

ROOT = Path(__file__).resolve().parent.parent
SF = shutil.which("stockfish") or "/usr/games/stockfish"

def win(cp):  # chance de pontuar (0..1) a partir de centipeões, como no Lichess
    return 1 / (1 + math.exp(-0.00368208 * max(-1000, min(1000, cp))))

def course_lines():
    js = 'import("./src/data/courses.js").then(m=>console.log(JSON.stringify(m.OPENING_COURSES.flatMap(c=>c.lines.map(l=>({c:c.id,w:c.color==="w",m:l.moves.split(" ")}))))))'
    return json.loads(subprocess.run(["node", "--input-type=module", "-e", js], cwd=ROOT, capture_output=True, text=True, check=True).stdout)

def score(info, color):
    return info["score"].pov(color).score(mate_score=10000)

def pawn_takes(b):
    return [m for m in b.legal_moves if b.piece_type_at(m.from_square) == chess.PAWN
            and (b.is_en_passant(m) or b.piece_type_at(m.to_square) == chess.PAWN)]

def offered(b, last):
    """Capturas de peão que o último lance (de peão) do adversário passou a permitir."""
    return [m for m in pawn_takes(b) if m.to_square == last.to_square or b.is_en_passant(m)]

def classify(b, m, fronts):
    if m in pawn_takes(b): return "c"
    if m.from_square in fronts and not b.is_capture(m): return "a"
    return "i"

def phase(b):
    val = {chess.KNIGHT: 3, chess.BISHOP: 3, chess.ROOK: 5, chess.QUEEN: 9}
    npm = sum(val.get(p.piece_type, 0) for p in b.piece_map().values())
    if npm <= 26: return "final"
    return "abertura" if b.ply() < 24 and npm >= 50 else "meio"

def evaluate(eng, b, limit):
    """Avalia todos os lances legais; devolve {lance: cp do ponto de vista de quem joga}."""
    n = b.legal_moves.count()
    return {i["pv"][0]: score(i, b.turn) for i in eng.analyse(b, limit, multipv=n) if i.get("pv")}

def by_cat(b, ev, fronts):
    best = {}
    for m, cp in ev.items():
        k = classify(b, m, fronts)
        if k not in best or cp > best[k][1]: best[k] = (m, cp)
    return best

def interesting(b, last, ev, gap):
    fronts = {m.from_square for m in offered(b, last)}
    cats = by_cat(b, ev, fronts)
    if "c" not in cats or "i" not in cats: return None
    rank = sorted(cats.items(), key=lambda kv: -kv[1][1])
    (k, (m, cp)), (_, (_, cp2)) = rank[0], rank[1]
    if win(cp) - win(cp2) < gap or not -100 <= cp <= 700: return None
    # tomar o peão oferecido com uma peça não é nenhuma das três decisões
    if k == "i" and m.to_square == last.to_square: return None
    # ganhar ou trocar uma peça não treina a decisão sobre os peões
    if k == "i" and b.is_capture(m) and b.piece_type_at(m.to_square) != chess.PAWN: return None
    ok = [x for x, v in ev.items() if win(cp) - win(v) <= 0.04]
    if len(ok) > 3: return None
    return k, m, cp, win(cp) - win(cp2), fronts

def examine(eng, b, last, only, seen, rnd, before):
    """Analisa a posição depois da oferta `last`; devolve o registro ou None."""
    key = b.board_fen()
    if key in seen or b.is_check() or b.is_game_over() or not offered(b, last): return None
    seen.add(key)
    # filtro rápido: o melhor lance é de uma decisão procurada e a oferta não é um erro grosseiro
    quick = eng.analyse(b, chess.engine.Limit(depth=8))
    fronts = {m.from_square for m in offered(b, last)}
    if not quick.get("pv") or classify(b, quick["pv"][0], fronts) not in only: return None
    if win(before) - win(-score(quick, b.turn)) > 0.15: return None
    r = interesting(b, last, evaluate(eng, b, chess.engine.Limit(depth=10)), 0.08)
    # capturas são muito mais comuns: guarda só parte delas para equilibrar
    if not r or r[0] not in only or (r[0] == "c" and len(only) > 1 and rnd.random() < 0.6): return None
    ev = evaluate(eng, b, chess.engine.Limit(depth=14, time=4))
    r = interesting(b, last, ev, 0.08)
    if not r or r[0] not in only: return None
    k, _, _, _, fronts = r
    lines = {}
    for kk, (mv, _) in by_cat(b, ev, fronts).items():
        i = eng.analyse(b, chess.engine.Limit(depth=16, time=2), root_moves=[mv])
        lines[kk] = {"cp": score(i, b.turn), "pv": [x.uci() for x in i["pv"]]}
    gap = min(win(lines[k]["cp"]) - win(v["cp"]) for kk, v in lines.items() if kk != k)
    if gap < 0.08: return None
    prev = b.copy(); prev.pop()
    return {"fen": prev.fen(), "last": last.uci(), "cat": k, "phase": phase(b), "ply": b.ply(),
            "gap": round(gap, 3), "lines": lines, "evals": {x.uci(): v for x, v in ev.items()}}

def start_course(rnd, lines):
    """Posição de partida dentro de uma linha de um curso sorteado."""
    c = rnd.choice(sorted({l["c"] for l in lines}))
    l = rnd.choice([l for l in lines if l["c"] == c])
    b = chess.Board()
    for san in l["m"][:rnd.randint(min(7, len(l["m"])), len(l["m"]))]: b.push_san(san)
    return b, l

def start_book(rnd, book):
    b, want = chess.Board(), rnd.randint(4, 12)
    while b.ply() < want:
        opts = []
        for m in b.legal_moves:
            b.push(m)
            if " ".join(b.fen().split()[:3]) + " -" in book: opts.append(m)
            b.pop()
        if not opts: break
        b.push(rnd.choice(opts))
    return b, None

def worker(idx, seconds, out, lock, seed, only, courses):
    rnd = random.Random(seed * 1000 + idx)
    lines = course_lines() if courses else None
    book = None if courses else json.loads((ROOT / "openings.json").read_text())["n"]
    eng = chess.engine.SimpleEngine.popen_uci(SF)
    eng.configure({"Threads": 1, "Hash": 128})
    end, seen = time.time() + seconds, set()
    while time.time() < end:
        b, line = start_course(rnd, lines) if courses else start_book(rnd, book)
        wait = 0  # depois de um exercício, espera a posição mudar bastante antes do próximo
        while not b.is_game_over(claim_draw=True) and b.ply() < 160 and time.time() < end:
            infos = eng.analyse(b, chess.engine.Limit(depth=8), multipv=4)
            top = score(infos[0], b.turn)
            if abs(top) > 900: break
            w = [math.exp((score(i, b.turn) - top) / 20) for i in infos]
            m = rnd.choices([i["pv"][0] for i in infos], w)[0]
            wait -= 1
            # no curso, quem responde à oferta tem de ser a cor treinada
            search = wait <= 0 and (not line or b.turn != line["w"])
            # todas as ofertas de troca plausíveis nesta posição, não só a que foi jogada
            for off in [x for x in b.legal_moves if search and b.piece_type_at(x.from_square) == chess.PAWN]:
                if time.time() > end: break
                b.push(off)
                rec = examine(eng, b, off, only, seen, rnd, top)
                b.pop()
                if rec:
                    wait = 24
                    if line and rec["phase"] != "final": rec["course"] = line["c"]
                    with lock, open(out, "a") as f: f.write(json.dumps(rec) + "\n")
                    break
            b.push(m)
    eng.quit()

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--minutos", type=float, default=20)
    ap.add_argument("--saida", default="candidatos.jsonl")
    ap.add_argument("--processos", type=int, default=4)
    ap.add_argument("--semente", type=int, default=1)
    ap.add_argument("--decisoes", default="cai", help="gera só estas decisões; 'a' é a mais rara")
    ap.add_argument("--cursos", action="store_true", help="parte das linhas de src/data/courses.js")
    a = ap.parse_args()
    lock = Lock()
    ps = [Process(target=worker, args=(i, a.minutos * 60, a.saida, lock, a.semente, a.decisoes, a.cursos)) for i in range(a.processos)]
    [p.start() for p in ps]; [p.join() for p in ps]
