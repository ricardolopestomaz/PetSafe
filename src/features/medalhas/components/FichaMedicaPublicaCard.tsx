import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import ContatoDoTutor from '@/features/medalhas/components/ContatoDoTutor';
import { mensagemParaOTutor } from '@/features/medalhas/domain/contato';
import type { FichaMedicaPublica } from '@/features/medalhas/types';
import { COLORS, DS } from '@/global/themes';

const C = DS.colors;

type Props = {
  ficha: FichaMedicaPublica | null;
  petNome: string;
};

/** Ficha médica pública exibida ao escanear a medalha (cuidados urgentes para quem encontrou). */
export default function FichaMedicaPublicaCard({ ficha, petNome }: Props) {
  const tags: string[] = [];
  if (ficha?.pesoKg != null) {
    tags.push(`${String(ficha.pesoKg).replace('.', ',')} kg`);
  }
  if (ficha?.castrado === true) tags.push('Castrado');
  if (ficha?.castrado === false) tags.push('Não castrado');
  if (ficha?.tipoSanguineo) tags.push(`Sangue: ${ficha.tipoSanguineo}`);

  const linhas = [
    {
      icone: 'pulse-outline',
      titulo: 'Doenças crônicas',
      valor: ficha?.doencasCronicas,
    },
    {
      icone: 'medkit-outline',
      titulo: 'Medicamentos em uso',
      valor: ficha?.medicamentosUso,
    },
    {
      icone: 'hardware-chip-outline',
      titulo: 'Microchip',
      valor: ficha?.microchip,
    },
    {
      icone: 'document-text-outline',
      titulo: 'Observações médicas',
      valor: ficha?.observacoesMedicas,
    },
  ].filter((l) => Boolean(l.valor));

  const temAlergia = Boolean(ficha?.alergias);
  const temVetContato = Boolean(ficha?.veterinarioTelefone);
  const temVetNomeSemTel = Boolean(!ficha?.veterinarioTelefone && ficha?.veterinarioNome);
  const preenchida =
    tags.length > 0 || temAlergia || linhas.length > 0 || temVetContato || temVetNomeSemTel;

  return (
    <View style={s.secao}>
      <View style={s.cabecalho}>
        <View style={s.iconeCirculo}>
          <Ionicons name="medkit" size={16} color={COLORS.white} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.titulo} accessibilityRole="header">
            Ficha médica
          </Text>
          <Text style={s.subtitulo}>Cuidados importantes para quem encontrou</Text>
        </View>
      </View>

      {preenchida ? (
        <>
          {tags.length > 0 ? (
            <View style={s.tags}>
              {tags.map((tag) => (
                <View key={tag} style={s.tag}>
                  <Text style={s.tagTexto}>{tag}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {temAlergia ? (
            <View style={s.alertaAlergia}>
              <Ionicons name="warning" size={18} color={C.danger} style={{ marginTop: 1 }} />
              <View style={{ flex: 1 }}>
                <Text style={s.alertaTitulo}>Alergias</Text>
                <Text style={s.alertaValor}>{ficha?.alergias}</Text>
              </View>
            </View>
          ) : null}

          {linhas.map((linha) => (
            <View key={linha.titulo} style={s.linha}>
              <Ionicons name={linha.icone as any} size={17} color={COLORS.blue} style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <Text style={s.linhaTitulo}>{linha.titulo}</Text>
                <Text style={s.linhaValor}>{linha.valor}</Text>
              </View>
            </View>
          ))}

          {temVetNomeSemTel ? (
            <View style={s.linha}>
              <Ionicons name="person-outline" size={17} color={COLORS.blue} style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <Text style={s.linhaTitulo}>Veterinário responsável</Text>
                <Text style={s.linhaValor}>{ficha?.veterinarioNome}</Text>
              </View>
            </View>
          ) : null}

          {temVetContato ? (
            <View style={s.vetContatoBox}>
              <ContatoDoTutor
                nome={ficha?.veterinarioNome || 'Veterinário'}
                papel="Veterinário"
                telefone={ficha!.veterinarioTelefone!}
                mensagemPronta={mensagemParaOTutor(petNome)}
              />
            </View>
          ) : null}
        </>
      ) : (
        <Text style={s.vazio}>
          Nenhuma restrição ou informação médica informada pelo tutor.
        </Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  secao: {
    backgroundColor: C.surface,
    borderRadius: DS.radius.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    gap: 12,
  },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconeCirculo: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titulo: { fontSize: 16, fontFamily: DS.font.semibold, color: C.text },
  subtitulo: { fontSize: 11, fontFamily: DS.font.regular, color: C.textMuted },

  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#FFF5DB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  tagTexto: { fontSize: 11, fontFamily: DS.font.semibold, color: COLORS.blue },

  alertaAlergia: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: DS.radius.md,
    backgroundColor: C.dangerBg,
    borderWidth: 1,
    borderColor: C.dangerBorder,
  },
  alertaTitulo: { fontSize: 11, fontFamily: DS.font.bold, color: C.danger },
  alertaValor: { fontSize: 13, fontFamily: DS.font.semibold, color: C.text, marginTop: 1 },

  linha: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  linhaTitulo: { fontSize: 11, fontFamily: DS.font.semibold, color: C.textMuted },
  linhaValor: { fontSize: 13, fontFamily: DS.font.regular, color: C.text, marginTop: 1 },

  vetContatoBox: {
    marginTop: 2,
  },
  vazio: {
    fontSize: 13,
    fontFamily: DS.font.regular,
    color: C.textMuted,
    lineHeight: 19,
  },
});
