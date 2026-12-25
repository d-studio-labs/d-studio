import { useStore } from '../../store'
import { BranchIcon } from '../pill/icons.js'
import styles from './footer.styles.js'

/**
 * The git branch of the project (the commit, when HEAD is detached), after the tabs. Nothing when the
 * project is not in a repository.
 *
 * @returns {import('react').ReactElement | null}
 */
export function Branch() {
  const { branch } = useStore()
  if (!branch) return null
  return (
    <span
      className={styles.branch}
      title={branch.detached ? `detached HEAD at ${branch.name}` : `git branch ${branch.name}`}
    >
      <BranchIcon />
      <span className={styles.branchName}>{branch.name}</span>
    </span>
  )
}
