import { supabase, supabaseConfigurado } from '@/lib/supabaseClient';

import type { FonteDeMedalhas, RespostaDaFonte } from './fonte';
import { criarRepositorioDeMedalhas } from './medalhasRepositorio';

/** Adaptador: único arquivo da funcionalidade que conhece o Supabase. */

type RespostaSupabase = {
  data: unknown;
  status: number;
  error: { message: string } | null;
};

function traduzir({ data, status, error }: RespostaSupabase): RespostaDaFonte {
  return { dados: data, status, erro: error ? { mensagem: error.message } : null };
}

export const fonteSupabase: FonteDeMedalhas = {
  configurada: supabaseConfigurado,

  async chamarFuncao(nome, argumentos, sinal) {
    return traduzir(await supabase.rpc(nome, argumentos).abortSignal(sinal));
  },

  async lerMedalhaAtivaDoPet(petId, sinal) {
    return traduzir(
      await supabase
        .from('medalhas')
        .select('id, pet_id, codigo_qr, status, data_ativacao')
        .eq('pet_id', petId)
        .eq('status', 'ativa')
        .order('data_ativacao', { ascending: false })
        .limit(1)
        .abortSignal(sinal)
        .maybeSingle(),
    );
  },

  async desativarMedalha(id, sinal) {
    const resposta = traduzir(
      await supabase
        .from('medalhas')
        .update({ status: 'inativa' })
        .eq('id', id)
        .select('id')
        .abortSignal(sinal),
    );
    // A RLS filtra em silêncio: nenhuma linha alterada quer dizer que a
    // medalha não existe ou não é deste tutor.
    if (!resposta.erro && Array.isArray(resposta.dados) && resposta.dados.length === 0) {
      return { dados: null, status: 404, erro: { mensagem: 'Medalha não encontrada.' } };
    }
    return resposta;
  },
};

/* O Expo troca process.env.EXPO_PUBLIC_SITE_URL pelo valor do .env quando gera
 * o pacote. Por isso a leitura usa ponto, sem desestruturar. */
export const siteConfigurado: string | undefined = process.env.EXPO_PUBLIC_SITE_URL;

export const repositorioDeMedalhas = criarRepositorioDeMedalhas({ fonte: fonteSupabase });
