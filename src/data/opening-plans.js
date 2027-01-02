// Planos de meio-jogo por abertura. Chave = início do nome (Lichess, em inglês).
// A busca usa o prefixo mais longo que casar com o nome da posição.
export const OPENING_PLANS = {
  // ───────────── 1.e4 e5 ─────────────
  "Italian Game": {
    pt: "Abertura Italiana",
    idea: "O bispo em c4 mira f7, o ponto mais fraco das pretas. Jogo de desenvolvimento rápido e de luta pelo centro.",
    w: ["Prepare d4 com c3 (Giuoco Piano) ou jogue com calma com d3, Nbd2-f1-g3 (Giuoco Pianissimo).",
        "Roque e depois Re1, para apoiar e4 e a futura ruptura d4.",
        "Com d3, o plano clássico é a4 (evita ...b5 contra o bispo), h3 (tira a casa g4) e manobra de cavalo b1-d2-f1-g3 rumo à ala do rei.",
        "Fique atento a Ng5 quando f7 estiver fraco, mas só se o ataque for real."],
    b: ["Desenvolva rápido: ...Bc5 ou ...Nf6, ...d6, roque.",
        "Se as brancas jogarem d3 lento, ...d5 iguala imediatamente.",
        "Contra c3 + d4, mantenha o peão em e5 ou troque em d4 e ataque o centro branco com ...d5.",
        "Use ...a6 e ...Ba7 para guardar o bispo de ataques com b4/d4."],
    key: "Centro com peões e4/e5. Casas f7/f2 e a diagonal a2-g8 são pontos de pressão.",
    traps: ["Não jogue ...h6 e ...g5 sem motivo: abre o próprio rei.",
            "Cuidado com Ng5 + Bxf7 quando f7 estiver só defendido pelo rei.",
            "Brancas: não jogue Ng5 cedo demais sem apoio; o cavalo pode ser expulso com ...h6."]
  },
  "Italian Game: Two Knights Defense": {
    pt: "Defesa dos Dois Cavalos",
    idea: "As pretas aceitam um jogo agudo: atacam e4 em vez de proteger f7.",
    w: ["Ng5 ataca f7 (linha forçada, exige conhecimento).",
        "d3 (calmo) leva a um jogo posicional parecido com a Italiana lenta: roque, Re1, c3, Nbd2.",
        "d4 abre o centro e leva a posições táticas (Ataque Max Lange e afins)."],
    b: ["Após 4.Ng5 d5 5.exd5, jogue 5...Na5! (linha principal) e não 5...Nxd5?! (permite o Fried Liver).",
        "Contra d3, iguale com ...Bc5 ou ...Be7, ...d6, roque e ...d5 se der.",
        "Sacrificar um peão por iniciativa é normal nessas linhas: desenvolva e ataque."],
    key: "Posições muito táticas. A iniciativa vale mais que um peão.",
    traps: ["Fried Liver: após 5...Nxd5 6.Nxf7! o rei preto fica exposto.",
            "Ataque Traxler (4...Bc5!?) é perigoso para as brancas despreparadas."]
  },
  "Italian Game: Evans Gambit": {
    pt: "Gambito Evans",
    idea: "As brancas sacrificam o peão b4 para ganhar tempo com c3 e d4 e montar um grande centro.",
    w: ["Após ...Bxb4, jogue c3 e d4 com ganho de tempo sobre o bispo.",
        "Roque rápido, Ba3 (impede o roque preto) e ataque em f7.",
        "Desenvolvimento e colunas abertas compensam o peão."],
    b: ["Aceitar e devolver o peão no momento certo (...d6 e ...Bb6) é a defesa mais segura.",
        "Rocar o quanto antes; o rei no centro é o grande risco.",
        "Recusar com ...Bb6 também é perfeitamente jogável."],
    key: "Gambito: tempo e centro contra material.",
    traps: ["Pretas: ganância (manter todos os peões) costuma ser punida com ataque ao rei."]
  },
  "Ruy Lopez": {
    pt: "Abertura Espanhola (Ruy López)",
    idea: "O bispo em b5 pressiona o cavalo que defende e5. Pressão lenta e duradoura sobre o centro preto.",
    w: ["Roque, Re1, c3 e d4: construir o centro ideal com peões em d4 e e4.",
        "Manobra clássica do cavalo: Nb1-d2-f1-g3 (ou e3), indo para f5 ou h5.",
        "Bispo recua para c2 após ...a6 e ...b5, onde mira o roque preto.",
        "Com o centro fechado (d5), ataque na ala do rei com Nf5, g4 e f4; com o centro aberto, use Re1 e colunas centrais."],
    b: ["...a6 e ...b5 tiram o bispo de b5 e ganham espaço na ala da dama.",
        "Mantenha o ponto e5: ...d6, ...Re8, ...Bf8 (estrutura Breyer/Zaitsev) ou ...Na5 + ...c5 (Chigorin).",
        "Busque contrajogo na ala da dama com ...c5 e ...Nc6/Na5.",
        "Linha Marshall: ...d5 como gambito para atacar o rei branco."],
    key: "Luta pelo ponto e5 e pelo centro d4. As brancas costumam ter mais espaço; as pretas, um jogo sólido.",
    traps: ["Pretas: depois de ...a6 Ba4 ...b5 Bb3, cuidado com a armadilha da Arca de Noé (é o bispo branco que pode ficar preso!).",
            "Brancas: Bxc6 seguido de Nxe5 nem sempre ganha peão: ...Qd4 recupera."]
  },
  "Ruy Lopez: Berlin Defense": {
    pt: "Defesa Berlinense",
    idea: "As pretas buscam um jogo sólido e muitas vezes trocam damas cedo (o 'Muro de Berlim').",
    w: ["Linha principal: O-O, d4, troca de damas e um final com maioria de peões na ala do rei.",
        "Com d3 (anti-Berlinense), jogo lento e manobrado: c3, Nbd2, Re1."],
    b: ["Par de bispos e uma estrutura sem pontos fracos: defenda com paciência.",
        "No final, o rei preto vai para e8/c8 e as pretas usam os bispos."],
    key: "Jogo sólido e posicional.",
    traps: []
  },
  "Scotch Game": {
    pt: "Abertura Escocesa",
    idea: "As brancas abrem o centro cedo com d4 e ganham espaço e desenvolvimento livre.",
    w: ["Após d4 exd4 Nxd4, centralize o cavalo e desenvolva rápido (Nc3, Be2/Bc4, O-O).",
        "Nxc6 seguido de e5 enfraquece a estrutura preta (peões dobrados em c).",
        "Use a coluna d semiaberta e a vantagem de espaço."],
    b: ["...Bc5 ou ...Nf6 atacam imediatamente o centro branco.",
        "Responda com ...d5 no momento certo para liberar o jogo.",
        "Com peões dobrados em c, use as colunas b e d e o par de bispos."],
    key: "Centro aberto: atividade das peças é o mais importante.",
    traps: ["Pretas: ...Qh4 é tentador, mas expõe a dama se você não souber a teoria."]
  },
  "Petrov's Defense": {
    pt: "Defesa Petrov (Russa)",
    idea: "As pretas espelham as brancas e contra-atacam e4. Defesa muito sólida.",
    w: ["Depois de 3.Nxe5 d6 4.Nf3 Nxe4 5.d4, mantenha uma pequena vantagem de espaço e de desenvolvimento.",
        "Re1 e pressão na coluna e contra o cavalo de e4.",
        "c4 para atacar o apoio do cavalo central."],
    b: ["Nunca copie demais: depois de 3.Nxe5, jogue 3...d6 antes de 3...Nxe4!",
        "Cavalo forte em e4 apoiado por ...d5; roque e jogo simétrico e seguro."],
    key: "Estrutura simétrica e aberta.",
    traps: ["3.Nxe5 Nxe4?? 4.Qe2! e as pretas perdem material."]
  },
  "Philidor Defense": {
    pt: "Defesa Philidor",
    idea: "As pretas defendem e5 com ...d6: posição sólida, mas um pouco passiva.",
    w: ["Ocupe o centro com d4, desenvolva com Nc3, Bc4 e roque.",
        "Pressione f7 com Bc4 e use a vantagem de espaço.",
        "Se as pretas trocarem em d4, centralize as peças e use a coluna e."],
    b: ["Esquema Hanham: ...Nd7, ...Ngf6, ...Be7, ...c6: mantém e5 com firmeza.",
        "Contrajogo com ...b5 na ala da dama ou ...exd4 seguido de ...Re8 e ...Bf8.",
        "Tenha paciência: a posição é sólida, mas apertada."],
    key: "Pretas com menos espaço, mas sem pontos fracos.",
    traps: ["Armadilha Légal e o mate em f7 pela diagonal a2-g8 estão sempre por perto."]
  },
  "King's Gambit": {
    pt: "Gambito do Rei",
    idea: "As brancas sacrificam o peão f para abrir a coluna f e dominar o centro com d4.",
    w: ["Após ...exf4, jogue Nf3 (impede ...Qh4+), d4 e Bc4.",
        "Roque e coluna f aberta contra f7.",
        "Recupere o peão f4 com Bxf4 ou g3 no momento certo."],
    b: ["Aceite e defenda o peão com ...g5 (linha agressiva) ou devolva com ...d5 para desenvolver.",
        "...Qh4+ é um tema se as brancas não jogarem Nf3.",
        "Recusar com ...Bc5 (Gambito do Rei Recusado) é seguro e evita teoria."],
    key: "Muito tático. O rei branco fica mais exposto.",
    traps: ["Brancas: o rei em f1/e1 com a diagonal e1-h4 aberta é alvo de ...Qh4+."]
  },
  "Vienna Game": {
    pt: "Abertura Vienense",
    idea: "As brancas desenvolvem Nc3 antes de Nf3, para preparar f4 com o centro apoiado.",
    w: ["f4 (Gambito Vienense) para abrir a coluna f.",
        "Bc4 e mira em f7; com ...Nf6, Qf3 ou d3 seguido de f4."],
    b: ["...Nf6 com ...d5 no momento certo para atacar o centro.",
        "...Bc5 e ...Nc6 com desenvolvimento normal."],
    key: "Parecida com o Gambito do Rei, mas mais preparada.",
    traps: ["Pretas: depois de Bc4, cuidado com Qh5/Qf3 mirando f7."]
  },
  "Four Knights Game": {
    pt: "Partida dos Quatro Cavalos",
    idea: "Desenvolvimento simétrico e clássico. Jogo tranquilo e instrutivo.",
    w: ["Bb5 (Espanhola dos 4 Cavalos) ou d4 (Escocesa dos 4 Cavalos).",
        "Roque, d3, Bg5 cravando o cavalo de f6."],
    b: ["Espelhar com ...Bb4 e roque é sólido.",
        "...Nd4 (Rubinstein) é uma alternativa ativa."],
    key: "Simétrica: quem ativar melhor as peças leva vantagem.",
    traps: ["Não jogue espelhado para sempre: cravadas como Bg5 e ...Bg4 podem se tornar perigosas."]
  },
  "Bishop's Opening": {
    pt: "Abertura do Bispo",
    idea: "Bc4 cedo, mantendo f4 e Nf3 flexíveis.",
    w: ["d3, Nf3, O-O e c3 com estrutura italiana; ou f4 para atacar."],
    b: ["...Nf6 e ...d5 é a reação mais direta e iguala."],
    key: "Costuma transpor para Italiana ou Vienense.",
    traps: []
  },
  "Center Game": {
    pt: "Partida do Centro",
    idea: "As brancas trocam em d4 cedo e jogam com a dama centralizada.",
    w: ["Qe3, Nc3, Bd2 e grande roque com ataque na ala do rei."],
    b: ["Ganhe tempo atacando a dama (...Nc6, ...Nf6, ...Re8) e jogue ...d5."],
    key: "As pretas desenvolvem rápido com ganho de tempo.",
    traps: []
  },
  "Ponziani Opening": {
    pt: "Abertura Ponziani",
    idea: "c3 prepara d4 para montar um grande centro.",
    w: ["d4 rápido; se as pretas forem passivas, centro dominante."],
    b: ["...Nf6 ou ...d5 atacam e4 imediatamente."],
    key: "", traps: []
  },
  // ───────────── Defesas contra 1.e4 ─────────────
  "Sicilian Defense": {
    pt: "Defesa Siciliana",
    idea: "As pretas lutam pelo centro de forma assimétrica: trocam o peão c pelo peão d branco e ficam com a coluna c semiaberta e maioria central.",
    w: ["Siciliana Aberta (Nf3 + d4): desenvolvimento rápido, vantagem de espaço e ataque na ala do rei (f4, g4 ou Be3-Qd2-O-O-O).",
        "Pontos-chave: casa d5 (cavalo ou bispo) e a ruptura e5 ou f5.",
        "Se o rei preto rocar curto e você rocar longo, avance g4-g5 e h4-h5 o quanto antes."],
    b: ["Coluna c semiaberta: torre em c8, dama em c7, pressão sobre c3/c2.",
        "Ruptura ...d5 libera o jogo; ...b5-b4 expulsa o cavalo de c3 e ataca e4.",
        "Com roques opostos, o ataque preto vem pela ala da dama (...b5, ...a5)."],
    key: "Estrutura assimétrica: brancas atacam no rei, pretas na ala da dama e no centro.",
    traps: ["Pretas: não deixe o cavalo branco se instalar em d5 sem poder trocá-lo.",
            "Brancas: não abra o centro se as pretas estiverem mais desenvolvidas."]
  },
  "Sicilian Defense: Najdorf Variation": {
    pt: "Siciliana Najdorf",
    idea: "...a6 controla b5 e prepara ...e5 ou ...e6 e ...b5. A Siciliana mais flexível.",
    w: ["Ataque Inglês: Be3, f3, Qd2, O-O-O e g4-g5 contra o roque preto.",
        "Bg5 + f4: ataque direto no centro e na ala do rei.",
        "Be2/O-O (clássico): jogo posicional, a casa d5 é o alvo."],
    b: ["...e5 + ...Be6 + ...Nbd7: controle de d5 e jogo ativo.",
        "...b5, ...Bb7 e ...Nbd7: pressão sobre e4 e ataque na ala da dama.",
        "Lembre: com ...e5, o buraco em d5 é sua grande fraqueza."],
    key: "d5 é a casa mais importante do tabuleiro.", traps: []
  },
  "Sicilian Defense: Dragon Variation": {
    pt: "Siciliana Dragão",
    idea: "Bispo em fianqueto (g7) mirando a grande diagonal até b2 e a ala da dama.",
    w: ["Ataque Iugoslavo: Be3, f3, Qd2, Bc4, O-O-O, h4-h5 e Bh6 para trocar o bispo do Dragão.",
        "Abrir a coluna h e dar mate em h7: a fórmula é 'troca em h6, sacrifica, mate'."],
    b: ["Torre em c8, ...Ne5-c4, sacrifício de qualidade em c3 (...Rxc3!) para destruir o roque branco.",
        "...a5-a4 e ...b5 para abrir linhas contra o rei branco.",
        "Seja rápido: é uma corrida de ataques."],
    key: "Roques opostos e corrida de ataques.", traps: []
  },
  "Sicilian Defense: Alapin Variation": {
    pt: "Siciliana Alapin (2.c3)",
    idea: "As brancas preparam d4 para ter um centro de peões completo.",
    w: ["d4 e, após ...cxd4, cxd4 com centro ideal.",
        "Se as pretas jogarem ...d5 e houver trocas, fica um peão isolado (IQP) com jogo ativo: Bd3, Qe2, Rd1, ataque no rei."],
    b: ["2...Nf6 (atacando e4) ou 2...d5 são as respostas principais.",
        "Contra o peão isolado: troque peças, bloqueie em d5 e ataque o peão no final."],
    key: "Muitas vezes leva a estruturas com peão isolado (IQP).", traps: []
  },
  "Sicilian Defense: Smith-Morra Gambit": {
    pt: "Gambito Smith-Morra",
    idea: "As brancas sacrificam um peão por desenvolvimento rápido e colunas abertas (c e d).",
    w: ["Nc3, Nf3, Bc4, O-O, Qe2, Rd1: pressão em d6 e f7.",
        "Temas: Nd5, e5 e Bxf7."],
    b: ["Desenvolva com cuidado (...e6, ...a6, ...Nge7 ou ...d6) e evite abrir o jogo cedo.",
        "Devolver o peão para completar o desenvolvimento costuma ser uma boa decisão."],
    key: "Gambito: tempo e colunas contra material.", traps: []
  },
  "Sicilian Defense: Closed": {
    pt: "Siciliana Fechada",
    idea: "As brancas evitam d4: fianqueto (g3, Bg2) e ataque com f4-f5.",
    w: ["Nc3, g3, Bg2, d3, f4, Nf3, O-O e depois f5 ou g4-f5."],
    b: ["...Nc6, ...g6, ...Bg7, ...d6 e jogo na ala da dama com ...Rb8, ...b5-b4."],
    key: "Brancas atacam no rei, pretas na dama.", traps: []
  },
  "French Defense": {
    pt: "Defesa Francesa",
    idea: "...e6 e ...d5: as pretas atacam e4 e aceitam um bispo de casas brancas (c8) passivo em troca de uma estrutura sólida.",
    w: ["Com e5 (Avanço): ataque na ala do rei seguindo a cadeia de peões (f4-f5, Bd3, Qg4).",
        "Mantenha o ponto d4: é a base da cadeia de peões.",
        "Use o espaço extra na ala do rei."],
    b: ["Ataque a base da cadeia: ...c5 contra d4 é o plano número 1.",
        "...Nc6, ...Qb6 e ...Nge7-f5 aumentam a pressão em d4.",
        "Depois, ...f6 ataca a ponta da cadeia (e5).",
        "Resolva o bispo ruim de c8: ...b6 + ...Ba6 ou ...Bd7-b5."],
    key: "Cadeia de peões d4-e5 contra e6-d5. Cada lado ataca no lado para onde a cadeia aponta.",
    traps: ["Pretas: nunca esqueça do bispo de c8: se ele ficar preso, você joga com uma peça a menos.",
            "Brancas: Bxh7+ (sacrifício grego) é um tema clássico quando as pretas rocam curto."]
  },
  "French Defense: Advance Variation": {
    pt: "Francesa do Avanço",
    idea: "3.e5: as brancas fecham o centro e ganham espaço.",
    w: ["c3 + Nf3 para defender d4; Bd3, O-O e ataque na ala do rei.",
        "Se as pretas trocarem em d4, cxd4 e use a casa c3 para o cavalo."],
    b: ["...c5, ...Nc6, ...Qb6: pressão máxima em d4.",
        "...Nge7-f5 e depois ...f6 para quebrar e5."],
    key: "Cadeia d4-e5. As pretas atacam d4, as brancas jogam no rei.", traps: []
  },
  "French Defense: Exchange Variation": {
    pt: "Francesa das Trocas",
    idea: "Estrutura simétrica e aberta. O bispo de c8 fica livre.",
    w: ["Desenvolvimento normal, coluna e para as torres, Bd3 e c3."],
    b: ["Com o bispo de c8 livre, as pretas não têm problemas: ...Bd6, ...Ne7, ...Bf5."],
    key: "Simétrica: atividade das peças e controle da coluna e.", traps: []
  },
  "French Defense: Winawer Variation": {
    pt: "Francesa Winawer",
    idea: "...Bb4 crava o cavalo de c3 e muitas vezes troca em c3, deixando peões dobrados nas brancas.",
    w: ["Par de bispos e ataque na ala do rei (Qg4 atacando g7)."],
    b: ["Pressione os peões dobrados em c3/c2 e jogue na ala da dama."],
    key: "Desequilíbrio: bispos contra estrutura.", traps: []
  },
  "French Defense: Tarrasch Variation": {
    pt: "Francesa Tarrasch",
    idea: "3.Nd2 evita a cravada de ...Bb4.",
    w: ["Contra ...c5, as pretas muitas vezes ficam com peão isolado em d5: bloqueie em d4 e troque peças."],
    b: ["Peão isolado em d5 dá atividade: use-o para ataques centrais."],
    key: "", traps: []
  },
  "Caro-Kann Defense": {
    pt: "Defesa Caro-Kann",
    idea: "...c6 e ...d5: como a Francesa, mas o bispo de c8 sai antes de ...e6. Muito sólida.",
    w: ["Linha clássica (Nc3 dxe4 Nxe4): espaço, h4-h5 contra o bispo de g6 e roque longo.",
        "Avanço (e5): espaço, Nf3, Be2, O-O e c4 ou ataque com g4.",
        "Use o espaço extra; as pretas não têm fraquezas, então pressione com paciência."],
    b: ["Desenvolva o bispo para f5 ou g4 antes de ...e6.",
        "...e6, ...Nd7, ...Ngf6 e depois ...c5 para atacar o centro.",
        "No final, a estrutura preta é melhor: não tenha medo de trocar peças."],
    key: "Estrutura sólida; pretas trocam peças, brancas buscam espaço e iniciativa.",
    traps: ["Linha clássica: 4...Nd7 5.Qe2?? Ngf6 6.Nd6# é um mate famoso (cuidado com a casa d6)."]
  },
  "Caro-Kann Defense: Advance Variation": {
    pt: "Caro-Kann do Avanço",
    idea: "3.e5: as brancas ganham espaço; as pretas desenvolvem o bispo para f5.",
    w: ["Nf3, Be2, O-O, c3 (sólido) ou Nc3 + g4 (Variante Bayonet/Shirov, agressiva)."],
    b: ["...Bf5, ...e6, ...c5 e ...Nc6: ataque a d4, como na Francesa, mas com o bispo bom fora da cadeia."],
    key: "Cadeia d4-e5, pretas sem o problema do bispo ruim.", traps: []
  },
  "Caro-Kann Defense: Exchange Variation": {
    pt: "Caro-Kann das Trocas",
    idea: "Estrutura simétrica; as brancas jogam com Bd3 e c3 (estrutura 'Carlsbad' invertida).",
    w: ["Bd3, c3, Bf4, Nd2-f3: controlar e5 e atacar no rei."],
    b: ["Ataque de minoria com ...b5-b4 na ala da dama."],
    key: "", traps: []
  },
  "Scandinavian Defense": {
    pt: "Defesa Escandinava",
    idea: "1...d5: as pretas desafiam e4 de imediato. Após exd5 Qxd5, a dama sai cedo, mas a posição é simples.",
    w: ["Nc3 com ganho de tempo sobre a dama, d4, Nf3, Bc4/Bd3, O-O.",
        "Você ganha tempo de desenvolvimento: use-o para abrir o centro."],
    b: ["Dama em a5 ou d6; estrutura sólida com ...c6, ...Bf5/Bg4, ...e6.",
        "Roque e jogo simples: as pretas não têm fraquezas."],
    key: "Estrutura tipo Caro-Kann com desenvolvimento rápido das brancas.",
    traps: ["Pretas: não deixe a dama ser perseguida o tempo todo (Nc3, Bd2, Nb5 ganham tempo)."]
  },
  "Pirc Defense": {
    pt: "Defesa Pirc",
    idea: "As pretas deixam as brancas montarem o centro e depois o atacam com fianqueto (g7) e ...e5/...c5.",
    w: ["Ataque Austríaco (f4) ou esquema Be3 + Qd2 + f3 + O-O-O + h4.",
        "Use o centro grande para ganhar espaço e atacar o rei."],
    b: ["...Bg7, roque, ...c6 + ...b5 ou ...e5 para quebrar o centro.",
        "Não deixe as brancas jogarem e5 sem pagar o preço."],
    key: "Centro branco grande contra contra-ataque preto.", traps: []
  },
  "Modern Defense": {
    pt: "Defesa Moderna",
    idea: "1...g6: semelhante à Pirc, mas ainda mais flexível.",
    w: ["Centro grande com d4, e4 e c4 ou f4; Be3 e Qd2 contra o bispo de g7."],
    b: ["...Bg7, ...d6, ...c6/...a6 com ...b5 na ala da dama ou ...e5 no centro."],
    key: "", traps: []
  },
  "Alekhine Defense": {
    pt: "Defesa Alekhine",
    idea: "1...Nf6: as pretas provocam o avanço dos peões brancos para depois atacá-los.",
    w: ["e5, d4, c4 (e às vezes f4): centro grande. Mantenha-o bem defendido.",
        "Esquema moderno com Nf3 e Be2 é mais sólido."],
    b: ["Ataque o centro com ...d6, ...Bg4, ...e6, ...c5.",
        "Os peões avançados brancos podem virar alvos."],
    key: "Centro grande e possivelmente fraco.", traps: []
  },
  "Nimzowitsch Defense": {
    pt: "Defesa Nimzowitsch",
    idea: "1...Nc6: defesa pouco comum que pressiona d4.",
    w: ["d4 e centro clássico; desenvolvimento normal."],
    b: ["...d5 ou ...e5 para lutar pelo centro."],
    key: "", traps: []
  },
  "Owen Defense": {
    pt: "Defesa Owen", idea: "1...b6: fianqueto da dama mirando e4.",
    w: ["Centro com d4/e4, Bd3 para proteger e4."], b: ["...Bb7, ...e6, ...c5 e pressão em e4."], key: "", traps: []
  },
  "King's Pawn Game": {
    pt: "Abertura do Peão do Rei", idea: "Linhas menos comuns após 1.e4.",
    w: ["Desenvolva cavalos e bispos, controle o centro e roque."],
    b: ["Desenvolva cavalos e bispos, controle o centro e roque."], key: "", traps: []
  },
  // ───────────── 1.d4 ─────────────
  "Queen's Gambit": {
    pt: "Gambito da Dama",
    idea: "c4 oferece um peão para desviar o peão d5 e dominar o centro.",
    w: ["Nc3, Bg5, e3, Nf3, Rc1: pressão sobre d5.",
        "Ataque de minoria (b4-b5) quando houver estrutura Carlsbad.",
        "Ruptura e4 quando estiver bem desenvolvido."],
    b: ["Mantenha d5 (Recusado ou Eslava) ou aceite e devolva com ...c5/...e5 depois.",
        "Liberte o bispo de c8 e quebre o centro com ...c5 ou ...e5."],
    key: "Luta pelo centro d4/d5 e pelas colunas c e d.", traps: []
  },
  "Queen's Gambit Declined": {
    pt: "Gambito da Dama Recusado",
    idea: "...e6 defende d5 com solidez; o problema das pretas é o bispo de c8.",
    w: ["Bg5, e3, Nf3, Rc1, Bd3: desenvolvimento harmonioso.",
        "Estrutura Carlsbad (após cxd5 exd5): ataque de minoria b4-b5 para criar um peão fraco em c6.",
        "Alternativa: Nge2, f3 e e4 (centro grande)."],
    b: ["...Be7, ...O-O, ...Nbd7, ...c6 e libertação com ...dxc4 + ...c5 ou ...e5.",
        "Na Carlsbad, ataque na ala do rei: ...Ne4, ...f5, ...Rf6-h6.",
        "Resolva o bispo de c8: ...b6 + ...Bb7 ou ...Nf6-e4 e ...Bf5."],
    key: "Estrutura Carlsbad: brancas atacam na ala da dama, pretas na ala do rei.",
    traps: ["Armadilha Elefante: após Nxd5?? (cavalo branco), ...Nxd5! ganha peça se a dama branca não estiver bem."]
  },
  "Queen's Gambit Accepted": {
    pt: "Gambito da Dama Aceito",
    idea: "As pretas tomam c4 para ganhar desenvolvimento livre e depois atacam d4 com ...c5.",
    w: ["Recupere o peão com e3 + Bxc4; centro com e4 ou jogo com peão isolado em d4.",
        "Com peão isolado: Bd3, Qe2, Rd1 e ataque no rei (d5 como ruptura)."],
    b: ["...Nf6, ...e6, ...c5, ...a6 e ...b5: desenvolvimento rápido.",
        "Contra o peão isolado: bloqueie em d5 e troque peças."],
    key: "Frequentemente leva a estruturas com peão isolado em d4.",
    traps: ["Pretas: tentar manter o peão c4 com ...b5 costuma falhar (a4!)."]
  },
  "Slav Defense": {
    pt: "Defesa Eslava",
    idea: "...c6 defende d5 sem trancar o bispo de c8, que sai para f5 ou g4.",
    w: ["Nc3, Nf3, e3 e Bd3 (ou a4 para recuperar c4).",
        "Ruptura e4 após preparação."],
    b: ["...Bf5, ...e6, ...Nbd7, ...Bd6/Be7, roque: posição muito sólida.",
        "Libertação com ...c5 ou ...e5."],
    key: "Estrutura sólida com o bispo de c8 fora da cadeia.", traps: []
  },
  "Semi-Slav Defense": {
    pt: "Semi-Eslava",
    idea: "...c6 e ...e6: muito sólida, com opção de contra-ataque agudo (Meran, Botvinnik).",
    w: ["e3 + Bd3 com e4 depois; ou Bg5 com linhas agudas."],
    b: ["...dxc4, ...b5, ...Bb7, ...a6 e ...c5 (Meran): jogo ativo na ala da dama."],
    key: "", traps: []
  },
  "London System": {
    pt: "Sistema Londres",
    idea: "As brancas jogam d4, Bf4, e3, Nf3, c3, Bd3 e Nbd2 quase sempre, independentemente do que as pretas fizerem.",
    w: ["Montar a estrutura pirâmide (c3-d4-e3) e ataque na ala do rei com Ne5, f4 e Qf3 (Stonewall-like).",
        "Bd3 mirando h7: tema de Bxh7+ se as pretas rocarem cedo.",
        "Se as pretas jogarem ...c5, troque em c5 ou mantenha d4 com c3."],
    b: ["...c5 cedo e ...Qb6 atacam b2 (o bispo saiu de c1!).",
        "...Bd6 para trocar o bispo de f4; ou fianqueto com ...g6 e ...d6 + ...e5.",
        "Jogue no centro antes que as brancas montem o ataque."],
    key: "Estrutura pirâmide e bispo em f4. O ponto fraco das brancas é b2.",
    traps: ["Brancas: com o bispo fora de c1, ...Qb6 atacando b2 e d4 é um golpe comum."]
  },
  "Queen's Pawn Game": {
    pt: "Abertura do Peão da Dama",
    idea: "Linhas com d4 sem c4 (inclui Londres, Colle e Torre).",
    w: ["Estrutura c3-d4-e3, Bd3, Nbd2, O-O e ruptura e4 (Colle) ou ataque com Ne5 e f4."],
    b: ["...c5 cedo, desenvolvimento rápido e ...Qb6 contra b2."],
    key: "", traps: []
  },
  "Indian Defense": {
    pt: "Defesa Índia (genérica)",
    idea: "1...Nf6: as pretas controlam e4 com peças antes de decidir a estrutura.",
    w: ["c4 e Nc3 para ocupar o centro; ou Bf4/Bg5 com sistemas Londres/Torre."],
    b: ["Escolha um esquema: ...g6 (Índia do Rei/Grünfeld), ...e6 (Nimzo/Índia da Dama)."],
    key: "", traps: []
  },
  "King's Indian Defense": {
    pt: "Defesa Índia do Rei",
    idea: "As pretas fazem fianqueto, rocam e deixam as brancas montar o centro para depois atacá-lo com ...e5 ou ...c5.",
    w: ["Centro grande (c4, d4, e4), Nf3, Be2, O-O.",
        "Com centro fechado (d5): ataque na ala da dama com b4, c5, Nd2-c4.",
        "Variante Sämisch (f3) com Be3, Qd2 e ataque no rei."],
    b: ["...e5; se as brancas jogarem d5, ataque no rei com ...Ne8/Nd7, ...f5, ...f4, ...g5-g4.",
        "A cadeia ...d6-e5 aponta para a ala do rei: é lá que você ataca.",
        "Se o centro abrir, o bispo de g7 fica muito forte."],
    key: "Centro fechado: brancas atacam na dama, pretas no rei. Corrida de ataques.",
    traps: ["Pretas: não jogue ...f5 se ainda houver peças brancas prontas a ocupar e6."]
  },
  "Nimzo-Indian Defense": {
    pt: "Defesa Nimzo-Índia",
    idea: "...Bb4 crava o cavalo de c3 e controla e4. As pretas costumam trocar o bispo pelo cavalo e deixar peões dobrados.",
    w: ["Qc2 (Clássica) para evitar peões dobrados; ou e3 + Bd3 + Nge2 (Rubinstein).",
        "Com o par de bispos, abra a posição; com peões dobrados, use o centro e a coluna b."],
    b: ["...Bxc3 e ataque os peões dobrados em c4/c3 com ...b6, ...Ba6, ...Nc6-a5.",
        "Controle e4 com ...Ne4, ...Bb7, ...f5.",
        "Mantenha a posição fechada se as brancas tiverem o par de bispos."],
    key: "Par de bispos contra estrutura melhor.", traps: []
  },
  "Queen's Indian Defense": {
    pt: "Defesa Índia da Dama",
    idea: "...b6 e ...Bb7 (ou ...Ba6) controlam e4 e d5 à distância.",
    w: ["g3 e Bg2 para neutralizar o bispo de b7; Nc3, Qc2 e e4."],
    b: ["Controle de e4, ...d5 ou ...c5 para quebrar o centro."],
    key: "", traps: []
  },
  "Grünfeld Defense": {
    pt: "Defesa Grünfeld",
    idea: "...g6 e ...d5: as pretas deixam as brancas montar um centro grande e depois o atacam com ...c5, ...Nc6 e o bispo de g7.",
    w: ["Linha das Trocas: e4, Nf3/Bc4, Be3, Rc1: centro forte e ataque com d5.",
        "Proteja d4: é o alvo número 1 das pretas."],
    b: ["...c5, ...Nc6, ...Bg4, ...Qa5 e a grande diagonal de g7 contra d4.",
        "Se o centro branco desmoronar, a vantagem é sua."],
    key: "Centro branco contra pressão de peças.", traps: []
  },
  "Dutch Defense": {
    pt: "Defesa Holandesa",
    idea: "1...f5: as pretas controlam e4 e preparam ataque na ala do rei.",
    w: ["g3, Bg2, Nf3, O-O, c4 e ruptura e4.",
        "As casas e6 e e5 ficam fracas para as pretas: use-as."],
    b: ["Stonewall (...d5, ...e6, ...c6): cavalo em e4 e ataque no rei com ...Qe8-h5.",
        "Leningrado (...g6, ...Bg7, ...d6): ruptura ...e5."],
    key: "", traps: ["Pretas: a diagonal e8-h5 e o rei em g8 são sensíveis (Qh5+)."]
  },
  "Benoni Defense": {
    pt: "Defesa Benoni",
    idea: "...c5 e ...e6 desequilibram: as pretas ficam com maioria na ala da dama, e as brancas, com maioria central.",
    w: ["e4, f4 e e5 para avançar a maioria central; Nd2-c4 pressiona d6."],
    b: ["...a6, ...b5 e ...Re8; o bispo de g7 é a peça mais forte."],
    key: "Estrutura de maiorias assimétricas.", traps: []
  },
  "Benko Gambit": {
    pt: "Gambito Benko",
    idea: "As pretas sacrificam um peão para abrir as colunas a e b.",
    w: ["Devolva o peão no momento certo ou consolide com e4, g3 e Nd2."],
    b: ["Torres em a8 e b8, bispo em g7: pressão constante na ala da dama."],
    key: "", traps: []
  },
  "Catalan Opening": {
    pt: "Abertura Catalã",
    idea: "Gambito da Dama com fianqueto do bispo do rei (g3, Bg2), mirando a diagonal longa.",
    w: ["Bispo de g2 pressiona b7; Qc2/Qa4 para recuperar c4."],
    b: ["...dxc4 e ...a6/...b5, ou manter d5 com ...c6."],
    key: "", traps: []
  },
  "Trompowsky Attack": { pt: "Ataque Trompowsky", idea: "2.Bg5: ameaça dobrar os peões pretos.",
    w: ["Bxf6 para estragar a estrutura ou e3 + c3 + Nd2."], b: ["...Ne4 ou ...e6/...d5 com desenvolvimento normal."], key: "", traps: [] },
  "Torre Attack": { pt: "Ataque Torre", idea: "Nf3 + Bg5: sistema sólido de cravada.",
    w: ["e3, Nbd2, c3, Bd3 e ruptura e4."], b: ["...c5, ...Qb6 e ...h6."], key: "", traps: [] },
  "Blackmar-Diemer Gambit": { pt: "Gambito Blackmar-Diemer", idea: "As brancas sacrificam o peão e por desenvolvimento e coluna f.",
    w: ["f3, Nc3, Bd3, O-O e ataque no rei."], b: ["Aceite, desenvolva e devolva material se necessário."], key: "", traps: [] },
  "Englund Gambit": { pt: "Gambito Englund", idea: "1...e5?! contra 1.d4: gambito duvidoso das pretas.",
    w: ["Desenvolva e mantenha o peão extra; cuidado com armadilhas na diagonal c1-h6 e b2."], b: ["Busque armadilhas rápidas com ...Qe7 e ...Qb4+."], key: "", traps: ["Brancas: 1.d4 e5 2.dxe5 Nc6 3.Nf3 Qe7 4.Bf4?? Qb4+ ganha o peão b2 e depois a torre."] },
  // ───────────── Flanco ─────────────
  "English Opening": {
    pt: "Abertura Inglesa",
    idea: "1.c4: as brancas controlam d5 pelo flanco e jogam posicionalmente.",
    w: ["Nc3, g3, Bg2 (esquema fechado): controle de d5 e jogo na ala da dama com b4-b5.",
        "Torre em b1, b4-b5 para abrir a coluna b.",
        "Se as pretas jogarem ...e5, é uma Siciliana invertida com um tempo a mais."],
    b: ["...e5 (Siciliana invertida) ou ...c5 (simétrica) ou ...Nf6 + ...e6/...g6.",
        "Contra o fianqueto, jogue no centro com ...d5 ou ...f5."],
    key: "Jogo posicional; controle da casa d5.", traps: []
  },
  "Réti Opening": { pt: "Abertura Réti", idea: "1.Nf3 e c4: controle do centro à distância.",
    w: ["g3, Bg2, O-O, c4 e b3: pressão nas diagonais longas."], b: ["...d5 com ...c6 ou ...e6: centro sólido."], key: "", traps: [] },
  "Zukertort Opening": { pt: "Abertura Zukertort (1.Nf3)", idea: "1.Nf3: flexível, pode transpor para quase tudo.",
    w: ["Escolha: d4 (Peão da Dama), c4 (Inglesa/Réti) ou g3 (Índia do Rei invertida)."], b: ["...d5 ou ...Nf6 e desenvolvimento normal."], key: "", traps: [] },
  "King's Indian Attack": { pt: "Ataque Índio do Rei", idea: "Esquema Nf3, g3, Bg2, O-O, d3, Nbd2 e e4: Índia do Rei invertida.",
    w: ["e4-e5, Re1, Nf1-h2-g4 e ataque no rei com h4."], b: ["Ataque na ala da dama com ...b5-b4 e ...a5-a4."], key: "", traps: [] },
  "Bird Opening": { pt: "Abertura Bird", idea: "1.f4: controle de e5, como uma Holandesa invertida.",
    w: ["Nf3, e3, Be2/b3 + Bb2: controle de e5."], b: ["...d5, ...Nf6, ...g6 ou o Gambito From (...e5)."], key: "", traps: ["Brancas: a diagonal e1-h4 enfraquece: atenção a ...Qh4+."] },
  "Nimzo-Larsen Attack": { pt: "Ataque Nimzo-Larsen", idea: "1.b3: fianqueto da dama mirando e5.",
    w: ["Bb2, e3, Nf3, c4: pressão na diagonal longa."], b: ["...e5 e ...d5: centro grande."], key: "", traps: [] },
  "Hungarian Opening": { pt: "Abertura Húngara", idea: "1.g3: fianqueto do rei.", w: ["Bg2, Nf3, O-O e c4 ou d4."], b: ["Centro com ...d5 e ...e5."], key: "", traps: [] },
  "Polish Opening": { pt: "Abertura Polonesa", idea: "1.b4: ganho de espaço na ala da dama.", w: ["Bb2, a3, e3 e pressão em e5."], b: ["...e5 atacando b4 com o bispo."], key: "", traps: [] },
  "Van Geet Opening": { pt: "Abertura Van Geet", idea: "1.Nc3: flexível, pode ir para e4 ou d4.", w: ["e4/d4 depois, desenvolvimento normal."], b: ["...d5 ou ...e5 com centro."], key: "", traps: [] },
  "Grob Opening": { pt: "Abertura Grob", idea: "1.g4?!: agressiva e arriscada.", w: ["Bg2 mira b7; seja rápido."], b: ["...d5 e ...e5: centro grande, atacando g4."], key: "", traps: [] },
};
