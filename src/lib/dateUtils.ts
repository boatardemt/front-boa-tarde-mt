export function parseDate(input: string | Date | undefined | null): Date {
  if (!input) return new Date();
  if (input instanceof Date) return input;
  const parsed = new Date(input);
  if (!isNaN(parsed.getTime())) return parsed;
  return new Date();
}

export function formatDate(input: string | Date): string {
  const date = parseDate(input);
  return date.toLocaleDateString('pt-BR');
}

export function formatDateTime(input: string | Date): string {
  const date = parseDate(input);
  return date.toLocaleString('pt-BR');
}

export function toISO(input: string | Date): string {
  return parseDate(input).toISOString();
}

export function timeAgo(input: string | Date): string {
  const date = parseDate(input);
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `${minutes}m atrás`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h atrás`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d atrás`;
  return formatDate(date);
}

export function calculateReadTime(content: string): string {
  const wordCount = (content || '').replace(/<[^>]*>/g, '').split(/\s+/).length;
  const minutes = Math.max(1, Math.ceil(wordCount / 200));
  return `${minutes} min`;
}
