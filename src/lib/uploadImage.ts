const API_BASE = (() => {
  const raw = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
  return raw.startsWith('http') ? `${raw}/api` : '/api';
})();

export async function uploadImage(file: File): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  const token = localStorage.getItem('token');
  const res = await fetch(`${API_BASE}/admin/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token ?? ''}` },
    body: form,
  });
  if (!res.ok) throw new Error('Upload falhou');
  const data = await res.json();
  return data.url as string;
}

export async function uploadImages(files: File[]): Promise<string[]> {
  return Promise.all(files.map(uploadImage));
}
