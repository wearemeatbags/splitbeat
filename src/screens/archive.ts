// Archive panel: every deployed build, newest first, each row a real link.

import type { Theme } from '../themes';
import { formatVersionDate, loadVersionListing, type VersionListing } from '../versions';

function mustGet(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`SplitBeat markup is missing #${id}`);
  return element;
}

export class ArchivePanel {
  private readonly heading = mustGet('archiveHeading');
  private readonly notice = mustGet('archiveNotice');
  private readonly list = mustGet('archiveList');
  private loading: Promise<VersionListing> | null = null;

  applyTheme(theme: Theme): void {
    this.heading.textContent = theme.strings.archiveHeading;
  }

  /** Fetch the manifest once, then render. Safe to call on every open. */
  ensureLoaded(): void {
    if (!this.loading) {
      this.loading = loadVersionListing();
      void this.loading.then((listing) => this.render(listing));
    }
  }

  private render(listing: VersionListing): void {
    this.notice.hidden = !listing.offline;
    if (listing.offline) {
      this.notice.textContent = 'No published builds reachable from this copy';
    }

    this.list.textContent = '';
    listing.rows.forEach((row) => {
      const item = document.createElement('li');
      item.className = 'archive-row';
      if (row.isCurrent) item.classList.add('is-current');

      const link = document.createElement('a');
      link.href = row.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';

      const version = document.createElement('span');
      version.className = 'archive-version numeral';
      version.textContent = `v${row.versionNumber}`;

      const id = document.createElement('span');
      id.className = 'archive-id numeral';
      id.textContent = row.entry.id;

      const date = document.createElement('span');
      date.className = 'archive-date';
      date.textContent = formatVersionDate(row.entry.date);

      const message = document.createElement('span');
      message.className = 'archive-message';
      message.textContent = row.entry.message;

      link.append(version, id, date, message);

      if (row.isCurrent) {
        const chip = document.createElement('span');
        chip.className = 'archive-chip caps';
        chip.textContent = 'PLAYING NOW';
        link.append(chip);
      }

      const arrow = document.createElement('span');
      arrow.className = 'archive-arrow';
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = '↗';
      link.append(arrow);

      item.append(link);
      this.list.append(item);
    });
  }
}
