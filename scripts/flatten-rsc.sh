#!/bin/sh
# Next 16 static export writes RSC segment files as nested folders (__next.a/b/__PAGE__.txt)
# while the client router fetches flat names (__next.a.b.__PAGE__.txt). Copy each to the flat name.
cd "$1" || exit 1
find . -type d -name '__next.*' -prune | while read -r d; do
  parent=$(dirname "$d")
  find "$d" -type f | while read -r f; do
    rel=${f#"$parent"/}
    flat=$(printf '%s' "$rel" | tr '/' '.')
    cp "$f" "$parent/$flat"
  done
done
