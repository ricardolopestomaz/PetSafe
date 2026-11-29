/** Regras do código gravado na medalha. Funções puras: sem React, sem Expo. */

/** Caminho da página pública aberta pela medalha: /medalha/{codigo}.
 *  É o nome da pasta src/app/medalha: se um mudar, o outro muda junto. */
export const PREFIXO_DA_ROTA_PUBLICA = 'medalha';

const FORMATO_DO_CODIGO = /^[A-Z0-9_-]{4,64}$/;

export function normalizarCodigo(codigo: string): string {
  return codigo.trim().toUpperCase();
}

export function codigoValido(codigo: string): boolean {
  return FORMATO_DO_CODIGO.test(normalizarCodigo(codigo));
}

/**
 * Extrai o código a partir do conteúdo lido no QR Code. Aceita a URL impressa
 * na medalha (https://qualquer-dominio/medalha/CODIGO) ou só o código.
 * Devolve null quando o conteúdo não é de uma medalha PetSafe.
 */
export function extrairCodigoMedalha(conteudo: string): string | null {
  const texto = conteudo.trim();
  if (texto === '') return null;

  if (/^https?:\/\//i.test(texto)) {
    let url: URL;
    try {
      url = new URL(texto);
    } catch {
      return null;
    }
    const partes = url.pathname.split('/').filter(Boolean);
    if (partes.length < 2 || partes[partes.length - 2] !== PREFIXO_DA_ROTA_PUBLICA) {
      return null;
    }
    let ultimo: string;
    try {
      ultimo = decodeURIComponent(partes[partes.length - 1]);
    } catch {
      return null;
    }
    const codigo = normalizarCodigo(ultimo);
    return codigoValido(codigo) ? codigo : null;
  }

  const codigo = normalizarCodigo(texto);
  return codigoValido(codigo) ? codigo : null;
}

/** Caminho da rota pública dentro do app: /medalha/{codigo}. */
export function caminhoPublico(codigo: string): string {
  return `/${PREFIXO_DA_ROTA_PUBLICA}/${encodeURIComponent(codigo)}`;
}

/** URL completa que vai gravada no QR Code. O site vem de fora (configuração). */
export function urlPublica(codigo: string, site: string): string {
  return `${site.replace(/\/+$/, '')}${caminhoPublico(codigo)}`;
}
