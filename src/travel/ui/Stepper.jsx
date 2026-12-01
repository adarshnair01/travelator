// Where you are in the flow: done steps get a tick, the current one is filled.
import { Check } from 'lucide-react';

export default function Stepper({ steps, current, className = '' }) {
    return (
        <ol aria-label="Progress" className={`m-0 hidden list-none items-center gap-2 p-0 text-sm font-semibold md:flex ${className}`}>
            {steps.map((label, i) => (
                <li key={label} className="flex items-center gap-2" aria-current={i === current ? 'step' : undefined}>
                    {i > 0 && <span aria-hidden="true" className="mr-0 h-px w-7 bg-line-2" />}
                    <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${i < current ? 'bg-sea-soft text-sea' : i === current ? 'bg-sea text-white' : 'border-[1.5px] border-line-2 text-muted'}`}>
                        {i < current ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : i + 1}
                    </span>
                    <span className={i === current ? 'text-ink' : i < current ? 'text-ink-2' : 'text-muted'}>{label}</span>
                </li>
            ))}
        </ol>
    );
}
