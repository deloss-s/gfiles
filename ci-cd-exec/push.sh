#!/usr/bin/env bash
# Pushes everything of this project to both git servers: the image and the code of main.
#   ci-cd-exec/push.sh                         all of it
#   ci-cd-exec/push.sh image forgejo|github    only the image (.githooks/pre-push does this)
#   ci-cd-exec/push.sh changed <old> <new>     is anything that goes into the image different?
# The image is the one from build.sh. If there is none, or the app has changed since, it is built first.
# Forgejo and this Mac keep only the newest image, GitHub keeps every version.
#
# Needs gh signed in with write:packages, and the login git uses for Forgejo. No passwords are
# kept here: they come from the keychain.
set -euo pipefail
cd "$(dirname "$0")/.."
. ci-cd-exec/build.sh

usage="Usage: ci-cd-exec/push.sh [image forgejo|github | changed <old> <new>]"

# Docs, pipelines and these scripts are not in the image.
changed() {
  ! git diff --quiet "$1" "$2" -- "$context" ':!*.md' ':!docs' ':!docker-compose*.yml' ':!.github' ':!.forgejo' ':!.githooks' ':!ci-cd-exec'
}

repo=$(printf '%s' "${github#ghcr.io/}" | cut -d/ -f1,2)
package="user/packages/container/$(printf '%s' "${github#ghcr.io/*/}" | sed 's#/#%2F#g')"
server=${forgejo%%/*}
owner=${forgejo#*/}
owner=${owner%%/*}

# Forgejo's API, with the login git uses. It goes to curl on stdin, not into the process list.
login() {
  printf 'protocol=https\nhost=%s\n\n' "$server" | git credential fill | sed -n "s/^$1=//p"
}
api() {
  printf 'user = "%s:%s"\n' "$(login username)" "$(login password)" |
    curl -sS --fail -K - -X "$1" "https://$server/api/v1/$2"
}

check_logins() {
  brew_tools jq jq gh gh
  case $1 in *github*)
    gh api -i user 2>/dev/null | grep -i '^x-oauth-scopes:' | grep 'write:packages' >/dev/null ||
      fail "GitHub: run  gh auth refresh -h github.com -s write:packages" ;;
  esac
  case $1 in *forgejo*) [ -n "$(login password)" ] || fail "No login for $server in the keychain" ;; esac
}

# The tags of this image on a server.
tags_on() {
  if [ "$1" = forgejo ]; then
    api GET "packages/$owner?type=container&q=$name&limit=50" |
      jq -r --arg n "$name" '.[] | select(.name == $n) | .version'
  else
    gh api --paginate "$package/versions?per_page=100" --jq '.[].metadata.container.tags[]' 2>/dev/null || true
  fi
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

# The version goes last: when it is there, the push was complete.
send() {
  local to=$1 t
  say "Pushing $name:$tag to $to"
  for t in latest "$tag"; do
    docker tag "$name:$tag" "$to:$t"
    docker push -q "$to:$t"
    docker image rm "$to:$t" >/dev/null
  done
}

# Digest entries (sha256:...) belong to tags and are left to the registry.
prune_forgejo() {
  local old
  tags_on forgejo | while read -r old; do
    case $old in latest | "$tag" | sha256:*) continue ;; esac
    api DELETE "packages/$owner/container/$name/$old"
    echo "Deleted the older $name:$old from Forgejo"
  done
}

push_image() {
  local built target
  # The image on this Mac will do if the app has not changed since.
  if built=$(cat "$mark" 2>/dev/null) && git cat-file -e "${built##*-}^{commit}" 2>/dev/null &&
    ! changed "${built##*-}" "$head"; then
    tag=$built
  fi
  for target in "$@"; do
    if tags_on "$target" | grep -Fx "$tag" >/dev/null; then
      say "$name:$tag is already on $target"
    else
      machine
      if ! docker image inspect "$name:$tag" >/dev/null 2>&1; then
        tag="$version-$commit"
        build
      fi
      if [ "$target" = forgejo ]; then
        login password | docker login "$server" -u "$(login username)" --password-stdin >/dev/null 2>&1
        send "$forgejo"
      else
        gh auth token | docker login ghcr.io -u "${repo%%/*}" --password-stdin >/dev/null 2>&1
        create_package
        send "$github"
      fi
      tags_on "$target" | grep -Fx "$tag" >/dev/null || fail "$tag did not arrive on $target"
    fi
    [ "$target" = github ] || prune_forgejo
  done
}

case "${1-}:${2-}" in
  :) ;;
  image:forgejo | image:github)
    check_logins "$2"
    push_image "$2"
    exit ;;
  changed:?*)
    changed "$2" "$3"
    exit ;;
  *) fail "$usage" ;;
esac

[ "$(git branch --show-current)" = main ] || fail "Switch to main first"
[ -z "$(git status --porcelain)" ] || fail "Commit the changes first"
check_logins "forgejo github"
push_image forgejo github

say "Pushing the code"
for remote in origin origin-gh; do
  git remote get-url "$remote" >/dev/null 2>&1 || continue
  IMAGE_PUSHED=1 git push "$remote" main
done
for remote in origin origin-gh; do
  url=$(git remote get-url "$remote" 2>/dev/null) || continue
  there=$(git ls-remote "$url" refs/heads/main | cut -f1)
  [ "$there" = "$(git rev-parse HEAD)" ] || fail "main on $remote is not the same as here"
  echo "$remote: $(git rev-parse --short HEAD)"
done

say "Done: $name:$tag"
