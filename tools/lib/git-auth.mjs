// tools/lib/git-auth.mjs — GIT SIGNS IN TO GITHUB ON A RUNNER (2026-12-25).
//
// Every checkout in .github/workflows is `persist-credentials: false`, so no key is left in .git/config for the packages a job installs.
// mutant-gate and release-proven then fetch history with git (the diff's base, main, the blobs `git show` asks for later). A public
// repository answers that without a sign-in; a private one refuses it, and every job of a release would be red or prove everything.
//
// signInGit hands git the job's own read-only token (HR_GATE_TOKEN, `contents: read`) through git's environment config: for github.com
// alone, for this process and what it starts, never on disk and never in an argument list. No token, or not a runner, and nothing changes:
// a PC keeps its own sign-in. A tool started by a signed-in tool is signed in already: a second header would be sent beside the first.
export function signInGit(env = process.env, host = 'https://github.com/') {
  if (env.GITHUB_ACTIONS !== 'true' || !env.HR_GATE_TOKEN) return false;
  const n = Number(env.GIT_CONFIG_COUNT || 0), key = `http.${host}.extraheader`;
  for (let i = 0; i < n; i++) if (env[`GIT_CONFIG_KEY_${i}`] === key) return true;
  env[`GIT_CONFIG_KEY_${n}`] = key;
  env[`GIT_CONFIG_VALUE_${n}`] = `AUTHORIZATION: basic ${Buffer.from(`x-access-token:${env.HR_GATE_TOKEN}`).toString('base64')}`;
  env.GIT_CONFIG_COUNT = String(n + 1);
  return true;
}
