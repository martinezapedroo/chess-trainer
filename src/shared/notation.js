const FIGURINES = { K: '\u2654', Q: '\u2655', R: '\u2656', B: '\u2657', N: '\u2658' };
const TEXT_PRESENTATION = '\uFE0E';
const PIECE_LETTER_IN_TEXT = /(^|[^A-Za-z])([KQRBN])(?=[a-h]?[1-8]?x?[a-h][1-8])/g;

const figurineSpan = letter => `<span class="fig">${FIGURINES[letter]}${TEXT_PRESENTATION}</span>`;

/** Lance isolado: toda letra maiúscula de peça vira figurinha. */
export const figurineMove = san => san.replace(/[KQRBN]/g, figurineSpan);

/** Lance isolado, sem HTML, para avisos em texto puro. */
export const plainFigurineMove = san => san.replace(/[KQRBN]/g, letter => FIGURINES[letter] + TEXT_PRESENTATION);

/** Texto corrido: só as letras que fazem parte de um lance viram figurinha. */
export const figurineText = text =>
  String(text).replace(PIECE_LETTER_IN_TEXT, (match, before, letter) => before + figurineSpan(letter));

export const figurineTextWithPromotions = text =>
  figurineText(text).replace(/=([QRBN])/g, (match, letter) => `=${figurineSpan(letter)}`);

/** 1 → '1.', 2 → '1...': número do lance a partir da contagem de meios-lances. */
export const plyLabel = ply => `${Math.ceil(ply / 2)}${ply % 2 ? '.' : '...'}`;
