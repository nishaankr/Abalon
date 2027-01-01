Drop real assets here — no code changes needed. Missing files fall back automatically.

Role art (any size, square works best; shown with pixelated scaling):
  role-merlin.png role-percival.png role-loyal.png role-assassin.png
  role-morgana.png role-mordred.png role-oberon.png role-minion.png

>>> voice (generated from apps/web/src/narrator/lines.ts — run `pnpm voice-script`)
Voice lines: audio/<id>.mp3 — one file per exact wording. Missing files fall back to the
device's offline voice, then on-screen text. Full script with acting notes: docs/voice-script.md
  The prologue:
    prologue-1  prologue-2  prologue-3  prologue-merlin
    prologue-4  prologue-5
  Opening the hall:
    mc-welcome  mc-deal  mc-pass-phone
  Night falls:
    mc-night
  The night ritual:
    close-eyes  evil-open  evil-open-oberon  evil-close
    evil-thumbs  evil-thumbs-oberon  evil-thumbs-mordred  evil-thumbs-oberon-mordred
    merlin-open  merlin-close  percival-thumbs  percival-thumbs-morgana
    percival-open  percival-open-morgana  percival-close  percival-close-morgana
    all-open
  Dawn:
    mc-dawn
  The vote:
    mc-vote-call  mc-last-chance
  The quest:
    mc-quest-go  quest-success  quest-fail
  The Lady of the Lake:
    mc-lady
  The finale:
    assassin-choose  assassin-strike  good-wins  good-wins-quests
    evil-wins-merlin  evil-wins-quests  evil-wins-rejections  epilogue-good
    epilogue-evil
<<< voice

Background music: music/<name>.m4a (looped, crossfaded). See music/CREDITS.txt for the licences.
  lobby.m4a      home of the game: adding names, pairing the phone
  calm.m4a       first half of a game        tense.m4a     second half, close scores
  night.m4a      roles and the night ritual  sinister.m4a  failed quests, last chance, the Assassin
  Replace a file with the same name to change it; delete one and the game composes its own.
  The prologue, victory and defeat music are always composed live.
  Use music you have the rights to share if you send the app to others.
