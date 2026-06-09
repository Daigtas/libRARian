import { ComponentInfo } from './scanner';

export interface Catalog {
  totalComponents: number;
  unusedCount: number;
  heavyUsedCount: number;
  categories: Record<string, ComponentInfo[]>;
  candidates?: Candidate[];
}

export interface Candidate {
  pattern: string;
  components: ComponentInfo[];
  rationale: string;
}

/**
 * Group components by category and compute summary statistics.
 */
export function generateCatalog(components: ComponentInfo[]): Catalog {
  const categories: Record<string, ComponentInfo[]> = {};

  for (const comp of components) {
    if (!categories[comp.category]) {
      categories[comp.category] = [];
    }
    categories[comp.category].push(comp);
  }

  // Sort components within each category by usage count (descending)
  for (const cat of Object.values(categories)) {
    cat.sort((a, b) => b.usageCount - a.usageCount);
  }

  const unusedCount = components.filter(c => c.usageCount === 0).length;
  const heavyUsedCount = components.filter(c => c.usageCount >= 10).length;

  return {
    totalComponents: components.length,
    unusedCount,
    heavyUsedCount,
    categories,
  };
}
