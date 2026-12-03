/** Permissão negada é uma resposta, e não um erro do app. */

export type RespostaDePermissao = {
  granted: boolean;
  canAskAgain: boolean;
};

/** seguir: usar o recurso. explicar: pedir de novo, dizendo para que serve.
 *  abrir-ajustes: o sistema não pergunta mais; só os ajustes mudam a resposta. */
export type DecisaoDePermissao = 'seguir' | 'explicar' | 'abrir-ajustes';

export function decidirPelaPermissao({
  granted,
  canAskAgain,
}: RespostaDePermissao): DecisaoDePermissao {
  if (granted) return 'seguir';
  return canAskAgain ? 'explicar' : 'abrir-ajustes';
}
