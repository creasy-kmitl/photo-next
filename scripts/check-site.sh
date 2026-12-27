#!/usr/bin/env bash
# Waits until a site that was just deployed answers, with its database and storage: check-site.sh <address>
set -uo pipefail

answer=$(mktemp -d)
# A new address needs a few minutes for its name and certificate.
for _ in {1..30}; do
	status=$(curl --silent --show-error --max-time 20 --dump-header "$answer/headers" \
		--output "$answer/body" --write-out '%{http_code}' "$1/api/internal/health")
	if [[ $status == 200 ]]; then
		cat "$answer/body"
		exit
	fi
	# The bot protection of creasy.club stops computers in data centres, such as GitHub's, before the site.
	if [[ $status == 403 ]] && grep -qi '^cf-mitigated: challenge' "$answer/headers"; then
		echo "::warning::Cloudflare did not let GitHub in, so nobody has checked $1 yet. Open it in a browser."
		exit
	fi
	echo "Answered $status"
	sleep 10
done
cat "$answer/headers" "$answer/body"
exit 1
