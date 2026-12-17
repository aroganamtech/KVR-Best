import { useEffect } from 'react';
import { Routes, Route, useLocation, Link, Navigate } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import ChatWidget from './components/ChatWidget';
import Seo from './components/Seo';
import Admin from './pages/Admin';
import Home from './pages/Home';
import About from './pages/About';
import Services from './pages/Services';
import ServiceDetail from './pages/ServiceDetail';
import Clients from './pages/Clients';
import Media from './pages/Media';
import Careers from './pages/Careers';
import Contact from './pages/Contact';
import Brochure from './pages/Brochure';
import { Privacy, Terms } from './pages/Legal';

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) return void el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

function NotFound() {
  return (
    <section className="notfound container">
      <Seo title="Page not found" description="The page you are looking for could not be found." noindex />
      <b>404</b>
      <h1 style={{ margin: '12px 0' }}>We couldn’t find that page</h1>
      <p className="lead" style={{ margin: '0 auto 28px' }}>It may have moved or no longer exists.</p>
      <Link to="/" className="btn btn--dark">Back to home</Link>
    </section>
  );
}

export default function App() {
  const { pathname } = useLocation();
  const isAdmin = pathname.startsWith('/admin');
  return (
    <>
      <a href="#main" className="sr-only">Skip to content</a>
      <ScrollToTop />
      <Header />
      <main id="main">
        <Routes>
          <Route path="/" element={<Home />} />
          {/* shortcuts + old kvrbest.com addresses keep working */}
          {['/home', '/index', '/index.html', '/home.html'].map((p) => <Route key={p} path={p} element={<Navigate to="/" replace />} />)}
          {[['about-us'], ['services'], ['clients'], ['media'], ['careers'], ['contact-us']].map(([n]) => (
            <Route key={n} path={`/${n}.html`} element={<Navigate to={`/${n}`} replace />} />
          ))}
          <Route path="/about" element={<Navigate to="/about-us" replace />} />
          <Route path="/contact" element={<Navigate to="/contact-us" replace />} />
          <Route path="/about-us" element={<About />} />
          <Route path="/services" element={<Services />} />
          <Route path="/services/:slug" element={<ServiceDetail />} />
          <Route path="/clients" element={<Clients />} />
          <Route path="/media" element={<Media />} />
          <Route path="/careers" element={<Careers />} />
          <Route path="/contact-us" element={<Contact />} />
          <Route path="/brochure" element={<Brochure />} />
          <Route path="/privacy-policy" element={<Privacy />} />
          <Route path="/terms-and-conditions" element={<Terms />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
      {!isAdmin && <ChatWidget />}
    </>
  );
}
