import { CriarPetPayload, PetDTO } from "@/@types/pet";
import { supabase } from "@/lib/supabaseClient";

export type Pet = PetDTO;
export type { CriarPetPayload, PetDTO };

// Deixe false para ver só os dados reais do banco.
// Mude para true apenas em demonstrações sem login.
const USAR_MOCK = false;

export const MOCK_PETS: Pet[] = [
  {
    id: "demo-pet-1",
    nome: "Pipoca",
    especie: "Cachorro",
    raca: "Golden Retriever",
    observacoes: "Dócil, brincalhão e com coleira inteligente PetSafe ativa.",
  },
  {
    id: "demo-pet-2",
    nome: "Mimi",
    especie: "Gato",
    raca: "Siamês",
    observacoes: "Gata dócil, castrada.",
  },
  {
    id: "demo-pet-3",
    nome: "Thor",
    especie: "Cachorro",
    raca: "Bulldog Francês",
    observacoes: "Muito carinhoso.",
  },
];

// CREATE
export async function criarPet(pet: CriarPetPayload) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Usuário não autenticado");

  const { data, error } = await supabase
    .from("pets")
    .insert({ ...pet, tutor_id: user.id })
    .select()
    .single();

  if (error) throw error;
  return data;
}

// READ - lista os pets do tutor logado.
// O filtro por tutor_id deixa a consulta explícita, mas quem garante o isolamento
// é a RLS "tutor ve seus pets" (auth.uid() = tutor_id) no banco.
// Em caso de falha, lança o erro: quem chama decide entre "sem pets" e "erro ao carregar".
export async function listarMeusPets(): Promise<Pet[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return USAR_MOCK ? MOCK_PETS : [];

  const { data, error } = await supabase
    .from("pets")
    .select("*")
    .eq("tutor_id", user.id)
    .order("criado_em", { ascending: false });

  if (error) {
    console.warn("[listarMeusPets]", error.message);
    if (USAR_MOCK) return MOCK_PETS;
    throw new Error(`Não foi possível carregar seus pets (${error.message}).`);
  }

  return data ?? [];
}

// READ - um pet específico
export async function getPet(id: string) {
  const { data, error } = await supabase
    .from("pets")
    .select("*")
    .eq("id", id)
    .single();

  if (!error && data) return data;

  if (USAR_MOCK) {
    return MOCK_PETS.find((p) => p.id === id) || MOCK_PETS[0];
  }
  throw error ?? new Error("Pet não encontrado");
}

// UPDATE
export async function atualizarPet(id: string, campos: Partial<Pet>) {
  const { data, error } = await supabase
    .from("pets")
    .update(campos)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

// DELETE
export async function deletarPet(id: string) {
  const { error } = await supabase.from("pets").delete().eq("id", id);
  if (error) throw error;
}
