import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { Router } from 'express';

const execFileAsync = promisify(execFile);
const router = Router();

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(currentDir, '../..');

const GITHUB_REPO = process.env.GITHUB_REPO || 'krishna30102009-byte/bhumi-mitra';
const GITHUB_BRANCH = process.env.GITHUB_BRANCH || 'main';

async function runGit(args) {
  const { stdout } = await execFileAsync('git', args, { cwd: repoRoot, timeout: 10000 });
  return stdout.trim();
}

async function getLocalInfo() {
  let currentVersion = '1.0.0';
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
    currentVersion = pkg.version || '1.0.0';
  } catch { /* ignore */ }
  let currentCommit = 'unknown';
  let currentMessage = '';
  try {
    currentCommit = await runGit(['rev-parse', '--short', 'HEAD']);
    currentMessage = await runGit(['log', '-1', '--pretty=%s']);
  } catch { /* non-git deploy */ }
  return {
    currentVersion,
    currentCommit,
    currentMessage,
  };
}

router.get('/check', async (_request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  const local = await getLocalInfo();
  let latestCommit = local.currentCommit;
  let latestMessage = local.currentMessage;
  let latestDate = '';
  let updateAvailable = false;
  let source = 'local';

  try {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/commits/${GITHUB_BRANCH}`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Bhumi-Mitra-App' },
      signal: AbortSignal.timeout(6000),
    });
    if (res.ok) {
      const data = await res.json();
      latestCommit = String(data.sha || '').slice(0, local.currentCommit !== 'unknown' ? local.currentCommit.length : 7) || local.currentCommit;
      latestMessage = String(data.commit?.message || '').split('\n')[0];
      latestDate = data.commit?.author?.date || '';
      source = 'github';
      if (local.currentCommit !== 'unknown' && latestCommit && latestCommit !== local.currentCommit) {
        updateAvailable = true;
      }
    }
  } catch { /* offline or rate-limited */ }

  return response.json({
    ...local,
    latestCommit,
    latestMessage,
    latestDate,
    updateAvailable,
    source,
  });
});

router.post('/apply', async (_request, response) => {
  try {
    const beforePkg = fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8');
    await runGit(['pull', '--ff-only', 'origin', GITHUB_BRANCH]);
    const afterPkg = fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8');
    if (beforePkg !== afterPkg) {
      await execFileAsync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['install', '--no-audit', '--no-fund'], {
        cwd: repoRoot,
        timeout: 60000,
      });
    }
    const local = await getLocalInfo();
    return response.json({
      ok: true,
      ...local,
      message: 'App updated to the latest version.',
    });
  } catch (err) {
    return response.status(409).json({
      ok: false,
      error: err.message || 'Could not auto-pull update. Please run git pull on the server.',
    });
  }
});

export default router;
