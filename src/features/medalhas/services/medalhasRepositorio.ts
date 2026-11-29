import type { AvisoAoTutor, Medalha, PetPublico } from '@/features/medalhas/types';
import { lerIdDaLeitura, lerMedalha, lerPetPublico } from './contrato.ts';
import { ApiNaoConfigurada, ErroDaApi, FalhaDeRede } from './falhas.ts';
import type { FonteDeMedalhas, RespostaDaFonte } from './fonte.ts';

/** Fronteira de onde as medalhas vêm. Telas e hooks conhecem só este tipo,
 *  e não sabem que existe Supabase, HTTP ou SQL do outro lado. */
export type RepositorioDeMedalhas = {
  vincular: (codigo: string, petId: string, sinal?: AbortSignal) => Promise<Medalha>;
  medalhaAtivaDoPet: (petId: string, sinal?: AbortSignal) => Promise<Medalha | null>;
  desativar: (medalhaId: string, sinal?: AbortSignal) => Promise<void>;
  petPublico: (codigo: string, sinal?: AbortSignal) => Promise<PetPublico | null>;
  avisarTutor: (aviso: AvisoAoTutor, sinal?: AbortSignal) => Promise<string>;
};

type OpcoesDoRepositorio = {
  fonte: FonteDeMedalhas;
  limiteMs?: number;
};

function erroDeCancelamento(): Error {
  const erro = new Error('A requisição foi cancelada.');
  erro.name = 'AbortError';
  return erro;
}

export function criarRepositorioDeMedalhas({
  fonte,
  limiteMs = 10_000,
}: OpcoesDoRepositorio): RepositorioDeMedalhas {
  /** Executa um pedido com tempo limite e classifica o desfecho em
   *  FalhaDeRede, ErroDaApi ou dados brutos (ainda no formato do contrato). */
  async function executar(
    pedido: (sinal: AbortSignal) => Promise<RespostaDaFonte>,
    sinalExterno?: AbortSignal,
  ): Promise<unknown> {
    if (!fonte.configurada) throw new ApiNaoConfigurada();

    const controle = new AbortController();
    const cancelar = () => controle.abort();
    let estourou = false;
    const relogio = setTimeout(() => {
      estourou = true;
      controle.abort();
    }, limiteMs);
    sinalExterno?.addEventListener('abort', cancelar);

    // 1. Rede: obter a resposta.
    let resposta: RespostaDaFonte;
    try {
      resposta = await pedido(controle.signal);
    } catch {
      resposta = { dados: null, status: 0, erro: { mensagem: 'sem resposta' } };
    } finally {
      clearTimeout(relogio);
      sinalExterno?.removeEventListener('abort', cancelar);
    }

    // 2. Interpretação: decidir o que a resposta significa.
    if (resposta.status === 0) {
      if (estourou) throw new FalhaDeRede('tempo');
      if (sinalExterno?.aborted) throw erroDeCancelamento();
      throw new FalhaDeRede('conexao');
    }
    if (resposta.erro || resposta.status >= 400) {
      throw new ErroDaApi(resposta.status, resposta.erro?.mensagem ?? null);
    }
    return resposta.dados;
  }

  return {
    async vincular(codigo, petId, sinal) {
      const dados = await executar(
        (s) => fonte.chamarFuncao('vincular_medalha', { p_codigo: codigo, p_pet_id: petId }, s),
        sinal,
      );
      return lerMedalha(dados);
    },

    async medalhaAtivaDoPet(petId, sinal) {
      const dados = await executar((s) => fonte.lerMedalhaAtivaDoPet(petId, s), sinal);
      return dados === null ? null : lerMedalha(dados);
    },

    async desativar(medalhaId, sinal) {
      await executar((s) => fonte.desativarMedalha(medalhaId, s), sinal);
    },

    async petPublico(codigo, sinal) {
      const dados = await executar(
        (s) => fonte.chamarFuncao('obter_pet_publico', { p_codigo: codigo }, s),
        sinal,
      );
      return lerPetPublico(dados);
    },

    async avisarTutor(aviso, sinal) {
      const dados = await executar(
        (s) =>
          fonte.chamarFuncao(
            'registrar_leitura_publica',
            {
              p_codigo: aviso.codigo,
              p_latitude: aviso.localizacao.latitude,
              p_longitude: aviso.localizacao.longitude,
              p_encontrado_nome: aviso.nome ?? null,
              p_encontrado_telefone: aviso.telefone ?? null,
              p_mensagem: aviso.mensagem ?? null,
            },
            s,
          ),
        sinal,
      );
      return lerIdDaLeitura(dados);
    },
  };
}
