import { buildNightScript } from '@avalon/engine';
import { useEffect, useState } from 'react';
import { playSound, setMasterVolume, SOUNDS, type SoundDef } from '../lib/medieval';
import { setMusic, setMusicVolume, type Mood } from '../lib/music';
import { announceAndWait, stopAnnouncer } from '../narrator/announcer';
import { lineOf, MOMENTS, prologueFor, SECTIONS, type MomentId, type SectionId } from '../narrator/lines';
import { playLine, useSpeech } from '../narrator/playback';
import { VesperBox } from '../narrator/VesperBox';
import { Button } from '../ui/Button';
import { Page } from '../ui/Chrome';
import { Panel, Title } from '../ui/Panel';

const GROUPS: SoundDef['group'][] = ['Moments', 'Magic', 'Castle', 'Battle', 'Darkness', 'Interface'];
const MOODS: { mood: Mood; label: string }[] = [
  { mood: 'lobby', label: '♜ Lobby' },
  { mood: 'day', label: '☀ Day' },
  { mood: 'sinister', label: '♟ Sinister' },
  { mood: 'night', label: '☾ Night' },
  { mood: 'prologue', label: '✦ Opening story' },
  { mood: 'victory', label: '♛ Good wins' },
  { mood: 'defeat', label: '☠ Evil wins' },
];

let preview: AbortController | null = null;
function stopVoices() {
  preview?.abort();
  stopAnnouncer();
}
function say(l: { id: string; text: string }) {
  stopVoices();
  preview = new AbortController();
  void playLine(l, preview.signal, () => undefined);
}

/** Preview the music, the narrator and every sound effect. */
export function SoundLab() {
  const [vol, setVol] = useState(0.8);
  const [mood, setMood] = useState<Mood>('off');
  const [level, setLevel] = useState(0);
  const speech = useSpeech((s) => s.speech);
  useEffect(
    () => () => {
      setMusic('off');
      stopVoices();
    },
    [],
  );
  const play = (m: Mood, x = level) => {
    setMood(m);
    setLevel(x);
    setMusic(m, x);
  };
  const night = buildNightScript({ roles: ['merlin', 'percival', 'morgana', 'mordred', 'oberon'] });

  return (
    <Page wide>
      <Title>Sound lab</Title>
      <label className="mx-auto flex w-full max-w-md items-center gap-3 text-xl">
        Volume
        <input
          id="volume"
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={vol}
          onChange={(e) => {
            setVol(Number(e.target.value));
            setMasterVolume(Number(e.target.value));
            setMusicVolume(Number(e.target.value));
          }}
          className="accent-gold flex-1"
        />
      </label>

      <Panel title="Music" tone="gold">
        <div className="mb-3 flex flex-wrap gap-2">
          {MOODS.map((m) => (
            <Button key={m.mood} size="sm" variant={mood === m.mood ? 'gold' : 'ghost'} sound={null} onClick={() => play(m.mood)}>
              {m.label}
            </Button>
          ))}
          <Button size="sm" variant="ghost" sound={null} onClick={() => play('off')}>
            ■ Stop
          </Button>
        </div>
        <label className="flex items-center gap-3 text-xl">
          Calm
          <input
            id="tension"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={level}
            onChange={(e) => play(mood === 'off' || mood === 'victory' || mood === 'defeat' ? 'day' : mood, Number(e.target.value))}
            className="accent-gold flex-1"
          />
          Doom
        </label>
        <p className="text-dim mt-1 text-lg">During a game the music darkens on its own as the end gets closer.</p>
      </Panel>

      <Panel title="Narrator">
        {speech && (
          <div className="fixed inset-x-0 bottom-6 z-40 mx-auto w-[min(92vw,960px)]">
            <VesperBox key={speech.startedAt} id={speech.id} text={speech.text} />
          </div>
        )}
        <div className="mb-3 flex flex-wrap gap-2">
          <Button
            size="sm"
            sound={null}
            onClick={() => {
              stopVoices();
              play('prologue', 0);
              void (async () => {
                for (const [i, m] of prologueFor(['merlin']).entries())
                  await announceAndWait(m, { replace: i === 0, delayMs: 700 });
              })();
            }}
          >
            ✦ Play the opening story
          </Button>
          <Button size="sm" variant="ghost" onClick={stopVoices}>
            ■ Stop
          </Button>
        </div>
        {(Object.keys(SECTIONS) as SectionId[]).map((sec) => (
          <LineGroup
            key={sec}
            title={SECTIONS[sec].title}
            lines={(Object.keys(MOMENTS) as MomentId[]).filter((m) => MOMENTS[m].section === sec).map(lineOf)}
          />
        ))}
        <LineGroup title="The night ritual" lines={night} />
        <p className="text-dim mt-2 text-lg break-words">Recorded lines go in apps/web/public/placeholder/audio/&lt;id&gt;.mp3</p>
      </Panel>

      <Panel title="Sound effects">
        <div className="flex flex-col gap-3">
          {GROUPS.map((g) => (
            <div key={g}>
              <p className="text-dim mb-1 text-lg">{g}</p>
              <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
                {SOUNDS.filter((s) => s.group === g).map((s) => (
                  <Button key={s.id} size="sm" variant="ghost" sound={null} onClick={() => playSound(s.id)}>
                    {s.name}
                  </Button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </Page>
  );
}

function LineGroup({ title, lines }: { title: string; lines: { id: string; text: string }[] }) {
  return (
    <details className="mb-1">
      <summary className="font-title text-gold cursor-pointer py-1 text-[0.75rem] uppercase">
        {title} ({lines.length})
      </summary>
      <div className="mt-1 flex flex-col gap-1">
        {lines.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => say(l)}
            className="border-line bg-ink-2 hover:border-gold border-2 p-2 text-left text-xl"
          >
            ▶ {l.text}
          </button>
        ))}
      </div>
    </details>
  );
}
