/** Baixa um JSON; lança erro também quando o servidor responde que o arquivo não existe. */
export async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}
