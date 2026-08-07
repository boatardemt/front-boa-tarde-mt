const API_BASE = (() => {
  const raw = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
  return raw.startsWith('http') ? `${raw}/api` : '/api';
})();

// O Google só exibe a notícia com imagem grande no Top Stories/Discover quando a
// capa tem pelo menos 1200px de largura (é o que o max-image-preview:large do
// site habilita). Medido em produção: 11 das 15 matérias mais recentes estavam
// abaixo disso, sendo 438x292 o caso mais comum — tamanho de miniatura, sinal de
// que a imagem foi salva do thumbnail de outro site em vez do arquivo original.
// A CDN não faz upscale (?w=1200 numa imagem de 438px devolve 438px), então a
// única correção possível é barrar na entrada.
export const COVER_MIN_WIDTH = 1200;

export type CoverImageCheck =
  | { ok: true; width: number; height: number; warning?: string }
  | { ok: false; width: number; height: number; error: string };

async function readImageSize(file: File): Promise<{ width: number; height: number } | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close?.();
    return size;
  } catch {
    return null;
  }
}

/**
 * Valida a capa de artigo antes do upload. Só para capa de notícia — avatar,
 * banner e foto de classificado têm outros requisitos e não passam por aqui.
 * Se a dimensão não puder ser lida (formato exótico), libera: melhor deixar
 * publicar do que travar a redação por causa do validador.
 */
export async function checkCoverImage(file: File): Promise<CoverImageCheck> {
  const size = await readImageSize(file);
  if (!size) return { ok: true, width: 0, height: 0 };

  const { width, height } = size;
  if (width < COVER_MIN_WIDTH) {
    return {
      ok: false,
      width,
      height,
      error:
        `Esta imagem tem ${width}px de largura. O Google exige ${COVER_MIN_WIDTH}px ` +
        `para destacar a notícia na aba Notícias. Use o arquivo original em vez da miniatura.`,
    };
  }

  // Google prefere paisagem; quase-quadrado ou retrato costuma ser cortado ou
  // rebaixado para thumbnail pequeno no carrossel.
  const ratio = width / height;
  if (ratio < 1.2) {
    return {
      ok: true,
      width,
      height,
      warning:
        `Imagem ${width}x${height} está próxima do quadrado. O Google prefere ` +
        `paisagem (perto de 16:9) — o corte pode ficar ruim no card da notícia.`,
    };
  }

  return { ok: true, width, height };
}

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
