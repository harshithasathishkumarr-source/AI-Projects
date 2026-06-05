import { execSync } from 'child_process';
import https from 'https';
import readline from 'readline';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function askQuestion(query) {
  return new Promise((resolve) => rl.question(query, resolve));
}

function runCommand(command) {
  try {
    return execSync(command, { encoding: 'utf8', stdio: 'pipe' }).trim();
  } catch (error) {
    throw new Error(error.stderr || error.message);
  }
}

// REST API call to create a GitHub repo
function createGitHubRepo(token, repoName, description, isPrivate) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify({
      name: repoName,
      description: description || 'AI Sign Language Analyzer & Speech Synthesizer',
      private: isPrivate,
      auto_init: false
    });

    const options = {
      hostname: 'api.github.com',
      port: 443,
      path: '/user/repos',
      method: 'POST',
      headers: {
        'Authorization': `token ${token}`,
        'User-Agent': 'AURA-Git-Setup-Script',
        'Content-Type': 'application/json',
        'Content-Length': data.length
      }
    };

    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        if (res.statusCode === 201) {
          resolve(JSON.parse(body));
        } else {
          try {
            const err = JSON.parse(body);
            reject(new Error(err.message + (err.errors ? ': ' + JSON.stringify(err.errors) : '')));
          } catch (e) {
            reject(new Error(`HTTP ${res.statusCode}: ${body}`));
          }
        }
      });
    });

    req.on('error', (e) => reject(e));
    req.write(data);
    req.end();
  });
}

async function main() {
  console.log('\n==================================================');
  console.log('  AURA // GITHUB REPOSITORY DEPLOYMENT ASSISTANT');
  console.log('==================================================\n');

  try {
    // Check if git is installed
    try {
      runCommand('git --version');
    } catch (e) {
      console.error('Error: Git command is not available in your path. Please install Git first.');
      process.exit(1);
    }

    console.log('Select your deployment preference:');
    console.log('  [1] Create a new GitHub repository automatically (Requires Personal Access Token)');
    console.log('  [2] Push to an existing / manually created empty repository URL');
    
    const choice = (await askQuestion('\nEnter choice (1 or 2): ')).trim();

    let repoUrl = '';
    let pushUrl = '';
    let username = '';
    let repoName = '';
    let token = '';

    if (choice === '1') {
      console.log('\n--- Automatic Repository Creation via GitHub API ---');
      username = (await askQuestion('Enter your GitHub Username: ')).trim();
      if (!username) throw new Error('Username cannot be empty.');

      console.log('\nTo generate a token, go to: https://github.com/settings/tokens/new');
      console.log('Make sure to select the "repo" (or "public_repo" if public) scope.');
      token = (await askQuestion('Enter GitHub Personal Access Token (PAT): ')).trim();
      if (!token) throw new Error('Token cannot be empty.');

      repoName = (await askQuestion('\nEnter Repository Name [sign-language-analyzer]: ')).trim() || 'sign-language-analyzer';
      const desc = await askQuestion('Enter Repository Description (optional): ');
      const privAnswer = (await askQuestion('Make repository private? (y/n) [n]: ')).trim().toLowerCase();
      const isPrivate = privAnswer === 'y' || privAnswer === 'yes';

      console.log(`\nCreating GitHub repository "${repoName}"...`);
      const repoData = await createGitHubRepo(token, repoName, desc, isPrivate);
      repoUrl = repoData.clone_url;
      
      // Construct auth pushing URL: https://username:token@github.com/username/repo.git
      pushUrl = `https://${username}:${token}@github.com/${username}/${repoName}.git`;
      console.log(`Success! Repository created at: ${repoData.html_url}`);

    } else if (choice === '2') {
      console.log('\n--- Push to Existing Repository ---');
      repoUrl = (await askQuestion('Enter remote repository clone URL (HTTPS or SSH): ')).trim();
      if (!repoUrl) throw new Error('Repository URL cannot be empty.');
      pushUrl = repoUrl;
    } else {
      throw new Error('Invalid choice.');
    }

    console.log('\nInitializing git repository locally...');
    
    // Check if git is already initialized
    let isInitialized = false;
    try {
      runCommand('git status');
      isInitialized = true;
    } catch (e) {
      // not a git repo, proceed to init
    }

    if (!isInitialized) {
      runCommand('git init');
      console.log('- Local git repository initialized.');
    }

    // Set default branch name to main
    try {
      runCommand('git checkout -b main');
    } catch (e) {
      try {
        runCommand('git branch -m main');
      } catch (err) {
        // Fallback if branch exists/fails
      }
    }

    // Add and Commit
    runCommand('git add .');
    console.log('- Added files to index.');
    
    try {
      runCommand('git commit -m "Initial commit: AI Sign Language Analyzer"');
      console.log('- Committed code changes.');
    } catch (e) {
      console.log('- Working directory clean, nothing to commit.');
    }

    // Setup Remote Origin
    try {
      runCommand('git remote remove origin');
    } catch (e) {
      // ignored
    }
    
    runCommand(`git remote add origin ${pushUrl}`);
    console.log('- Linked remote origin.');

    // Push
    console.log('\nPushing source code to GitHub (main branch)...');
    runCommand('git push -u origin main');
    console.log('\n==================================================');
    console.log('🎉 SUCCESS: Project successfully pushed to GitHub!');
    console.log('==================================================');

    // Clean Credentials: remove PAT from remote origin url if option 1 was used
    if (choice === '1') {
      const cleanUrl = `https://github.com/${username}/${repoName}.git`;
      runCommand(`git remote set-url origin ${cleanUrl}`);
      console.log('\n[Security] Authentication token successfully removed from local git config.');
      console.log(`Clean repository link: ${cleanUrl}`);
    }

  } catch (error) {
    console.error(`\n❌ Deployment Failed: ${error.message}`);
  } finally {
    rl.close();
  }
}

main();
