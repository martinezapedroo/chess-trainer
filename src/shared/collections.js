export const average = numbers => (numbers.length ? numbers.reduce((sum, number) => sum + number, 0) / numbers.length : null);

/** Map(chave → itens), na ordem em que as chaves aparecem. Itens sem chave ficam de fora. */
export function groupBy(items, keyOf) {
  const groups = new Map();
  items.forEach(item => {
    const key = keyOf(item);
    if (key == null) return;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  });
  return groups;
}

export const unique = items => [...new Set(items)];
