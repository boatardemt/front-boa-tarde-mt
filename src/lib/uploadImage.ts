const API_BASE = (() => {
  const raw = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
  return raw.startsWith('http') ? `${raw}/api` : '/api';
})();

// O Google só exibe a notícia com imagem grande no Top Stories/Discover quando a
// capa tem pelo menos 1200px de largura (é o que o max-image-preview:large do
// site habilita). Medido em produção: 11 das 15 matérias mais recentes estavam
// abaixo disso, sendo 438x292 o caso mais comum — tamanho de miniatura, sinal de
// que a imagem foi salva do thumbnail de outro site em vez do arquivo original.
// A CDN não faz upscale (?w=1200 numa imagem de 438px devolve 438px).
//
// Regra de faixa (o backend amplia no upload — ver task 12 em BACKEND-SEO-TASKS.md):
//   >= 1200px  ideal, sobe como está
//   870..1199  sobe e o backend amplia para 1200 (fator <= 1,38x, perda aceitável)
//   < 870px    rejeita — ampliar 438px para 1200px é 2,7x, sai borrado e perde
//              o clique no carrossel, que é o que de fato importa
export const COVER_IDEAL_WIDTH = 1200;
export const COVER_MIN_WIDTH = 870;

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
        `Esta imagem tem só ${width}px de largura — o Google precisa de ${COVER_IDEAL_WIDTH}px ` +
        `para destacar a notícia na aba Notícias. Ampliar a partir de ${width}px deixaria a foto ` +
        `borrada no carrossel. Procure o arquivo original (a matéria de origem quase sempre tem ` +
        `a versão grande) em vez da miniatura.`,
    };
  }

  const warnings: string[] = [];

  // Faixa 870..1199: passa, mas o backend vai ampliar. Avisar para o editor
  // preferir o original quando ele existir — ampliação nunca melhora nitidez.
  if (width < COVER_IDEAL_WIDTH) {
    warnings.push(
      `Imagem tem ${width}px e será ampliada para ${COVER_IDEAL_WIDTH}px automaticamente. ` +
      `Se você tiver o arquivo original maior, prefira ele — fica mais nítido no Google.`,
    );
  }

  // Google prefere paisagem; quase-quadrado ou retrato costuma ser cortado ou
  // rebaixado para thumbnail pequeno no carrossel.
  if (width / height < 1.2) {
    warnings.push(
      `Proporção ${width}x${height} está próxima do quadrado. O Google prefere paisagem ` +
      `(perto de 16:9) — o corte pode ficar ruim no card da notícia.`,
    );
  }

  return warnings.length > 0
    ? { ok: true, width, height, warning: warnings.join(' ') }
    : { ok: true, width, height };
}

/**
 * `purpose` define o tratamento no servidor. Só `'cover'` ativa a regra de
 * capa (rejeita < 870px, amplia 870–1199 para 1200). Sem o parâmetro o
 * comportamento é o de sempre — é o que mantém avatar, banner e imagem de
 * conteúdo fora da regra, já que todos usam este mesmo endpoint.
 */
export type UploadPurpose = 'cover';

export async function uploadImage(file: File, purpose?: UploadPurpose): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  const token = localStorage.getItem('token');
  const url = purpose
    ? `${API_BASE}/admin/upload?purpose=${encodeURIComponent(purpose)}`
    : `${API_BASE}/admin/upload`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token ?? ''}` },
    body: form,
  });

  if (!res.ok) {
    // O servidor recusa capa pequena com 422 + mensagem pronta pro editor
    // (cover_image_too_small). Repassar essa mensagem em vez de engolir num
    // "Upload falhou" genérico — a validação de cliente cobre o caso comum,
    // mas os limiares podem divergir e o texto do servidor é o que explica.
    const serverMessage = await res
      .json()
      .then((body: any) => (typeof body?.message === 'string' ? body.message : ''))
      .catch(() => '');
    throw new Error(serverMessage || 'Upload falhou');
  }

  const data = await res.json();
  return data.url as string;
}

export async function uploadImages(files: File[]): Promise<string[]> {
  // Arrow explícita: `files.map(uploadImage)` passaria o índice do array como
  // `purpose`, mandando "?purpose=0" pro servidor.
  return Promise.all(files.map(f => uploadImage(f)));
}
