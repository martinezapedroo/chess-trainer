#!/usr/bin/env python3
"""Escolhe os melhores exercícios conferidos e escreve o JSON usado pelo site.

As explicações de cada decisão saem só de fatos verificados no tabuleiro e nas linhas do
Stockfish (quem retoma, o que a resposta captura ou ataca, saldo de material). A lição de cada
exercício é escrita à mão em tools/taticas-licoes.txt, uma por linha: "id | motivo | texto".

Uso: python3 tools/montar-taticas.py conferidos1.jsonl [conferidos2.jsonl ...] [--rascunho]
  Só entram exercícios com lição. --rascunho lista os escolhidos, com ou sem lição, sem escrever o JSON.
"""
import hashlib, json, math, sys
from pathlib import Path
import chess

ROOT = Path(__file__).resolve().parent.parent
OUT, LESSONS = ROOT / "tactics-tensao-peoes.json", ROOT / "tools/taticas-licoes.txt"
P, N, B, R, Q, K = range(1, 7)
VAL = {P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0}
NAME = {P: "o peão", N: "o cavalo", B: "o bispo", R: "a torre", Q: "a dama", K: "o rei"}
YOUR = {P: "seu peão", N: "seu cavalo", B: "seu bispo", R: "sua torre", Q: "sua dama", K: "seu rei"}
OK_LOSS = 0.04   # mesma tolerância de src/shared/evaluation.js
MIN_GAP = 0.07   # distância mínima entre a decisão certa e as outras
MAX_CAT = 60     # exercícios por decisão
sq = chess.square_name
win = lambda cp: 1 / (1 + math.exp(-0.00368208 * max(-1000, min(1000, cp))))

def material(b, c):
    return sum(VAL[p.piece_type] * (1 if p.color == c else -1) for p in b.piece_map().values())

def join(xs):
    return xs[0] if len(xs) == 1 else ", ".join(xs[:-1]) + " e " + xs[-1]

def quiet_cut(b, pv):
    """Corta a linha num ponto calmo: sem captura nem xeque no lance final e nos dois seguintes."""
    b, noisy = b.copy(), []
    for m in pv:
        noisy.append(b.is_capture(m) or bool(m.promotion)); b.push(m); noisy[-1] = noisy[-1] or b.is_check()
    for n in range(3, min(len(pv) - 1, 14)):
        if not any(noisy[n - 1:n + 2]): return pv[:max(n, 4)], True
    if b.is_checkmate(): return pv, True
    return pv[:8], False

def is_passed(b, s, c):
    f, r = chess.square_file(s), chess.square_rank(s)
    return not any(abs(chess.square_file(x) - f) <= 1 and (chess.square_rank(x) > r if c else chess.square_rank(x) < r)
                   for x in b.pieces(P, not c))

def amount(v):
    v = abs(v)
    return {1: "um peão", 2: "dois peões", 3: "uma peça leve", 5: "uma torre", 9: "uma dama"}.get(v, "material")

def state(cp):
    if cp > 9000: return "dá mate"
    if cp < -9000: return "leva mate"
    for lim, t in ((500, "fica com posição ganha"), (200, "fica com grande vantagem"), (70, "fica com vantagem"),
                   (-70, "fica com posição equilibrada"), (-200, "fica em desvantagem"), (-500, "fica em grande desvantagem")):
        if cp >= lim: return t
    return "fica com posição perdida"

def outcome(d, cp):
    """Junta saldo de material e avaliação sem se contradizer."""
    end = state(cp)
    if not d or abs(cp) > 9000: return f"No fim, você {end}."
    if d > 0: return f"Você ganha {amount(d)}" + (f", mas {end}." if cp < 70 else f" e {end}.")
    if cp >= 70: return f"Você entrega {amount(d)}, mas {end}."
    return f"Você perde {amount(d)}" + (f", mas {end}." if cp >= -70 else f" e {end}.")

def answer(a, r, at):
    """Descreve a resposta r do adversário na posição a, depois de um lance que chegou em `at`."""
    me, t, san = not a.turn, a.copy(), a.san(r)
    mover = a.piece_type_at(r.from_square); t.push(r)
    if t.is_checkmate(): return f"Ele responde {san}, mate."
    if a.is_castling(r): return "Ele responde com o roque."
    chk = " com xeque" if t.is_check() else ""
    if a.is_capture(r):
        vt = a.piece_type_at(r.to_square) or P
        if r.to_square == at: return f"Ele captura {YOUR[vt]} com {NAME[mover]}{chk}: {san}."
        return f"Ele responde {san} e captura {YOUR[vt]} em {sq(r.to_square)}{chk}."
    new = [s for s in t.attacks(r.to_square) if t.color_at(s) == me and s not in a.attacks(r.from_square)
           and t.piece_type_at(s) != K and (VAL[t.piece_type_at(s)] > VAL[mover] or not t.attackers(me, s))]
    if chk: return f"Ele responde {san}, com xeque" + (f", e ataca {join([YOUR[t.piece_type_at(s)] + ' em ' + sq(s) for s in new[:2]])}." if new else ".")
    if new: return f"Ele responde {san} e ataca {join([YOUR[t.piece_type_at(s)] + ' em ' + sq(s) for s in new[:2]])}."
    return f"A melhor resposta dele é {san}."

