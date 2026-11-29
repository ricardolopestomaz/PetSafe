# Medalhas: scan, vínculo e página pública

Funcionalidade que liga a medalha física (QR Code) ao pet e abre a página pública para quem encontrou o animal.

## Fluxos

| Quem | Onde | O que faz |
|---|---|---|
| Tutor | App, aba de QR do rodapé (`/scanner`) | Lê o QR Code da medalha (ou digita o código), escolhe o pet e vincula |
| Tutor | Perfil do pet (`/pet/[id]`) | Vê a medalha ativa, abre a página pública, troca ou desativa a medalha |
| Quem encontrou o pet | Câmera do celular, fora do app | Abre `{site}/medalha/{codigo}` no navegador, sem login |

O QR Code da medalha guarda a URL `{EXPO_PUBLIC_SITE_URL}/medalha/{CODIGO}`. O app também aceita um QR Code que tenha só o código. Por enquanto a leitura de NFC fica de fora. Fora do app, basta gravar a mesma URL na tag.

## Organização (aula 8)

```
src/features/medalhas/
├── types.ts                 # Medalha, PetPublico, AvisoAoTutor
├── domain/                  # regras puras, testadas sem tela
│   ├── codigoMedalha.ts     # normalizar, validar, extrair o código do QR
│   ├── contato.ts           # links de ligação e WhatsApp
│   ├── idade.ts             # idade por extenso (instante vem de fora)
│   ├── permissao.ts         # seguir / explicar / abrir-ajustes
│   └── aviso.ts             # monta o aviso ao tutor
├── services/
│   ├── contrato.ts          # formato do banco (…NaApi) e conversão ler*
│   ├── falhas.ts            # FalhaDeRede, ErroDaApi, ApiNaoConfigurada, mensagens
│   ├── fonte.ts             # interface que o repositório exige
│   ├── medalhasRepositorio.ts # tempo limite, classificação das falhas, conversão
│   └── fonteSupabase.ts     # adaptador: único arquivo que conhece o Supabase
├── hooks/                   # estado de interface de cada tela
└── components/              # MedalhaPet, LeitorDeQr, SeletorDePet, ContatoDoTutor, FalhaAoCarregar
src/app/scanner.tsx          # rota do tutor
src/app/medalha/[codigoDaMedalha].tsx  # rota pública
```

Regra de dependência, conferida em `tests/medalhas/arquitetura.test.mjs`:
- `domain/` e `services/` não importam React, Expo nem Supabase. A exceção é o adaptador `fonteSupabase.ts`.
- `domain/` não importa serviços, hooks nem componentes.
- `services/contrato.ts` só é importado dentro de `services/`.

## Contrato com o banco (aula 9)

As operações são funções (RPC) do Supabase, criadas em `supabase/migrations/20261128180000_add_medalhas_scan_rpcs.sql`. Os exemplos em `docs/api/medalhas/exemplos/` também são usados pelos testes.

| Operação | Chamada | Quem pode | Resposta | Exemplo |
|---|---|---|---|---|
| Vincular | `POST /rest/v1/rpc/vincular_medalha` `{ p_codigo, p_pet_id }` | tutor logado | linha de `medalhas` | `vincular-medalha-200.json` |
| Dados públicos | `POST /rest/v1/rpc/obter_pet_publico` `{ p_codigo }` | qualquer pessoa | objeto ou `null` | `obter-pet-publico-200.json`, `obter-pet-publico-inexistente.json` |
| Avisar o tutor | `POST /rest/v1/rpc/registrar_leitura_publica` `{ p_codigo, p_latitude, p_longitude, p_encontrado_nome?, p_encontrado_telefone?, p_mensagem? }` | qualquer pessoa | id da leitura | `registrar-leitura-200.json` |
| Medalha ativa do pet | `GET /rest/v1/medalhas?pet_id=eq.{id}&status=eq.ativa` | tutor dono (RLS) | linha ou nada | — |
| Desativar | `PATCH /rest/v1/medalhas?id=eq.{id}` `{ status: "inativa" }` | tutor dono (RLS) | linha alterada | — |

Os erros das funções usam SQLSTATE `PTxxx`. Com isso o PostgREST responde com o código HTTP certo, e a mensagem vem no corpo (`erro-409.json`):

| Status | Quando |
|---|---|
| 400 | código ou localização em formato inválido |
| 401 | vincular sem estar logado |
| 404 | pet não é do tutor; medalha inexistente ou desativada ao avisar |
| 409 | medalha já vinculada a outro tutor |
| 429 | mais de 5 avisos em 10 minutos para a mesma medalha |

