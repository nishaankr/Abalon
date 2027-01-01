import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { ONE_PHONE_ONLY } from './lib/build';
import { PassPlay } from './modes/passplay/PassPlay';
import { SecretPhone } from './modes/table/SecretPhone';
import { Table } from './modes/table/Table';
import { Cards } from './screens/Cards';
import { Guide } from './screens/Guide';
import { Home } from './screens/Home';
import { SoundLab } from './screens/SoundLab';
import { Toasts } from './ui/Toasts';

export function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <div className="min-h-full">
        <Routes>
          <Route path="/" element={<Home />} />
          {!ONE_PHONE_ONLY && <Route path="/table" element={<Table />} />}
          {!ONE_PHONE_ONLY && <Route path="/secret/:code" element={<SecretPhone />} />}
          <Route path="/sounds" element={<SoundLab />} />
          <Route path="/guide" element={<Guide />} />
          <Route path="/cards" element={<Cards />} />
          <Route path="/play" element={<PassPlay />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Toasts />
      </div>
    </BrowserRouter>
  );
}
