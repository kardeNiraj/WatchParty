#!/usr/bin/env bash
set -euo pipefail

OUT_DIR="${1:-certs}"
mkdir -p "$OUT_DIR"

HOST_NAME="$(hostname -s 2>/dev/null || hostname)"
MDNS_NAME="${HOST_NAME%.local}.local"

# Collect all non-loopback IPv4 LAN addresses
LAN_IPS=()
if command -v ifconfig >/dev/null 2>&1; then
  while IFS= read -r ip; do
    if [[ -n "$ip" && "$ip" != 127.* && "$ip" != 169.254.* ]]; then
      LAN_IPS+=("$ip")
    fi
  done < <(ifconfig | awk '/inet / {print $2}')
elif command -v ip >/dev/null 2>&1; then
  while IFS= read -r ip; do
    if [[ -n "$ip" && "$ip" != 127.* && "$ip" != 169.254.* ]]; then
      LAN_IPS+=("$ip")
    fi
  done < <(ip -4 addr show | awk '/inet / {sub(/\/.*/, "", $2); print $2}')
fi

if command -v mkcert >/dev/null 2>&1; then
  echo "Using mkcert to generate trusted local SAN certificate..."
  mkcert -install
  mkcert \
    -key-file "$OUT_DIR/key.pem" \
    -cert-file "$OUT_DIR/cert.pem" \
    localhost 127.0.0.1 ::1 "$MDNS_NAME" "${LAN_IPS[@]}"
  echo "Generated $OUT_DIR/key.pem and $OUT_DIR/cert.pem"
  exit 0
fi

if ! command -v openssl >/dev/null 2>&1; then
  echo "Error: neither mkcert nor openssl is installed." >&2
  exit 1
fi

echo "mkcert not found; generating Apple/Android-compliant local CA + SAN certificate with openssl..."

CA_EXT_FILE="$OUT_DIR/ca.ext"
cat > "$CA_EXT_FILE" <<'EOF'
[req]
distinguished_name = req_distinguished_name
x509_extensions = v3_ca
prompt = no

[req_distinguished_name]
CN = WatchParty Local LAN CA

[v3_ca]
subjectKeyIdentifier = hash
authorityKeyIdentifier = keyid:always,issuer
basicConstraints = critical, CA:TRUE
keyUsage = critical, digitalSignature, cRLSign, keyCertSign
EOF

# Always regenerate CA if missing or if keyUsage wasn't set previously
if [[ ! -f "$OUT_DIR/ca.key" || ! -f "$OUT_DIR/ca.crt" ]] || ! openssl x509 -in "$OUT_DIR/ca.crt" -noout -text | grep -q "Certificate Sign"; then
  openssl genrsa -out "$OUT_DIR/ca.key" 2048
  openssl req -x509 -new -nodes -key "$OUT_DIR/ca.key" -sha256 -days 3650 \
    -config "$CA_EXT_FILE" -extensions v3_ca \
    -out "$OUT_DIR/ca.crt"
fi
rm -f "$CA_EXT_FILE"

EXT_FILE="$OUT_DIR/san.ext"
{
  echo "authorityKeyIdentifier=keyid,issuer"
  echo "basicConstraints=critical,CA:FALSE"
  echo "keyUsage=critical,digitalSignature,keyEncipherment"
  echo "extendedKeyUsage=serverAuth"
  echo "subjectAltName=@alt_names"
  echo "[alt_names]"
  echo "DNS.1 = localhost"
  echo "DNS.2 = $MDNS_NAME"
  echo "IP.1 = 127.0.0.1"
  echo "IP.2 = ::1"
  idx=3
  for ip in "${LAN_IPS[@]:-}"; do
    if [[ -n "$ip" ]]; then
      echo "IP.$idx = $ip"
      idx=$((idx + 1))
    fi
  done
} > "$EXT_FILE"

openssl genrsa -out "$OUT_DIR/key.pem" 2048
openssl req -new -key "$OUT_DIR/key.pem" \
  -subj "/CN=${LAN_IPS[0]:-localhost}" \
  -out "$OUT_DIR/server.csr"
# Keep leaf validity <= 398 days (365 days) so iOS/macOS Safari accepts the certificate
openssl x509 -req -in "$OUT_DIR/server.csr" \
  -CA "$OUT_DIR/ca.crt" -CAkey "$OUT_DIR/ca.key" -CAcreateserial \
  -out "$OUT_DIR/cert.pem" -days 365 -sha256 -extfile "$EXT_FILE"
rm -f "$OUT_DIR/server.csr" "$EXT_FILE"

echo "Generated:"
echo "  Key:  $OUT_DIR/key.pem"
echo "  Cert: $OUT_DIR/cert.pem"
echo "  CA:   $OUT_DIR/ca.crt"
echo "Covered SANs: localhost, $MDNS_NAME, 127.0.0.1, ::1${LAN_IPS[*]:+, ${LAN_IPS[*]}}"
