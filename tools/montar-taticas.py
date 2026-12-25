#!/usr/bin/env python3
"""Escolhe os melhores candidatos de gerar-taticas.py e escreve o JSON usado pelo site.

As explicações saem só de fatos verificados no tabuleiro e nas linhas do Stockfish
(quem retoma, o que o peão ataca, saldo de material), nunca de suposições.

Uso: python3 tools/montar-taticas.py cand1.jsonl [cand2.jsonl ...]
"""
import hashlib, json, math, sys
from pathlib import Path
import chess

OUT = Path(__file__).resolve().parent.parent / "tactics-tensao-peoes.json"
P, N, B, R, Q, K = range(1, 7)
VAL = {P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0}
NAME = {P: "o peão", N: "o cavalo", B: "o bispo", R: "a torre", Q: "a dama", K: "o rei"}
YOUR = {P: "seu peão", N: "seu cavalo", B: "seu bispo", R: "sua torre", Q: "sua dama", K: "seu rei"}
sq = chess.square_name
win = lambda cp: 1 / (1 + math.exp(-0.00368208 * max(-1000, min(1000, cp))))

def material(b, c):
    return sum(VAL[p.piece_type] * (1 if p.color == c else -1) for p in b.piece_map().values())

def join(xs):
    return xs[0] if len(xs) == 1 else ", ".join(xs[:-1]) + " e " + xs[-1]

def quiet_cut(b, pv):
    """Corta a linha num ponto calmo: sem xeque nem captura no lance final ou no seguinte."""
    b, noisy = b.copy(), []
    for m in pv[:15]:
        noisy.append(b.is_capture(m) or bool(m.promotion)); b.push(m); noisy[-1] = noisy[-1] or b.is_check()
    for n in range(4, min(len(pv), 14)):
        if not noisy[n - 1] and not noisy[n]: return pv[:n], True
    if b.is_checkmate(): return pv[:15], True
    return pv[:8], False

def is_passed(b, s, c):
    f, r = chess.square_file(s), chess.square_rank(s)
    return not any(abs(chess.square_file(x) - f) <= 1 and (chess.square_rank(x) > r if c else chess.square_rank(x) < r)
                   for x in b.pieces(P, not c))

def saldo(d):
    v = abs(d)
    what = {1: "um peão", 2: "o equivalente a dois peões", 3: "o equivalente a uma peça leve", 5: "o equivalente a uma torre", 9: "o equivalente a uma dama"}.get(v, f"o equivalente a {v} peões")
    return ("ganha " if d > 0 else "perde ") + what

def state(cp):
    if cp > 9000: return "dá mate"
    if cp < -9000: return "leva mate"
    for lim, t in ((500, "fica com posição ganha"), (200, "fica com grande vantagem"), (70, "fica com vantagem"),
                   (-70, "fica com posição equilibrada"), (-200, "fica em desvantagem"), (-500, "fica em grande desvantagem")):
        if cp >= lim: return t
    return "fica com posição perdida"

def explain(b, last, fronts, cat, pv, cp):
    me, m = b.turn, pv[0]
    a = b.copy(); a.push(m)
    reply = pv[1] if len(pv) > 1 else None
    rsan = a.san(reply) if reply else None
    pt, facts = a.piece_type_at(m.to_square), []
    hits = [s for s in a.attacks(m.to_square) if a.color_at(s) == (not me)]
    taken = reply is not None and reply.to_square == m.to_square
    if a.is_checkmate(): return f"{b.san(m)} é xeque-mate."
    if cat in "ca":
        if cat == "c" and b.is_en_passant(m): facts.append("É uma captura en passant: só vale neste lance.")
        targets = [s for s in hits if a.piece_type_at(s) not in (P, K)]
        if m.promotion: facts.append("O peão é promovido.")
        elif a.is_check(): facts.append("O lance dá xeque.")
        if targets and not m.promotion:
            facts.append(f"O peão passa a atacar {join([NAME[a.piece_type_at(s)] + ' em ' + sq(s) for s in targets])}.")
        if taken:
            t = a.piece_type_at(reply.from_square)
            if cat == "c": facts.append(f"O adversário retoma com {NAME[t]} ({rsan}).")
            else: facts.append(f"O peão avançado é capturado: {rsan}.")
        else:
            if cat == "c" and not any(x.to_square == m.to_square for x in a.legal_moves):
                facts.append(f"Nenhuma peça dele pode retomar em {sq(m.to_square)}.")
            if not m.promotion and is_passed(a, m.to_square, me): facts.append(f"O peão em {sq(m.to_square)} fica passado.")
            ahead = m.to_square + (8 if me else -8)
            if cat == "a" and not targets and 0 <= ahead < 64 and a.piece_at(ahead) == chess.Piece(P, not me):
                facts.append(f"O peão trava o peão dele em {sq(ahead)}.")
            if reply: facts.append(f"A melhor resposta dele é {rsan}.")
    else:
        mover = b.piece_type_at(m.from_square)
        if b.is_castling(m): facts.append("Você faz o roque.")
        if b.is_capture(m):
            vt = b.piece_type_at(m.to_square) or P
            facts.append(f"{b.san(m)} captura {NAME[vt]} em {sq(m.to_square)}" + (" com xeque." if a.is_check() else "."))
        elif a.is_check(): facts.append(f"{b.san(m)} dá xeque.")
        targets = [s for s in hits if a.piece_type_at(s) != K and
                   (VAL[a.piece_type_at(s)] > VAL[pt] or not a.attackers(not me, s))]
        targets = [s for s in targets if s not in b.attacks(m.from_square)]
        if targets and not b.is_castling(m):
            facts.append(f"{b.san(m)} ataca {join([NAME[a.piece_type_at(s)] + ' em ' + sq(s) for s in targets])}.")
        cheap = [s for s in b.attackers(not me, m.from_square) if VAL[b.piece_type_at(s)] < VAL[mover] and b.piece_type_at(s) != K]
        if cheap and mover != K: facts.append(f"O lance tira {YOUR[mover]} de {sq(m.from_square)}, que estava sob ataque.")
        for f in fronts:
            if b.attackers(not me, f) and len(a.attackers(me, f)) > len(b.attackers(me, f)) and a.color_at(f) == me:
                facts.append(f"O lance reforça o peão em {sq(f)}, que o adversário pode capturar."); break
        if reply: facts.append(f"A melhor resposta dele é {rsan}.")
    line, calm = quiet_cut(b, pv)
    e = b.copy(); [e.push(x) for x in line]
    d = material(e, me) - material(b, me)
    end = state(cp)
    if abs(cp) > 9000 or not calm: tail = f"No fim, você {end}."
    elif d: tail = f"Na sequência, você {saldo(d)} e {end}."
    else: tail = f"O material não muda e você {end}."
    # no máximo dois fatos imediatos, mais o resultado
    return " ".join(facts[:2] + [tail])

