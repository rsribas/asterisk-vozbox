================================================================================
  VozBox — Sistema de Telemarketing integrado ao CDR do Asterisk
================================================================================

Stack
-----
  Backend : Node.js + TypeScript + Express + Sequelize + MySQL
  Frontend: Vue 3 + Vite + Tailwind CSS + Pinia + Vue Router
  Deploy  : Backend/MySQL via Docker Compose; Frontend build estático no Apache


Estrutura do repositório
------------------------
  backend/     API REST (JWT, CDR, Dashboard, TodoList)
  frontend/    SPA Vue (build para Apache em frontend/dist)
  docker-compose.yml
  .env.example


--------------------------------------------------------------------------------
1) DOIS BANCOS DE DADOS (APP + CDR REMOTO)
--------------------------------------------------------------------------------

A aplicação usa DUAS conexões MySQL independentes:

  A) Banco da APLICAÇÃO (DB_*)
     - Tabelas: users, todos, storage_configs, records
       (records.completed_by_user_id → users.id, quem concluiu a monitoria)
     - No Docker Compose: container "vozbox-mysql"
     - Schema: backend/src/database/migrations/001_create_tables.sql

  B) Banco REMOTO de CDR (CDR_DB_*)
     - Tabela típica do Asterisk: cdr (somente leitura)
     - NÃO é criado pelo Compose — aponta para o servidor Asterisk/CDR
     - Referência de campos: backend/src/database/references/cdr_asterisk_expected.sql

Variáveis CDR (obrigatórias no backend / .env da raiz no Compose):

  CDR_DB_HOST       host do MySQL do Asterisk (IP ou hostname)
  CDR_DB_PORT       porta (padrão 3306)
  CDR_DB_NAME       nome do banco (ex.: asteriskcdrdb)
  CDR_DB_USER       usuário com SELECT na tabela cdr
  CDR_DB_PASSWORD   senha
  CDR_DB_TABLE      nome da tabela (padrão: cdr)

Se o CDR estiver na máquina host e o backend no Docker, use por exemplo:

  CDR_DB_HOST=host.docker.internal


--------------------------------------------------------------------------------
2) USUÁRIO ADMIN (SEED) E CONFIGURAÇÕES
--------------------------------------------------------------------------------

Scripts SQL da aplicação:

  backend/src/database/migrations/001_create_tables.sql
      Cria o banco "vozbox" e as tabelas: users, todos, storage_configs, records.

  backend/src/database/migrations/002_storage_configs.sql
      Upgrade: cria storage_configs em bases já existentes (sem recriar volume).

  backend/src/database/migrations/003_records.sql
      Upgrade: cria records em bases já existentes (sem recriar volume).

  backend/src/database/migrations/004_records_completed_by.sql
      Upgrade: adiciona completed_by_user_id (quem concluiu a monitoria).

  backend/src/database/seeds/001_admin_user.sql
      Insere/atualiza o administrador padrão (hash bcrypt).

Credenciais do admin (seed):

  E-mail : admin@vozbox.local
  Senha  : Admin@123
  Perfil : admin

No frontend, usuários admin veem o menu "Configurações", com CRUD completo
de usuários (criar, editar, ativar/desativar, excluir, definir role).

API correspondente (JWT + role admin):

  GET    /api/users
  POST   /api/users
  PUT    /api/users/:id
  DELETE /api/users/:id

IMPORTANTE
  - Altere a senha do admin após o primeiro acesso em produção.
  - O hash no seed corresponde a Admin@123 (bcrypt, custo 10).

Aplicação manual do schema/seed (sem Docker):

  mysql -u root -p < backend/src/database/migrations/001_create_tables.sql
  mysql -u root -p < backend/src/database/seeds/001_admin_user.sql

No Docker Compose, os dois scripts rodam automaticamente na PRIMEIRA
inicialização do volume MySQL (docker-entrypoint-initdb.d).


--------------------------------------------------------------------------------
3) DOCKER COMPOSE (MySQL + Backend + Frontend)
--------------------------------------------------------------------------------

