import type { FichaMedicaPublica, Medalha, PetPublico } from '@/features/medalhas/types';

/* Representação dos dados como o banco (Supabase/PostgREST) devolve.
 * O sufixo NaApi marca que o valor ainda está no formato do transporte.
 * Telas, hooks e domínio nunca importam este arquivo: recebem os tipos do
 * domínio, já conferidos pelas funções ler* abaixo. */

export type MedalhaNaApi = {
  id: string;
  pet_id: string | null;
  codigo_qr: string;
  status: 'ativa' | 'inativa';
  data_ativacao: string | null;
};

export type FichaMedicaPublicaNaApi = {
  peso_kg: number | string | null;
  castrado: boolean | null;
  tipo_sanguineo: string | null;
  microchip: string | null;
  alergias: string | null;
  doencas_cronicas: string | null;
  medicamentos_uso: string | null;
  veterinario_nome: string | null;
  veterinario_telefone: string | null;
  observacoes_medicas: string | null;
};

export type PetPublicoNaApi = {
  codigo: string;
  pet: {
    nome: string;
    especie: string | null;
    raca: string | null;
    data_nascimento: string | null;
    foto_url: string | null;
    observacoes: string | null;
  };
  tutor: { primeiro_nome: string | null; telefone: string | null };
  contatos: { nome: string; telefone: string }[];
  ficha_medica?: FichaMedicaPublicaNaApi | null;
};

/** A resposta chegou, mas não tem a forma que o contrato promete. */
export class ErroDeContrato extends Error {
  readonly campo: string;

  constructor(campo: string, mensagem: string) {
    super(`${campo}: ${mensagem}`);
    this.name = 'ErroDeContrato';
    this.campo = campo;
  }
}

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function texto(obj: Record<string, unknown>, chave: string, caminho: string): string {
  const valor = obj[chave];
  if (typeof valor !== 'string' || valor === '') {
    throw new ErroDeContrato(`${caminho}.${chave}`, 'esperava texto não vazio');
  }
  return valor;
}

function textoOuNulo(obj: Record<string, unknown>, chave: string, caminho: string): string | null {
  const valor = obj[chave];
  if (valor === null || valor === undefined) return null;
  if (typeof valor !== 'string') {
    throw new ErroDeContrato(`${caminho}.${chave}`, 'esperava texto ou null');
  }
  return valor.trim() === '' ? null : valor;
}

function numeroOuNulo(obj: Record<string, unknown>, chave: string, caminho: string): number | null {
  const valor = obj[chave];
  if (valor === null || valor === undefined) return null;
  if (typeof valor === 'number') {
    if (!Number.isFinite(valor)) {
      throw new ErroDeContrato(`${caminho}.${chave}`, 'esperava número finito');
    }
    return valor;
  }
  if (typeof valor === 'string') {
    const limpo = valor.trim();
    if (limpo === '') return null;
    const n = Number(limpo);
    if (!Number.isFinite(n)) {
      throw new ErroDeContrato(`${caminho}.${chave}`, 'esperava número válido');
    }
    return n;
  }
  throw new ErroDeContrato(`${caminho}.${chave}`, 'esperava número ou null');
}

function booleanoOuNulo(
  obj: Record<string, unknown>,
  chave: string,
  caminho: string,
): boolean | null {
  const valor = obj[chave];
  if (valor === null || valor === undefined) return null;
  if (typeof valor !== 'boolean') {
    throw new ErroDeContrato(`${caminho}.${chave}`, 'esperava booleano ou null');
  }
  return valor;
}

function objeto(valor: unknown, caminho: string): Record<string, unknown> {
  if (!ehObjeto(valor)) throw new ErroDeContrato(caminho, 'esperava um objeto');
  return valor;
}

function lerFichaMedicaPublica(dado: unknown): FichaMedicaPublica | null {
  if (dado === null || dado === undefined) return null;
  const caminho = 'resposta.ficha_medica';
  const obj = objeto(dado, caminho);

  const ficha: FichaMedicaPublica = {
    pesoKg: numeroOuNulo(obj, 'peso_kg', caminho),
    castrado: booleanoOuNulo(obj, 'castrado', caminho),
    tipoSanguineo: textoOuNulo(obj, 'tipo_sanguineo', caminho),
    microchip: textoOuNulo(obj, 'microchip', caminho),
    alergias: textoOuNulo(obj, 'alergias', caminho),
    doencasCronicas: textoOuNulo(obj, 'doencas_cronicas', caminho),
    medicamentosUso: textoOuNulo(obj, 'medicamentos_uso', caminho),
    veterinarioNome: textoOuNulo(obj, 'veterinario_nome', caminho),
    veterinarioTelefone: textoOuNulo(obj, 'veterinario_telefone', caminho),
    observacoesMedicas: textoOuNulo(obj, 'observacoes_medicas', caminho),
  };

  const temAlgumValor = Object.values(ficha).some((v) => v !== null);
  return temAlgumValor ? ficha : null;
}

/** Converte a linha de public.medalhas (ou o retorno de vincular_medalha). */
export function lerMedalha(dado: unknown, caminho = 'medalha'): Medalha {
  const obj = objeto(dado, caminho);
  const status = obj.status;
  if (status !== 'ativa' && status !== 'inativa') {
    throw new ErroDeContrato(`${caminho}.status`, `valor desconhecido: ${String(status)}`);
  }
  return {
    id: texto(obj, 'id', caminho),
    petId: textoOuNulo(obj, 'pet_id', caminho),
    codigo: texto(obj, 'codigo_qr', caminho),
    status,
    ativadaEm: textoOuNulo(obj, 'data_ativacao', caminho),
  };
}

/** Converte o retorno de obter_pet_publico. null = medalha inexistente ou desativada. */
export function lerPetPublico(dado: unknown): PetPublico | null {
  if (dado === null) return null;
  const obj = objeto(dado, 'resposta');
  const pet = objeto(obj.pet, 'resposta.pet');
  const tutor = objeto(obj.tutor, 'resposta.tutor');

  if (!Array.isArray(obj.contatos)) {
    throw new ErroDeContrato('resposta.contatos', 'esperava uma lista');
  }
  const contatosDeEmergencia = obj.contatos.map((item, i) => {
    const caminho = `resposta.contatos[${i}]`;
    const contato = objeto(item, caminho);
    return { nome: texto(contato, 'nome', caminho), telefone: texto(contato, 'telefone', caminho) };
  });

  return {
    codigo: texto(obj, 'codigo', 'resposta'),
    pet: {
      nome: texto(pet, 'nome', 'resposta.pet'),
      especie: textoOuNulo(pet, 'especie', 'resposta.pet'),
      raca: textoOuNulo(pet, 'raca', 'resposta.pet'),
      dataNascimento: textoOuNulo(pet, 'data_nascimento', 'resposta.pet'),
      fotoUrl: textoOuNulo(pet, 'foto_url', 'resposta.pet'),
      observacoes: textoOuNulo(pet, 'observacoes', 'resposta.pet'),
    },
    tutor: {
      primeiroNome: textoOuNulo(tutor, 'primeiro_nome', 'resposta.tutor'),
      telefone: textoOuNulo(tutor, 'telefone', 'resposta.tutor'),
    },
    contatosDeEmergencia,
    fichaMedica: lerFichaMedicaPublica(obj.ficha_medica),
  };
}

/** Converte o retorno de registrar_leitura_publica: o id da leitura criada. */
export function lerIdDaLeitura(dado: unknown): string {
  if (typeof dado !== 'string' || dado === '') {
    throw new ErroDeContrato('leitura', 'esperava o id da leitura');
  }
  return dado;
}
