# Project change record

## Requirement checklist

- [x] Keep the project name and slide titles in English.
- [x] Keep explanatory body text in Vietnamese where appropriate.
- [x] Cover the BA requirements for problem, dataset, features, preprocessing, K-Means, evaluation and pipeline.
- [x] Add the missing application requirements for database, API, screens, project structure, libraries and testing.
- [x] Preserve a restorable copy of the original deck.
- [x] Validate the saved PPTX package and confirm slide and notes counts.

## Revision log

| Revision | File | Purpose | Verification |
| --- | --- | --- | --- |
| r1 | `Midterm-Submission/01-Presentation-Topic-7.pptx` | Updated all 12 slide titles to English and added the missing BA requirements to the existing layouts. | Extracted slide text, confirmed 12 slides, 12 notes, the UCI hyperlink and a readable ZIP package. |

## Main and backup

- Main deck: `Midterm-Submission/01-Presentation-Topic-7.pptx`
- Backup: `work/project-backup/01-Presentation-Topic-7-before-complete-edit.pptx`
- Backup verification: SHA-256 matched before editing.

## Verification limitation

The local PowerPoint renderer was unavailable in this environment. XML content, package structure and preserved notes were checked. A visual PowerPoint render still needs a final manual check for text wrapping and clipping.

## Revision r2

- File: `Midterm-Submission/01-Presentation-Topic-7.pptx`
- Purpose: Rewrote the speaker notes for all 12 slides into concise Vietnamese speaking scripts while preserving the presenter names and the existing slide design/content.
- Backup: `work/project-backup/01-Presentation-before-speaker-notes-edit.pptx`
- Verification: Reopened the saved PPTX package, confirmed 12 slides and 12 notes slides, and checked that every notes slide contains the intended presenter name and script.
- Limitation: PowerPoint rendering was unavailable locally, so visual wrapping was not manually checked in PowerPoint.

## Repair note

- The first repackaging omitted `[Content_Types].xml`, which caused the relationship parsing error.
- Repaired deck: `Midterm-Submission/01-Presentation-Topic-7-fixed.pptx`, containing `[Content_Types].xml`, 12 slides and 12 notes slides.
- The original target file is currently locked by another process, so it has not yet been replaced in place.
- After the file lock was released, the repaired deck was copied back to `Midterm-Submission/01-Presentation-Topic-7.pptx` and the temporary fixed copy was removed.
- Final package check: `[Content_Types].xml` present, 12 slide XML files, 12 notes slide XML files, and 12 slide relationship files.
- Repacked the repaired deck with .NET ZipArchive using root-relative entries. Final package check: `[Content_Types].xml` present at ZIP root, 12 slides and 12 notes slides.

## Revision r3

- File: `Midterm-Submission/01-Presentation-Topic-7.pptx`
- Purpose: Expanded all 12 speaker notes with explicit sections for the current presentation phase, work being performed and expected result, while preserving presenter names.
- Backup: `work/project-backup/01-Presentation-before-detailed-notes-edit.pptx`
- Verification: Standard ZIP package rebuilt with .NET ZipArchive. Confirmed `[Content_Types].xml`, 12 slides, 12 notes slides, and the new labels in the saved notes.

## Revision r4

- Intended file: `Midterm-Submission/01-Presentation-Topic-7.pptx`
- Prepared file: `Midterm-Submission/01-Presentation-Topic-7-investor.pptx`
- Purpose: Rewrote all 12 speaker notes in a persuasive investor-facing voice, emphasizing business pain, product value, technical reliability, scalability and expected outcomes while preserving presenter names.
- Backup: `work/project-backup/01-Presentation-before-investor-notes-edit.pptx`
- Verification: Prepared package contains `[Content_Types].xml`, 12 slides and 12 notes slides. The original target is currently locked by another process and still needs replacement in place.
- The investor-style notes were copied into the original target after the file lock was released. Temporary investor copy was removed.
