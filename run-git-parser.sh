#!/bin/bash

# Simple wrapper script for parse-git-history.js
# Usage: ./run-git-parser.sh <owner> <repo> <version-branch>

if [ -z "$GITHUB_TOKEN" ]; then
    echo "Warning: GITHUB_TOKEN environment variable not set"
    echo "You may hit rate limits without authentication"
    echo "Create a token at: https://github.com/settings/tokens"
    echo ""
fi

if [ $# -lt 3 ]; then
    echo "Usage: $0 <owner> <repo> <version-branch>"
    echo "Example: $0 myorg myrepo version/5.2.2"
    echo ""
    echo "Set GITHUB_TOKEN environment variable for authentication:"
    echo "  export GITHUB_TOKEN=ghp_xxxxxxxxxxxx"
    exit 1
fi

node parse-git-history.js "$1" "$2" "$3" "$GITHUB_TOKEN"
