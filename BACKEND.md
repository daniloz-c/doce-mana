# Backend - Doce Maná

Servidor Node.js/Express para aplicação Doce Maná.

## Dependências

```bash
cd backend
npm install
```

## Configuração

Criar arquivo `.env` na raiz do backend:
```
PORT=3001
ADMIN_USERNAME=admin
ADMIN_PASSWORD=admin123
```

## Scripts

```bash
# Inicializar banco de dados
npm run init-db

# Desenvolvimento (com reload)
npm run dev

# Produção
npm start
```

## Diagnóstico da API publicada

Na raiz do repositório, execute:

```bash
node backend/test-api.js https://doce-mana.vercel.app
```

O script consulta health, produtos e categorias, sem alterar dados. Retorna código de
saída 1 se alguma consulta falhar. Sem URL, utiliza `http://localhost:3001`.
`/api/health` verifica configuração e servidor; não consulta o banco. Por isso,
health com status 200 e o painel Supabase com status Healthy não garantem que a
consulta de produtos esteja funcionando.

Se `/api/products` retornar 500, abra os Runtime Logs do deployment na Vercel e
localize `Error fetching products`. As falhas de persistência passam a preservar
`code` e `upstreamStatus` do Supabase quando disponíveis, sem copiar mensagens,
SQL ou detalhes privados para o erro. Esses campos ficam nos logs do servidor;
a resposta pública continua genérica.

Confira a URL e as chaves do mesmo projeto no ambiente do deployment, a execução
de `backend/database/supabase.sql` e as permissões das tabelas. O backend precisa
de chave com privilégios `service_role` em `SUPABASE_SERVICE_ROLE_KEY`; uma chave
pública não substitui essa chave. Consulte `PROXIMOS_PASSOS.md` para as demais
variáveis de produção. Alterações no código ou nas variáveis da Vercel precisam
de novo deployment para entrar em vigor.
