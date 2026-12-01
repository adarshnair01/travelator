// The Travelator mark and name. As a button when it should lead somewhere.
const Mark = ({ small }) => (
    <span className={`flex shrink-0 items-center justify-center rounded-[9px] bg-ink ${small ? 'h-8 w-8' : 'h-[34px] w-[34px]'}`}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="6" cy="18" r="2.5" /><circle cx="18" cy="6" r="2.5" /><path d="M8 16c3-1 2-6 5-7s3 0 3-1" />
        </svg>
    </span>
);

export default function Logo({ onClick, small, hideName }) {
    const inner = (
        <>
            <Mark small={small} />
            {!hideName && <span className="text-lg font-extrabold tracking-[-0.02em] sm:text-xl">Travelator</span>}
        </>
    );
    if (!onClick) return <span className="flex items-center gap-2.5">{inner}</span>;
    return (
        <button type="button" onClick={onClick} className="flex items-center gap-2.5" aria-label="Travelator home">
            {inner}
        </button>
    );
}
