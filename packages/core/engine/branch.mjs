// ── The git branch of the project, for the display's footer ──
import { execFile } from 'node:child_process'

/**
 * @typedef {object} Branch
 * @property {string} name the branch, or the short commit when HEAD is detached
 * @property {boolean} detached
 */

/** @param {string} dir @param {string[]} args @returns {Promise<string>} what git prints, or '' if it fails (not a repo, no git) */
const git = (dir, args) =>
  new Promise((resolve) => {
    execFile('git', ['-C', dir, ...args], { timeout: 2000 }, (err, stdout) => resolve(err ? '' : stdout.trim()))
  })

/**
 * The branch `dir` is on (it may be anywhere inside the repository), or null when it is not in one, or git is
 * not installed. A repository with no commits yet still has its branch's name.
 *
 * @param {string} dir
 * @returns {Promise<Branch | null>}
 */
export async function readBranch(dir) {
  const name = await git(dir, ['branch', '--show-current'])
  if (name) return { name, detached: false }
  // detached: `--show-current` prints nothing; say which commit
  const commit = await git(dir, ['rev-parse', '--short', 'HEAD'])
  return commit ? { name: commit, detached: true } : null
}

/**
 * @param {Branch | null} a @param {Branch | null} b
 * @returns {boolean}
 */
export const sameBranch = (a, b) => a?.name === b?.name && a?.detached === b?.detached
