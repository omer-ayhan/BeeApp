# Git History Parser for Version Branches

A JavaScript tool to parse git history and collect all PRs targeted for a version branch, including chained branches.

## 📁 Files Created

1. **`parse-git-history.js`** - Main script that uses GitHub API to parse PR chains
2. **`run-git-parser.sh`** - Convenient wrapper script for easy execution
3. **`.env.example`** - Example configuration file
4. **`parse-git-history-usage.md`** - Detailed usage guide

## 🚀 Quick Start

### Option 1: Command Line Arguments

```bash
node parse-git-history.js <owner> <repo> <version-branch> <github-token>
```

**Example:**
```bash
node parse-git-history.js myorg myrepo version/5.2.2 ghp_xxxxxxxxxxxx
```

### Option 2: Environment Variables

```bash
export GITHUB_OWNER=myorg
export GITHUB_REPO=myrepo
export VERSION_BRANCH=version/5.2.2
export GITHUB_TOKEN=ghp_xxxxxxxxxxxx

node parse-git-history.js
```

### Option 3: Using .env File

1. Copy the example file:
   ```bash
   cp .env.example .env
   ```

2. Edit `.env` with your values:
   ```bash
   GITHUB_OWNER=myorg
   GITHUB_REPO=myrepo
   VERSION_BRANCH=version/5.2.2
   GITHUB_TOKEN=ghp_xxxxxxxxxxxx
   ```

3. Run the script:
   ```bash
   node parse-git-history.js
   ```

### Option 4: Using Shell Wrapper

```bash
./run-git-parser.sh myorg myrepo version/5.2.2
```
(Requires `GITHUB_TOKEN` environment variable)

## 🎯 What It Does

The script analyzes your git flow and outputs PRs in the format you specified:

### Input: Your Git Flow
```
feature/LOTUS-53-branch => bugfix/LOTUS-50-branch => version/5.2.2
```

### Output: Formatted PR List
```
feature/LOTUS-53-branch => bugfix/LOTUS-50-branch => version/5.2.2
Converts to:
LOTUS-53: Implement new feature
LOTUS-50: Fix critical bug
```

## 🔑 GitHub Token

You need a GitHub Personal Access Token to use this script:

1. Go to https://github.com/settings/tokens
2. Click "Generate new token (classic)"
3. Select scopes:
   - `repo` - for private repositories
   - `public_repo` - for public repositories only
4. Copy the token and use it with the script

## 📊 Features

- ✅ Finds all PRs targeting a version branch
- ✅ Detects chained branches (feature → bugfix → version)
- ✅ Extracts JIRA ticket IDs (LOTUS-XX format)
- ✅ Retrieves PR titles and descriptions
- ✅ Shows both detailed and summary outputs
- ✅ Handles multiple configuration methods
- ✅ Supports merged and open PRs

## 🔧 Branch Types Supported

- `feature/LOTUS-XX-...`
- `bugfix/LOTUS-XX-...`
- `refactor/LOTUS-XX-...`
- `hotfix/LOTUS-XX-...`

## 📋 Example Output

```bash
$ node parse-git-history.js myorg myrepo version/5.2.2

Collecting PRs for version branch: version/5.2.2
================================================================================
Found 2 PR(s) targeting version/5.2.2

feature/LOTUS-45-user-auth => version/5.2.2
--------------------------------------------------------------------------------
LOTUS-45: Implement user authentication
  Description: Added JWT-based authentication system...
  PR #123

================================================================================

feature/LOTUS-47-api => bugfix/LOTUS-46-fix => version/5.2.2
--------------------------------------------------------------------------------
LOTUS-47: Add new API client
  Description: Created reusable API client...
  PR #125

LOTUS-46: Fix timeout issues
  Description: Increased timeout...
  PR #124

================================================================================


📋 SUMMARY OUTPUT:

feature/LOTUS-45-user-auth => version/5.2.2
Converts to:
LOTUS-45: Implement user authentication

feature/LOTUS-47-api => bugfix/LOTUS-46-fix => version/5.2.2
Converts to:
LOTUS-47: Add new API client
LOTUS-46: Fix timeout issues
```

## 🐛 Troubleshooting

| Issue | Solution |
|-------|----------|
| "401 Unauthorized" | Check your GitHub token is valid |
| "No pull requests found" | Verify the branch name and repo details |
| Rate limit exceeded | Use authentication (increases limit from 60 to 5000/hour) |
| Missing chained PRs | Ensure intermediate PRs are merged (not just closed) |

## 📝 Notes

- The script uses Node.js built-in modules (no external dependencies required)
- All configuration methods can be mixed (CLI args override env vars)
- The script only processes merged PRs for chain detection
- Results are sorted by merge date

## 🎓 For More Information

See `parse-git-history-usage.md` for detailed usage guide and examples.
