# Git History Parser - Usage Guide

This script parses git history to collect all PRs targeted for a specific version branch, including chained branches.

## Prerequisites

- Node.js installed (v12 or higher)
- GitHub Personal Access Token (for API access)
  - Create one at: https://github.com/settings/tokens
  - Scopes needed: `repo` (for private repos) or `public_repo` (for public repos)

## Usage

### Command Line

```bash
node parse-git-history.js <owner> <repo> <version-branch> [github-token]
```

**Example:**
```bash
node parse-git-history.js myorg myrepo version/5.2.2 ghp_xxxxxxxxxxxx
```

### Environment Variables

Alternatively, you can use environment variables:

```bash
export GITHUB_OWNER=myorg
export GITHUB_REPO=myrepo
export VERSION_BRANCH=version/5.2.2
export GITHUB_TOKEN=ghp_xxxxxxxxxxxx

node parse-git-history.js
```

## How It Works

The script follows your git flow logic:

1. **Direct merges:**
   ```
   feature/LOTUS-24-branch-name => version/5.4.2
   ```
   Output:
   ```
   LOTUS-24: <PR title/description>
   ```

2. **Chained branches:**
   ```
   feature/LOTUS-53-branch => bugfix/LOTUS-50-branch => version/5.2.2
   ```
   Output:
   ```
   LOTUS-53: <PR title/description>
   LOTUS-50: <PR title/description>
   ```

## Output Format

The script provides two output formats:

### 1. Detailed Output
Shows full PR information including:
- Branch chain visualization
- PR titles
- PR descriptions (truncated to 100 chars)
- PR numbers

### 2. Summary Output
Simplified format matching your requirements:
```
feature/LOTUS-53-branch => bugfix/LOTUS-50-branch => version/5.2.2
Converts to:
LOTUS-53: <title>
LOTUS-50: <title>
```

## Supported Branch Types

The script recognizes these branch prefixes:
- `feature/LOTUS-XX-...`
- `bugfix/LOTUS-XX-...`
- `refactor/LOTUS-XX-...`
- `hotfix/LOTUS-XX-...`

## Rate Limiting

- Without authentication: 60 requests/hour
- With authentication: 5,000 requests/hour

For repositories with many PRs, authentication is strongly recommended.

## Troubleshooting

### "401 Unauthorized"
- Your GitHub token is invalid or expired
- Create a new token at https://github.com/settings/tokens

### "No pull requests found"
- The version branch name might be incorrect
- The branch might not have any PRs yet
- Check that the repository owner and name are correct

### Missing chained PRs
- Ensure all intermediate PRs are merged (not just closed)
- The script only traces merged PRs to build chains

## Example Session

```bash
$ node parse-git-history.js acme-corp my-app version/5.2.2 $GITHUB_TOKEN

Collecting PRs for version branch: version/5.2.2

================================================================================
Found 3 PR(s) targeting version/5.2.2

feature/LOTUS-45-user-auth => version/5.2.2
--------------------------------------------------------------------------------
LOTUS-45: Implement user authentication
  Description: Added JWT-based authentication system with refresh tokens...
  PR #123

================================================================================

feature/LOTUS-47-api-client => bugfix/LOTUS-46-fix-timeout => version/5.2.2
--------------------------------------------------------------------------------
LOTUS-47: Add new API client
  Description: Created reusable API client with retry logic...
  PR #125

LOTUS-46: Fix timeout issues
  Description: Increased timeout and added better error handling...
  PR #124

================================================================================


📋 SUMMARY OUTPUT:

================================================================================

feature/LOTUS-45-user-auth => version/5.2.2
Converts to:
LOTUS-45: Implement user authentication

feature/LOTUS-47-api-client => bugfix/LOTUS-46-fix-timeout => version/5.2.2
Converts to:
LOTUS-47: Add new API client
LOTUS-46: Fix timeout issues
```