def explain(b, last, fronts, cat, pv, cp):
    me, m = b.turn, pv[0]
    a = b.copy(); a.push(m)
    if a.is_checkmate(): return f"{b.san(m)} é xeque-mate."
    pt, facts, reply = a.piece_type_at(m.to_square), [], pv[1] if len(pv) > 1 else None
    hits = [s for s in a.attacks(m.to_square) if a.color_at(s) == (not me)]
    if cat in "ca":
        targets = [s for s in hits if a.piece_type_at(s) not in (P, K)]
        ahead = m.to_square + (8 if me else -8)
        if cat == "c" and b.is_en_passant(m): facts.append("É uma captura en passant: só vale neste lance.")
        if m.promotion: facts.append("O peão é promovido.")
        elif a.is_check(): facts.append("O lance dá xeque.")
        if targets and not m.promotion:
            facts.append(f"O peão passa a atacar {join([NAME[a.piece_type_at(s)] + ' em ' + sq(s) for s in targets])}.")
        elif not m.promotion and is_passed(a, m.to_square, me) and not (reply and reply.to_square == m.to_square):
            facts.append(f"O peão em {sq(m.to_square)} fica passado.")
        elif cat == "a" and 0 <= ahead < 64 and a.piece_at(ahead) == chess.Piece(P, not me):
            facts.append(f"O peão trava o peão dele em {sq(ahead)}.")
        elif cat == "c" and not any(x.to_square == m.to_square for x in a.legal_moves):
            facts.append(f"Ele não consegue retomar em {sq(m.to_square)}.")
    else:
        mover = b.piece_type_at(m.from_square)
        if b.is_castling(m): facts.append("Você faz o roque.")
        elif b.is_capture(m):
            facts.append(f"{b.san(m)} captura {NAME[b.piece_type_at(m.to_square) or P]} em {sq(m.to_square)}" + (" com xeque." if a.is_check() else "."))
        elif a.is_check(): facts.append(f"{b.san(m)} dá xeque.")
        targets = [s for s in hits if a.piece_type_at(s) != K and s not in b.attacks(m.from_square)
                   and (VAL[a.piece_type_at(s)] > VAL[pt] or not a.attackers(not me, s))]
        if targets and not b.is_castling(m):
            facts.append(f"{b.san(m)} ataca {join([NAME[a.piece_type_at(s)] + ' em ' + sq(s) for s in targets])}.")
        cheap = [s for s in b.attackers(not me, m.from_square) if VAL[b.piece_type_at(s)] < VAL[mover] and b.piece_type_at(s) != K]
        if cheap and mover != K: facts.append(f"O lance tira {YOUR[mover]} de {sq(m.from_square)}, que estava sob ataque.")
        for f in fronts:
            if b.attackers(not me, f) and len(a.attackers(me, f)) > len(b.attackers(me, f)) and a.color_at(f) == me:
                facts.append(f"O lance reforça o peão em {sq(f)}, que o adversário pode capturar."); break
    facts = facts[:1]
    if reply: facts.append(answer(a, reply, m.to_square))
    line, calm = quiet_cut(b, pv)
    e = b.copy(); [e.push(x) for x in line]
    return " ".join(facts + [outcome(material(e, me) - material(b, me) if calm else 0, cp)])

def classify(b, u, fronts, last):
    m = chess.Move.from_uci(u)
    if b.piece_type_at(m.from_square) == P:
        if b.is_en_passant(m) or b.piece_type_at(m.to_square) == P: return "c"
        if m.from_square in fronts and not b.is_capture(m): return "a"
    return "i"

