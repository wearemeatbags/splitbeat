// Archive plumbing. Every push to main is snapshotted on GitHub Pages:
// site root = newest build, versions/<short-sha>/ = every historical build,
// versions/index.json = manifest (newest first).

export interface VersionEntry {
  id: string;
  date: string;
  message: string;
}

export interface VersionRow {
  entry: VersionEntry;
  /** Human version number counted from the oldest entry as v1. */
  versionNumber: number;
  href: string;
  isCurrent: boolean;
}

export interface VersionListing {
  rows: VersionRow[];
  /** True when the manifest could not be reached (local dev, 404, offline). */
  offline: boolean;
}

interface PathContext {
  nested: boolean;
  nestedId: string | null;
}

function pathContext(pathname: string): PathContext {
  const match = pathname.match(/\/versions\/([^/]+)\//);
  return { nested: match !== null, nestedId: match ? match[1] : null };
}

export function currentBuildId(pathname = window.location.pathname): string {
  const { nestedId } = pathContext(pathname);
  return nestedId ?? __BUILD_ID__;
}

function manifestUrl(context: PathContext): string {
  return context.nested ? '../../versions/index.json' : 'versions/index.json';
}

function hrefFor(context: PathContext, entryId: string, isNewest: boolean): string {
  if (context.nested) {
    return isNewest ? '../../' : `../${entryId}/`;
  }
  return isNewest ? './' : `versions/${entryId}/`;
}

export function formatVersionDate(raw: string): string {
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function isVersionEntry(value: unknown): value is VersionEntry {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === 'string' &&
    typeof entry.date === 'string' &&
    typeof entry.message === 'string'
  );
}

/**
 * Loads the manifest and maps it to display rows. Never throws: on any
 * failure it returns a single synthetic row for the running build so the
 * Archive screen always has something truthful to show.
 */
export async function loadVersionListing(): Promise<VersionListing> {
  const context = pathContext(window.location.pathname);
  const buildId = currentBuildId();

  try {
    const response = await fetch(manifestUrl(context), { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Manifest responded ${response.status}`);
    const payload: unknown = await response.json();
    if (!Array.isArray(payload)) throw new Error('Manifest is not an array.');
    const entries = payload.filter(isVersionEntry);
    if (entries.length === 0) throw new Error('Manifest is empty.');

    // Manifest is newest first; version numbers count from the oldest as v1.
    const total = entries.length;
    const rows = entries.map((entry, index): VersionRow => {
      return {
        entry,
        versionNumber: total - index,
        href: hrefFor(context, entry.id, index === 0),
        isCurrent: entry.id === buildId,
      };
    });
    return { rows, offline: false };
  } catch {
    return {
      rows: [
        {
          entry: {
            id: buildId,
            date: new Date().toISOString(),
            message: 'This running copy',
          },
          versionNumber: 1,
          href: './',
          isCurrent: true,
        },
      ],
      offline: true,
    };
  }
}
