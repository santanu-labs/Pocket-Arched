#!/bin/sh
# Vercel build: copies the static site into public/. No packages, no bundler.
set -e
rm -rf public
mkdir public
tar cf - --exclude=./public --exclude=./.vercel --exclude=./.git --exclude=./.gitignore --exclude=./vercel.json \
  --exclude=./build.sh --exclude=./README.md . | tar xf - -C public
echo "site files: $(find public -type f | wc -l)"
