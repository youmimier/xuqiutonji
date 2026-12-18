import { Navigate, Route, Routes } from 'react-router-dom';
import { isSupabaseConfigured } from './lib/supabase';
import { DataProvider } from './lib/store';
import { V3Provider } from './lib/v3Store';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Records from './pages/Records';
import Categories from './pages/Categories';
import Sourcing from './pages/Sourcing';
import Vendors from './pages/Vendors';
import Benchmarks from './pages/Benchmarks';
import Submit from './pages/Submit';
import Wall from './pages/Wall';
import Radar from './pages/Radar';
import Discover from './pages/Discover';
import Roadmap from './pages/Roadmap';

function SetupScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="card max-w-lg p-8">
        <h1 className="text-lg font-semibold text-slate-900">尚未连接数据库</h1>
        <p className="mt-2 text-sm text-slate-600">
          请在项目根目录创建 <code className="rounded bg-slate-100 px-1">.env</code> 文件并填入 Supabase
          项目信息，然后重新构建：
        </p>
        <pre className="mt-4 overflow-x-auto rounded-lg bg-slate-900 p-4 text-xs text-slate-100">{`VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...`}</pre>
      </div>
    </div>
  );
}

export default function App() {
  if (!isSupabaseConfigured) return <SetupScreen />;

  return (
    <DataProvider>
      <V3Provider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="records" element={<Records />} />
            <Route path="categories" element={<Categories />} />
            <Route path="sourcing" element={<Sourcing />} />
            <Route path="vendors" element={<Vendors />} />
            <Route path="benchmarks" element={<Benchmarks />} />
            <Route path="submit" element={<Submit />} />
            <Route path="wall" element={<Wall />} />
            <Route path="radar" element={<Radar />} />
            <Route path="discover" element={<Discover />} />
            <Route path="roadmap" element={<Roadmap />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </V3Provider>
    </DataProvider>
  );
}
