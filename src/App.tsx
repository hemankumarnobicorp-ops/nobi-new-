import { useRef } from 'react';
import { ZoomStage } from './components/ZoomStage';
import type { SceneStates } from './scenes';

export function App() {
  // Phase 2: pass this ref to the 3D layer to follow each scene's progress.
  const statesRef = useRef<SceneStates>({});
  return <ZoomStage statesRef={statesRef} />;
}
