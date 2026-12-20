import { useEffect } from 'react';
import ConfigPanel from './components/ConfigPanel';
import EditorOverlays from './components/EditorOverlays';
import LevelThreePanel from './components/LevelThreePanel';
import LevelFourPanel from './components/LevelFourPanel';
import PhonePreview from './components/PhonePreview';
import Sidebar from './components/Sidebar';
import SettingsModal from './components/SettingsModal';
import TopBar from './components/TopBar';
import './experiment/bridge.css';
import './experiment/journey.css';
import './experiment/parity.css';
import './experiment/floating-nav.js'; // Floating glass phone nav. Remove this line for the classic bar.

export default function App() {
  useEffect(() => {
    import('./prototype/index.js')
      .then(async ({ initPrototype }) => {
        const runtime = initPrototype({ bridgeExperiment: true, fullJourney: true });
        const { initFullJourney } = await import('./experiment/journey.js');
        const params = new URLSearchParams(location.search);
        const editing = params.get('flow') === 'edit' || (!params.has('flow') && params.get('existing') === '1');
        let launch;
        if (editing && window === window.top) {
          launch = await window.ComoLaunchStore.enterEditor(params.get('launch') === 'demo').catch(error => {
            runtime.showToast(`Couldn't load launch status: ${error.message}`, { variant: 'error' });
          });
        }
        initFullJourney(runtime, launch);
      })
      .catch((error) => {
        console.error('Could not initialize the App Builder prototype', error);
        document.getElementById('bridge-header').textContent =
          `The experiment could not initialize: ${error.message}. The original projects are unchanged.`;
      });
  }, []);

  return (
    <>
      <header id="bridge-header">Loading the existing Vision editor...</header>
      <div id="bridge-drawer" hidden />
      <TopBar />
      <div className="workspace" data-comment-anchor="app-builder-workspace">
        <section id="bridge-surface" />
        <Sidebar />
        <ConfigPanel />
        <LevelThreePanel />
        <LevelFourPanel />
        <PhonePreview />
      </div>
      <EditorOverlays />
      <SettingsModal />
      <footer id="bridge-footer">
        Isolated Vision copy · Illustrative merchant and Member data · Session only; reload resets · No publishing or comments
      </footer>
    </>
  );
}
