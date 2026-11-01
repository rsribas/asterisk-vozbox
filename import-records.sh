#!/usr/bin/env bash
# =============================================================================
# import-records.sh
# -----------------------------------------------------------------------------
# Lê registros de uma tabela MySQL de ORIGEM (SELECT) e, em loop, faz a
# ingestão no VozBox via API do backend (POST /api/records — mesmo fluxo AGI).
#
# Mapeamento:
#   origem.content   → body.src
#   origem.dst       → body.dst
#   origem.status    → body.status  (1 permanece 1; qualquer outro, ex. 2 → 0)
#   origem.type      → body.type
#   origem.userfield → body.userfield
#
# Uso:
#   chmod +x import-records.sh
#   ./import-records.sh
#
#   DRY_RUN=1 ./import-records.sh
#   LIMIT=100 ./import-records.sh
#   WHERE="status = 1" ./import-records.sh
#
# Variáveis de ORIGEM (obrigatórias):
#   SRC_DB_HOST  SRC_DB_PORT  SRC_DB_NAME  SRC_DB_USER  SRC_DB_PASSWORD
#   SRC_DB_TABLE
#
# Variáveis da API (destino):
#   API_BASE_URL  (padrão: http://localhost:3000/api)
# =============================================================================

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Carrega .env da raiz se existir (não sobrescreve variáveis já exportadas)
if [[ -f "${ROOT_DIR}/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "${ROOT_DIR}/.env"
  set +a
fi

# -----------------------------------------------------------------------------
# ORIGEM (banco / tabela de onde vem o SELECT)
# -----------------------------------------------------------------------------
SRC_DB_HOST="${SRC_DB_HOST:-127.0.0.1}"
SRC_DB_PORT="${SRC_DB_PORT:-3306}"
SRC_DB_NAME="${SRC_DB_NAME:-}"
SRC_DB_USER="${SRC_DB_USER:-}"
SRC_DB_PASSWORD="${SRC_DB_PASSWORD:-}"
SRC_DB_TABLE="${SRC_DB_TABLE:-}"

# -----------------------------------------------------------------------------
# DESTINO = API backend (ingestão AGI / POST /api/records)
# -----------------------------------------------------------------------------
API_BASE_URL="${API_BASE_URL:-http://localhost:${BACKEND_PUBLISH_PORT:-3000}/api}"
API_RECORDS_URL="${API_BASE_URL%/}/records"

LIMIT="${LIMIT:-}"
WHERE="${WHERE:-}"
DRY_RUN="${DRY_RUN:-0}"
BATCH_SLEEP_MS="${BATCH_SLEEP_MS:-0}"

# -----------------------------------------------------------------------------
# Helpers
# -----------------------------------------------------------------------------
die() {
  echo "ERRO: $*" >&2
  exit 1
}

need_cmd() {
  command -v "$1" >/dev/null 2>&1 || die "Comando '$1' não encontrado."
}

mysql_src() {
  MYSQL_PWD="${SRC_DB_PASSWORD}" mysql \
    -h "${SRC_DB_HOST}" \
    -P "${SRC_DB_PORT}" \
    -u "${SRC_DB_USER}" \
    "${SRC_DB_NAME}" \
    --batch --raw --skip-column-names --default-character-set=utf8mb4 \
    "$@"
}

# Monta JSON do body (content→src) com escaping seguro via Python
build_payload() {
  local src="$1" dst="$2" status="$3" type="$4" userfield="$5"
  SRC_VAL="$src" DST_VAL="$dst" STATUS_VAL="$status" TYPE_VAL="$type" USERFIELD_VAL="$userfield" \
  python3 - <<'PY'
import json, os
print(json.dumps({
    "src": os.environ.get("SRC_VAL", ""),
    "dst": os.environ.get("DST_VAL", ""),
    "status": int(os.environ.get("STATUS_VAL") or "1"),
    "type": int(os.environ.get("TYPE_VAL") or "0"),
    "userfield": os.environ.get("USERFIELD_VAL", ""),
}, ensure_ascii=False))
PY
}

# POST na API; imprime id em sucesso (stdout) ou mensagem de erro (stderr)
post_record() {
  local payload="$1"
  local http_code body
  local tmp_body
  tmp_body="$(mktemp)"

  http_code="$(
    curl -sS -o "${tmp_body}" -w '%{http_code}' \
      -X POST "${API_RECORDS_URL}" \
      -H 'Content-Type: application/json' \
      -d "${payload}"
  )" || {
    rm -f "${tmp_body}"
    return 1
  }

  body="$(cat "${tmp_body}")"
  rm -f "${tmp_body}"

  if [[ "${http_code}" == "201" || "${http_code}" == "200" ]]; then
    python3 -c 'import json,sys; d=json.load(sys.stdin); print(d.get("id",""))' <<<"${body}" 2>/dev/null \
      || echo ""
    return 0
  fi

  echo "HTTP ${http_code}: ${body}" >&2
  return 1
}

