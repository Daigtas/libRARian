import * as fs from 'fs';
import * as path from 'path';

export interface ComponentInfo {
  name: string;
  sourcePath: string;
  relativePath: string;
  category: string;
  props: string[];
  usageCount: number;
}

/**
 * Scan directories for React/TSX component files.
 * Extracts component names from filenames and default exports.
 */
export function scanComponents(baseDir: string, subdirs: string[]): ComponentInfo[] {
  const components: ComponentInfo[] = [];

  for (const subdir of subdirs) {
    const fullPath = path.join(baseDir, subdir);
    if (!fs.existsSync(fullPath)) {
      console.warn(`⚠️  Directory not found: ${fullPath}`);
      continue;
    }
    scanDir(fullPath, baseDir, subdir, components);
  }

  // Sort by name
  components.sort((a, b) => a.name.localeCompare(b.name));
  return components;
}

function scanDir(
  dir: string,
  baseDir: string,
  category: string,
  results: ComponentInfo[]
): void {
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      // Skip node_modules, .git, .next, dist
      if (!['node_modules', '.git', '.next', 'dist', '__tests__'].includes(entry.name)) {
        scanDir(fullPath, baseDir, category, results);
      }
      continue;
    }

    // Only process TSX/JSX component files
    if (!entry.name.match(/\.(tsx|jsx)$/)) continue;
    // Skip test files, stories, barrel index files
    if (entry.name.includes('.test.') || entry.name.includes('.stories.') || entry.name === 'index.tsx') continue;

    const relativePath = path.relative(baseDir, fullPath);
    const componentName = pascalCase(path.basename(entry.name, path.extname(entry.name)));
    const props = extractProps(fullPath);

    results.push({
      name: componentName,
      sourcePath: fullPath,
      relativePath,
      category: formatCategory(category, dir, fullPath),
      props,
      usageCount: 0,
    });
  }
}

function extractProps(filePath: string): string[] {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const props: string[] = [];

    // Match: interface XxxProps { ... } or type XxxProps = {
    const interfaceMatch = content.match(/(?:interface|type)\s+(\w*Props)\s*(?:extends\s+\w+\s*)?[={]/);
    if (interfaceMatch) {
      // Extract individual prop names from the interface body
      const interfaceBody = extractBraceContent(content, content.indexOf(interfaceMatch[0]) + interfaceMatch[0].length);
      if (interfaceBody) {
        const propMatches = interfaceBody.matchAll(/^\s*(\w+)\s*[?:]/gm);
        for (const match of propMatches) {
          if (!['className', 'children', 'style', 'id', 'key'].includes(match[1])) {
            props.push(match[1]);
          }
        }
      }
    }

    // Also check inline props: function Xxx({ prop1, prop2 }: Props) or (props: Props)
    const inlineMatch = content.match(/(?:function|const)\s+\w+\s*(?:=\s*(?:React\.)?\w+)?\s*\(\s*\{\s*([^}]*)\s*\}\s*(?::\s*\w+)?\s*\)/);
    if (inlineMatch) {
      const inlineProps = inlineMatch[1].split(',').map(p => p.trim().split(':')[0].trim()).filter(Boolean);
      for (const p of inlineProps) {
        if (!props.includes(p) && !['className', 'children', 'style', 'id', 'key'].includes(p)) {
          props.push(p);
        }
      }
    }

    return props;
  } catch {
    return [];
  }
}

function extractBraceContent(text: string, startIndex: number): string | null {
  let depth = 0;
  let i = startIndex;
  let started = false;

  for (; i < text.length; i++) {
    if (text[i] === '{') { depth++; started = true; }
    else if (text[i] === '}') { depth--; if (started && depth === 0) break; }
  }

  return started ? text.slice(startIndex, i + 1) : null;
}

function formatCategory(baseCategory: string, dir: string, filePath: string): string {
  const rel = path.relative(dir, filePath);
  const parts = rel.split(path.sep);

  // If file is in a subdirectory of the base category dir
  if (parts.length > 1) {
    // e.g., control/kubernetes/bulk-action-bar.tsx → "Control / Kubernetes"
    const subcategory = parts.slice(0, -1).map(pascalCase).join(' / ');
    return `${pascalCase(baseCategory)} / ${subcategory}`;
  }

  return pascalCase(baseCategory);
}

function pascalCase(str: string): string {
  return str
    .split(/[-_\s]+/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
}
