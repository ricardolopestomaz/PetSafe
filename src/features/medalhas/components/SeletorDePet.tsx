import { FlatList, Pressable, StyleSheet, Text } from 'react-native';

import { PetIconBySpecies } from '@/components/PetIcons';
import { COLORS, DS } from '@/global/themes';
import type { Pet } from '@/services/pets';

const C = DS.colors;

type Props = {
  pets: Pet[];
  selecionadoId: string | null;
  desabilitado?: boolean;
  onEscolher: (id: string) => void;
};

/** Chips para escolher o pet que vai usar a medalha. */
export default function SeletorDePet({ pets, selecionadoId, desabilitado, onEscolher }: Props) {
  return (
    <FlatList
      horizontal
      data={pets}
      keyExtractor={(p) => p.id}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={s.lista}
      accessibilityRole="radiogroup"
      accessibilityLabel="Pet que vai usar a medalha"
      renderItem={({ item }) => {
        const ativo = item.id === selecionadoId;
        return (
          <Pressable
            onPress={() => onEscolher(item.id)}
            disabled={desabilitado}
            style={[s.chip, ativo && s.chipAtivo]}
            accessibilityRole="radio"
            accessibilityLabel={item.nome}
            accessibilityState={{ selected: ativo, disabled: Boolean(desabilitado) }}
          >
            <PetIconBySpecies
              especie={item.especie}
              size={16}
              fallbackColor={ativo ? COLORS.white : COLORS.blue}
            />
            <Text style={[s.texto, ativo && s.textoAtivo]}>{item.nome}</Text>
          </Pressable>
        );
      }}
    />
  );
}

const s = StyleSheet.create({
  lista: { gap: 8 },
  // Alvo de toque de 48 dp (aula 5).
  chip: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
  },
  chipAtivo: { backgroundColor: COLORS.blue, borderColor: COLORS.blue },
  texto: { fontSize: 14, fontFamily: DS.font.semibold, color: COLORS.blue },
  textoAtivo: { color: COLORS.white },
});
