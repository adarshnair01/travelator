// Place search with suggestions while typing (Photon), and the full search on Enter.
import { useEffect, useRef, useState } from 'react';
import { Landmark, Loader2, MapPin, Search } from 'lucide-react';
import { suggestPlaces } from '../geocode';

export default function PlaceSearch({ query, setQuery, near, onPick, onSubmit, searching, disabled, label, big, autoFocus }) {
    const [suggestions, setSuggestions] = useState([]);
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(-1);
    const submitted = useRef(''); // a query already sent to the full search shows no dropdown
    const nearKey = near ? `${near.lat},${near.lng}` : '';

    useEffect(() => {
        const q = query.trim();
        if (q.length < 2) {
            setSuggestions([]);
            setOpen(false);
            return undefined;
        }
        const controller = new AbortController();
        // Wait for a short pause in typing, and cancel the previous lookup
        const timer = setTimeout(() => {
            suggestPlaces(q, near, controller.signal)
                .then((found) => { setSuggestions(found); setActive(-1); setOpen(submitted.current !== q); })
                .catch(() => { /* typing on, or the service is down: Enter still searches */ });
        }, 250);
        return () => { clearTimeout(timer); controller.abort(); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [query, nearKey]);

    const pick = (place) => {
        setOpen(false);
        setSuggestions([]);
        onPick(place);
    };
    const showList = open && suggestions.length > 0;
    const onKeyDown = (e) => {
        if (e.key === 'ArrowDown' && suggestions.length) {
            e.preventDefault();
            setOpen(true);
            setActive((i) => (i + 1) % suggestions.length);
        } else if (e.key === 'ArrowUp' && suggestions.length) {
            e.preventDefault();
            setOpen(true);
            setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
        } else if (e.key === 'Enter' && showList && active >= 0) {
            e.preventDefault();
            pick(suggestions[active]);
        } else if (e.key === 'Escape') {
            setOpen(false);
        }
    };

    return (
        <form onSubmit={(e) => { e.preventDefault(); submitted.current = query.trim(); setOpen(false); onSubmit(); }} className="flex flex-col gap-1.5">
            {label && <label htmlFor="place-search" className={big ? 'sr-only' : 'text-[17px] font-extrabold'}>{label}</label>}
            <div className="relative">
                <div className={`flex items-center gap-2.5 rounded-xl border-2 border-sea bg-white px-3 shadow-[0_0_0_4px_#e6f4f8] ${big ? 'rounded-[14px] px-3.5' : ''}`}>
                    {searching ? <Loader2 size={18} className="shrink-0 animate-spin text-muted" aria-hidden="true" /> : <Search size={big ? 20 : 18} className="shrink-0 text-muted" aria-hidden="true" />}
                    <input
                        id="place-search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={onKeyDown}
                        onFocus={() => suggestions.length && setOpen(true)}
                        onBlur={() => setOpen(false)}
                        placeholder="Search a city, landmark or place"
                        autoComplete="off"
                        autoFocus={autoFocus}
                        role="combobox"
                        aria-expanded={showList}
                        aria-controls="place-suggestions"
                        aria-autocomplete="list"
                        aria-activedescendant={showList && active >= 0 ? `place-option-${active}` : undefined}
                        className={`min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted ${big ? 'py-3.5 text-base' : 'py-3 text-[15px]'}`}
                        disabled={disabled}
                    />
                </div>
                {showList && (
                    <ul
                        id="place-suggestions"
                        role="listbox"
                        aria-label="Suggested places"
                        className="absolute left-0 right-0 top-full z-[1000] mt-1.5 max-h-80 list-none overflow-y-auto rounded-xl border border-line bg-white p-1.5 shadow-[0_12px_24px_rgba(16,24,40,0.12)]"
                    >
                        {suggestions.map((r, i) => {
                            const Icon = r.landmark ? Landmark : MapPin;
                            return (
                                <li
                                    key={`${r.lat},${r.lng},${i}`}
                                    id={`place-option-${i}`}
                                    role="option"
                                    aria-selected={i === active}
                                    // mousedown, not click, so the input doesn't lose focus and close the list first
                                    onMouseDown={(e) => { e.preventDefault(); pick(r); }}
                                    onMouseEnter={() => setActive(i)}
                                    className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[10px] p-2 ${i === active ? 'bg-[#f6fafb]' : ''}`}
                                >
                                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] ${r.landmark ? 'bg-[#fff4e5] text-[#b54708]' : 'bg-sea-soft text-sea'}`}>
                                        <Icon size={18} aria-hidden="true" />
                                    </span>
                                    <span className="flex min-w-0 flex-1 flex-col">
                                        <span className="truncate text-[15px] font-bold">{r.name}</span>
                                        {r.detail && <span className="truncate text-xs text-muted">{r.detail}</span>}
                                    </span>
                                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold tracking-[0.04em] ${r.landmark ? 'bg-[#fff4e5] text-[#b54708]' : 'bg-sea-soft text-sea-deep'}`}>
                                        {r.landmark ? 'LANDMARK' : 'PLACE'}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </form>
    );
}
