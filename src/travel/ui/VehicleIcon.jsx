// Vehicles seen from above, softly shaded, tilted towards the upper right.
// Used on the travel-mode tiles and on the chip between two stops.
import { useId } from 'react';

const Shadow = ({ rx, ry }) => <ellipse cx="27" cy="27" rx={rx} ry={ry} fill="#101828" opacity="0.18" />;
const Grad = ({ id, a, b, vertical }) => (
    <linearGradient id={id} x1="0" y1="0" x2={vertical ? 0 : 1} y2={vertical ? 1 : 0}>
        <stop offset="0" stopColor={a} />
        <stop offset="1" stopColor={b} />
    </linearGradient>
);
const OUT = { stroke: '#101828', strokeWidth: 0.8 };

function Car({ u }) {
    return (
        <>
            <defs><Grad id={`${u}a`} a="#ff8b99" b="#d63a50" /><Grad id={`${u}g`} a="#3b4a63" b="#101828" vertical /></defs>
            <Shadow rx={9} ry={18} />
            <rect x="15" y="5" width="18" height="38" rx="8" fill={`url(#${u}a)`} {...OUT} />
            <path d="M17 15 Q24 11 31 15 L30 20 H18 Z" fill={`url(#${u}g)`} />
            <rect x="18" y="20" width="12" height="11" rx="2.5" fill="#ff9aa6" opacity="0.9" />
            <path d="M18 31 H30 L31 35 Q24 38 17 35 Z" fill={`url(#${u}g)`} />
            <rect x="12.5" y="16" width="3" height="2.4" rx="1" fill="#d63a50" />
            <rect x="32.5" y="16" width="3" height="2.4" rx="1" fill="#d63a50" />
            <rect x="17.5" y="5.6" width="4" height="2" rx="1" fill="#ffe08a" />
            <rect x="26.5" y="5.6" width="4" height="2" rx="1" fill="#ffe08a" />
            <path d="M19 9 Q24 7.5 29 9" stroke="#fff" strokeWidth="1" opacity="0.6" fill="none" />
        </>
    );
}

function Bus({ u }) {
    return (
        <>
            <defs><Grad id={`${u}a`} a="#b796ff" b="#7b4be0" /><Grad id={`${u}g`} a="#3b4a63" b="#101828" vertical /></defs>
            <Shadow rx={8} ry={21} />
            <rect x="16" y="2" width="16" height="44" rx="4" fill={`url(#${u}a)`} {...OUT} />
            <rect x="17.5" y="3.5" width="13" height="5" rx="2" fill={`url(#${u}g)`} />
            <rect x="19" y="12" width="10" height="7" rx="1.5" fill="#e9e0ff" />
            <rect x="19" y="23" width="10" height="7" rx="1.5" fill="#e9e0ff" />
            <rect x="20.5" y="13.5" width="7" height="4" rx="1" fill="#c9b5fa" />
            <rect x="20.5" y="24.5" width="7" height="4" rx="1" fill="#c9b5fa" />
            <rect x="19" y="34" width="10" height="9" rx="1.5" fill="#8f63ea" />
            <path d="M17 10 V42" stroke="#fff" strokeWidth="0.8" opacity="0.5" />
        </>
    );
}

function Train({ u }) {
    return (
        <>
            <defs><Grad id={`${u}a`} a="#a9dcff" b="#4f9fd8" /></defs>
            <path d="M18 0 V48 M30 0 V48" stroke="#98a2b3" strokeWidth="1" />
            <path d="M16 4 H32 M16 10 H32 M16 16 H32 M16 22 H32 M16 28 H32 M16 34 H32 M16 40 H32 M16 46 H32" stroke="#b9a58a" strokeWidth="2" />
            <Shadow rx={7} ry={21} />
            <path d="M17 10 Q17 2 24 2 Q31 2 31 10 V24 H17 Z" fill={`url(#${u}a)`} {...OUT} />
            <path d="M19.5 8 Q24 4.5 28.5 8 V10 H19.5 Z" fill="#1d2b44" />
            <rect x="21" y="13" width="6" height="8" rx="1.5" fill="#fff" opacity="0.7" />
            <rect x="17" y="26" width="14" height="20" rx="3" fill={`url(#${u}a)`} {...OUT} />
            <rect x="19" y="29" width="10" height="14" rx="2" fill="#f0c34e" />
            <circle cx="24" cy="3.5" r="1.2" fill="#ffe08a" />
        </>
    );
}

