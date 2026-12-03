import { PetDTO } from "./pet";

/* ------------------------------------------------------------------ */
/* Preferências (Issue #17) — tabela public.preferencias_notificacao   */
/* ------------------------------------------------------------------ */

export type AntecedenciaMinutos = 0 | 15 | 60 | 1440;

export interface PreferenciasNotificacao {
  canalPush: boolean;
  canalApp: boolean;
  canalEmail: boolean;
  lembretesSaude: boolean;
  alertasLeitura: boolean;
  antecedenciaMinutos: AntecedenciaMinutos;
}

// Mesmos valores padrão das colunas no banco
export const PREFERENCIAS_NOTIFICACAO_PADRAO: PreferenciasNotificacao = {
  canalPush: true,
  canalApp: true,
  canalEmail: false,
  lembretesSaude: true,
  alertasLeitura: true,
  antecedenciaMinutos: 0,
};

export const OPCOES_ANTECEDENCIA: {
  valor: AntecedenciaMinutos;
  rotulo: string;
}[] = [
  { valor: 0, rotulo: "Na hora" },
  { valor: 15, rotulo: "15 min antes" },
  { valor: 60, rotulo: "1 hora antes" },
  { valor: 1440, rotulo: "1 dia antes" },
];

/* ------------------------------------------------------------------ */
/* Lembretes de saúde (Issue #45) — tabela public.lembretes_saude      */
/* ------------------------------------------------------------------ */

export type TipoLembrete =
  | "vacina"
  | "vermifugo"
  | "antiparasitario"
  | "medicamento"
  | "consulta"
  | "exame"
  | "higiene"
  | "outro";

export const TIPOS_LEMBRETE: {
  valor: TipoLembrete;
  rotulo: string;
  icone: string; // Ionicons
}[] = [
  { valor: "vacina", rotulo: "Vacina", icone: "shield-checkmark-outline" },
  { valor: "vermifugo", rotulo: "Vermífugo", icone: "bandage-outline" },
  { valor: "antiparasitario", rotulo: "Antipulgas", icone: "bug-outline" },
  { valor: "medicamento", rotulo: "Medicamento", icone: "medkit-outline" },
  { valor: "consulta", rotulo: "Consulta", icone: "medical-outline" },
  { valor: "exame", rotulo: "Exame", icone: "flask-outline" },
  { valor: "higiene", rotulo: "Banho e tosa", icone: "water-outline" },
  {
    valor: "outro",
    rotulo: "Outro",
    icone: "ellipsis-horizontal-circle-outline",
  },
];

export function infoTipoLembrete(tipo: string | null | undefined) {
  return (
    TIPOS_LEMBRETE.find((t) => t.valor === tipo) ??
    TIPOS_LEMBRETE[TIPOS_LEMBRETE.length - 1]
  );
}

export type PetResumoLembrete = Pick<
  PetDTO,
  "id" | "nome" | "especie" | "foto_url"
>;

export interface Lembrete {
  id: string;
  tutor_id: string;
  pet_id: string;
  titulo: string;
  descricao: string | null;
  tipo: TipoLembrete;
  data_hora: string; // ISO (timestamptz)
  concluido: boolean;
  concluido_em: string | null;
  criado_em: string;
  atualizado_em: string;
  pet?: PetResumoLembrete | null;
}

// Campos que o app pode gravar (o banco recusa os demais)
export interface LembretePayload {
  pet_id: string;
  titulo: string;
  descricao: string | null;
  tipo: TipoLembrete;
  data_hora: string;
  concluido?: boolean;
}

/* ------------------------------------------------------------------ */
/* Caixa de avisos (canal "app") — tabela public.notificacoes          */
/* ------------------------------------------------------------------ */

export interface AvisoApp {
  id: string;
  categoria: "lembrete_saude" | "alerta_leitura";
  titulo: string | null;
  mensagem: string | null;
  dados: { url?: string; petId?: string; lembreteId?: string } | null;
  criado_em: string;
  lida_em: string | null;
}

/* ------------------------------------------------------------------ */
/* Situação do push neste aparelho                                      */
/* ------------------------------------------------------------------ */

export type PermissaoNotificacao =
  "concedida" | "negada" | "pendente" | "indisponivel";
