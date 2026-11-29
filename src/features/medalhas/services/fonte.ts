/** O que o repositório exige de quem fala com o banco. Quem implementa decide
 *  se usa o Supabase de verdade ou uma fonte falsa, nos testes. */

export type RespostaDaFonte = {
  dados: unknown;
  /** Código HTTP da resposta; 0 quando a requisição não teve resposta. */
  status: number;
  erro: { mensagem: string } | null;
};

export type FonteDeMedalhas = {
  configurada: boolean;
  chamarFuncao: (
    nome: string,
    argumentos: Record<string, unknown>,
    sinal: AbortSignal,
  ) => Promise<RespostaDaFonte>;
  lerMedalhaAtivaDoPet: (petId: string, sinal: AbortSignal) => Promise<RespostaDaFonte>;
  desativarMedalha: (id: string, sinal: AbortSignal) => Promise<RespostaDaFonte>;
};
