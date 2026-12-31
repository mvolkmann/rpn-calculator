#!/usr/bin/env bash
set -eo pipefail

cd "$(dirname "$0")"
repo=mvolkmann/rpn-calculator

check_origin_url() {
  local direction=$1 url
  if IFS= read -r url && ! IFS= read -r; then
    case "$url" in
      "https://github.com/$repo.git"|"git@github.com:$repo.git") return 0 ;;
    esac
  fi
  echo "Expected exactly one $direction URL for origin pointing to $repo" >&2
  return 1
}

# Git pushes to every configured push URL, so check the full list.
git remote get-url --all origin | check_origin_url fetch
git remote get-url --push --all origin | check_origin_url push

pages="repos/$repo/pages"
files=(index.html styles.css app.js)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

if source_path=$(gh api "$pages" --jq '.source.branch + .source.path' 2>"$tmp/error"); then
  if [[ $source_path != "gh-pages/" ]]; then
    echo "Pages already uses another publishing source. Check the repository settings." >&2
    exit 1
  fi
elif grep -q 'HTTP 404' "$tmp/error"; then
  source_path=""
else
  cat "$tmp/error" >&2
  exit 1
fi

# Stage only the public files, including local edits, in a separate index.
export GIT_INDEX_FILE="$tmp/index"
git read-tree --empty
git add -- "${files[@]}"
tree=$(git write-tree)
parent=()
remote=$(git ls-remote --heads origin refs/heads/gh-pages)
previous=""
if [[ -n $remote ]]; then
  git fetch origin refs/heads/gh-pages
  previous=$(git rev-parse FETCH_HEAD)
  parent=(-p "$previous")
fi

if [[ -z $previous || $(git rev-parse "$previous^{tree}") != "$tree" ]]; then
  commit=$(git commit-tree "$tree" "${parent[@]}" -m "Publish RPN Calculator")
  git push origin "$commit:refs/heads/gh-pages"
fi

if [[ -z $source_path ]]; then
  gh api --method POST "$pages" -f 'source[branch]=gh-pages' -f 'source[path]=/' >/dev/null
fi
url=$(gh api "$pages" --jq .html_url)
echo "Checking $url"
verify_site() {
  for file in "${files[@]}"; do
    curl -fsSL --max-time 10 "$url$file?rev=$tree" -o "$tmp/$file" || return 1
    cmp -s "$file" "$tmp/$file" || return 1
  done
}

for attempt in {1..30}; do
  if verify_site; then
    echo "Published $url"
    exit 0
  fi
  sleep 5
done
echo "Could not verify the deployment at $url" >&2
exit 1
