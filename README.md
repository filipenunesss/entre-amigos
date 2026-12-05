# Entramigos

Aplicação web para organizar amigo secreto, disponível em [entramigos.com.br](https://www.entramigos.com.br). O organizador cria o grupo, compartilha o convite e faz o sorteio. Cada participante vê apenas quem tirou. Não exige cadastro nem instalação.

## Funcionalidades

- Criação de grupo com data da troca, valor máximo do presente e observações
- Convite por link ou código de 8 caracteres
- Lista de desejos por participante
- Restrições de sorteio (pessoas que não podem se tirar)
- Sorteio no servidor, com resultado visível apenas para cada participante
- Acompanhamento de quem já viu o resultado
- Prévia do convite e do link pessoal com imagem gerada por grupo (nome, data, valor, pessoas) ao compartilhar o link
- Evento da troca para adicionar à agenda (`.ics`), com lembrete na véspera
- Tema claro e escuro

## Stack

- React 19, TypeScript, Vite e Tailwind CSS 4
- React Router com carregamento sob demanda das páginas
- Supabase (Postgres) com toda a lógica em funções RPC
- Zod para validação
- Hospedagem na Vercel

## Segurança

- Sem contas: o acesso é feito por tokens UUID aleatórios nos links do organizador e dos participantes
- Tabelas com RLS ativo e sem acesso direto; leitura e escrita apenas pelas funções RPC, que validam o token em cada chamada
- Sorteio com aleatoriedade criptográfica e bloqueio para desfazer depois que alguém já viu o resultado
- Limite de requisições por IP nas operações públicas (IP armazenado apenas como hash); a entrada em grupos também é limitada por convite, para não barrar turmas grandes na mesma rede
- Headers de segurança na Vercel: CSP restritiva, HSTS, `Referrer-Policy: no-referrer`, bloqueio de iframe e `noindex` nas páginas com token

## Rotas

| Rota | Página |
|---|---|
| `/` | Início, criação de grupo e entrada por código |
| `/invite/:code` | Convite para entrar no grupo |
| `/organizer/:token` | Painel do organizador |
| `/participant/:token` | Página do participante |
| `/api/invite` | Prévia do convite e do link pessoal para robôs de link (WhatsApp, Telegram etc.), via rewrite em `/invite/:code` e `/claim/:token` |
| `/api/og` | Imagem da prévia (1200×630) gerada com `@vercel/og`; se falhar, redireciona para a imagem fixa do jogo em `/og/<jogo>.jpg` |
| `/api/calendar` | Arquivo `.ics` da troca para o participante |

## Desenvolvimento

Requisitos: Node 22 e pnpm.

```bash
pnpm install
cp .env.example .env
pnpm dev
```

Variáveis de ambiente:

| Variável | Descrição |
|---|---|
| `VITE_SUPABASE_URL` | URL do projeto Supabase |
| `VITE_SUPABASE_ANON_KEY` | Chave pública (anon) do projeto |

Scripts:

| Comando | Descrição |
|---|---|
| `pnpm dev` | Servidor de desenvolvimento |
| `pnpm build` | Verificação de tipos e build de produção |
| `pnpm lint` | Lint com Oxlint |
| `pnpm typecheck` | Verificação de tipos |
| `pnpm test` | Testes unitários (Vitest) |
| `pnpm e2e` | Testes de ponta a ponta (Playwright) |

## Testes

Os testes de ponta a ponta usam o Supabase definido no `.env`, criam grupos com o prefixo `Teste E2E` e os excluem ao final. Eles cobrem o fluxo principal na interface (criar grupo, entrar pelo convite, sortear, ver o resultado e recuperar com PIN) e as regras do sorteio no banco (ninguém tira a si mesmo, restrições respeitadas, resultado fixo depois de visto e bloqueio para desfazer). Grupos com esse prefixo não entram nas estatísticas do painel geral.

```bash
pnpm exec playwright install chromium
pnpm e2e
```

Para testar um deploy já publicado, defina `E2E_BASE_URL`.

## Retenção de dados

Uma rotina diária (`pg_cron`, 03:00 de Brasília) remove automaticamente:

- Grupos sorteados 45 dias após a data da troca (ou após o sorteio, quando não há data)
- Grupos não sorteados 30 dias após a criação (ou após a data da troca, quando ela é posterior)
- Registros de limite de requisições com mais de 1 dia

O tipo de dispositivo (celular, computador ou tablet) e o sistema de cada pessoa são registrados uma única vez, ao criar o grupo, entrar pelo convite ou abrir o link pessoal. O banco guarda apenas contagens diárias agregadas, sem user-agent, IP ou vínculo com o participante.

Um Cron da Vercel chama `/api/keep-alive` uma vez por dia (12:00 de Brasília) para manter o projeto do Supabase ativo no plano gratuito. A rota exige o `CRON_SECRET` e executa apenas a função `ping()`, que não acessa nenhuma tabela.

## Banco de dados

As migrations ficam em `supabase/migrations` e são aplicadas com a CLI do Supabase:

```bash
supabase link --project-ref <ref>
supabase db push
```

---

Desenvolvido por [Piex Agency](https://www.piexagency.com.br).
