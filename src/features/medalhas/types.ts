/** Tipos do domínio das medalhas. Telas, hooks e domínio só conhecem estes;
 *  o formato que vem do banco fica em services/contrato.ts. */

export type StatusMedalha = 'ativa' | 'inativa';

export type Medalha = {
  id: string;
  petId: string | null;
  codigo: string;
  status: StatusMedalha;
  ativadaEm: string | null;
};

export type Contato = {
  nome: string;
  telefone: string;
};

export type FichaMedicaPublica = {
  pesoKg: number | null;
  castrado: boolean | null;
  tipoSanguineo: string | null;
  microchip: string | null;
  alergias: string | null;
  doencasCronicas: string | null;
  medicamentosUso: string | null;
  veterinarioNome: string | null;
  veterinarioTelefone: string | null;
  observacoesMedicas: string | null;
};

/** O que a página pública mostra para quem encontrou o pet. */
export type PetPublico = {
  codigo: string;
  pet: {
    nome: string;
    especie: string | null;
    raca: string | null;
    dataNascimento: string | null;
    fotoUrl: string | null;
    observacoes: string | null;
  };
  tutor: {
    primeiroNome: string | null;
    telefone: string | null;
  };
  contatosDeEmergencia: Contato[];
  fichaMedica: FichaMedicaPublica | null;
};

export type Localizacao = {
  latitude: number;
  longitude: number;
};

/** O que quem encontrou o pet envia ao tutor. */
export type AvisoAoTutor = {
  codigo: string;
  localizacao: Localizacao;
  nome?: string;
  telefone?: string;
  mensagem?: string;
};
