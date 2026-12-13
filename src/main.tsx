import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import './index.css';
import { Landing } from './pages/Landing';

const AppPage = lazy(() => import('./pages/AppPage'));
const Clear = lazy(() => import('./pages/Clear'));
const Portfolio = lazy(() => import('./pages/Portfolio'));
const Board = lazy(() => import('./pages/Board'));
const NotFound = lazy(() => import('./pages/NotFound'));
// Dev only previews of the story and the reading screen. import.meta.env.DEV is false in builds, so these drop out.
const DevStory = import.meta.env.DEV ? lazy(() => import('./dev/DevStory').then((m) => ({ default: m.DevStory }))) : null;
const DevReading = import.meta.env.DEV ? lazy(() => import('./dev/DevStory').then((m) => ({ default: m.DevReading }))) : null;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Suspense fallback={<div className="page-note" aria-busy="true" />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/app" element={<AppPage />} />
          <Route path="/clear" element={<Clear />} />
          <Route path="/u/:handle" element={<Portfolio />} />
          <Route path="/board" element={<Board />} />
          {DevStory && <Route path="/dev/story" element={<DevStory />} />}
          {DevReading && <Route path="/dev/reading" element={<DevReading />} />}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </StrictMode>,
);
