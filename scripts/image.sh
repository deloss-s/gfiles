#!/usr/bin/env bash
# Builds the Docker image on this Mac, for x86-64 servers, and pushes it to both git servers:
#   - Forgejo  git.home.delosss.net/kamil/gfiles   keeps only the newest image
#   - GitHub   ghcr.io/deloss-s/gfiles/app   keeps every version
# Every image has two tags: <version>-<commit> (the version is in VERSION) and latest.
#
#   scripts/image.sh         build and test; the image stays on this Mac, the previous one is removed
#   scripts/image.sh push    push main to both servers, build if this commit has no image yet,
#                            push the image to both registries
#
# Always built from the last commit, not from the files in the folder. Needs colima, docker and
# docker-buildx from Homebrew, gh signed in with write:packages, and the login git uses for Forgejo.
# No passwords are kept here: they come from the keychain.
set -euo pipefail
cd "$(dirname "$0")/.."

# ---- this project ----
name=gfiles
forgejo=git.home.delosss.net/kamil/gfiles
github=ghcr.io/deloss-s/gfiles/app
context=.
version=$(tr -d '[:space:]' <VERSION)
build_args=(--build-arg COMMIT="$(git rev-parse --short=7 HEAD)")
# ---- the same in every project ----
fail() { echo "$1" >&2; exit 1; }
say() { printf '\n== %s\n' "$1"; }

[ -n "$version" ] || fail "No version in VERSION"
[ "${1-}" = "" ] || [ "${1-}" = push ] || fail "Usage: scripts/image.sh [push]"
[ -z "$(git status --porcelain)" ] || fail "Commit the changes first"
head=$(git rev-parse HEAD)
commit=$(git rev-parse --short=7 HEAD)
tag="$version-$commit"

work=$(mktemp -d)
started=
finish() {
  rm -rf "$work"
  [ -z "$started" ] || colima stop >/dev/null 2>&1 || true
}
trap finish EXIT

# The logins of this run are in a folder of its own, deleted at the end.
export DOCKER_CONFIG="$work/docker"
export DOCKER_HOST="unix://$HOME/.colima/default/docker.sock"
mkdir -p "$DOCKER_CONFIG"
printf '{"cliPluginsExtraDirs":["%s/lib/docker/cli-plugins"]}\n' "$(brew --prefix)" >"$DOCKER_CONFIG/config.json"

machine() {
  docker info >/dev/null 2>&1 && return 0
  say "Starting colima (it is stopped again at the end)"
  started=1
  colima start --vm-type vz --vz-rosetta --cpu 8 --memory 8 --disk 60
}

build() {
  say "Building $name:$tag for linux/amd64"
  mkdir "$work/src"
  git archive "$head" | tar -x -C "$work/src"
  local args=(--platform linux/amd64 --provenance=false)
  if grep -qiE '^FROM .* AS test$' "$work/src/$context/Dockerfile"; then
    docker build "${args[@]}" --target test --output type=cacheonly "$work/src/$context"
  fi
  docker build "${args[@]}" ${build_args[@]+"${build_args[@]}"} \
    --label org.opencontainers.image.version="$tag" \
    -t "$name:$tag" -t "$name:latest" "$work/src/$context"
  # Only this image stays on the Mac, and a limited build cache.
  docker image ls --format '{{.Repository}}:{{.Tag}}' "$name" | while read -r old; do
    [ "$old" = "$name:$tag" ] || [ "$old" = "$name:latest" ] || docker image rm "$old" >/dev/null
  done
  docker image prune -f >/dev/null
  docker builder prune -f --max-used-space 5gb >/dev/null
}

# Forgejo's API, with the login git uses. It goes to curl on stdin, not into the process list.
server=${forgejo%%/*}
login() {
  printf 'protocol=https\nhost=%s\n\n' "$server" | git credential fill | sed -n "s/^$1=//p"
}
api() {
  printf 'user = "%s:%s"\n' "$(login username)" "$(login password)" |
    curl -sS --fail -K - -X "$1" "https://$server/api/v1/$2"
}

push_code() {
  say "Pushing main to both servers"
  local url
  for url in "https://$forgejo.git" "https://github.com/$repo.git"; do
    git push -q "$url" main
    [ "$(git ls-remote "$url" refs/heads/main | cut -f1)" = "$head" ] || fail "main on $url is not this commit"
    echo "$url"
  done
}

# A package is connected to its repository only if a workflow of that repository created it.
create_package() {
  gh api "$package" >/dev/null 2>&1 && return 0
  say "Creating the package on GitHub"
  gh workflow run create-package.yml -R "$repo" --ref main -f image="$github"
  for _ in $(seq 1 36); do
    sleep 5
    gh api "$package" >/dev/null 2>&1 && return 0
  done
  fail "The workflow create-package.yml of $repo did not create the package"
}

push_image() {
  local to=$1 t
  say "Pushing the image to $to"
  for t in "$tag" latest; do
    docker tag "$name:$tag" "$to:$t"
    docker push -q "$to:$t"
    docker image rm "$to:$t" >/dev/null
  done
}

# Digest entries (sha256:...) belong to tags and are left to the registry.
prune_forgejo() {
  local owner=${forgejo#*/} old
  owner=${owner%%/*}
  api GET "packages/$owner?type=container&q=$name&limit=50" |
    jq -r --arg n "$name" --arg t "$tag" '.[] | select(.name == $n) | .version
      | select(. != "latest" and . != $t and (startswith("sha256:") | not))' |
    while read -r old; do
      api DELETE "packages/$owner/container/$name/$old"
      echo "Deleted the older $name:$old from Forgejo"
    done
}

if [ "${1-}" = push ]; then
  repo=$(printf '%s' "${github#ghcr.io/}" | cut -d/ -f1,2)
  package="user/packages/container/$(printf '%s' "${github#ghcr.io/*/}" | sed 's#/#%2F#g')"
  # Everything that can be wrong is checked before the first push.
  [ "$(git branch --show-current)" = main ] || fail "Switch to main first"
  gh api -i user 2>/dev/null | grep -i '^x-oauth-scopes:' | grep -q 'write:packages' ||
    fail "GitHub: run  gh auth refresh -h github.com -s write:packages"
  [ -n "$(login password)" ] || fail "No login for $server in the keychain"
  machine
  docker image inspect "$name:$tag" >/dev/null 2>&1 || build
  login password | docker login "$server" -u "$(login username)" --password-stdin >/dev/null
  gh auth token | docker login ghcr.io -u "${repo%%/*}" --password-stdin >/dev/null
  push_code
  create_package
  push_image "$forgejo"
  push_image "$github"
  prune_forgejo
  say "Done: $tag"
  gh api "$package" --jq '"GitHub: \(.html_url) (\(.visibility), repository: \(.repository.full_name // "not connected"))"'
  echo "Forgejo: $forgejo:$tag"
else
  machine
  build
  say "Done"
fi
docker image ls "$name"
