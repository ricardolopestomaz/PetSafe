<a id="readme-top"></a>

<div align="center">
  <img src="https://github.com/ricardolopestomaz/DriverLux/blob/main/public/assets/img/marcaUFT_vertical.png" width="100"/>
  <h3>Universidade Federal do Tocantins (UFT)</h3>
  <p>
    <b>Curso:</b> Bacharelado em Ciência da Computação<br/>
    <b>Professor:</b> Jackson Souza<br/>
    <b>Disciplina:</b> Desenvolvimento Web/Mobile
  </p>
</div>

<br/>

<!-- PROJECT SHIELDS -->
<div align="center">

[![Contributors](https://img.shields.io/github/contributors/ricardolopestomaz/PetSafe.svg?style=for-the-badge)](https://github.com/ricardolopestomaz/PetSafe/graphs/contributors)
[![Forks](https://img.shields.io/github/forks/ricardolopestomaz/PetSafe.svg?style=for-the-badge)](https://github.com/ricardolopestomaz/PetSafe/network/members)
[![Stargazers](https://img.shields.io/github/stars/ricardolopestomaz/PetSafe.svg?style=for-the-badge)](https://github.com/ricardolopestomaz/PetSafe/stargazers)
[![Issues](https://img.shields.io/github/issues/ricardolopestomaz/PetSafe.svg?style=for-the-badge)](https://github.com/ricardolopestomaz/PetSafe/issues)
[![License](https://img.shields.io/github/license/ricardolopestomaz/PetSafe.svg?style=for-the-badge)](https://github.com/ricardolopestomaz/PetSafe/blob/develop/LICENSE)

</div>

<!-- PROJECT LOGO -->
<br/>
<div align="center">

  <h2 align="center">🐾 PetSafe</h2>

  <p align="center">
    Medalha inteligente para pets: identificação passiva via QR Code/NFC + app de reencontro em tempo real.
    <br />
    <a href="./docs"><strong>Explorar a documentação »</strong></a>
    <br />
    <br />
    <a href="https://github.com/ricardolopestomaz/PetSafe/issues/new?labels=bug">Reportar Bug</a>
    ·
    <a href="https://github.com/ricardolopestomaz/PetSafe/issues/new?labels=enhancement">Solicitar Funcionalidade</a>
  </p>
</div>

<!-- FINAL PRESENTATION ARTIFACTS -->
## 📦 Artefatos da Apresentação Final

<div align="center">

| Artefato | Descrição | Acesso |
|:---:|:---|:---:|
| 🎥 **Apresentação Final** | Slides utilizados na apresentação final do projeto PetSafe. | [Acessar apresentação](https://canva.link/t8t3ef14ayu70h3)|
| 🌐 **Landing Page** | Página de apresentação do projeto, suas funcionalidades e proposta de valor. | [Acessar landing page](LINK_DA_LANDING_PAGE) |

</div>

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

<!-- TABLE OF CONTENTS -->
<details>
  <summary>📑 Sumário</summary>
  <ol>
    <li>
      <a href="#-sobre-o-projeto">Sobre o Projeto</a>
      <ul>
        <li><a href="#-objetivo">Objetivo</a></li>
        <li><a href="#-modelo-de-negócio">Modelo de Negócio</a></li>
        <li><a href="#️-construído-com">Construído com</a></li>
        <li><a href="#-estrutura-do-projeto">Estrutura do Projeto</a></li>
      </ul>
    </li>
    <li>
      <a href="#-como-começar">Como Começar</a>
      <ul>
        <li><a href="#pré-requisitos">Pré-requisitos</a></li>
        <li><a href="#instalação">Instalação</a></li>
        <li><a href="#backend-supabase">Backend (Supabase)</a></li>
        <li><a href="#scripts-disponíveis">Scripts disponíveis</a></li>
      </ul>
    </li>
    <li><a href="#️-roadmap">Roadmap</a></li>
    <li><a href="#-equipe">Equipe</a></li>
    <li><a href="#-licença">Licença</a></li>
    <li><a href="#️-contato">Contato</a></li>
    <li><a href="#-links-úteis">Links Úteis</a></li>
  </ol>
</details>

<!-- ABOUT THE PROJECT -->
## 🐾 Sobre o Projeto

O **PetSafe** é uma medalha inteligente para pets baseada em QR Code/NFC: um hardware 100% passivo — sem bateria e sem necessidade de recarga — integrado a um ecossistema digital que conecta tutores, animais e quem os encontra pela rua.

Ao contrário de coleiras GPS tradicionais, a medalha PetSafe nunca deixa o pet desprotegido por bateria fraca. Quem encontra o animal basta escanear o código com a câmera do celular — sem precisar instalar aplicativo ou criar conta — e já é direcionado ao contato do tutor. Já para o tutor, o app oferece ficha médica, histórico do pet e alertas em tempo real a cada leitura da medalha.

**Principais funcionalidades:**
- 🔐 Autenticação com e-mail e senha ou conta Google, com recuperação de senha
- 🐶 Cadastro e gerenciamento do perfil do pet e do tutor
- 🏷️ Vinculação e ativação de medalhas via QR Code/NFC
- 📍 Página pública de contato para quem encontra o animal (sem necessidade de login)
- 🗺️ Mapa com o histórico de leituras da medalha
- 🔔 Notificações push (e e-mail) a cada leitura da medalha
- 💬 Chat entre o tutor e quem encontrou o pet
- 📋 Ficha médica do pet: vacinas, histórico médico e contatos de emergência
- ⏰ Lembretes de saúde (vacinas, medicamentos etc.)

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

### 🎯 Objetivo

Oferecer uma solução acessível e sem manutenção para a identificação e o reencontro de pets perdidos, unindo um hardware passivo de baixo custo a uma plataforma digital que gera valor recorrente para o tutor — reduzindo em até 90% o custo em comparação a soluções de rastreamento via GPS.

### 💡 Modelo de Negócio

O projeto segue um modelo de **hardware de entrada + assinatura recorrente**: a venda da medalha física cobre o custo de aquisição do cliente (CAC) e já gera lucro na própria venda, enquanto converte o comprador em usuário do app, abrindo caminho para a receita recorrente de um plano Premium (SaaS), previsto no roadmap.

- **Segmentos de clientes:** tutores urbanos, famílias sensíveis a preço, pet shops parceiros (B2B) e adotantes via ONGs.
- **Canais:** venda direta online (site, Mercado Livre, Shopee), pontos físicos em pet shops (B2B2C) e lojas de aplicativos.
- **Fontes de receita:** venda das medalhas, assinatura Premium mensal, comissões B2B (planos de saúde/seguros) e vendas por atacado.

O detalhamento completo (canvas, unit economics e estratégia de go-to-market) está disponível em <a href="https://miro.com/app/board/uXjVHtQToOI=/">Modelo Canvas de Negócio</a>.

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

### 🛠️ Construído com

<p align="center">
  <img src="https://img.shields.io/badge/React_Native-61DAFB?style=for-the-badge&logo=react&logoColor=black">
  <img src="https://img.shields.io/badge/Expo-000020?style=for-the-badge&logo=expo&logoColor=white">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white">
  <img src="https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white">
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white">
  <img src="https://img.shields.io/badge/Git-F05032?style=for-the-badge&logo=git&logoColor=white">
</p>

O PetSafe é um **projeto único em Expo + React Native + TypeScript**, que gera o app (Android e iOS) e a versão web a partir da mesma base de código. A versão web atende, entre outras telas, a página pública aberta por quem escaneia a medalha (`/medalha/{codigo}`).

- **Front-end:** React 19, React Native, Expo 58 e Expo Router (rotas baseadas em arquivos), Reanimated, Expo Camera (scanner de QR Code), Expo Location, Expo Notifications e Leaflet (mapa na web)
- **Backend (Supabase):** PostgreSQL com RLS (Row Level Security), funções RPC, autenticação, e uma Edge Function em Deno (`enviar-notificacoes`) agendada com pg_cron
- **Notificações:** Expo Push API (push) e Resend (e-mail, opcional)
- **Qualidade:** testes com `node:test`, ESLint e EAS Build

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

### 🗂️ Estrutura do Projeto

```
src/
├── app/          → telas e rotas (Expo Router): auth, tabs, pet, medalha, chat, mapa, lembretes
├── components/   → componentes reutilizáveis
├── features/     → módulos por funcionalidade (medalhas, chat)
├── hooks/        → estado e lógica das telas
├── services/     → acesso aos dados no Supabase
├── controller/   → autenticação (camada de controle)
├── model/        → autenticação (camada de modelo)
└── lib/          → cliente Supabase e utilitários

supabase/         → migrations SQL, Edge Function e agendamento (cron)
database/         → script SQL de referência do banco
docs/             → requisitos, user stories e contrato da API
tests/            → testes de domínio, repositório, contrato e arquitetura
```

A feature `medalhas` segue uma arquitetura em camadas (`domain` → `services` → `hooks` → `components`), com um teste automatizado que verifica as regras de dependência entre elas. Detalhes em [`docs/medalhas.md`](./docs/medalhas.md).

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

<!-- GETTING STARTED -->
## 🚀 Como Começar

Siga os passos abaixo para rodar o projeto localmente.

### Pré-requisitos

- Node.js (LTS) e npm instalados
- Um projeto no [Supabase](https://supabase.com) para as credenciais do backend

### Instalação

1. Clone o repositório e entre na branch de desenvolvimento
   ```sh
   git clone https://github.com/ricardolopestomaz/PetSafe.git
   cd PetSafe
   git checkout develop
   ```
2. Instale as dependências
   ```sh
   npm install
   ```
3. Crie o arquivo `.env` a partir do exemplo e preencha com as credenciais do seu projeto Supabase
   ```sh
   cp .env.example .env
   ```
   | Variável | Descrição |
   |----------|-----------|
   | `EXPO_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
   | `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Chave publicável do Supabase |
   | `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Chave anon legada (opcional) |
   | `EXPO_PUBLIC_SITE_URL` | Endereço do site público, gravado no QR Code (`{site}/medalha/{codigo}`), sem barra no final |
4. Inicie o projeto
   ```sh
   npm start
   ```
   Depois, escolha a plataforma no terminal do Expo: Android, iOS ou Web (`w`).

### Backend (Supabase)

O banco é versionado em [`supabase/migrations`](./supabase/migrations). Aplique as migrations no seu projeto Supabase (por exemplo, com a [Supabase CLI](https://supabase.com/docs/guides/cli): `supabase db push`).

As notificações são enviadas pela Edge Function [`enviar-notificacoes`](./supabase/functions/enviar-notificacoes), agendada via [`supabase/cron`](./supabase/cron). O envio de e-mail pelo Resend só ocorre se a chave estiver configurada.

### Scripts disponíveis

| Comando | Descrição |
|---------|-----------|
| `npm start` | Inicia o servidor de desenvolvimento do Expo |
| `npm run android` | Abre no Android |
| `npm run ios` | Abre no iOS |
| `npm run web` | Abre a versão web |
| `npm run lint` | Executa o ESLint |
| `npm test` | Executa os testes automatizados |

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

<!-- ROADMAP -->
## 🗺️ Roadmap

- [x] Modelo de Negócio (Business Model Canvas)
- [x] Levantamento de requisitos funcionais e não funcionais
- [x] Protótipo no Figma
- [x] MVP da leitura da medalha via QR Code (página pública)
- [x] MVP do app (cadastro de tutor e pet)
- [x] Integração com backend (Supabase)
- [x] Notificações push e lembretes de saúde
- [x] Ficha médica do pet
- [x] Chat entre tutor e quem encontrou o pet

Veja as [issues abertas](https://github.com/ricardolopestomaz/PetSafe/issues) para a lista completa de funcionalidades propostas (e problemas conhecidos).

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

<!-- TEAM -->
## 👥 Equipe

| Nome | GitHub |
|------|--------|
| Anna Beatriz Moura de Oliveira | [bibimoura](https://github.com/bibimoura) |
| Grazyelle Nayara Bento dos Santos | [Grazynaay](https://github.com/Grazynaay) |
| Giovana Torres de Lima Silva | [F4RFALLA](https://github.com/F4RFALLA) |
| Igor Anicezio Oliveira | [IgorAnicezioOliveira](https://github.com/IgorAnicezioOliveira) |
| Ricardo Lopes Tomaz | [ricardolopestomaz](https://github.com/ricardolopestomaz) |

### Top contributors:

<a href="https://github.com/ricardolopestomaz/PetSafe/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=ricardolopestomaz/PetSafe" alt="contrib.rocks image" />
</a>

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

<!-- LICENSE -->
## 📄 Licença

Distribuído sob a licença especificada no arquivo [`LICENSE`](./LICENSE). Este projeto é desenvolvido para fins acadêmicos na disciplina de Desenvolvimento Web/Mobile (UFT).

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

<!-- CONTACT -->
## ✉️ Contato

Equipe PetSafe — Projeto acadêmico UFT

Link do Projeto: [https://github.com/ricardolopestomaz/PetSafe](https://github.com/ricardolopestomaz/PetSafe)

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

## 📌 Links Úteis

<small>
📊 <a href="https://miro.com/app/board/uXjVHtQToOI=/">Modelo Canvas de Negócio</a><br>
🎨 <a href="https://www.figma.com/design/hSvEzZ5wsyeYKz5Qq59cww/PetSafe?node-id=0-1&t=WYtdVaVekqN46Zsh-0">Protótipo no Figma</a><br>
📗 <a href="./docs/requisitos-funcionais.md">Requisitos Funcionais</a><br>
📙 <a href="./docs/requisitos-n-funcionais.md">Requisitos Não Funcionais</a><br>
🎭 <a href="./docs/user-stories.md">User Stories</a><br>
🏷️ <a href="./docs/medalhas.md">Arquitetura da feature de Medalhas</a><br>
🔐 <a href="./docs/especificacao-login-auth.md">Especificação de Login/Autenticação</a><br>
</small>

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>
