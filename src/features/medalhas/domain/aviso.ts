import type { AvisoAoTutor, Localizacao } from '@/features/medalhas/types';

export const LIMITES_DO_AVISO = { nome: 120, telefone: 30, mensagem: 500 } as const;

export function localizacaoValida({ latitude, longitude }: Localizacao): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

function limpar(valor: string | undefined, limite: number): string | undefined {
  const texto = valor?.trim();
  return texto ? texto.slice(0, limite) : undefined;
}

/** Monta o aviso com os campos opcionais limpos: vazio vira ausente. */
export function montarAviso(
  codigo: string,
  localizacao: Localizacao,
  campos: { nome?: string; telefone?: string; mensagem?: string },
): AvisoAoTutor {
  return {
    codigo,
    localizacao,
    nome: limpar(campos.nome, LIMITES_DO_AVISO.nome),
    telefone: limpar(campos.telefone, LIMITES_DO_AVISO.telefone),
    mensagem: limpar(campos.mensagem, LIMITES_DO_AVISO.mensagem),
  };
}
