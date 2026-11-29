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
