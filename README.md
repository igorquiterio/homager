# homager

Estoque da casa e lista de compras automática. Next.js, Supabase e PWA para iPhone e Android.

## O que já faz

- **Estoque:** cada produto é contado por pacote, unidade, peso ou volume. Um pacote pode ter unidades dentro (16 rolos).
- **Lista automática:** ao chegar à quantidade mínima, o produto entra na lista com o que falta para a ideal, em pacotes fechados. Itens avulsos entram à mão.
- **Código de barras:** leitura em sequência pela câmera, para guardar ou dar baixa. Nada muda antes da confirmação.
- **Casa:** até 3 pessoas, com um admin que convida e remove.
- **Celular:** instalação na tela inicial e aviso quando outra pessoa usa algo que chegou à mínima.

A leitura da Nota Paraná ainda não existe. O banco já reserva o lugar dela: `stock_batches.source = 'nfce'` e `external_ref` para a chave de acesso.

## Colocar no ar

1. **Supabase:** crie um projeto e aplique o banco:
   ```bash
   npx supabase login
   npx supabase link --project-ref SEU_PROJETO
   npx supabase db push
   ```
2. **Google:** no Google Cloud, crie um cliente OAuth do tipo "Aplicativo da Web" com a URL de redirecionamento `https://SEU_PROJETO.supabase.co/auth/v1/callback`. No Supabase, em Authentication > Sign In / Providers, ative o Google com o ID e o segredo, e **desative o Email**, para o Google ser o único acesso.
3. **Endereços:** no Supabase, em Authentication > URL Configuration, ponha o endereço do site em Site URL e adicione `https://SEU_SITE/**` em Redirect URLs.
4. **Vercel:** importe o repositório e preencha as variáveis de `.env.example`. As chaves de notificação vêm de `npx web-push generate-vapid-keys`; não troque o par depois, ou todos precisarão ativar os avisos de novo.

No plano gratuito, o Supabase pausa o projeto depois de 7 dias com pouco uso e não faz backup automático.

## Desenvolver

Precisa de Node 22 e Docker.

```bash
npm install
npx supabase start          # banco local; mostra a URL e a chave publishable
cp .env.example .env.local  # preencha com esses valores
npm run dev
```

| Comando | O que verifica |
| --- | --- |
| `npm test` | regras da lista, códigos de barras, notificações |
| `npm run test:db` | permissões, limite da casa e estoque, contra o Supabase local |
| `npm run typecheck` e `npm run lint` | tipos e estilo |

A câmera e as notificações só funcionam em `localhost` ou HTTPS.

## Onde fica cada coisa

- `supabase/migrations`: tabelas, permissões e funções. As regras da casa e do estoque são garantidas aqui.
- `src/lib/stock.ts`: cálculo da lista automática.
- `src/app/actions.ts`: tudo o que altera dados.
- `src/app/(app)/layout.tsx`: lê os dados da casa uma vez; as telas usam essa cópia com `useHousehold`. Não use `"use cache"` nesses dados: são privados de cada casa.
- `src/components/review-dialog.tsx`: a janela de confirmação, usada pela lista e pelo leitor.
