// Travelator: start, read a dropped trip, plan or review the stops, then the reel.
// Each screen has its own address (#/, #/plan, #/reel) so the browser's back
// button moves between them.
import { useEffect, useState } from 'react';
import useTrip from './useTrip';
import StartPage from './StartPage';
import ReadingView from './ReadingView';
import Planner from './Planner';
import ReelView from './ReelView';
import { THEMES, DEFAULT_THEME } from './themes';

const THEME_KEY = 'travel-reel-theme';
const loadThemeKey = () => {
    try {
        const k = localStorage.getItem(THEME_KEY);
        return THEMES[k] ? k : DEFAULT_THEME;
    } catch {
        return DEFAULT_THEME;
    }
};

const VIEWS = ['start', 'reading', 'plan', 'reel'];
const viewFromHash = () => {
    const v = window.location.hash.replace(/^#\/?/, '');
    return VIEWS.includes(v) ? v : 'start';
};

export default function TravelEditorPage() {
    const trip = useTrip();
    const [view, setViewState] = useState(() => {
        const v = viewFromHash();
        // A reload mid-way: reading can't resume, and the reel needs at least two stops
        if (v === 'reading') return 'start';
        if (v === 'reel' && trip.stops.length < 2) return trip.stops.length ? 'plan' : 'start';
        return v;
    });
    const [theme, setTheme] = useState(loadThemeKey);
    useEffect(() => { try { localStorage.setItem(THEME_KEY, theme); } catch { /* storage blocked */ } }, [theme]);
    useEffect(() => { document.title = 'Travelator · Trip reel maker'; }, []);

    const go = (v, replace = false) => {
        setViewState(v);
        const url = v === 'start' ? window.location.pathname : `#/${v}`;
        if (replace) window.history.replaceState(null, '', url); else window.history.pushState(null, '', url);
        window.scrollTo(0, 0);
    };
    useEffect(() => {
        const onPop = () => {
            const v = viewFromHash();
            setViewState(v === 'reading' ? 'start' : v);
        };
        window.addEventListener('popstate', onPop);
        return () => window.removeEventListener('popstate', onPop);
    }, []);

    const buildFromFiles = async (files) => {
        go('reading');
        const ok = await trip.buildFromFiles(files);
        go(ok ? 'plan' : 'start', true);
    };

    if (view === 'reading' && trip.progress) {
        return <ReadingView progress={trip.progress} onCancel={() => { trip.cancelBuild(); go('start', true); }} onHome={() => { trip.cancelBuild(); go('start', true); }} />;
    }
    if (view === 'plan' || (view === 'reel' && trip.stops.length < 2)) {
        return <Planner trip={trip} onReel={() => go('reel')} onHome={() => go('start')} onPhotos={() => go('start')} />;
    }
    if (view === 'reel') {
        return (
            <ReelView
                title={trip.title}
                stops={trip.stops}
                routes={trip.routes}
                keys={trip.keys}
                fromPhotos={trip.fromPhotos}
                onBack={() => go('plan')}
                onHome={() => go('start')}
                theme={theme}
                onTheme={setTheme}
            />
        );
    }
    return (
        <StartPage
            onPhotos={buildFromFiles}
            onPlan={() => {
                if (trip.stops.length && !window.confirm(`Start a new trip? “${trip.title}” will be cleared.`)) return;
                trip.clearTrip();
                trip.startPlanning();
                go('plan');
            }}
            draft={trip.stops.length ? { title: trip.title, count: trip.stops.length } : null}
            onContinue={() => go('plan')}
            message={trip.message}
        />
    );
}