function Plane({ u }) {
    return (
        <>
            <defs><Grad id={`${u}f`} a="#ffffff" b="#cfd8e3" /><Grad id={`${u}w`} a="#ffd970" b="#e0a91d" /></defs>
            <Shadow rx={6} ry={20} />
            <path d="M24 22 L4 30 L4 34 L24 29 L44 34 L44 30 Z" fill={`url(#${u}w)`} {...OUT} strokeLinejoin="round" />
            <path d="M24 39 L16 44 L16 46 L24 44 L32 46 L32 44 Z" fill={`url(#${u}w)`} {...OUT} strokeLinejoin="round" />
            <rect x="10" y="27" width="4" height="6" rx="1.5" fill="#8a96a8" />
            <rect x="34" y="27" width="4" height="6" rx="1.5" fill="#8a96a8" />
            <path d="M24 2 Q28 4 28 12 V40 Q28 45 24 46 Q20 45 20 40 V12 Q20 4 24 2 Z" fill={`url(#${u}f)`} {...OUT} />
            <path d="M22 7 Q24 5 26 7 L25.5 9 H22.5 Z" fill="#1d2b44" />
            <path d="M24 12 V38" stroke="#5aa9e6" strokeWidth="1.2" strokeDasharray="1.5 2" />
        </>
    );
}

function Bike({ u }) {
    return (
        <>
            <defs>
                <Grad id={`${u}a`} a="#ffa25a" b="#e2600a" />
                <radialGradient id={`${u}h`} cx="0.35" cy="0.35" r="0.7"><stop offset="0" stopColor="#4b5a72" /><stop offset="1" stopColor="#101828" /></radialGradient>
            </defs>
            <Shadow rx={5} ry={19} />
            <rect x="22" y="3" width="4" height="11" rx="2" fill="#1d2433" />
            <rect x="22" y="35" width="4" height="11" rx="2" fill="#1d2433" />
            <path d="M15 13 H33" stroke="#1d2433" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M24 11 Q30 13 29.5 22 Q29 34 24 37 Q19 34 18.5 22 Q18 13 24 11 Z" fill={`url(#${u}a)`} {...OUT} />
            <path d="M21 15 Q24 13.5 27 15" stroke="#fff" strokeWidth="1" fill="none" opacity="0.7" />
            <rect x="21.5" y="26" width="5" height="8" rx="2" fill="#1d2433" />
            <circle cx="24" cy="23" r="5.5" fill={`url(#${u}h)`} stroke="#101828" strokeWidth="0.6" />
            <path d="M21 21 Q24 19.5 27 21" stroke="#ff7a1a" strokeWidth="1.4" fill="none" />
        </>
    );
}

function Ferry({ u }) {
    return (
        <>
            <defs><Grad id={`${u}h`} a="#3fd4c0" b="#0e9384" /><Grad id={`${u}d`} a="#ffffff" b="#e4e7ec" /></defs>
            <g stroke="#8fd0dc" strokeWidth="1.4" fill="none" strokeLinecap="round">
                <path d="M18 44 Q14 47 10 47" /><path d="M30 44 Q34 47 38 47" /><path d="M22 46 Q24 48 26 46" />
            </g>
            <Shadow rx={10} ry={20} />
            <path d="M24 1 Q34 10 34 22 V42 Q34 44 32 44 H16 Q14 44 14 42 V22 Q14 10 24 1 Z" fill={`url(#${u}h)`} {...OUT} />
            <path d="M24 6 Q31 13 31 22 V40 H17 V22 Q17 13 24 6 Z" fill={`url(#${u}d)`} />
            <rect x="19" y="18" width="10" height="16" rx="2" fill="#fff" stroke="#98a2b3" strokeWidth="0.6" />
            <rect x="20.5" y="19.5" width="7" height="3" rx="1" fill="#5aa9e6" />
            <circle cx="24" cy="29" r="3" fill="#ef5b6f" stroke="#101828" strokeWidth="0.6" />
            <circle cx="24" cy="29" r="1.2" fill="#101828" />
        </>
    );
}

const ART = { car: Car, bus: Bus, train: Train, flight: Plane, bike: Bike, ferry: Ferry };

export default function VehicleIcon({ mode, size = 40 }) {
    const u = useId().replace(/[^a-zA-Z0-9]/g, '');
    const Art = ART[mode] || Car;
    return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
            <g transform="rotate(45 24 24)"><Art u={u} /></g>
        </svg>
    );
}
