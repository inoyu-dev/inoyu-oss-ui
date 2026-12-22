#!/bin/sh
set -eu

DATA_DIR="${INOYU_DATA_DIR:-/data}"
mkdir -p "$DATA_DIR"
SECRETS_FILE="$DATA_DIR/runtime.env"
UI_URL="${NEXT_PUBLIC_BASE_URL:-http://localhost:${PORT:-3131}}"
FIRST_RUN=false

rand() {
  node -e "console.log(require('crypto').randomBytes(18).toString('base64url'))"
}

if [ ! -f "$SECRETS_FILE" ]; then
  FIRST_RUN=true
  JWT_SECRET="${JWT_SECRET:-$(rand)}"
  ADMIN_EMAIL="${ADMIN_EMAIL:-admin@inoyu.local}"
  ADMIN_PASSWORD="${ADMIN_PASSWORD:-$(rand)}"
  cat > "$SECRETS_FILE" <<EOF
JWT_SECRET=$JWT_SECRET
ADMIN_EMAIL=$ADMIN_EMAIL
ADMIN_PASSWORD=$ADMIN_PASSWORD
EOF
fi

set -a
# shellcheck disable=SC1090
. "$SECRETS_FILE"
set +a

export INOYU_DATA_DIR="$DATA_DIR"
export INOYU_PACKAGED="${INOYU_PACKAGED:-true}"
export INOYU_REQUIRE_SETUP="${INOYU_REQUIRE_SETUP:-true}"
export INOYU_REQUIRE_SECURE_AUTH="${INOYU_REQUIRE_SECURE_AUTH:-true}"

if [ -z "${JWT_SECRET:-}" ]; then
  echo "JWT_SECRET is required" >&2
  exit 1
fi

if [ "${INOYU_REQUIRE_SECURE_AUTH}" = "true" ]; then
  ADMIN_EMAIL_VALUE="${ADMIN_EMAIL:-admin@inoyu.local}"
  ADMIN_PASSWORD_VALUE="${ADMIN_PASSWORD:-admin}"
  UNOMI_USER_VALUE="${UNOMI_USER:-karaf}"
  UNOMI_PASSWORD_VALUE="${UNOMI_PASSWORD:-karaf}"
  if [ -z "${ADMIN_USERS:-}" ] && [ "$ADMIN_EMAIL_VALUE" = "admin@inoyu.local" ] && [ "$ADMIN_PASSWORD_VALUE" = "admin" ]; then
    echo "Refusing default UI admin credentials. Set ADMIN_EMAIL and ADMIN_PASSWORD." >&2
    exit 1
  fi
  if [ "$UNOMI_USER_VALUE" = "karaf" ] && [ "$UNOMI_PASSWORD_VALUE" = "karaf" ]; then
    echo "Refusing default Unomi credentials. Set UNOMI_USER and UNOMI_PASSWORD." >&2
    exit 1
  fi
fi

if [ "$FIRST_RUN" = "true" ]; then
  echo "Inoyu first-run credentials written to $SECRETS_FILE"
  echo "UI: $UI_URL"
  echo "System Admin: $ADMIN_EMAIL"
  echo "Password: $ADMIN_PASSWORD"
  echo "Open /setup to change the password and create the first tenant."
else
  echo "Inoyu UI: $UI_URL"
fi

exec "$@"
