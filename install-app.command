#!/bin/bash
# Installs (or refreshes) /Applications/KortingScanner.app from the copy in this repo.
# Only needed when KortingScanner.app itself changes — never when the app's own
# code (server.ts, public/, src/) changes.
set -e
cd "$(dirname "$0")"
rm -rf /Applications/KortingScanner.app
cp -R KortingScanner.app /Applications/KortingScanner.app
# sign-app (~/Developer/standards) signs with the one fixed local identity all
# these apps share. It likely does not make permissions stick here: the executable
# is a script, and macOS then holds /bin/bash responsible, not the bundle.
# By full path: a hook or launchd may have a bare PATH.
"$HOME/.local/bin/sign-app" /Applications/KortingScanner.app
echo "Installed /Applications/KortingScanner.app"
