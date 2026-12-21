import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { DataPage } from './pages/DataPage';
import { DilemmaPlay } from './pages/DilemmaPlay';
import { Dilemmas } from './pages/Dilemmas';
import { Exam } from './pages/Exam';
import { Feed } from './pages/Feed';
import { Library } from './pages/Library';
import { NotFound } from './pages/NotFound';
import { Quiz } from './pages/Quiz';
import { Story } from './pages/Story';
import { Study } from './pages/Study';
import { Timeline } from './pages/Timeline';
import { TopicPage } from './pages/TopicPage';
import { Tracker } from './pages/Tracker';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <Layout>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/daily" element={<Story />} />
        <Route path="/feed" element={<Feed />} />
        <Route path="/dilemmas" element={<Dilemmas />} />
        <Route path="/dilemmas/:dilemmaId" element={<DilemmaPlay />} />
        <Route path="/study" element={<Study />} />
        <Route path="/exam" element={<Exam />} />
        <Route path="/library" element={<Library />} />
        <Route path="/topic/:topicId" element={<TopicPage />} />
        <Route path="/timeline" element={<Timeline />} />
        <Route path="/quiz/:topicId" element={<Quiz />} />
        <Route path="/tracker" element={<Tracker />} />
        <Route path="/data" element={<DataPage />} />
        <Route path="/eras" element={<Navigate to="/library" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Layout>
  );
}
