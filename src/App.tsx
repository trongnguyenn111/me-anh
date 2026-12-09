import { useEffect, useRef, useState } from 'react';
import { Aperture, Camera, Compass, House, Orbit, User } from 'lucide-react';
import { AppProvider, useApp } from './lib/store';
import { Renderer } from './lib/engine/render';
import { normalizeState, type EditState } from './lib/engine/types';
import { fileUrl, type EditRecord } from './lib/api';
import { loadImageFromUrl, loadImageOriented, shrinkImage } from './lib/image';
import type { ToolKey } from './components/tools/registry';
import Home from './screens/Home';
import AuthScreen from './screens/AuthScreen';
import Library from './screens/Library';
import Pricing from './screens/Pricing';
import Account from './screens/Account';
import Admin from './screens/Admin';
import Collage from './screens/Collage';
import Photobooth from './screens/Photobooth';
import Editor from './components/Editor';
import CameraCapture from './components/CameraCapture';

type View = 'home' | 'library' | 'pricing' | 'account' | 'admin' | 'auth' | 'collage' | 'photobooth';

interface Payload {
  renderer: Renderer;
  initial?: EditState;
  existing?: EditRecord | null;
  startTool?: ToolKey | null;
}

function Shell() {
  const { loading, user } = useApp();
  const [view, setView] = useState<View>('home');
  const [payload, setPayload] = useState<Payload | null>(null);
  const [opening, setOpening] = useState(false);
  /* VÒNG 15 — Camera: mở màn hình chụp, ảnh chụp đưa thẳng vào Editor qua openFile. */
  const [cameraOpen, setCameraOpen] = useState(false);
  const [navToast, setNavToast] = useState<string | null>(null);
  const navToastTimer = useRef<number | null>(null);
  const aiFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (navToastTimer.current) window.clearTimeout(navToastTimer.current);
    };
  }, []);

  const showNavToast = (msg: string) => {
    if (navToastTimer.current) window.clearTimeout(navToastTimer.current);
    setNavToast(msg);
    navToastTimer.current = window.setTimeout(() => setNavToast(null), 2200);
  };

  const openFile = async (file: File, startTool?: ToolKey | null) => {
    setOpening(true);
    try {
      const img = await loadImageOriented(file);
      setPayload({ renderer: new Renderer(shrinkImage(img, 3600)), startTool: startTool ?? null });
    } finally {
      setOpening(false);
    }
  };

  const openRecord = async (rec: EditRecord) => {
    setOpening(true);
    try {
      const url = rec.source ? fileUrl(rec, 'source') : fileUrl(rec, 'image');
      const img = await loadImageFromUrl(url);
      let initial: EditState | undefined;
      if (typeof rec.state === 'string') {
        try {
          // normalizeState: bản ghi cũ thiếu field mới vẫn mở được (deep-merge default).
          initial = normalizeState(JSON.parse(rec.state) as unknown);
        } catch {
          initial = undefined;
        }
      }
      setPayload({ renderer: new Renderer(img), initial, existing: rec });
    } catch {
      /* ảnh lỗi */
    } finally {
      setOpening(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black text-white">
        <div className="flex flex-col items-center gap-3">
          <span className="flex h-14 w-14 animate-pulse items-center justify-center rounded-3xl bg-[#CB6F84] text-white">
            <Camera size={26} />
          </span>
          <p className="text-xs font-medium text-white">Đang mở Mê Ảnh...</p>
        </div>
      </div>
    );
  }

  if (payload) {
    return (
      <Editor
        renderer={payload.renderer}
        initial={payload.initial}
        existing={payload.existing}
        startTool={payload.startTool}
        onClose={() => setPayload(null)}
        onSaved={() => undefined}
      />
    );
  }

  const showNav = ['home', 'library', 'pricing', 'account'].includes(view);
  const meActive = ['library', 'pricing', 'account', 'admin'].includes(view);

  return (
    <div className="min-h-screen w-full bg-black text-white">
      <div className="mx-auto min-h-screen w-full max-w-[560px] bg-black text-white">
        {view === 'home' && (
          <Home
            onPickFile={(f, startTool) => void openFile(f, startTool)}
            onOpenCamera={() => setCameraOpen(true)}
            onOpenCollage={() => setView('collage')}
            onOpenPricing={() => setView('pricing')}
            onOpenAccount={() => setView(user ? 'account' : 'auth')}
            onOpenLibrary={() => setView('library')}
          />
        )}
        {view !== 'home' && (
          <div className="meitu-panel">
            {view === 'auth' && <AuthScreen onBack={() => setView('home')} />}
            {view === 'library' && (
              <Library
                onOpenRecord={(r) => void openRecord(r)}
                onRequireLogin={() => setView('auth')}
                onUpgrade={() => setView('pricing')}
              />
            )}
            {view === 'pricing' && <Pricing onRequireLogin={() => setView('auth')} onBack={() => setView('home')} />}
            {view === 'account' && (
              <Account
                onOpenLibrary={() => setView('library')}
                onOpenPricing={() => setView('pricing')}
                onOpenAdmin={() => setView('admin')}
                onRequireLogin={() => setView('auth')}
              />
            )}
            {view === 'admin' && <Admin onBack={() => setView('account')} />}
            {view === 'collage' && (
              <Collage
                onBack={() => setView('home')}
                onDone={(canvas) => {
                  setPayload({ renderer: new Renderer(canvas) });
                  setView('home');
                }}
              />
            )}
            {view === 'photobooth' && <Photobooth onBack={() => setView('home')} />}
          </div>
        )}

        {showNav && (
          <nav className="fixed bottom-0 left-1/2 z-30 w-full max-w-[560px] -translate-x-1/2 border-t border-white/10 bg-[#1F1F1F] pb-[calc(0.35rem+env(safe-area-inset-bottom))] pt-1.5">
            <div className="flex items-center justify-around">
              {[
                {
                  key: 'home',
                  label: 'Trang chủ',
                  icon: House,
                  active: view === 'home',
                  onClick: () => setView('home'),
                },
                {
                  key: 'discover',
                  label: 'Khám phá',
                  icon: Compass,
                  active: false,
                  onClick: () => showNavToast('Khám phá sắp có'),
                },
                {
                  key: 'photobooth',
                  label: 'Photobooth',
                  icon: Aperture,
                  active: view === 'photobooth',
                  onClick: () => setView('photobooth'),
                },
                {
                  key: 'ai',
                  label: 'Chỉnh AI',
                  icon: Orbit,
                  active: false,
                  onClick: () => aiFileRef.current?.click(),
                },
                {
                  key: 'me',
                  label: 'Tôi',
                  icon: User,
                  active: meActive,
                  onClick: () => setView(user ? 'account' : 'auth'),
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={item.onClick}
                    className={`flex min-w-[68px] flex-col items-center gap-0.5 px-2 py-1 text-[12px] font-medium ${
                      item.active ? 'text-[#F7F6F6]' : 'text-[#737272]'
                    }`}
                  >
                    <Icon size={22} strokeWidth={item.active ? 2.2 : 1.8} />
                    <span>{item.label}</span>
                    <span
                      className={`mt-0.5 h-[3px] w-4 rounded-full ${
                        item.active ? 'bg-[#F01E47]' : 'bg-transparent'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </nav>
        )}

        <input
          ref={aiFileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void openFile(f, 'aiportrait');
            e.target.value = '';
          }}
        />

        {navToast && (
          <div className="meitu-toast pointer-events-none fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-2 text-xs font-medium shadow-lg">
            {navToast}
          </div>
        )}

        {opening && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 text-sm font-semibold text-white">
            Đang mở ảnh...
          </div>
        )}

        {cameraOpen && (
          <CameraCapture
            onCapture={(f) => {
              setCameraOpen(false);
              void openFile(f);
            }}
            onClose={() => setCameraOpen(false)}
          />
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
