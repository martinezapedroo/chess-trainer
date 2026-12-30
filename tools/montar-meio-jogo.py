#!/usr/bin/env python3
"""Confere tools/meio-jogo.txt com o Stockfish e escreve middlegame.json, usado pelo site.

Para cada lance do usuário, avalia todos os lances legais: o site usa isso para aceitar outros
lances bons sem depender do motor no celular. Avaliações em centipeões, do ponto de vista do usuário.

Uso: python3 tools/montar-meio-jogo.py [--cache arquivo.json] [--so curso] [--relatorio]
  --so curso     analisa só um curso (para rodar cursos em paralelo com caches separados; não escreve o JSON)
"""
import argparse, json, math, re, subprocess, sys
from pathlib import Path
import chess, chess.engine

ROOT = Path(__file__).resolve().parent.parent
SF = "/usr/games/stockfish"
DEEP, REST, OPP = 1_000_000, 350_000, 500_000   # nós: 6 melhores, demais lances, lances do adversário
OK_LOSS = 0.04      # mesma tolerância de middlegame.js
ERR = 0.04          # queda mínima de chance para chamar de imprecisão
win = lambda cp: 1 / (1 + math.exp(-0.00368208 * max(-1000, min(1000, cp))))

def courses():
    js = 'import("./courses.js").then(m=>console.log(JSON.stringify((m.COURSES||m.default||Object.values(m)[0]).map(c=>({id:c.id,color:c.color,lines:c.lines.map(l=>({id:l.id,moves:l.moves}))})))))'
    return {c["id"]: c for c in json.loads(subprocess.run(["node", "--input-type=module", "-e", js], cwd=ROOT, capture_output=True, text=True, check=True).stdout)}

