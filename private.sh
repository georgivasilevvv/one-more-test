#!/usr/bin/env bash
# Upload only the listed project files to an existing, empty PRIVATE repo.
# Deploy the same files to the existing one-more-test Sprite, with private URL.
set -euo pipefail
cd "$(dirname "$0")"
export PATH="$HOME/.fly/bin:$PATH"
for cmd in git gh fly python3 tar; do command -v "$cmd" >/dev/null || { echo "Missing $cmd"; exit 1; }; done
python3 -m unittest discover -s tests
owner=$(gh api user --jq .login)
[[ "$owner" =~ ^[A-Za-z0-9-]+$ ]] || exit 1
account_id=$(gh api user --jq .id)
[[ "$account_id" =~ ^[0-9]+$ ]] || exit 1
repo="$owner/one-more-test"
echo "Checking private GitHub repository $repo"
[[ "$(gh api "repos/$repo" --jq .private)" == true ]] || { echo 'Private repository required.'; exit 1; }
fly sprites url -o personal one-more-test
# Only a new repo or an identical project can be used. No force pushes.
temp=$(mktemp -d)
trap 'rm -rf -- "$temp"' EXIT
app_files=(agent.py memory.py server.py smoke.py fieldbook/repairs.json static/index.html static/style.css static/bench.svg static/app.js)
repo_files=("${app_files[@]}" preview.py .gitignore README.md bench.png tests/test_project.py private.sh check.sh)
for f in "${repo_files[@]}"; do
  [[ -f "$f" && ! -L "$f" ]] || { echo "Missing regular file $f"; exit 1; }
done
mkdir -p "$temp/repo"
cp --parents "${repo_files[@]}" "$temp/repo/"
tar -czf "$temp/omt-app.tar.gz" "${app_files[@]}"
(
  cd "$temp/repo"
  git init -q -b main
  git remote add origin "https://github.com/$repo.git"
  # Use gh for this command only. Do not write login details to project files.
  github_git() { git -c credential.helper= -c 'credential.https://github.com.helper=!gh auth git-credential' "$@"; }
  git add --force -- "${repo_files[@]}"
  refs=$(github_git ls-remote --heads origin)
  if [[ -z "$refs" ]]; then
    git -c user.email="$account_id+$owner@users.noreply.github.com" -c user.name="$owner" -c commit.gpgsign=false commit -qm 'One More Test — a charging-system planning agent for Fly Sprites'
    github_git push origin HEAD:refs/heads/main
  else
    github_git fetch -q --depth=1 origin main
    if ! git diff --cached --quiet FETCH_HEAD --; then
      echo 'Remote files differ. No push or deploy. Review the existing repository first.'
      exit 1
    fi
    echo 'Remote main already contains this project.'
  fi
)
echo 'Source checked. Preparing private Fly service.'
fly sprites spend-limit set -o personal one-more-test 0.30
fly sprites config update -o personal one-more-test --url-auth sprite --idle-timeout 1m --auto-idle
target=(-o personal -s one-more-test)
fly sprites file push "${target[@]}" "$temp/omt-app.tar.gz" /tmp/omt-app.tar.gz
fly sprites exec "${target[@]}" --http-post -- sh -ec '
  command -v python3
  mkdir -p "$HOME/one-more-test"
  tar -xzf /tmp/omt-app.tar.gz -C "$HOME/one-more-test"
  rm -f /tmp/omt-app.tar.gz
  cd "$HOME/one-more-test"
  python3 -c "import agent, memory, server"
'
connector="${OMT_CONNECTOR:-omt-fieldbook}"
[[ "$connector" =~ ^[a-zA-Z0-9_.-]+$ ]] || exit 1
fly sprites services register "${target[@]}" http --port 8080 --env HOST=0.0.0.0 --env PORT=8080 --env "OMT_BOOK_REPO=$repo" --env "OMT_CONNECTOR=$connector" -- sh -c 'cd "$HOME/one-more-test" && exec python3 server.py'
echo 'Private deployment registered. Checking actual readings.'
bash check.sh
