// Footer.jsx — Site footer. 4-col grid → 2-col → 1-col responsive.

import { Link } from 'react-router-dom';
import {
  FaFacebookF, FaTwitter, FaInstagram, FaLinkedinIn,
} from 'react-icons/fa';
import styles from './Footer.module.scss';

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className={styles.footer}>
      <div className={styles.container}>
        <div className={styles.grid}>

          {/* ── Brand col ───────────────────────────────── */}
          <div className={styles.col}>
            <Link to="/" className={styles.brand}>
              Pro <span>Riddler</span>
            </Link>
            <p className={styles.brandText}>
              Sharpen your programming skills with interactive quizzes
              across multiple languages. Free forever.
            </p>
            <div className={styles.socials}>
              <a href="#" aria-label="Facebook"  target="_blank" rel="noreferrer"><FaFacebookF  /></a>
              <a href="#" aria-label="Twitter"   target="_blank" rel="noreferrer"><FaTwitter    /></a>
              <a href="#" aria-label="Instagram" target="_blank" rel="noreferrer"><FaInstagram  /></a>
              <a href="#" aria-label="LinkedIn"  target="_blank" rel="noreferrer"><FaLinkedinIn /></a>
            </div>
          </div>

          {/* ── Quick Links ──────────────────────────────── */}
          <div className={styles.col}>
            <h4>Quick Links</h4>
            <ul>
              <li><Link to="/">Home</Link></li>
              <li><Link to="/about">About</Link></li>
              <li><Link to="/leaderboard">Leaderboard</Link></li>
              <li><Link to="/profile">My Profile</Link></li>
            </ul>
          </div>

          {/* ── Quizzes ──────────────────────────────────── */}
          <div className={styles.col}>
            <h4>Quizzes</h4>
            <ul>
              <li><Link to="/quiz/python">Python</Link></li>
              <li><Link to="/quiz/javascript">JavaScript</Link></li>
              <li><Link to="/quiz/html">HTML</Link></li>
              <li><Link to="/quiz/java">Java</Link></li>
              <li><Link to="/quiz/c">C</Link></li>
              <li><Link to="/quiz/cpp">C++</Link></li>
            </ul>
          </div>

          {/* ── Follow Us ────────────────────────────────── */}
          <div className={styles.col}>
            <h4>Follow Us</h4>
            <ul>
              <li><a href="#" target="_blank" rel="noreferrer">Facebook</a></li>
              <li><a href="#" target="_blank" rel="noreferrer">Twitter / X</a></li>
              <li><a href="#" target="_blank" rel="noreferrer">Instagram</a></li>
              <li>
                <a href="https://shajudeenkm.com" target="_blank" rel="noreferrer">
                  Portfolio
                </a>
              </li>
            </ul>
          </div>

        </div>

        {/* Gradient divider */}
        <div className={styles.divider} />

        {/* Bottom strip */}
        <div className={styles.bottom}>
          <span>© {year} Pro Riddler. All rights reserved.</span>
          <div className={styles.bottomRight}>
            <span>
              Built by{' '}
              <a href="https://shajudeenkm.com" target="_blank" rel="noreferrer">
                Shajudeen
              </a>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}