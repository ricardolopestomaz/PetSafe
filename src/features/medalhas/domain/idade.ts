/** Idade do pet por extenso. O instante atual vem de fora, para a função
 *  continuar pura e testável sem relógio. */
export function descreverIdade(dataNascimento: string | null, agora: Date): string | null {
  if (!dataNascimento) return null;
  const nascimento = new Date(`${dataNascimento.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(nascimento.getTime())) return null;

  let meses =
    (agora.getFullYear() - nascimento.getFullYear()) * 12 +
    (agora.getMonth() - nascimento.getMonth());
  if (agora.getDate() < nascimento.getDate()) meses--;

  if (meses < 0) return null;
  if (meses < 1) return 'Menos de 1 mês';
  if (meses < 12) return `${meses} ${meses === 1 ? 'mês' : 'meses'}`;
  const anos = Math.floor(meses / 12);
  return `${anos} ${anos === 1 ? 'ano' : 'anos'}`;
}
