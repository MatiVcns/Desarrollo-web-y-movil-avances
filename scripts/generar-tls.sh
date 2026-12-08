#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")/.."
umask 077
mkdir -p .tls
if [ -e .tls/ca.key ]; then
  for service in clients inventory orders payments graphql gateway; do
    test -s ".tls/$service.crt" && test -s ".tls/$service.key" || {
      echo "Conjunto TLS incompleto. Usa un directorio de prueba nuevo." >&2
      exit 1
    }
  done
  test -s .tls/ca.crt
  exit
fi
openssl req -x509 -newkey rsa:2048 -sha256 -nodes -days 30 -subj '/CN=WEIRD STYLE Dev CA' \
  -addext 'basicConstraints=critical,CA:TRUE' \
  -addext 'keyUsage=critical,keyCertSign,cRLSign' \
  -keyout .tls/ca.key -out .tls/ca.crt
for service in clients inventory orders payments graphql gateway; do
  openssl req -new -newkey rsa:2048 -nodes -subj "/CN=$service" \
    -keyout ".tls/$service.key" -out ".tls/$service.csr"
  printf 'subjectAltName=DNS:%s,DNS:localhost,IP:127.0.0.1\nextendedKeyUsage=serverAuth\n' "$service" > ".tls/$service.ext"
  openssl x509 -req -days 30 -sha256 -in ".tls/$service.csr" \
    -CA .tls/ca.crt -CAkey .tls/ca.key -CAcreateserial \
    -extfile ".tls/$service.ext" -out ".tls/$service.crt"
done
echo 'CA y certificados locales preparados. Importa solo ca.crt en el cliente de prueba.'