def build(rec):
    """Devolve (exercício, None) ou (None, motivo da recusa)."""
    b = chess.Board(rec["fen"]); last = chess.Move.from_uci(rec["last"]); last_san = b.san(last); b.push(last)
    fronts = sorted({m.from_square for m in b.legal_moves if b.piece_type_at(m.from_square) == P
                     and (b.is_en_passant(m) or m.to_square == last.to_square)})
    cat, ev, sol = rec["cat"], rec["evals"], rec["lines"][rec["cat"]]["pv"][0]
    top = max(ev.values()); cats = {u: classify(b, u, fronts, last) for u in ev}
    if len(ev) != b.legal_moves.count(): return None, "lances faltando"
    if win(top) - win(ev[sol]) > 0.02: return None, "a solução não é mais o melhor lance"
    if ev[sol] < -60: return None, "a melhor defesa ainda é ruim"
    others = [(c, u) for u, c in ev.items() if cats[u] != cat]
    if not others: return None, "sem alternativa"
    gap = win(ev[sol]) - win(max(others)[0])
    if gap < MIN_GAP: return None, f"outra decisão quase tão boa ({max(others)[1]})"
    first = chess.Move.from_uci(sol)
    # ganhar ou trocar uma peça não treina a decisão sobre os peões
    if cat == "i" and b.is_capture(first) and b.piece_type_at(first.to_square) != P: return None, "ganha peça"
    if cat == "i" and sum(win(top) - win(c) <= OK_LOSS for u, c in ev.items() if cats[u] == cat) > 4: return None, "muitos lances servem"
    lines = {}
    for k, v in rec["lines"].items():
        pv = [chess.Move.from_uci(x) for x in v["pv"]]
        cut, _ = quiet_cut(b, pv); t, sans = b.copy(), []
        if len(cut) < 4 and abs(v["cp"]) < 9000: return None, "linha curta"
        for m in cut: sans.append(t.san(m)); t.push(m)
        lines[k] = {"uci": pv[0].uci(), "cp": v["cp"], "pv": sans, "why": explain(b, last, fronts, k, pv, v["cp"])}
    replies = {}
    for u, r in rec["replies"].items():
        a = b.copy(); a.push_uci(u)
        if r: replies[u] = a.san(chess.Move.from_uci(r[0]))
    # dificuldade: diferença entre as decisões, lance que ataca ou dá xeque, e se o motor vê logo
    a = b.copy(); a.push(first)
    hard = (gap < 0.25) + (gap < 0.13) + (rec["seen"] > 2) + (rec["seen"] > 6)
    direct = a.is_check() or b.is_capture(first) or any(a.color_at(s) == a.turn and a.piece_type_at(s) not in (P, K) for s in a.attacks(first.to_square))
    lvl = 1 if hard - direct <= 0 else 2 if hard - direct == 1 else 3
    p = {"id": hashlib.sha1((b.fen()).encode()).hexdigest()[:8], "fen": rec["fen"], "last": rec["last"], "lastSan": last_san,
         "phase": rec["phase"], "lvl": lvl, "cat": cat, "fronts": [sq(f) for f in fronts], "lines": lines, "evals": ev, "replies": replies}
    if rec.get("course"): p["course"] = rec["course"]
    return p, None

def twins(p, q):
    """Mesma lição na mesma estrutura: posições tiradas da mesma partida, por exemplo."""
    if p["cat"] != q["cat"]: return False
    a, b = ({(s, str(x)) for s, x in chess.Board(z["fen"]).piece_map().items()} for z in (p, q))
    return len(a ^ b) <= 16 and len({x for x in a ^ b if x[1] in "pP"}) <= 6

if __name__ == "__main__":
    draft, files = "--rascunho" in sys.argv, [x for x in sys.argv[1:] if x[0] != "-"]
    lessons = {l.split("|")[0].strip(): [x.strip() for x in l.split("|", 2)[1:]] for l in LESSONS.read_text().splitlines() if "|" in l and l[0] != "#"} if LESSONS.exists() else {}
    out, why, used = [], {}, dict.fromkeys("cai", 0)
    for r in (json.loads(l) for f in files for l in open(f)):
        p, no = build(r)
        if p and any(twins(p, q) for q in out): no = "parecido com outro"
        if p and not no and not draft and p["id"] not in lessons: no = "sem lição"
        if p and not no and used[p["cat"]] >= MAX_CAT: no = "decisão já completa"
        if no: why[no.split(" (")[0]] = why.get(no.split(" (")[0], 0) + 1; continue
        used[p["cat"]] += 1
        if p["id"] in lessons: p["motif"], p["lesson"] = lessons[p["id"]]
        out.append(p)
    count = lambda k: {v: sum(p.get(k) == v for p in out) for v in sorted({p.get(k) for p in out}, key=str)}
    print(len(out), "exercícios", count("cat"), count("phase"), count("lvl"), count("course"), "\nrecusados:", why)
    unknown = set(lessons) - {p["id"] for p in out}
    if unknown: print("lições sem exercício:", *sorted(unknown))
    if draft:
        for p in out: print(json.dumps(p, ensure_ascii=False))
    else:
        OUT.write_text("[\n" + ",\n".join(json.dumps(p, ensure_ascii=False, separators=(",", ":")) for p in out) + "\n]\n")
