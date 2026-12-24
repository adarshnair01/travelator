// Small controls shared by the Design page's tabs.

export const H = ({ children, note }) => (
    <p className="m-0 flex items-baseline justify-between gap-2 text-xs font-bold tracking-[0.08em] text-muted">
        {children}{note && <span className="text-xs font-medium tracking-normal">{note}</span>}
    </p>
);

export const Toggle = ({ on, onClick, label, note }) => (
    <button type="button" role="switch" aria-checked={on} onClick={onClick} className="flex w-full items-center gap-3 rounded-xl border border-line bg-white px-3 py-2.5 text-left">
        <span className="flex flex-1 flex-col"><span className="text-sm font-bold">{label}</span>{note && <span className="text-xs text-muted">{note}</span>}</span>
        <span className={`relative h-[22px] w-10 shrink-0 rounded-full transition-colors ${on ? 'bg-sea' : 'bg-line-2'}`}>
            <span className={`absolute left-0.5 top-0.5 h-[18px] w-[18px] rounded-full bg-white shadow transition-transform ${on ? 'translate-x-[18px]' : ''}`} />
        </span>
    </button>
);
