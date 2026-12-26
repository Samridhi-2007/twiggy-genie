#!/bin/sh
set -eu
if [ -n "${DATABASE_URL:-}" ] && [ -z "${SPRING_DATASOURCE_URL:-}" ]; then
  case "$DATABASE_URL" in
    postgres://*@*|postgresql://*@*) export SPRING_DATASOURCE_URL="jdbc:postgresql://${DATABASE_URL#*@}" ;;
    *) echo 'DATABASE_URL must be a PostgreSQL connection URL' >&2; exit 1 ;;
  esac
fi
: "${SPRING_DATASOURCE_URL:?Database URL is required}"
: "${SPRING_DATASOURCE_USERNAME:?Database username is required}"
: "${SPRING_DATASOURCE_PASSWORD:?Database password is required}"
exec java -jar /app/app.jar
