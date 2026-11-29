import { ErroDeContrato } from './contrato.ts';

/** A requisição ficou sem resposta: sem conexão ou fora do prazo. */
export class FalhaDeRede extends Error {
  readonly motivo: 'conexao' | 'tempo';

  constructor(motivo: 'conexao' | 'tempo') {
    super(motivo === 'tempo' ? 'tempo esgotado' : 'sem conexão');
    this.name = 'FalhaDeRede';
    this.motivo = motivo;
  }
}

/** O servidor respondeu com um código de erro (4xx ou 5xx). */
export class ErroDaApi extends Error {
  readonly status: number;
  /** Explicação para mostrar ao usuário, quando o servidor manda uma (4xx das RPCs). */
  readonly detalhe: string | null;

  constructor(status: number, detalhe: string | null) {
    super(`${status}: ${detalhe ?? 'sem detalhe'}`);
    this.name = 'ErroDaApi';
    this.status = status;
    this.detalhe = detalhe;
  }
}

/** O endereço do Supabase não está no .env. */
export class ApiNaoConfigurada extends Error {
  constructor() {
    super('EXPO_PUBLIC_SUPABASE_URL não configurada');
    this.name = 'ApiNaoConfigurada';
  }
}

/** Frase para a tela. Código HTTP e nome de classe ficam no console. */
export function descreverFalha(erro: unknown): string {
  if (erro instanceof FalhaDeRede) {
    return erro.motivo === 'tempo'
      ? 'O servidor demorou demais para responder. Tente de novo.'
      : 'Sem conexão com o servidor. Confira a internet e tente de novo.';
  }
  if (erro instanceof ErroDaApi) {
    if (erro.status === 401) return 'Sua sessão terminou. Entre de novo para continuar.';
    if (erro.status >= 400 && erro.status < 500 && erro.detalhe) return erro.detalhe;
    if (erro.status >= 500) return 'O servidor está com problemas. Tente de novo em alguns minutos.';
    return 'O servidor recusou o pedido.';
  }
  if (erro instanceof ErroDeContrato) {
    return 'O servidor respondeu em um formato que esta versão do app não reconhece.';
  }
  if (erro instanceof ApiNaoConfigurada) {
    return 'O endereço do servidor não está configurado. Confira o arquivo .env.';
  }
  return 'Algo deu errado. Tente de novo.';
}

export type FalhaDeEscrita = { mensagem: string; podeRepetir: boolean };

/**
 * Sem resposta, o app não sabe se o servidor gravou. Uma operação que não é
 * repetível (criar uma leitura) não deve ser refeita às cegas.
 */
export function descreverFalhaDeEscrita(
  erro: unknown,
  { repetivel, oQue }: { repetivel: boolean; oQue: string },
): FalhaDeEscrita {
  if (erro instanceof FalhaDeRede && !repetivel) {
    return {
      mensagem: `Não deu para confirmar se ${oQue}. Confira a conexão antes de tentar de novo.`,
      podeRepetir: false,
    };
  }
  if (erro instanceof ErroDaApi) {
    const podeRepetir = erro.status === 503 || erro.status === 429 || (repetivel && erro.status >= 500);
    return { mensagem: descreverFalha(erro), podeRepetir };
  }
  return { mensagem: descreverFalha(erro), podeRepetir: repetivel };
}
