#!/bin/bash
# generate_key.sh — Generate a 32-byte (256-bit) AES encryption key for Recorbit
#
# Usage:
#   ./scripts/generate_key.sh          # prints to stdout
#   ./scripts/generate_key.sh --env    # appends to .env file

KEY=$(openssl rand -hex 32)

if [ "$1" = "--env" ]; then
    if grep -q "^ENCRYPTION_KEY=" .env 2>/dev/null; then
        echo "⚠️  ENCRYPTION_KEY already exists in .env. Remove it first if you want to regenerate."
        exit 1
    fi
    echo "" >> .env
    echo "# AES-256 Encryption Key (generated $(date +%Y-%m-%d))" >> .env
    echo "ENCRYPTION_KEY=${KEY}" >> .env
    echo "✅ ENCRYPTION_KEY written to .env"
else
    echo ""
    echo "🔑 Generated AES-256 Encryption Key:"
    echo "   ${KEY}"
    echo ""
    echo "Add this to your .env file:"
    echo "   ENCRYPTION_KEY=${KEY}"
    echo ""
    echo "Or run with --env flag to auto-append:"
    echo "   ./scripts/generate_key.sh --env"
fi
