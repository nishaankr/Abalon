import { toggleRole, type NarrationMode, type NarrationPace, type SetupValidation, type SpecialRole } from '@avalon/engine';
import { Reorder, useDragControls } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ROLE_INFO, SPECIAL_ORDER } from '../lib/text';
import { sfx } from '../lib/sfx';
import { Avatar } from '../ui/Avatar';
import { Panel, Toggle } from '../ui/Panel';
import { Sprite } from '../ui/RoleArt';

export interface SetupOptions {
  roles: SpecialRole[];
  ladyOfTheLake: boolean;
  narrationMode: NarrationMode;
  narrationPace: NarrationPace;
}

/** Role toggles + options with live validation. Shared by Pass & Play setup and the host lobby. */
export function RoleSetup({
  value,
  validation,
  onChange,
  disabled,
  bare = false,
}: {
  value: SetupOptions;
  validation: SetupValidation;
  onChange(patch: Partial<SetupOptions>): void;
  disabled?: boolean;
  /** Table mode: no panel, no narration options (the night is always narrated), no issue list. */
  bare?: boolean;
}) {
  const Wrap = bare ? 'div' : Panel;
  return (
    <Wrap {...(bare ? {} : { title: 'Roles & rules' })}>
      <div className="grid grid-cols-2 gap-2">
        {SPECIAL_ORDER.map((r) => {
          const on = value.roles.includes(r);
          const evil = ROLE_INFO[r].side === 'evil';
          return (
            <button
              key={r}
              type="button"
              disabled={disabled}
              onClick={() => {
                if (on) sfx.back();
                else sfx.select();
                onChange({ roles: toggleRole(value.roles, r, !on) });
              }}
              className={`flex items-center gap-2 border-2 p-2 text-left disabled:opacity-50 ${on ? (evil ? 'border-evil bg-evil/15' : 'border-good bg-good/15') : 'border-line bg-night opacity-70'}`}
              aria-pressed={on}
            >
              <Sprite role={r} size={28} />
              <span className="text-xl leading-none">{ROLE_INFO[r].name}</span>
            </button>
          );
        })}
      </div>
      {validation.deck.length > 0 && (
        <p className="text-dim mt-2 text-lg">
          Deck: <span className="text-good">{validation.deck.filter((r) => ROLE_INFO[r].side === 'good').length} good</span> ·{' '}
          <span className="text-evil">{validation.deck.filter((r) => ROLE_INFO[r].side === 'evil').length} evil</span> (fillers: Loyal Servants / Minions)
        </p>
      )}
      <div className="mt-3 flex flex-col gap-1">
        <Toggle disabled={disabled} checked={value.ladyOfTheLake} onChange={(v) => onChange({ ladyOfTheLake: v })} label="Lady of the Lake" hint="Recommended for 7+ players" />
        {!bare && (
        <Toggle
          disabled={disabled}
          checked={value.narrationMode === 'classic'}
          onChange={(v) => onChange({ narrationMode: v ? 'classic' : 'app' })}
          label="Classic narrated night"
          hint="Eyes closed, thumbs up — the narrator speaks. Off: phones show what you know."
        />
        )}
        {!bare && value.narrationMode === 'classic' && (
          <div className="flex items-center gap-2 pl-15">
            <span className="text-dim text-lg">Pace</span>
            {(['slow', 'normal', 'fast'] as const).map((p) => (
              <button key={p} type="button" disabled={disabled} onClick={() => onChange({ narrationPace: p })} className={`font-title border-2 px-2 py-1 text-[0.7rem] uppercase ${value.narrationPace === p ? 'border-gold text-gold' : 'border-line text-dim'}`}>
                {p}
              </button>
            ))}
          </div>
        )}
      </div>
      {!bare && <Issues validation={validation} />}
    </Wrap>
  );
}

export function Issues({ validation }: { validation: SetupValidation }) {
  if (validation.errors.length + validation.warnings.length === 0) return null;
  return (
    <ul className="mt-3 flex flex-col gap-1 text-lg">
      {validation.errors.map((e, i) => (
        <li key={`e${i}`} className="text-evil">✗ {e.message}</li>
      ))}
      {validation.warnings.map((w, i) => (
        <li key={`w${i}`} className="text-warn">! {w.message}</li>
      ))}
    </ul>
  );
}

/**
 * Drag-to-reorder list of seats. Seat order = turn order around the table.
 * Reorders locally while dragging and calls `onReorder` once when the drag ends.
 */
export function SeatList<T extends { id: string; name: string }>({ items, onReorder, render, disabled }: { items: T[]; onReorder(ids: string[]): void; render(item: T, seat: number): ReactNode; disabled?: boolean }) {
  const ids = items.map((i) => i.id);
  const key = ids.join('|');
  const [order, setOrder] = useState(ids);
  const orderRef = useRef(order);
  orderRef.current = order;
  const dragging = useRef(false);
  useEffect(() => {
    if (!dragging.current) setOrder(key ? key.split('|') : []);
  }, [key]);
  const byId = new Map(items.map((i) => [i.id, i]));
  const commit = () => {
    dragging.current = false;
    if (orderRef.current.join('|') !== key) onReorder(orderRef.current);
  };
  return (
    <Reorder.Group axis="y" values={order} onReorder={setOrder} className="flex flex-col gap-2">
      {order.map((id, seat) => {
        const item = byId.get(id);
        if (!item) return null;
        return (
          <SeatRow key={id} id={id} disabled={disabled} onDragStart={() => (dragging.current = true)} onDragEnd={commit}>
            <span className="font-title text-dim w-6 text-[0.75rem]">{seat + 1}</span>
            <Avatar name={item.name || '?'} size={28} />
            {render(item, seat)}
          </SeatRow>
        );
      })}
    </Reorder.Group>
  );
}

function SeatRow({ id, children, disabled, onDragStart, onDragEnd }: { id: string; children: ReactNode; disabled?: boolean; onDragStart(): void; onDragEnd(): void }) {
  const controls = useDragControls();
  return (
    <Reorder.Item value={id} dragListener={false} dragControls={controls} onDragStart={onDragStart} onDragEnd={onDragEnd} className="bg-ink-2 border-line flex items-center gap-2 border-2 p-2">
      {!disabled && (
        <span
          onPointerDown={(e) => {
            sfx.click();
            controls.start(e);
          }}
          className="text-dim cursor-grab touch-none px-1 text-2xl active:cursor-grabbing"
          aria-label="Drag to reorder"
        >
          ⣿
        </span>
      )}
      {children}
    </Reorder.Item>
  );
}
