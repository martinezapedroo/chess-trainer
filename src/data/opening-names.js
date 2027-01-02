import { OPENING_PLANS } from './opening-plans.js';

// Tradução de nomes de família (nome da abertura antes de ':')
const TRANSLATED_FAMILIES = {
  "Amar Opening":"Abertura Amar","Amsterdam Attack":"Ataque Amsterdã","Anderssen's Opening":"Abertura Anderssen",
  "Benko Gambit Accepted":"Gambito Benko Aceito","Benko Gambit Declined":"Gambito Benko Recusado","Blackmar-Diemer Gambit Accepted":"Gambito Blackmar-Diemer Aceito","Blackmar-Diemer Gambit Declined":"Gambito Blackmar-Diemer Recusado",
  "Bogo-Indian Defense":"Defesa Bogo-Índia","Clemenz Opening":"Abertura Clemenz","Danish Gambit":"Gambito Dinamarquês","Danish Gambit Accepted":"Gambito Dinamarquês Aceito","Danish Gambit Declined":"Gambito Dinamarquês Recusado",
  "Elephant Gambit":"Gambito Elefante","English Defense":"Defesa Inglesa","Englund Gambit Declined":"Gambito Englund Recusado","Englund Gambit Complex":"Gambito Englund",
  "Goldsmith Defense":"Defesa Goldsmith","Greek Gambit":"Gambito Grego","Horwitz Defense":"Defesa Horwitz","Kádas Opening":"Abertura Kádas",
  "King's Gambit Accepted":"Gambito do Rei Aceito","King's Gambit Declined":"Gambito do Rei Recusado","King's Knight Opening":"Abertura do Cavalo do Rei",
  "Latvian Gambit":"Gambito Letão","Latvian Gambit Accepted":"Gambito Letão Aceito","Lion Defense":"Defesa Leão","Mieses Opening":"Abertura Mieses",
  "Neo-Grünfeld Defense":"Defesa Neo-Grünfeld","Old Indian Defense":"Defesa Índia Antiga","Pterodactyl Defense":"Defesa Pterodáctilo","Rat Defense":"Defesa Rato",
  "Richter-Veresov Attack":"Ataque Richter-Veresov","Rubinstein Opening":"Abertura Rubinstein","Saragossa Opening":"Abertura Saragoça","Sodium Attack":"Ataque Sódio",
  "St. George Defense":"Defesa São Jorge","Tarrasch Defense":"Defesa Tarrasch","Three Knights Opening":"Abertura dos Três Cavalos","Ware Opening":"Abertura Ware",
  "Queen's Gambit Accepted":"Gambito da Dama Aceito","Queen's Gambit Declined":"Gambito da Dama Recusado","Queen's Indian Defense, with e3":"Índia da Dama com e3",
  "Vienna Gambit, with Max Lange Defense":"Gambito Vienense com Defesa Max Lange","Indian Defense":"Defesa Índia","Semi-Slav Defense Accepted":"Semi-Eslava Aceita",
  "Slav Indian":"Eslava-Índia","Portuguese Opening":"Abertura Portuguesa","Duras Gambit":"Gambito Duras","Nimzo-Indian Defense":"Defesa Nimzo-Índia",
  "Philidor Defense":"Defesa Philidor","Two Knights Defense":"Defesa dos Dois Cavalos","Hippopotamus Defense":"Defesa Hipopótamo","Czech Defense":"Defesa Tcheca",
  "Robatsch Defense":"Defesa Robatsch","Valencia Opening":"Abertura Valência","Formation":"Formação","Dunst Opening":"Abertura Dunst","Barnes Opening":"Abertura Barnes","Gedult's Opening":"Abertura Gedult","Global Opening":"Abertura Global","Creepy Crawly Formation":"Formação Creepy Crawly","Crab Opening":"Abertura Caranguejo","Australian Defense":"Defesa Australiana","Carr Defense":"Defesa Carr","Borg Defense":"Defesa Borg","Fried Fox Defense":"Defesa Fried Fox","Mikenas Defense":"Defesa Mikenas","Kangaroo Defense":"Defesa Canguru","Zaire Defense":"Defesa Zaire","Wade Defense":"Defesa Wade","Ruy Lopez":"Abertura Espanhola (Ruy López)","Semi-Slav Defense":"Defesa Semi-Eslava","Slav Defense":"Defesa Eslava"
};

const planFamilies = Object.entries(OPENING_PLANS)
  .filter(([name]) => !name.includes(':'))
  .map(([name, plan]) => [name, plan.pt]);

/** Nome em português de cada família de aberturas; a tradução explícita vence a do plano. */
export const FAMILY_NAMES = { ...Object.fromEntries(planFamilies), ...TRANSLATED_FAMILIES };