## Falhas e mensagens (aula 10)

| Falha | Mensagem na tela |
|---|---|
| `FalhaDeRede` (conexão) | "Sem conexão com o servidor. Confira a internet e tente de novo." |
| `FalhaDeRede` (tempo, 10 s) | "O servidor demorou demais para responder. Tente de novo." |
| `ErroDaApi` 4xx com mensagem | a mensagem da função (ex.: "Esta medalha já está vinculada a outro tutor.") |
| `ErroDaApi` 5xx | "O servidor está com problemas. Tente de novo em alguns minutos." |
| `ErroDeContrato` | "O servidor respondeu em um formato que esta versão do app não reconhece." |
| `ApiNaoConfigurada` | "O endereço do servidor não está configurado. Confira o arquivo .env." |

## Registro de decisões

| Decisão | Motivo | Custo |
|---|---|---|
| Funcionalidade em `src/features/medalhas`, com domínio, serviços, hooks e componentes | Tudo sobre medalhas fica em uma pasta, e as regras ganham testes sem tela (aula 8) | O resto do projeto ainda usa `src/services` e `src/@types`, e convivem dois estilos |
| Leituras públicas por função `SECURITY DEFINER` (`obter_pet_publico`) | Quem não está logado não pode ler `pets` nem `usuarios`; a função devolve só os campos necessários | A regra do que é público fica no SQL, e não no app |
| Qualquer código novo pode ser vinculado; código de outro tutor é recusado (409) | Simplifica a demonstração: não precisa de estoque de medalhas pré-cadastradas | Códigos curtos ou previsíveis permitem adivinhar medalhas e ver o telefone do tutor; em produção, os códigos devem ser aleatórios e longos |
| Um pet tem uma medalha ativa; vincular outra desativa a anterior | A medalha antiga, perdida ou trocada, para de abrir a página | O histórico de medalhas fica só no banco |
| Avisar o tutor exige a localização | O mapa e o histórico do tutor dependem de latitude e longitude | Quem nega a localização só pode ligar ou mandar WhatsApp |
| Avisar o tutor não é repetível: sem resposta, a tela diz que não deu para confirmar e não oferece repetir | Repetir às cegas pode criar duas leituras (aula 12) | A pessoa pode ficar sem saber se o aviso chegou |
| Vincular e desativar são repetíveis | Repetir dá o mesmo resultado | Nenhum |
| Limite de 5 avisos a cada 10 minutos por medalha | A página é pública; evita encher o histórico do tutor | Várias pessoas avisando ao mesmo tempo podem esbarrar no limite |
| A página pública mostra o primeiro nome e o telefone do tutor, e o perfil do pet avisa isso ao tutor | Finalidade (devolver o pet) e mínimo necessário (LGPD, aula 14) | O telefone do tutor fica visível para quem tiver a medalha |
| `expo-camera` sem microfone (`microphonePermission: false`, `recordAudioAndroid: false`) | Permissões mínimas: o app só lê QR Code (aula 14) | Só vale em um build novo, e não no Expo Go |
| Testes com `node --test` sobre domínio, contrato, repositório e arquitetura | Rodam sem aparelho e sem rede (aulas 8 a 10) | Componentes e telas continuam com conferência manual |

## Conferir antes de seguir

- `npm test` passa;
- `npx tsc --noEmit` termina sem erros;
- `npx expo export --platform web` gera a exportação;
- `grep -rn "supabase" src/features/medalhas` encontra só `services/fonteSupabase.ts`;
- os testes manuais de `docs/medalhas.md#testes-manuais` produzem o que descrevem.

## Testes manuais

1. Na aba de QR do app, ler um QR que não é de medalha: aparece o aviso e a câmera continua lendo.
2. Ler `{site}/medalha/PS-TESTE01`, confirmar e ver "Medalha vinculada!".
3. Com outra conta, tentar vincular a mesma medalha: aparece "Esta medalha já está vinculada a outro tutor."
4. Com a câmera do celular (fora do app), abrir a URL: a página abre sem login.
5. Tocar em "Enviar minha localização" e permitir: aparece "Localização enviada!" e a leitura aparece no mapa do tutor.
6. Negar a localização: aparece a explicação, e os botões de ligar e de WhatsApp continuam funcionando.
7. Desativar a medalha no perfil do pet e reabrir a URL: aparece "Medalha não encontrada".
8. Sem internet, abrir a página pública: aparece a falha com "Tentar de novo".
