# Package 8 — Asset credits

[Credits](../../CREDITS.md) records how the models were made, distinguishes the four CC0 sources from reference material, and lists the voices in both attractions. Claude Opus 5.6 reported using Kenney packs only for reference. The tools identify no Kenney asset. The claims about reference pictures and the absence of a model generator also come from Claude’s account.

## Dependency matrix

| Credit | Evidence to revisit when assets change |
| --- | --- |
| Shane and Natalie | [Base models](../../../tools/owners/base.py), [heads](../../../tools/owners/head.py), [hair](../../../tools/owners/hair.py), [movement clips](../../../tools/owners/clips.mjs) |
| Attraction characters | [Body data](../../../tools/hayride/human.py), [hands](../../../tools/hayride/hands.py), [figures](../../../tools/hayride/people.py) |
| Scenery | [Scans](../../../tools/hayride/scan.py), [surfaces](../../../tools/hayride/pack.py), [wallpaper and carpet](../../../tools/hayride/papers.py), [mountains](../../../tools/mountains/sculpt.py) |
| Voices and sound | [Audio preparation and role assignments](../../../tools/hayride/sounds.py) |

These Markdown files add no runtime dependencies, art or bundled bytes. No changes to saves, game code or build tools.

## Checks

Compared the credits against the tools above and Claude’s production notes. Checked the relative links. No assets were regenerated. Physical phones, controllers and hardware graphics were outside this documentation check.
