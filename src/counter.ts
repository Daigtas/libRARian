import { execSync } from 'child_process';
import { ComponentInfo } from './scanner';

/**
 * Count component usages across the codebase using grep.
 * Searches for import statements referencing each component.
 */
export function countUsages(components: ComponentInfo[], projectRoot: string): ComponentInfo[] {
  return components.map(comp => {
    try {
      // Search for import statements referencing this component
      // Match patterns like: from './path/to/ComponentName' or from '@/components/...'
      const basename = comp.name;
      const grepCmd = `grep -r --include='*.tsx' --include='*.ts' --include='*.jsx' --include='*.js' -l "${basename}" "${projectRoot}" 2>/dev/null | grep -v node_modules | grep -v '.next' | grep -v 'dist/' | wc -l`;
      const result = execSync(grepCmd, { encoding: 'utf-8', cwd: projectRoot }).trim();
      const count = parseInt(result, 10) || 0;

      // Subtract 1 for the file itself
      return { ...comp, usageCount: Math.max(0, count - 1) };
    } catch {
      return { ...comp, usageCount: 0 };
    }
  });
}
