#!/usr/bin/env node

/**
 * Script to parse git history and collect PRs targeted for a version branch
 * Handles chained branches: feature -> bugfix -> version
 * 
 * Usage: node parse-git-history.js <owner> <repo> <version-branch> [github-token]
 * Example: node parse-git-history.js myorg myrepo version/5.2.2 ghp_xxx
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

// Load .env file if it exists
function loadEnvFile() {
  const envPath = path.join(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8');
    envContent.split('\n').forEach(line => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#')) {
        const [key, ...valueParts] = trimmed.split('=');
        const value = valueParts.join('=').trim();
        if (key && value && !process.env[key]) {
          process.env[key] = value;
        }
      }
    });
  }
}

loadEnvFile();

// Configuration
const args = process.argv.slice(2);
const OWNER = args[0] || process.env.GITHUB_OWNER;
const REPO = args[1] || process.env.GITHUB_REPO;
const VERSION_BRANCH = args[2] || process.env.VERSION_BRANCH;
const GITHUB_TOKEN = args[3] || process.env.GITHUB_TOKEN;

if (!OWNER || !REPO || !VERSION_BRANCH) {
  console.error('Usage: node parse-git-history.js <owner> <repo> <version-branch> [github-token]');
  console.error('Or set environment variables: GITHUB_OWNER, GITHUB_REPO, VERSION_BRANCH, GITHUB_TOKEN');
  process.exit(1);
}

// Helper function to make GitHub API requests
function githubRequest(path) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'api.github.com',
      path: path,
      method: 'GET',
      headers: {
        'User-Agent': 'Node.js Git History Parser',
        'Accept': 'application/vnd.github.v3+json'
      }
    };

    if (GITHUB_TOKEN) {
      options.headers['Authorization'] = `token ${GITHUB_TOKEN}`;
    }

    const req = https.request(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        if (res.statusCode === 200) {
          resolve(JSON.parse(data));
        } else {
          reject(new Error(`GitHub API error: ${res.statusCode} - ${data}`));
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    req.end();
  });
}

// Get all pull requests for a specific base branch
async function getPullRequests(baseBranch, state = 'all') {
  const path = `/repos/${OWNER}/${REPO}/pulls?base=${baseBranch}&state=${state}&per_page=100`;
  return await githubRequest(path);
}

// Extract JIRA ticket ID from branch name (e.g., feature/LOTUS-24-branch-name -> LOTUS-24)
function extractTicketId(branchName) {
  const match = branchName.match(/\b(LOTUS-\d+)\b/i);
  return match ? match[1].toUpperCase() : null;
}

// Get PR details including description
async function getPRDetails(prNumber) {
  const path = `/repos/${OWNER}/${REPO}/pulls/${prNumber}`;
  return await githubRequest(path);
}

// Find all PRs that target a specific branch (to detect chained branches)
async function findChainedPRs(branchName) {
  try {
    const prs = await getPullRequests(branchName);
    return prs;
  } catch (error) {
    // Branch might not have any PRs targeting it
    return [];
  }
}

// Recursively build the chain of PRs from a source branch back through intermediate branches
async function buildPRChainRecursive(sourceBranch, versionBranch, allPRsCache = null, visitedBranches = new Set()) {
  const chain = [];
  
  // Prevent infinite loops
  if (visitedBranches.has(sourceBranch)) {
    return chain;
  }
  visitedBranches.add(sourceBranch);

  // Get all PRs if not cached
  if (!allPRsCache) {
    allPRsCache = new Map();
  }

  // Find PR from sourceBranch
  let sourcePR = null;
  
  // Check if this branch has a PR to the version branch
  if (!allPRsCache.has(versionBranch)) {
    allPRsCache.set(versionBranch, await getPullRequests(versionBranch));
  }
  
  const versionPRs = allPRsCache.get(versionBranch);
  sourcePR = versionPRs.find(pr => pr.head.ref === sourceBranch);
  
  if (!sourcePR) {
    // Check if it targets an intermediate branch
    // Search through all open/closed PRs to find where this branch was merged
    try {
      const allPRsForSource = await githubRequest(`/repos/${OWNER}/${REPO}/pulls?head=${OWNER}:${sourceBranch}&state=all&per_page=10`);
      if (allPRsForSource.length > 0) {
        sourcePR = allPRsForSource[0]; // Get the most recent PR from this branch
        
        // If it targets an intermediate branch, recursively get that chain
        if (sourcePR.base.ref !== versionBranch) {
          const intermediateChain = await buildPRChainRecursive(sourcePR.base.ref, versionBranch, allPRsCache, visitedBranches);
          chain.push(...intermediateChain);
        }
      }
    } catch (error) {
      // Could not find PR for this branch
      return chain;
    }
  }
  
  if (sourcePR) {
    const ticketId = extractTicketId(sourcePR.head.ref);
    if (ticketId) {
      chain.push({
        ticketId,
        title: sourcePR.title,
        description: sourcePR.body || 'No description provided',
        branch: sourcePR.head.ref,
        prNumber: sourcePR.number,
        baseBranch: sourcePR.base.ref
      });
    }
  }

  return chain;
}

// Main function to collect all PRs for a version branch
async function collectPRsForVersion(versionBranch) {
  console.log(`\nCollecting PRs for version branch: ${versionBranch}\n`);
  console.log('='.repeat(80));

  try {
    // Get all PRs targeting the version branch
    const prs = await getPullRequests(versionBranch);
    
    if (prs.length === 0) {
      console.log(`No pull requests found for branch: ${versionBranch}`);
      return;
    }

    console.log(`Found ${prs.length} PR(s) targeting ${versionBranch}\n`);

    // Process each PR and check for chains
    const results = [];
    const allPRsCache = new Map();
    allPRsCache.set(versionBranch, prs);

    for (const pr of prs) {
      const headBranch = pr.head.ref;
      const ticketId = extractTicketId(headBranch);

      if (!ticketId) {
        console.log(`Skipping PR #${pr.number} - no ticket ID found in branch: ${headBranch}`);
        continue;
      }

      // Check if there are any PRs targeting this head branch (chained PRs)
      const chainedPRs = await findChainedPRs(headBranch);
      
      const prChain = [];

      // Add chained PRs first (branches that merged INTO this branch)
      for (const chainedPR of chainedPRs) {
        if (chainedPR.merged_at) {
          const chainedTicketId = extractTicketId(chainedPR.head.ref);
          if (chainedTicketId) {
            // Recursively get the full chain for this PR
            const subChain = await buildPRChainRecursive(chainedPR.head.ref, headBranch, allPRsCache);
            if (subChain.length > 0) {
              prChain.push(...subChain);
            } else {
              prChain.push({
                ticketId: chainedTicketId,
                title: chainedPR.title,
                description: chainedPR.body || 'No description provided',
                branch: chainedPR.head.ref,
                prNumber: chainedPR.number,
                baseBranch: chainedPR.base.ref
              });
            }
          }
        }
      }

      // Add the main PR (the one that goes into the version branch)
      prChain.push({
        ticketId,
        title: pr.title,
        description: pr.body || 'No description provided',
        branch: headBranch,
        prNumber: pr.number,
        baseBranch: pr.base.ref
      });

      results.push({
        mainBranch: headBranch,
        chain: prChain,
        merged: pr.state === 'closed' && pr.merged_at,
        mergedAt: pr.merged_at
      });
    }

    // Sort by merged date
    results.sort((a, b) => {
      if (!a.mergedAt) return 1;
      if (!b.mergedAt) return -1;
      return new Date(a.mergedAt) - new Date(b.mergedAt);
    });

    // Output results
    for (const result of results) {
      const chainDisplay = result.chain.map(pr => pr.branch).join(' => ');
      console.log(`\n${chainDisplay} => ${versionBranch}`);
      console.log('-'.repeat(80));
      
      for (const pr of result.chain) {
        console.log(`${pr.ticketId}: ${pr.title}`);
        if (pr.description && pr.description !== 'No description provided') {
          // Print first 100 chars of description
          const desc = pr.description.substring(0, 100).replace(/\n/g, ' ');
          console.log(`  Description: ${desc}${pr.description.length > 100 ? '...' : ''}`);
        }
        console.log(`  PR #${pr.prNumber}`);
        console.log();
      }

      console.log('='.repeat(80));
    }

    // Summary output (simplified format as requested)
    console.log('\n\n📋 SUMMARY OUTPUT:\n');
    console.log('='.repeat(80));
    
    for (const result of results) {
      const chainDisplay = result.chain.map(pr => pr.branch).join(' => ');
      console.log(`\n${chainDisplay} => ${versionBranch}`);
      console.log('Converts to:');
      for (const pr of result.chain) {
        console.log(`${pr.ticketId}: ${pr.title}`);
      }
    }

  } catch (error) {
    console.error('Error collecting PRs:', error.message);
    if (error.message.includes('401')) {
      console.error('\nAuthentication failed. Please provide a valid GitHub token.');
      console.error('You can create one at: https://github.com/settings/tokens');
    }
    process.exit(1);
  }
}

// Run the script
collectPRsForVersion(VERSION_BRANCH).catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
