import { useCallback, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import Intro from './components/Intro';
import Stage from './components/Stage';
import CodePanel from './components/CodePanel';
import MusicToggle from './components/MusicToggle';

type Phase = 'intro' | 'stage';

export default function App() {
  const [phase, setPhase] = useState<Phase>('intro');
  const handleIntroDone = useCallback(() => setPhase('stage'), []);

  return (
    <main className="fixed inset-0 overflow-hidden bg-black text-[#f6e7c8]">
      {phase === 'stage' && <Stage />}
      <CodePanel active={phase === 'stage'} />
      <MusicToggle />
      <AnimatePresence>{phase === 'intro' && <Intro key="intro" onDone={handleIntroDone} />}</AnimatePresence>
    </main>
  );
}