Pré-requisitos: Docker e Docker Compose instalados.

Configuração:

  cp .env.example .env
  # Edite JWT_SECRET, senhas do MySQL da app e CDR_DB_* (CDR remoto).

Subir os serviços (o frontend é BUILDADO no Compose e servido via Nginx):

  docker compose up -d --build

Serviços:

  vozbox-mysql     MySQL 8 da APLICAÇÃO na porta 3307→3306 (ou MYSQL_PORT)
  vozbox-backend   API na porta 3000 (ou BACKEND_PUBLISH_PORT)
  vozbox-frontend  SPA Vue + Nginx na porta 8080 (ou FRONTEND_PUBLISH_PORT)
                   Proxy: /api → backend:3000 (VITE_API_URL=/api no build)

Acesse o sistema:

  http://localhost:8080

Teste rápido da API:

  curl http://localhost:3000/api/health
  curl http://localhost:8080/api/health

Login do admin (exemplo):

  curl -X POST http://localhost:3000/api/auth/login \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"admin@vozbox.local\",\"password\":\"Admin@123\"}"

Logs:

  docker compose logs -f backend
  docker compose logs -f frontend
  docker compose logs -f mysql

Parar:

  docker compose down

Apagar dados do MySQL da aplicação (reaplica schema + seed na próxima subida):

  docker compose down -v


Variáveis principais (.env na raiz)
-----------------------------------
  MYSQL_ROOT_PASSWORD   senha root do MySQL da aplicação
  MYSQL_DATABASE        nome do banco da app (padrão: vozbox)
  MYSQL_USER            usuário da aplicação
  MYSQL_PASSWORD        senha da aplicação
  MYSQL_PORT            porta publicada do MySQL da app (padrão: 3307 → 3306)
  BACKEND_PUBLISH_PORT  porta publicada da API
  FRONTEND_PUBLISH_PORT porta publicada do frontend Nginx (padrão: 8080)
  VITE_API_URL          URL da API embutida no build (padrão Compose: /api)
  VITE_BASE             base path do Vue Router (padrão: /)
  JWT_SECRET            segredo de assinatura do JWT
  JWT_EXPIRES_IN        validade do token (ex.: 8h)
  CDR_DB_HOST           host remoto do CDR
  CDR_DB_PORT           porta do CDR
  CDR_DB_NAME           banco do CDR
  CDR_DB_USER           usuário do CDR
  CDR_DB_PASSWORD       senha do CDR
  CDR_DB_TABLE          tabela CDR (padrão: cdr)
  PARCIAL_RECORDS_URL   URL base dos WAV parciais (userfield → áudio)


Desenvolvimento local do backend (fora do Docker)
-------------------------------------------------
  cd backend
  cp .env.example .env
  # Ajuste DB_* (app) e CDR_DB_* (remoto Asterisk)
  npm install
  npm run dev


--------------------------------------------------------------------------------
4) FRONTEND — BUILD PARA APACHE
--------------------------------------------------------------------------------

O frontend é uma SPA. Em produção ele NÃO roda com Node: o Vite gera arquivos
estáticos em frontend/dist/, que devem ser publicados no DocumentRoot (ou alias)
do Apache.

3.1) Configurar ambiente de produção

  cd frontend
  cp .env.production.example .env.production

  Edite .env.production:

    VITE_API_URL=http://SEU_SERVIDOR_API:3000/api
    VITE_BASE=/

  Exemplos de VITE_API_URL:
    - http://192.168.1.10:3000/api          (API direta no Docker)
    - https://api.empresa.com/api           (API em domínio próprio)
    - /api                                  (Apache com ProxyPass para o backend)

  VITE_BASE:
    - /           se o site estiver na raiz do VirtualHost
    - /vozbox/    se estiver em subpasta (não esqueça da barra final)

3.2) Gerar o build

  cd frontend
  npm install
  npm run build

  Saída: frontend/dist/
    index.html
    assets/
    .htaccess          (já incluso; necessário para History Mode do Vue Router)
    favicon.svg

