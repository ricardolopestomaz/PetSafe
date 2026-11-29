/** Links de contato com o tutor. Funções puras. */

/** Só os dígitos; acrescenta 55 (Brasil) quando o número vem com DDD e sem DDI. */
export function telefoneParaWhatsApp(telefone: string): string {
  const digitos = telefone.replace(/\D/g, '');
  if (digitos.length === 10 || digitos.length === 11) return `55${digitos}`;
  return digitos;
}

export function linkDeWhatsApp(telefone: string, mensagem: string): string {
  return `https://wa.me/${telefoneParaWhatsApp(telefone)}?text=${encodeURIComponent(mensagem)}`;
}

export function linkDeLigacao(telefone: string): string {
  return `tel:${telefone.replace(/[^\d+]/g, '')}`;
}

export function mensagemParaOTutor(nomeDoPet: string): string {
  return `Olá! Encontrei o(a) ${nomeDoPet} pela medalha PetSafe.`;
}
