# Advento · Escola Bíblica de Jovens

App web (celular e computador) para as atividades antes e depois das aulas da Escola Bíblica de Jovens da AD Templo Central de Itaitinga: pré-aula, pós-aula com gabarito, baú de versículos, ranking com XP e painel do administrador.

## Como funciona

- **Site:** Vite + JavaScript, publicado no Netlify. Cada envio para a branch `main` gera uma nova versão automaticamente.
- **Banco:** Supabase (Postgres). As tabelas ficam fechadas, e o site só conversa com o banco por funções (`app_*`) que conferem o login e as permissões.
- **Login:** e-mail + PIN de 4 números. O PIN é guardado criptografado. Depois de 5 erros seguidos, o login bloqueia por 10 minutos.
- **Esqueci o PIN:** um administrador gera um PIN provisório (vale 24h) na tela "Cadastrados", e no próximo acesso o jovem cria um PIN novo.
- **Primeiro administrador:** a primeira pessoa que se cadastra vira administrador automaticamente. Depois, os administradores promovem outros na tela "Cadastrados".
- **Cronômetro:** o tempo de cada pergunta = palavras da pergunta e alternativas ÷ velocidade de leitura + segundos extras (ajustável em "Pontuação"). O servidor confere o tempo, então recarregar a página ou sair do app não dá mais tempo.

## Estrutura

- `supabase/schema.sql`: tabelas e funções do banco (rodar no SQL Editor do Supabase)
- `supabase/seed.sql`: conteúdo inicial da série Advento
- `src/`: o app (páginas em `src/pages/`)
- `public/img/`: imagens das aulas

## Rodar no computador

```bash
npm install
npm run dev
```