3.3) Publicar no Apache

  Copie TODO o conteúdo de frontend/dist/ para o DocumentRoot, por exemplo:

    /var/www/html/vozbox/

  Exemplo:

    rsync -av --delete frontend/dist/ /var/www/html/vozbox/

3.4) VirtualHost (raiz do domínio)

  <VirtualHost *:80>
      ServerName vozbox.empresa.local
      DocumentRoot /var/www/html/vozbox

      <Directory /var/www/html/vozbox>
          Options -Indexes +FollowSymLinks
          AllowOverride All
          Require all granted
      </Directory>
  </VirtualHost>

  Habilite o rewrite:

    sudo a2enmod rewrite
    sudo systemctl reload apache2

3.5) Subpasta + ajuste do .htaccess

  Se VITE_BASE=/vozbox/, edite o .htaccess publicado:

    RewriteBase /vozbox/
    RewriteRule . /vozbox/index.html [L]

3.6) Proxy reverso opcional (/api -> backend Docker)

  Com o módulo proxy:

    sudo a2enmod proxy proxy_http

  No VirtualHost:

    ProxyPass        /api  http://127.0.0.1:3000/api
    ProxyPassReverse /api  http://127.0.0.1:3000/api

  Nesse caso use no build:

    VITE_API_URL=/api

3.7) Desenvolvimento do frontend

  cd frontend
  cp .env.example .env
  npm install
  npm run dev

  Abra http://localhost:5173
  O Vite faz proxy de /api para o backend (padrão: http://localhost:3000).

3.8) Testar o build localmente (porta 8000) — NÃO use "python -m http.server"

  O History Mode do Vue precisa de fallback para index.html.
  O comando "python3 -m http.server" NÃO faz isso e gera 404 no refresh
  de rotas como /dashboard.

  Use:

    cd frontend
    npm run build
    npm run serve:dist

  Abra http://localhost:8000

  (No Apache de produção, o .htaccess em dist/ cuida desse fallback.)


--------------------------------------------------------------------------------
5) ENDPOINTS PRINCIPAIS DA API
--------------------------------------------------------------------------------

  GET  /api/health
  POST /api/auth/register
  POST /api/auth/login
  GET  /api/auth/me                         (JWT)
  PUT  /api/auth/password                   (JWT) — altera a própria senha
        Body: { "currentPassword", "newPassword" }

  GET  /api/dashboard/metrics               (JWT) — lê CDR remoto
  GET  /api/cdr                             (JWT, paginação + filtros) — CDR remoto
  GET  /api/ranking/ramais                  (JWT) — accountcode 2.01
  GET  /api/gestao/ramais?data=             (JWT) — ramais do dia (2.01)
  GET  /api/gestao/indicadores?ramal=&data= (JWT) — KPIs por ramal/dia (2.01)

  GET    /api/todos                         (JWT)
  POST   /api/todos                         (JWT)
  PUT    /api/todos/:id                     (JWT)
  PATCH  /api/todos/:id/toggle              (JWT)
  DELETE /api/todos/:id                     (JWT)

  GET    /api/users                         (JWT + admin)
  POST   /api/users                         (JWT + admin)
  PUT    /api/users/:id                     (JWT + admin)
  DELETE /api/users/:id                     (JWT + admin)

  GET    /api/docs                          (JWT) — lista .md
  GET    /api/docs/:slug                    (JWT) — lê conteúdo
  POST   /api/docs                          (JWT + admin) — cria
  PUT    /api/docs/:slug                    (JWT + admin) — edita
  DELETE /api/docs/:slug                    (JWT + admin) — remove
        Arquivos em ./docs (Compose: volume ./docs → /app/docs)

  GET    /api/storage/status                (JWT)
  GET    /api/storage/objects               (JWT) — lista/busca no bucket
  GET    /api/storage/objects/url?key=      (JWT) — URL assinada
  GET    /api/storage/config                (JWT + admin)
  PUT    /api/storage/config                (JWT + admin)
  DELETE /api/storage/config/:id            (JWT + admin)

  POST   /api/records                       (AGI — sem JWT)
        Body: { "src", "dst", "type", "userfield", "status?" }
        type: 1=cemig, 3=pix, 4=adm, 5=cartao credito, 6=boleto, 7=copasa, 8=ficha nova
        status: 1=pendente (padrão), 0=concluído
  GET    /api/records                       (JWT, paginação + filtros)
        Query: status, type, src, dst, limit, offset
  PATCH  /api/records/:id/complete          (JWT)
        Marca status=0 e grava completed_by_user_id = usuário do token

  Áudio: PARCIAL_RECORDS_URL + "/" + userfield (+ .wav se necessário)
  Frontend: menu "Monitoria" (/registros) — filtrar, escutar WAV, concluir

  POST   /api/facilidade                    (AGI — sem JWT)
        Body: { "extension", "code", "uniqueid?" }
        code: 1=entrada (ponto), 2=saida (ponto); extensível para futuros códigos PABX
  GET    /api/facilidade                    (JWT, paginação + filtros)
        Query: extension, code (ex. 1 ou 1,2), dataInicio, dataFim, limit, offset
  GET    /api/facilidade/folha-ponto/pdf    (JWT)
        Query: extension?, dataInicio, dataFim — PDF Folha de Ponto (codes 1 e 2)
  Frontend: Gestão → aba "Folha de Ponto"

