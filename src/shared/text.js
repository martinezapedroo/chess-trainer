const HTML_ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => HTML_ENTITIES[character]);

export const capitalize = text => text[0].toUpperCase() + text.slice(1);

export const pluralize = (count, singular, plural = `${singular}s`) => `${count} ${count === 1 ? singular : plural}`;

export const twoDigits = number => String(number).padStart(2, '0');

/** ['a', 'b', 'c'] → 'a, b e c'. */
export const joinWithAnd = items =>
  (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`);
