import { ComponentInfo } from './scanner';
import { Candidate } from './cataloger';

/**
 * Find extraction candidates — components that share patterns and should be unified.
 *
 * Heuristics:
 * 1. Similar names with different prefixes (StatusBadge, StageBadge, CountBadge → Badge family)
 * 2. Same category, similar props, different implementations
 * 3. Subdirectory variants (table, responsive-table → table family)
 */
export function findCandidates(components: ComponentInfo[], threshold: number): Candidate[] {
  const candidates: Candidate[] = [];

  // Strategy 1: Name suffix grouping (e.g., all *Badge components)
  const suffixGroups = groupBySuffix(components);
  for (const [suffix, comps] of Object.entries(suffixGroups)) {
    if (comps.length >= 3 && suffix.length > 3) {
      candidates.push({
        pattern: `${comps.length} ${suffix} variants`,
        components: comps,
        rationale: `All share "${suffix}" suffix — consolidate into a configurable base ${suffix} component.`,
      });
    }
  }

  // Strategy 2: Subdirectory variants (e.g., kubernetes/bulk-action-bar, control/bulk-action-bar)
  const nameGroups = groupByName(components);
  for (const [name, comps] of Object.entries(nameGroups)) {
    if (comps.length >= 2 && comps.length < 5) {
      const categories = [...new Set(comps.map(c => c.category))];
      if (categories.length > 1) {
        candidates.push({
          pattern: `"${name}" across ${categories.length} directories`,
          components: comps,
          rationale: `Same component name "${name}" lives in ${categories.join(', ')}. Extract to shared location.`,
        });
      }
    }
  }

  // Strategy 3: Similar props, different names
  const propGroups = groupByPropSimilarity(components, 0.5);
  for (const [key, comps] of Object.entries(propGroups)) {
    if (comps.length >= 3) {
      const names = comps.map(c => c.name).join(', ');
      candidates.push({
        pattern: `${comps.length} components with similar props`,
        components: comps,
        rationale: `${names} share similar prop interfaces — consider extracting a shared base.`,
      });
    }
  }

  // Deduplicate
  return candidates.filter((c, i, arr) =>
    arr.findIndex(x => x.pattern === c.pattern) === i
  );
}

function groupBySuffix(components: ComponentInfo[]): Record<string, ComponentInfo[]> {
  const groups: Record<string, ComponentInfo[]> = {};
  for (const comp of components) {
    // Find common suffixes: StatusBadge, StageBadge → suffix "Badge"
    for (const other of components) {
      if (other.name === comp.name) continue;
      const suffix = findCommonSuffix(comp.name, other.name);
      if (suffix && suffix.length > 3 && suffix.length < comp.name.length) {
        if (!groups[suffix]) groups[suffix] = [];
        if (!groups[suffix].find(c => c.name === comp.name)) groups[suffix].push(comp);
        if (!groups[suffix].find(c => c.name === other.name)) groups[suffix].push(other);
      }
    }
  }
  return groups;
}

function groupByName(components: ComponentInfo[]): Record<string, ComponentInfo[]> {
  const groups: Record<string, ComponentInfo[]> = {};
  for (const comp of components) {
    if (!groups[comp.name]) groups[comp.name] = [];
    groups[comp.name].push(comp);
  }
  // Only return groups with duplicates
  return Object.fromEntries(
    Object.entries(groups).filter(([_, comps]) => comps.length > 1)
  );
}

function groupByPropSimilarity(components: ComponentInfo[], minSimilarity: number): Record<string, ComponentInfo[]> {
  const groups: Record<string, ComponentInfo[]> = {};
  const withProps = components.filter(c => c.props.length >= 2);

  for (let i = 0; i < withProps.length; i++) {
    for (let j = i + 1; j < withProps.length; j++) {
      const a = withProps[i];
      const b = withProps[j];
      const overlap = a.props.filter(p => b.props.includes(p)).length;
      const maxLen = Math.max(a.props.length, b.props.length);
      if (maxLen > 0 && overlap / maxLen >= minSimilarity) {
        const key = [a.name, b.name].sort().join('|');
        if (!groups[key]) groups[key] = [];
        if (!groups[key].find(c => c.name === a.name)) groups[key].push(a);
        if (!groups[key].find(c => c.name === b.name)) groups[key].push(b);
      }
    }
  }

  return groups;
}

function findCommonSuffix(a: string, b: string): string {
  let i = a.length - 1;
  let j = b.length - 1;
  let suffix = '';

  while (i >= 0 && j >= 0 && a[i] === b[j]) {
    suffix = a[i] + suffix;
    i--;
    j--;
  }

  // Only return if the suffix is a word boundary (starts with uppercase)
  return suffix.match(/^[A-Z]/) ? suffix : '';
}
