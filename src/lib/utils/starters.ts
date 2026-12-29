import { SAMPLE_CONTENT } from "#lib/stores/editor.js";
import { isUntitled } from "#lib/utils/document-names.js";

/** Reports whether the open document is blank enough to take a starter in place. */
export function isBlankDraft(content: string): boolean {
    return content.trim() === "";
}

/** Keeps a custom name when filling a blank draft, otherwise uses the starter's free name. */
export function starterDraftName(currentName: string, suggestedName: string): string {
    return isUntitled(currentName) ? suggestedName : currentName;
}

/** A document to begin from instead of a blank page. */
export interface Starter {
    id: string;
    label: string;
    hint: string;
    fileName: string;
    build: (today: string) => string;
}

export const STARTERS: Starter[] = [
    {
        id: "readme",
        label: "README",
        hint: "Introduce a project",
        fileName: "README.md",
        build: () => `# Project name

One sentence on what it does and who it is for.

## Install

\`\`\`bash
command to install it
\`\`\`

## Use

Show the smallest example that does something useful.

## License

Name the license.
`,
    },
    {
        id: "meeting",
        label: "Meeting notes",
        hint: "Decisions and next steps",
        fileName: "meeting-notes.md",
        build: (today) => `---
title: Meeting notes
date: ${today}
attendees: []
---

# Meeting notes

## Agenda

1. First topic

## Decisions

- What was decided, and why

## Next steps

- [ ] Task, owner, due date
`,
    },
    {
        id: "post",
        label: "Blog post",
        hint: "Frontmatter included",
        fileName: "post.md",
        build: (today) => `---
title: Post title
date: ${today}
tags: []
draft: true
---

# Post title

Open with the point.

## First section

Support it.

## Wrap up

Say what the reader should do next.
`,
    },
    {
        id: "todo",
        label: "To-do list",
        hint: "Tick items in the preview",
        fileName: "to-do.md",
        build: () => `# To do

## Today

- [ ] First thing

## Later

- [ ] Something that can wait
`,
    },
    {
        id: "welcome",
        label: "Welcome tour",
        hint: "See everything MdLoom renders",
        fileName: "welcome.md",
        build: () => SAMPLE_CONTENT,
    },
];
