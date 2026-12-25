// Layout.jsx — Shared shell: Header + Outlet + Footer.
// Lenis smooth scroll mounted here at app root.
// Used for pages that should show the global nav (not Login/Signup/Quiz).

import { Outlet } from 'react-router-dom';
import { useLenis } from '@/hooks/useLenis';
import Header from '@/Components/Header/Header';
import Footer from '@/Components/Footer/Footer';
import styles from './Layout.module.scss';

export default function Layout() {
  useLenis();

  return (
    <div className={styles.layout}>
      <Header />
      <main className={styles.main}>
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}