#!/usr/bin/env bash
# Builds the Docker image of this project on this Mac, for x86-64 servers. Nothing is pushed.
#   ci-cd-exec/build.sh
# 1. Installs the tools that are missing (Homebrew: colima, docker, docker-buildx).
# 2. Deletes the image that is on this Mac, whatever it is.
# 3. Builds a new one from the last commit of main, with its tests if the Dockerfile has them.
# 4. Cleans up. Only the build cache stays (up to 5 GB): it makes the next build fast.
# The tags are <version>-<commit> and latest.
#
# push.sh reads this file too, for the settings and the functions.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
export PATH="/opt/homebrew/bin:$PATH" # a push from an editor may not have it
head=$(git rev-parse "${IMAGE_COMMIT:-HEAD}")
commit=$(git rev-parse --short=7 "$head")

# ---- this project ----
name=gfiles
forgejo=git.home.delosss.net/kamil/gfiles
github=ghcr.io/deloss-s/gfiles/app
context=.
version=$(git show "$head:VERSION" | tr -d '[:space:]')
build_args=(--build-arg COMMIT="$commit")
# ---- the same in every project with an image ----
fail() { echo "$1" >&2; exit 1; }
say() { printf '\n== %s\n' "$1"; }

[ -n "$version" ] || fail "This project has no version"
tag="$version-$commit"

state="$(git rev-parse --absolute-git-dir)/ci-cd-exec"
mkdir -p "$state"
mark="$state/image"            # the tag of the image on this Mac
started="$state/colima-started" # there while colima runs only because of these scripts
work=$(mktemp -d)
finish() {
  rm -rf "$work"
  if [ -f "$started" ] && [ -z "${KEEP_COLIMA-}" ]; then
    rm -f "$started"
    colima stop >/dev/null 2>&1 || true
  fi
}
trap finish EXIT

# The logins of this run are in a folder of its own, deleted at the end.
export DOCKER_CONFIG="$work/docker"
export DOCKER_HOST="unix://$HOME/.colima/default/docker.sock"

# <program> <Homebrew package>, and so on: installs the packages whose program is not there.
brew_tools() {
  command -v brew >/dev/null || fail "Install Homebrew first: https://brew.sh"
  local packages=""
  while [ $# -gt 0 ]; do
    command -v "$1" >/dev/null 2>&1 || packages="$packages $2"
    shift 2
  done
  [ -n "$packages" ] || return 0
  say "Installing$packages"
  # shellcheck disable=SC2086
  brew install $packages
}

machine() {
  brew_tools colima colima docker docker "$(brew --prefix)/lib/docker/cli-plugins/docker-buildx" docker-buildx
  mkdir -p "$DOCKER_CONFIG"
  printf '{"cliPluginsExtraDirs":["%s/lib/docker/cli-plugins"]}\n' "$(brew --prefix)" >"$DOCKER_CONFIG/config.json"
  docker info >/dev/null 2>&1 && return 0
  arch -x86_64 /usr/bin/true 2>/dev/null || fail "Install Rosetta first: softwareupdate --install-rosetta"
  say "Starting colima (it is stopped again at the end)"
  : >"$started"
  colima start --vm-type vz --vz-rosetta --cpu 8 --memory 8 --disk 60 >"$work/colima.log" 2>&1 || {
    cat "$work/colima.log" >&2
    fail "colima did not start"
  }
}

build() {
  local args=(--platform linux/amd64 --provenance=false) old
  say "Deleting the image on this Mac"
  rm -f "$mark"
  docker image ls --format '{{.Repository}}:{{.Tag}}' "$name" | while read -r old; do
    docker image rm -f "$old" >/dev/null
    echo "$old"
  done

  say "Building $name:$tag for linux/amd64"
  rm -rf "$work/src"
  mkdir "$work/src"
  git archive "$head" | tar -x -C "$work/src"
  if grep -qiE '^FROM .* AS test$' "$work/src/$context/Dockerfile"; then
    docker build "${args[@]}" --target test --output type=cacheonly "$work/src/$context"
  fi
  docker build "${args[@]}" ${build_args[@]+"${build_args[@]}"} \
    --label org.opencontainers.image.version="$tag" \
    -t "$name:$tag" -t "$name:latest" "$work/src/$context"
  echo "$tag" >"$mark"

  docker image prune -f >/dev/null
  docker builder prune -f --max-used-space 5gb >/dev/null
}

# push.sh needs only what is above.
[ "${BASH_SOURCE[0]}" = "$0" ] || return 0

[ $# -eq 0 ] || fail "Usage: ci-cd-exec/build.sh"
[ "$(git branch --show-current)" = main ] || fail "Switch to main first"
[ -z "$(git status --porcelain)" ] || echo "Not in the image: changes that are not committed yet"
machine
build
say "Done: $tag"
docker image ls "$name"
