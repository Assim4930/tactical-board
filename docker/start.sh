#!/bin/sh
# Container entrypoint: fill in values Render provides, prepare caches, migrate, then serve.
set -e

# Render sets PORT (default 10000); Apache listens on it.
PORT="${PORT:-10000}"
sed -ri "s/^Listen .*/Listen ${PORT}/" /etc/apache2/ports.conf
sed -ri "s/<VirtualHost \*:[0-9]+>/<VirtualHost *:${PORT}>/" /etc/apache2/sites-available/000-default.conf

# Public address of the service, unless APP_URL was set by hand.
export APP_URL="${APP_URL:-$RENDER_EXTERNAL_URL}"

# render.yaml lets Render generate APP_KEY as base64 of 32 random bytes; Laravel wants it prefixed.
case "$APP_KEY" in
  base64:*) ;;
  *) export APP_KEY="base64:${APP_KEY}" ;;
esac

php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan migrate --force

exec apache2-foreground