def parse():
    out = []
    for n, raw in enumerate((ROOT / "tools/meio-jogo.txt").read_text().split("\n"), 1):
        s = raw.strip()
        if not s or s[0] == "#": continue
        if s[0] == "@":
            h, th, t = [x.strip() for x in s[1:].split("|")]
            c, l = h.split()
            out.append(dict(c=c, l=l, th=th, t=t, plans=[], seq=[], end=None))
        elif s[0] in "+-":
            p = [x.strip() for x in s[1:].split("|")]
            out[-1]["plans"].append(dict(t=p[0], w=p[1], ok=s[0] == "+", probe=p[2] if len(p) > 2 else None))
        elif s[0] == "=": out[-1]["end"] = s[1:].strip()
        else:
            m = re.match(r"(\S+?)(\?)? (\S+): (.+?)(?: ## (.+))?$", s)
            if not m: sys.exit(f"linha {n}: não entendi {s!r}")
            assert bool(m[2]) == bool(m[5]), f"linha {n}: imprecisão sem explicação (ou o contrário)"
            out[-1]["seq"].append(dict(o=m[1], m=m[3], w=m[4], err=m[5]))
    return out

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--cache"); ap.add_argument("--so"); ap.add_argument("--relatorio", action="store_true")
    a = ap.parse_args()
    cache = {}
    if a.cache and Path(a.cache).exists(): cache = json.loads(Path(a.cache).read_text())
    eng = None
    def look(b, nodes, pv, moves=None):
        nonlocal eng
        k = f"{b.fen()}|{nodes}|{pv}|{','.join(sorted(m.uci() for m in moves)) if moves else ''}"
        if k not in cache:
            if not eng: eng = chess.engine.SimpleEngine.popen_uci(SF); eng.configure({"Hash": 64})
            r = eng.analyse(b, chess.engine.Limit(nodes=nodes), multipv=pv, root_moves=moves, game=object())
            cache[k] = {x["pv"][0].uci(): x["score"].pov(b.turn).score(mate_score=10000) for x in r if x.get("pv")}
        return cache[k]
    def full(b):
        top = dict(look(b, DEEP, 6)); rest = [m for m in b.legal_moves if m.uci() not in top]
        if rest:
            lo = min(top.values())      # os demais não podem ficar acima do pior dos seis
            top.update({u: min(v, lo) for u, v in look(b, REST, len(rest), rest).items()})
        return top
    C, out, bad, seen = courses(), [], [], set()
    for x in parse():
        if a.so and x["c"] != a.so: continue
        k = x["c"] + "-" + x["l"]; assert k not in seen, k; seen.add(k)
        moves = next(l["moves"] for l in C[x["c"]]["lines"] if l["id"] == x["l"])
        me = C[x["c"]]["color"] == "w"; b = chess.Board()
        for m in moves.split(): b.push_san(m)
        moves = " ".join(chess.Board().variation_san(b.move_stack).replace(".", ". ").split())
        g, t = [], chess.Board()
        for m in b.move_stack: g.append(t.san(m)); t.push(m)
        assert b.turn != me, k + ": a linha tem de acabar no lance do usuário"
        assert [p["ok"] for p in x["plans"]].count(True) == 1 and len(x["plans"]) == 3, k + ": planos"
        assert 4 <= len(x["seq"]) <= 6 and x["end"], k + ": 4 a 6 lances e um resumo"
        seq, n = [], 0
        for i, s in enumerate(x["seq"]):
            mv = b.parse_san(s["o"]); assert b.san(mv) == s["o"], f"{k}: {s['o']} → {b.san(mv)}"
            ev = dict(look(b, OPP, 4))
            if mv.uci() not in ev: ev.update(look(b, OPP // 2, 1, [mv]))
            drop = win(max(ev.values())) - win(ev[mv.uci()])
            best = " ".join(f"{b.san(chess.Move.from_uci(u))} {-v/100:+.1f}" for u, v in sorted(ev.items(), key=lambda y: -y[1]))
            if a.relatorio: print(f"{k:32} op {s['o']:7}{'?' if s['err'] else ' '} {drop:.3f}  [{best}]")
            if s["err"] and drop < ERR: bad.append(f"{k}: {s['o']}? não é erro ({drop:.3f}) [{best}]")
            if not s["err"] and drop >= 0.09: bad.append(f"{k}: {s['o']} é erro sem aviso ({drop:.3f}) [{best}]")
            b.push(mv)
            if i == 0:
                ev = full(b); top = max(ev.values())
                for p in x["plans"]:
                    if p["probe"]:
                        u = b.parse_san(p["probe"]).uci(); d = win(top) - win(ev[u])
                        if a.relatorio: print(f"{k:32} plano errado {p['probe']:6} {ev[u]/100:+.1f} (melhor {top/100:+.1f})")
                        if d < 0.02: bad.append(f"{k}: plano errado {p['probe']} quase tão bom ({d:.3f})")
            ev = full(b); mv = b.parse_san(s["m"]); assert b.san(mv) == s["m"], f"{k}: {s['m']} → {b.san(mv)}"
            top = max(ev.values()); d = win(top) - win(ev[mv.uci()]); n += 1
            alt = " ".join(f"{b.san(chess.Move.from_uci(u))} {v/100:+.1f}" for u, v in sorted(ev.items(), key=lambda y: -y[1])[:5])
            if a.relatorio: print(f"{k:32} eu {s['m']:7}  {d:.3f}  [{alt}]")
            if d > 0.025: bad.append(f"{k}: meu {s['m']} perde {d:.3f} [{alt}]")
            seq.append({"o": s["o"], **({"err": s["err"]} if s["err"] else {}), "m": s["m"], "w": s["w"], "ev": ev})
            b.push(mv)
        out.append({"id": k, "c": x["c"], "l": x["l"], "th": x["th"], "t": x["t"], "g": " ".join(g),
                    "plans": [{"t": p["t"], "w": p["w"], **({"ok": 1} if p["ok"] else {})} for p in x["plans"]], "seq": seq, "end": x["end"]})
        if a.cache: Path(a.cache).write_text(json.dumps(cache))
    if eng: eng.quit()
    errs = sum(any("err" in s for s in e["seq"]) for e in out)
    print(f"{len(out)} exercícios, {sum(len(e['seq']) for e in out)} lances, {errs} com imprecisão do adversário")
    print("\n".join("ATENÇÃO " + x for x in bad) or "Nenhum problema.")
    if not a.so:
        (ROOT / "middlegame.json").write_text("[\n" + ",\n".join(json.dumps(e, ensure_ascii=False, separators=(",", ":")) for e in out) + "\n]\n")

main()