def build(rec):
    b = chess.Board(rec["fen"]); last = chess.Move.from_uci(rec["last"]); last_san = b.san(last); b.push(last)
    takes = [m for m in b.legal_moves if b.piece_type_at(m.from_square) == P and
             (b.is_en_passant(m) or (m.to_square == last.to_square))]
    fronts = sorted({m.from_square for m in takes})
    lines = {}
    for k, v in rec["lines"].items():
        pv = [chess.Move.from_uci(x) for x in v["pv"]]
        if pv[0].promotion and pv[0].promotion != Q: return None
        cut, _ = quiet_cut(b, pv); t, sans = b.copy(), []
        if len(cut) < 4 and abs(v["cp"]) < 9000: return None
        for m in cut: sans.append(t.san(m)); t.push(m)
        lines[k] = {"uci": pv[0].uci(), "cp": v["cp"], "pv": sans, "why": explain(b, last, fronts, k, pv, v["cp"])}
    cat, ev = rec["cat"], rec["evals"]
    top = max(ev.values())
    if lines[cat]["cp"] < -110: return None
    if len(ev) != b.legal_moves.count() or win(top) - win(ev[lines[cat]["uci"]]) > 0.02: return None
    # tomar o peão oferecido com uma peça não pode ser uma boa alternativa
    if any(win(top) - win(c) <= 0.06 and u[2:4] == sq(last.to_square) and b.piece_type_at(chess.parse_square(u[:2])) != P for u, c in ev.items()): return None
    # ganhar uma peça que estava solta não treina a decisão sobre os peões
    first = chess.Move.from_uci(lines[cat]["uci"])
    if cat == "i" and b.is_capture(first) and (b.piece_type_at(first.to_square) or P) != P:
        t = b.copy(); [t.push_san(s) for s in lines[cat]["pv"]]
        if material(t, b.turn) - material(b, b.turn) >= 3: return None
    lvl = 1 if rec["gap"] >= 0.28 else 2 if rec["gap"] >= 0.15 else 3
    return {"id": hashlib.sha1((b.fen()).encode()).hexdigest()[:8], "fen": rec["fen"], "last": rec["last"], "lastSan": last_san,
            "phase": rec["phase"], "lvl": lvl, "cat": cat, "fronts": [sq(f) for f in fronts], "lines": lines, "evals": ev}

if __name__ == "__main__":
    recs = [json.loads(l) for p in sys.argv[1:] for l in open(p)]
    out, boards = [], []
    for r in recs:
        p = build(r)
        if not p: continue
        pm = {(s, str(x)) for s, x in chess.Board(p["fen"]).piece_map().items()}
        if any(len(pm ^ o) <= 6 for o in boards): continue  # quase a mesma posição
        boards.append(pm); out.append(p)
    # equilibra: nenhuma decisão passa de 1,5 vez a menos frequente
    n = {k: sum(p["cat"] == k for p in out) for k in "cai"}
    cap = max(12, int(1.5 * min(n.values()))); used = dict.fromkeys("cai", 0); keep = []
    for p in out:
        if used[p["cat"]] < cap: used[p["cat"]] += 1; keep.append(p)
    OUT.write_text("[\n" + ",\n".join(json.dumps(p, ensure_ascii=False, separators=(",", ":")) for p in keep) + "\n]\n")
    print(len(recs), "candidatos;", len(out), n, "->", len(keep), used, {f: sum(p["phase"] == f for p in keep) for f in ("abertura", "meio", "final")}, {l: sum(p["lvl"] == l for p in keep) for l in (1, 2, 3)})