Autenticação: header  Authorization: Bearer <token>


--------------------------------------------------------------------------------
5.1) REGISTROS PARCIAIS (AGI → API → MONITORIA)
--------------------------------------------------------------------------------

Tabela records (banco da aplicação):
  id, src, dst, status, type, userfield, completed_by_user_id, created_at

  status : 1 = pendente | 0 = concluído
  type   : 1=cemig, 3=pix, 4=adm, 5=cartao credito, 6=boleto, 7=copasa, 8=ficha nova
  userfield : nome/caminho do arquivo WAV (sem ou com .wav)
  completed_by_user_id : usuário que pressionou "Concluir" (NULL se pendente)

Ingestão pelo Asterisk AGI (sem JWT — rede interna):

  curl -X POST http://localhost:3000/api/records \
    -H "Content-Type: application/json" \
    -d '{"src":"11999990000","dst":"1001","type":3,"userfield":"teste-agi-001"}'

Resposta esperada (201):

  {
    "id": 1,
    "src": "11999990000",
    "dst": "1001",
    "status": 1,
    "type": 3,
    "typeLabel": "Pix",
    "userfield": "teste-agi-001",
    "audioUrl": "http://127.0.0.1/parcial_records/teste-agi-001.wav",
    "completedByUserId": null,
    "completedBy": null,
    "createdAt": "..."
  }

Listar (JWT) e concluir monitoria:

  # Login
  TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email":"admin@vozbox.local","password":"Admin@123"}' \
    | python3 -c 'import sys,json; print(json.load(sys.stdin)["token"])')

  # Listar pendentes
  curl -s "http://localhost:3000/api/records?status=1&limit=20" \
    -H "Authorization: Bearer $TOKEN"

  # Concluir registro #1 (grava completed_by_user_id do token)
  curl -s -X PATCH http://localhost:3000/api/records/1/complete \
    -H "Authorization: Bearer $TOKEN"

Upgrade em base já existente (sem recriar volume):

  docker compose exec -T mysql mysql -uvozbox -pvozbox_secret vozbox \
    < backend/src/database/migrations/003_records.sql

  docker compose exec -T mysql mysql -uvozbox -pvozbox_secret vozbox \
    < backend/src/database/migrations/004_records_completed_by.sql

Importação em lote (SELECT origem → POST /api/records):

  ./import-records.sh

  # Exemplo (dry-run)
  SRC_DB_HOST=192.168.1.50 SRC_DB_PORT=3306 \
  SRC_DB_NAME=origem SRC_DB_USER=reader SRC_DB_PASSWORD=segredo \
  SRC_DB_TABLE=minha_tabela \
  API_BASE_URL=http://localhost:3000/api \
  DRY_RUN=1 LIMIT=50 ./import-records.sh

  Mapa: content→src, dst→dst, status→status, type→type, userfield→userfield
  Destino: ingestão pela API (mesmo endpoint do AGI — sem JWT)

