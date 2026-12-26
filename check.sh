#!/usr/bin/env bash
# No URL or repository visibility changes.
set -euo pipefail
export PATH="$HOME/.fly/bin:$PATH"
fly sprites url -o personal one-more-test
fly sprites exec -o personal -s one-more-test --http-post -- sh -ec '
  cd "$HOME/one-more-test"
  python3 smoke.py --live
'
echo 'VERIFIED: Sprite + connector. No contest submission has been sent.'