# -----------------------------------------------------------------------------
# Validações
# -----------------------------------------------------------------------------
need_cmd mysql
need_cmd curl
need_cmd python3

[[ -n "${SRC_DB_NAME}" ]]  || die "Defina SRC_DB_NAME (banco de origem)."
[[ -n "${SRC_DB_USER}" ]]  || die "Defina SRC_DB_USER."
[[ -n "${SRC_DB_TABLE}" ]] || die "Defina SRC_DB_TABLE (tabela de origem)."

echo "=== Import records (MySQL origem → API /api/records) ==="
echo "Origem : ${SRC_DB_USER}@${SRC_DB_HOST}:${SRC_DB_PORT}/${SRC_DB_NAME}.${SRC_DB_TABLE}"
echo "API    : POST ${API_RECORDS_URL}"
echo "Mapa   : content→src | dst→dst | status→status | type→type | userfield→userfield"
[[ -n "${WHERE}" ]] && echo "WHERE  : ${WHERE}"
[[ -n "${LIMIT}" ]] && echo "LIMIT  : ${LIMIT}"
[[ "${DRY_RUN}" == "1" ]] && echo "MODO   : DRY_RUN (não chama a API)"
echo

mysql_src -e "SELECT 1" >/dev/null \
  || die "Falha ao conectar no MySQL de ORIGEM."

if [[ "${DRY_RUN}" != "1" ]]; then
  curl -sS -o /dev/null -w '' --fail "${API_BASE_URL%/}/health" \
    || die "API indisponível em ${API_BASE_URL%/}/health (subiu o backend?)."
fi

# -----------------------------------------------------------------------------
# SELECT na origem
# -----------------------------------------------------------------------------
SELECT_SQL="SELECT content, dst, status, type, userfield FROM \`${SRC_DB_TABLE}\`"
if [[ -n "${WHERE}" ]]; then
  SELECT_SQL+=" WHERE ${WHERE}"
fi
if [[ -n "${LIMIT}" ]]; then
  SELECT_SQL+=" LIMIT ${LIMIT}"
fi

echo "Executando SELECT na origem..."
TMP_FILE="$(mktemp)"
trap 'rm -f "${TMP_FILE}"' EXIT

mysql_src -e "${SELECT_SQL}" > "${TMP_FILE}" \
  || die "Falha no SELECT de origem."

TOTAL="$(wc -l < "${TMP_FILE}" | tr -d ' ')"
echo "Linhas lidas: ${TOTAL}"
echo

if [[ "${TOTAL}" -eq 0 ]]; then
  echo "Nada para importar."
  exit 0
fi

# -----------------------------------------------------------------------------
# Loop: POST /api/records
# -----------------------------------------------------------------------------
OK=0
FAIL=0
N=0

while IFS=$'\t' read -r content dst status type userfield || [[ -n "${content:-}" ]]; do
  N=$((N + 1))

  # Normaliza nulos vindos do mysql (--batch imprime \N)
  [[ "${content}" == '\N' ]] && content=''
  [[ "${dst}" == '\N' ]] && dst=''
  [[ "${status}" == '\N' || -z "${status}" ]] && status='1'
  [[ "${type}" == '\N' ]] && type=''
  [[ "${userfield}" == '\N' ]] && userfield=''

  # Destino só aceita 1=pendente | 0=concluído.
  # Qualquer status de origem diferente de 1 (ex.: 2) vira 0.
  if [[ "${status}" != "1" ]]; then
    status='0'
  fi

  if [[ -z "${type}" ]]; then
    echo "[${N}/${TOTAL}] PULO: type vazio (src=${content})"
    FAIL=$((FAIL + 1))
    continue
  fi

  payload="$(build_payload "${content}" "${dst}" "${status}" "${type}" "${userfield}")"

  if [[ "${DRY_RUN}" == "1" ]]; then
    echo "[${N}/${TOTAL}] DRY ${payload}"
    OK=$((OK + 1))
  else
    if new_id="$(post_record "${payload}")"; then
      echo "[${N}/${TOTAL}] OK  id=${new_id} src=${content} dst=${dst} type=${type}"
      OK=$((OK + 1))
    else
      echo "[${N}/${TOTAL}] FALHA src=${content} dst=${dst}" >&2
      FAIL=$((FAIL + 1))
    fi
  fi

  if [[ "${BATCH_SLEEP_MS}" -gt 0 ]]; then
    python3 - <<PY 2>/dev/null || true
import time; time.sleep(${BATCH_SLEEP_MS} / 1000.0)
PY
  fi
done < "${TMP_FILE}"

echo
echo "=== Concluído ==="
echo "Sucesso : ${OK}"
echo "Falhas  : ${FAIL}"
echo "Total   : ${TOTAL}"

[[ "${FAIL}" -eq 0 ]]
