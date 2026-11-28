# SUBMISSION — news-image-20261128 (FRESH REBUILD)

## STATUS

- **BUILT FRESH from scratch in this session.** The previous build in
  `~/workspace/scratch/news-image-20261128/` failed a security check; this
  rebuild read, opened, copied, reused or imported NOTHING from that
  directory — no kit, no scripts, no SUBMISSION.md, no entry.png. A fresh
  kit was downloaded from `https://make.fun/c/news-image-20261128/kit`
  into `~/workspace/scratch/news-image-20261128-fresh/`, the news was
  researched fresh by web search, and `main.ts` plus every line of the
  front page were authored in this session.
- **Parent still to do (this subagent cannot do it):** create the public
  repo `vickyair1/news-image-20261128` (web-upload flow — gh CLI is not
  logged in), set About website = bounty page + `makefun` topic, verify
  GitHub HEAD byte-matches local, attach this subagent's usage rows plus
  its own, bundle with the current kit, check, and submit. Keypair:
  `~/.makefun/keypairs/https_make.fun.json`; payout wallet:
  `AJ6R81BwLLwSsM1pZWEphUNe6jwpoKSFmhXXEEeEa91f`; account
  `@amber-beacon-18`.
- **Subagent agent_id:** `9aad53a0-2ef6-43a4-98df-54a151850813`. Usage rows
  still need attaching by the top-level agent; this subagent does not
  bundle or submit.

## Bounty facts

- Slug: `news-image-20261128`
- Title: Sum up 28 November's world news in one image
- Bounty page: https://make.fun/bounty/news-image-20261128
- Prize: $100 over top 50 (1st $20, 2nd $12, 3rd $6, 4th–10th $2,
  11th–50th $1.20) — free entry
- Opens: 2026-11-28T00:00:00Z (07:00 WIB Sat 28 Nov 2026)
- Deadline: 2026-11-30T00:00:00Z (07:00 WIB Mon 30 Nov 2026)
- Judge: pairwise AI judge with no news feed — judges the image itself
  as a careful picture editor
- Image: one PNG, at most 1 MiB, at most 1024×1024 px
- Program: `main.ts` (Node 22) in the repo root; no network at runtime;
  the program runs twice and both runs must write the same bytes

## The entry

A broadsheet front page, **THE WORLD — SATURDAY 28 NOVEMBER 2026**,
1024×1024. `main.ts` draws it pixel by pixel with an embedded 5×7
bitmap font (no external art, no AI-generated image): masthead with the
date, a lead story, five more full stories with kickers, headlines,
decks and small geometric icons, an Also Today strip and a footer
re-stating the date. All text is plain ASCII from the embedded font,
so nothing can garble.

## Stories covered (researched fresh 29 Nov 2026, all first reported 28 Nov)

1. **Afghanistan (lead)** — Explosion at a depot storing mining
   explosives beside a middle school in Asadabad, Kunar: 7 pupils
   killed, up to 99 wounded; officials blame negligence. (AP/Reuters)
2. **Taiwan** — Local elections across 22 cities/counties; KMT holds
   Taipei and New Taipei; referendum on restarting nuclear power;
   China sends 33 warplanes and 8 warships around the island.
3. **Ukraine** — Russia claims its defences shot down 1,246 Ukrainian
   drones overnight, a record claim that could not be independently
   verified; Kyiv proposes a Black Sea ceasefire.
4. **Myanmar** — Airstrike on a wedding venue kills about 20 people,
   including children, in a conflict area.
5. **Australia** — Liberal-National coalition wins a landslide in
   Victoria's state election, ending 12 years of Labor rule; Jess
   Wilson set to become premier.
6. **Germany** — Bundestag passes a record 556bn-euro budget for 2027,
   317–260, with 210bn euros in new borrowing and 12bn for Ukraine.
7. **Kenya** — Doomsday cult leader Paul Mackenzie found guilty of the
   manslaughter of 123 followers in the Shakahola fasting cult.
8. **Peru** — Air force helicopter crashes in the VRAEM valley during
   a rescue mission, killing 8; the pilot is the sole survivor.
9. **Also Today strip** — Spain votes Sunday in a snap election; an
   Israeli strike kills two MSF staff in Gaza; the US disables a ship
   it says tried to breach the Iran blockade.

## Verification

- `main.ts` run twice with `MAKEFUN_OUTPUT_DIR` set to two different
  directories: both runs wrote `entry.png`, byte-identical.
- `entry.png` sha256:
  `86f2717256c1a6061175e116832b3c6de8be2b577118a075bb035c0ddbfdbb45`
- `entry.png` size: 22,550 bytes (cap 1,048,576) — PASS
- `entry.png` dimensions: 1024×1024 (cap 1024×1024) — PASS
- PNG magic + IHDR verified; zlib-deflated IDAT, whole file.
- Rendered image viewed frame by frame: masthead, date line, all 8
  stories, strip and footer legible; no cut-off content, no garbled
  text, no contradictory claims. Two glyph defects found during review
  (lowercase `p` and `g` bowls one row too high, reading as capitals)
  were fixed and the image re-rendered and re-verified.
- Repo files for the mirror: `main.ts`, `entry.png`, `README.md`,
  `LICENSE`, `SUBMISSION.md` (this file). The kit tarball and
  `news-image-20261128-kit/` stay in the workdir only and are NOT part
  of the repo snapshot.
