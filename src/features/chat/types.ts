export type RemetenteChat = "encontrador" | "tutor";

export type TipoMensagemChat = "texto" | "localizacao";

export type StatusConversaChat = "ativa" | "encerrada";

export interface ChatMensagem {
  id: string;
  conversa_id: string;
  remetente: RemetenteChat;
  tipo: TipoMensagemChat;
  conteudo: string | null;
  latitude: number | null;
  longitude: number | null;
  lida_em: string | null;
  criado_em: string;
}

export interface ChatPetResumo {
  id?: string;
  nome: string;
  especie: string | null;
  foto_url: string | null;
}

export interface ChatConversaResumo {
  id: string;
  pet_id: string;
  medalha_id: string;
  tutor_id: string;
  encontrador_nome: string | null;
  status: StatusConversaChat;
  ultima_mensagem_texto: string | null;
  ultima_mensagem_em: string;
  ultima_mensagem_remetente: RemetenteChat | null;
  nao_lidas_tutor: number;
  nao_lidas_encontrador: number;
  criado_em: string;
  pet: ChatPetResumo | null;
}

export interface ChatConversaPublicaInfo {
  id: string;
  status: StatusConversaChat;
  encontrador_nome: string | null;
  pet_nome: string;
  pet_especie: string | null;
  pet_foto_url: string | null;
  tutor_primeiro_nome: string;
  ultima_mensagem_em: string;
}

export interface ChatConversaPublica {
  conversa: ChatConversaPublicaInfo;
  mensagens: ChatMensagem[];
}

export interface SessaoChatLocal {
  conversaId: string;
  tokenAcesso: string;
  encontradorNome: string | null;
}
