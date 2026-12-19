// Поддерживаем только номера и ссылки на наши маршруты.
export function parseCode(data: string, siteUrl = 'https://muzei-rossii.github.io/muzei-rossii'): { museumId?: string; exhibitId?: string } | null {
  const value = data.trim();
  const bases = [siteUrl.replace(/\/$/, ''), 'https://muzei-rossii.github.io/muzei-rossii'];
  const prefix = bases.find((b) => value.startsWith(b + '/'));
  const route = prefix ? value.slice(prefix.length) : value.replace(/^muzei:\/\//i, '');
  const exhibit = route.match(/^\/?e\/([a-z0-9_-]+)\/([a-z0-9_-]+)\/?$/i);
  if (exhibit) return { museumId: exhibit[1], exhibitId: exhibit[2] };
  const museum = route.match(/^\/?m\/([a-z0-9_-]+)\/?$/i);
  if (museum) return { museumId: museum[1] };
  const number = value.match(/^(?:muzei:\/\/exhibit\/)?(\d{1,5})$/);
  return number ? { exhibitId: number[1] } : null;
}
