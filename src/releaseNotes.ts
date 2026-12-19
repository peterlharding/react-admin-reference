// The release notes in release_notes/, bundled at build time. bin/release writes each one as v<version>.md, under a
// "# <app> <version>" heading.

const files = import.meta.glob<string>('../release_notes/v*.md', {query: '?raw', import: 'default', eager: true});

export interface ReleaseNote {
    version: string;
    body: string;       // Markdown, without its heading
}

/** Every release's notes, newest first. */
export const releaseNotes: ReleaseNote[] = Object.entries(files)
    .map(([path, text]) => ({
        version: /v([\d.]+)\.md$/.exec(path)?.[1] ?? path,
        body: text.replace(/^# .*\n+/, '').trim(),
    }))
    .sort((a, b) => b.version.localeCompare(a.version, undefined, {numeric: true}));
