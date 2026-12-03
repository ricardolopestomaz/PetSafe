import { readFileSync } from 'node:fs';

/** Lê um exemplo do contrato em docs/api/medalhas/exemplos. O mesmo arquivo
 *  serve à documentação e aos testes, para os dois não discordarem. */
export function exemplo(nome) {
  const url = new URL(`../../docs/api/medalhas/exemplos/${nome}.json`, import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8'));
}

/** Fonte falsa: responde o que o teste mandar e anota cada pedido. */
export function fonteFalsa(respostas = {}, { configurada = true } = {}) {
  const pedidos = [];
  const responder = async (chave, dados) => {
    pedidos.push({ chave, dados });
    const resposta = respostas[chave];
    if (typeof resposta === 'function') return resposta(dados);
    return resposta ?? { dados: null, status: 200, erro: null };
  };
  return {
    pedidos,
    fonte: {
      configurada,
      chamarFuncao: (nome, argumentos, sinal) => responder(nome, { argumentos, sinal }),
      lerMedalhaAtivaDoPet: (petId, sinal) => responder('medalhaAtiva', { petId, sinal }),
      desativarMedalha: (id, sinal) => responder('desativar', { id, sinal }),
    },
  };
}

/** Pedido que nunca responde: só termina quando o sinal é abortado, e então
 *  devolve status 0, como o cliente do Supabase faz. */
export function semResposta({ sinal }) {
  return new Promise((resolver) => {
    sinal.addEventListener('abort', () => {
      resolver({ dados: null, status: 0, erro: { mensagem: 'AbortError' } });
    });
  });
}