Variável de áudio (raiz .env e backend/.env):

  PARCIAL_RECORDS_URL=http://192.168.1.50/parcial_records


--------------------------------------------------------------------------------
5.2) FACILIDADES PABX (AGI → API → FOLHA DE PONTO)
--------------------------------------------------------------------------------

Tabela facilidades (banco da aplicação):
  id, extension, code, uniqueid, created_at

  code : 1 = entrada (ponto) | 2 = saída (ponto)
         (mesma API/tabela para futuros códigos do PABX)

Ingestão pelo Asterisk AGI (sem JWT — rede interna):

  curl -X POST http://localhost:3000/api/facilidade \
    -H "Content-Type: application/json" \
    -d '{"extension":"1001","code":1,"uniqueid":"1712345678.1"}'

Dialplan sugerido: *91 = entrada, *92 = saída
  Exemplo: integrations/asterisk/extensions-facilidade.conf.snippet
  AGI:     integrations/asterisk/facilidade.agi

Upgrade em base já existente:

  docker compose exec -T mysql mysql -uvozbox -pvozbox_secret vozbox \
    < backend/src/database/migrations/006_facilidades.sql

Frontend: Gestão → aba Folha de Ponto (filtros + Gerar PDF)


--------------------------------------------------------------------------------
6) FLUXO RECOMENDADO DE PRODUÇÃO
--------------------------------------------------------------------------------

  1. Configure .env na raiz (senhas, JWT_SECRET e CDR_DB_*).
  2. Suba a API e o MySQL da aplicação:
       docker compose up -d --build
  3. Confirme o login do admin (admin@vozbox.local / Admin@123) e troque a senha.
  4. Em Configurações, cadastre os operadores.
  5. Configure frontend/.env.production com a URL real da API.
  6. Rode npm run build no frontend.
  7. Publique frontend/dist no Apache (com AllowOverride All + mod_rewrite).
  8. (Opcional) Configure ProxyPass /api para o container do backend.


--------------------------------------------------------------------------------
7) TROUBLESHOOTING
--------------------------------------------------------------------------------

  Backend não conecta no MySQL da aplicação
    - Aguarde o healthcheck do MySQL (primeira subida demora mais).
    - Verifique DB_HOST=mysql dentro do Compose.
    - docker compose logs mysql

  Backend não conecta no CDR remoto
    - Confira CDR_DB_HOST/PORT/NAME/USER/PASSWORD no .env.
    - Do container, host.docker.internal aponta para a máquina host.
    - Libere firewall/MySQL remote access (bind-address / grants).
    - docker compose logs backend

  Seed admin não apareceu
    - O init do MySQL só roda em volume NOVO.
    - Para reaplicar: docker compose down -v && docker compose up -d --build

  Build falha com "input/output error" no BuildKit
    - Disco cheio no Mac. Libere espaço (df -h) e reinicie o Docker Desktop.
    - Depois: docker builder prune -af

  Build falha com Segmentation fault (exit 139) no npm ci
    - Costuma ocorrer com imagens Alpine no Docker Desktop.
    - Este projeto usa node:22-bookworm-slim no Dockerfile por esse motivo.
    - Limpe o cache e reconstrua:
        docker builder prune -af
        docker compose build --no-cache backend
        docker compose up -d

  Frontend 404 ao atualizar a página (F5) em /dashboard
    - Falta mod_rewrite ou AllowOverride All.
    - Confirme se o .htaccess foi copiado para o DocumentRoot.

  Frontend não chama a API
    - VITE_API_URL é embutido no BUILD. Após alterar, rode npm run build de novo.
    - Verifique CORS/firewall se API e Apache estiverem em hosts diferentes.


================================================================================
Fim do README
================================================================================
