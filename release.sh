#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# CONFIGURAÇÃO DO RELEASE — FUELTRACKER
# ==============================================================================
VERSION="0.1.1"
PRERELEASE=true # true para versões de desenvolvimento (0.x.y), false para estáveis
RELEASE_TITLE="FuelTracker v${VERSION}"
RELEASE_NOTES=$(cat <<'EOF'
Correções de usabilidade, backup nativo no Android e assinatura fixa para atualizações futuras.

O que mudou:
- Toque em qualquer abastecimento do histórico para ver todos os detalhes (odômetro, preço/L, litros, palitinhos, posto e consumo do trecho) e editar ou excluir o registro
- Odômetro agora visível diretamente em cada item da lista de últimos abastecimentos
- Exportação de Backup JSON corrigida no Android via compartilhamento nativo (Capacitor Filesystem + Share), além de botões para Copiar e Colar JSON
- APK agora compilado como Release assinado com keystore fixa para permitir atualizações por cima nas próximas versões sem precisar desinstalar
EOF
)
# ==============================================================================

cd "$(dirname "${BASH_SOURCE[0]}")"

FORCE=false
DRY_RUN=false
STAGE_ALL=false
WATCH=true

for arg in "$@"; do
  case "$arg" in
    --force|-f) FORCE=true ;;
    --dry-run|-n) DRY_RUN=true ;;
    --all|-a) STAGE_ALL=true ;;
    --no-watch) WATCH=false ;;
    --help|-h)
      echo "Uso: ./release.sh [--all] [--force] [--dry-run] [--no-watch]"
      echo "  --all       Inclui todas as alterações pendentes no commit do release"
      echo "  --force     Substitui tag/release existente com a mesma versão"
      echo "  --dry-run   Executa testes e build sem criar commit, tag ou push"
      echo "  --no-watch  Não aguarda o acompanhamento do workflow no GitHub Actions"
      exit 0
      ;;
    *)
      echo "Opção desconhecida: $arg" >&2
      exit 1
      ;;
  esac
done

if [[ ! "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "Erro: VERSION deve seguir o formato X.Y.Z (ex: 0.1.0). Atual: '$VERSION'" >&2
  exit 1
fi

TAG="v${VERSION}"
BRANCH="$(git rev-parse --abbrev-ref HEAD)"

echo "==> Preparando release ${TAG} na branch ${BRANCH}"

if ! $STAGE_ALL; then
  DIRTY_OTHERS="$(git status --porcelain | awk '{print $2}' | grep -vE '^(release\.sh|package\.json|package-lock\.json)$' || true)"
  if [[ -n "$DIRTY_OTHERS" ]]; then
    echo "Erro: há alterações não commitadas fora de release.sh/package.json:" >&2
    echo "$DIRTY_OTHERS" >&2
    echo "Faça commit dessas alterações antes ou rode: ./release.sh --all" >&2
    exit 1
  fi
fi

if ! $FORCE && ! $DRY_RUN; then
  if git rev-parse "$TAG" >/dev/null 2>&1 || git ls-remote --tags origin "refs/tags/${TAG}" | grep -q "$TAG"; then
    echo "Erro: a tag ${TAG} já existe. Incremente VERSION em release.sh ou use --force." >&2
    exit 1
  fi
fi

echo "==> Atualizando versão em package.json para ${VERSION}"
npm version "$VERSION" --no-git-tag-version --allow-same-version >/dev/null

echo "==> Executando testes unitários e build de produção"
npm test
npm run build

if $DRY_RUN; then
  echo "==> [dry-run] Tudo validado para ${TAG} (${RELEASE_TITLE}). Nenhuma alteração enviada."
  exit 0
fi

if $STAGE_ALL; then
  git add -A
else
  git add release.sh package.json
  [[ -f package-lock.json ]] && git add package-lock.json
fi

if ! git diff --cached --quiet; then
  git commit -m "chore: release ${TAG}"
fi

TAG_MSG_FILE="$(mktemp)"
trap 'rm -f "$TAG_MSG_FILE"' EXIT

{
  printf '%s\n' "$RELEASE_TITLE"
  printf 'PRERELEASE=%s\n\n' "$PRERELEASE"
  printf '%s\n' "$RELEASE_NOTES"
} > "$TAG_MSG_FILE"

if $FORCE; then
  git tag -fa "$TAG" -F "$TAG_MSG_FILE"
else
  git tag -a "$TAG" -F "$TAG_MSG_FILE"
fi

echo "==> Enviando branch ${BRANCH} e tag ${TAG} para origin"
git push origin "$BRANCH"
if $FORCE; then
  git push --force origin "$TAG"
else
  git push origin "$TAG"
fi

echo "==> Tag ${TAG} enviada! O GitHub Actions vai compilar o APK e publicar o release."

if $WATCH && command -v gh >/dev/null 2>&1; then
  sleep 3
  RUN_ID="$(gh run list --workflow=release-apk.yml --limit 1 --json databaseId --jq '.[0].databaseId' 2>/dev/null || true)"
  if [[ -n "$RUN_ID" ]]; then
    echo "==> Acompanhando workflow (run ${RUN_ID})..."
    gh run watch "$RUN_ID" || true
  fi
fi
