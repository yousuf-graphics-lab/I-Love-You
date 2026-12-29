import { useEffect, useRef, useState } from 'react';
import Garden, { type GardenMessage } from './garden/Garden';
import { sendCam } from './garden/cameraBus';
import { AmbientAudio } from './audio/ambient';
import { Welcome } from './components/Welcome';
import { Loading } from './components/Loading';
import { Hud } from './components/Hud';
import { MessageCard } from './components/MessageCard';
import { Finale } from './components/Finale';

type Phase = 'welcome' | 'loading' | 'garden';

const LOADING_MS = 4200;

export default function App() {
  const [phase, setPhase] = useState<Phase>('welcome');
  const [started, setStarted] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [waited, setWaited] = useState(false);
  const [message, setMessage] = useState<GardenMessage | null>(null);
  const [finaleOpen, setFinaleOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const audioRef = useRef<AmbientAudio | null>(null);

  const audio = () => (audioRef.current ??= new AmbientAudio());

  // Move from loading into the garden once the scene is built and the loader has had its moment.
  useEffect(() => {
    if (phase === 'loading' && sceneReady && waited) setPhase('garden');
  }, [phase, sceneReady, waited]);

  // Hint fades in shortly after entering the garden.
  useEffect(() => {
    if (phase !== 'garden') return;
    const t = window.setTimeout(() => setShowHint(true), 1800);
    const t2 = window.setTimeout(() => setShowHint(false), 9000);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(t2);
    };
  }, [phase]);

  useEffect(() => () => audioRef.current?.dispose(), []);

  const enter = () => {
    // Audio must start from a user gesture, so it starts here.
    const a = audio();
    a.start();
    a.setOn(true);
    setSoundOn(true);
    if (!started) {
      setStarted(true);
      setSceneReady(false);
      setWaited(false);
      setPhase('loading');
      window.setTimeout(() => setWaited(true), LOADING_MS);
    } else {
      setPhase('garden');
      sendCam('walk');
    }
  };

  const toggleSound = () => {
    const a = audio();
    if (soundOn) {
      a.setOn(false);
      setSoundOn(false);
    } else {
      a.start();
      a.setOn(true);
      setSoundOn(true);
    }
  };

  const toEntrance = () => {
    setMessage(null);
    setFinaleOpen(false);
    setPhase('welcome');
    sendCam('entrance');
  };

  const openFinale = () => {
    setMessage(null);
    setFinaleOpen(true);
    sendCam('finale');
  };

  const closeFinale = () => {
    setFinaleOpen(false);
    sendCam('walk');
  };

  const inGarden = phase === 'garden';

  return (
    <div className={`app phase-${phase}`}>
      {started && (
        <Garden
          onMessage={(m) => {
            setFinaleOpen(false);
            setMessage(m);
          }}
          onReady={() => setSceneReady(true)}
        />
      )}

      {started && inGarden && (
        <Hud
          soundOn={soundOn}
          showHint={showHint}
          onAerial={() => sendCam('aerial')}
          onWalk={() => sendCam('walk')}
          onFinale={openFinale}
          onEntrance={toEntrance}
          onToggleSound={toggleSound}
        />
      )}

      <Welcome visible={phase === 'welcome'} revisit={started} onEnter={enter} />
      <Loading visible={phase === 'loading'} />
      <MessageCard message={message} onClose={() => setMessage(null)} />
      <Finale open={finaleOpen} onClose={closeFinale} />
    </div>
  );
}
