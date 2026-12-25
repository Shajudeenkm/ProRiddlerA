// \client\src\Pages\teacher\TeacherInvite.jsx

import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiArrowLeft, FiCopy, FiRefreshCw, FiShare2,
  FiCheck, FiUsers, FiLink, FiMail,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { teacherService } from '@/services/teacherService';
import { useAuth } from '@/store/AuthContext';
import styles from './TeacherInvite.module.scss';

const APP_URL = import.meta.env.VITE_APP_URL || 'http://localhost:5173';

export default function TeacherInvite() {
  const { user }               = useAuth();
  const [invite, setInvite]    = useState(null);
  const [loading, setLoading]  = useState(true);
  const [regen, setRegen]      = useState(false);
  const [copied, setCopied]    = useState(''); // 'code' | 'link' | ''

  const load = useCallback(async () => {
    try {
      const data = await teacherService.getInvite();
      setInvite(data);
    } catch {
      toast.error('Could not load invite code');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const copy = async (text, type) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(type);
      toast.success(type === 'code' ? 'Code copied!' : 'Link copied!');
      setTimeout(() => setCopied(''), 2500);
    } catch {
      toast.error('Copy failed');
    }
  };

  const handleRegenerate = async () => {
    if (!window.confirm('Generate a new code? Students with the old link will need the new one.')) return;
    setRegen(true);
    try {
      const data = await teacherService.regenerateInvite();
      setInvite((prev) => ({ ...prev, ...data }));
      toast.success('New invite code generated!');
    } catch {
      toast.error('Could not regenerate code');
    } finally {
      setRegen(false);
    }
  };

  const shareLink = invite ? `${APP_URL}/join/${invite.code}` : '';

  const shareWhatsApp = () => {
    const msg = encodeURIComponent(invite?.shareMessage || '');
    window.open(`https://wa.me/?text=${msg}`, '_blank');
  };

  const shareFacebook = () => {
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareLink)}`, '_blank');
  };

  const shareTwitter = () => {
    const text = encodeURIComponent(`Join my Pro Riddler class! Code: ${invite?.code}`);
    window.open(`https://twitter.com/intent/tweet?text=${text}&url=${encodeURIComponent(shareLink)}`, '_blank');
  };

  const shareEmail = () => {
    const subject = encodeURIComponent('Join my Pro Riddler class!');
    const body    = encodeURIComponent(invite?.shareMessage || '');
    window.open(`mailto:?subject=${subject}&body=${body}`);
  };

  if (loading) {
    return (
      <div className={styles.page}>
        <div className={styles.loader}>
          <div className={styles.spinner} />
          <span>Loading invite...</span>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.container}>

        {/* Back */}
        <Link to="/teacher" className={styles.back}>
          <FiArrowLeft /> Back to Dashboard
        </Link>

        {/* Header */}
        <div className={styles.header}>
          <h1 className={styles.title}>
            Invite <span>Students</span>
          </h1>
          <p className={styles.subtitle}>
            Share your code or link — students send a join request
            which you approve from your Students page.
          </p>
        </div>

        {/* Code card */}
        <motion.div
          className={styles.codeCard}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <div className={styles.codeLabel}>Your Invite Code</div>

          {/* Big digit boxes */}
          <div className={styles.codeBoxes}>
            {(invite?.code || '-----').split('').map((digit, i) => (
              <motion.div
                key={i}
                className={styles.digitBox}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1,   opacity: 1 }}
                transition={{ delay: i * 0.06 }}
              >
                {digit}
              </motion.div>
            ))}
          </div>

          {/* Copy code button */}
          <button
            className={styles.copyCodeBtn}
            onClick={() => copy(invite?.code, 'code')}
          >
            {copied === 'code' ? <FiCheck /> : <FiCopy />}
            {copied === 'code' ? 'Copied!' : 'Copy Code'}
          </button>

          {/* Usage */}
          <div className={styles.usageLine}>
            <FiUsers size={14} />
            <span>{invite?.usageCount || 0} student(s) used this code</span>
          </div>
        </motion.div>

        {/* Link card */}
        <motion.div
          className={styles.linkCard}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.4 }}
        >
          <div className={styles.linkLabel}>
            <FiLink size={14} /> Shareable Link
          </div>

          <div className={styles.linkRow}>
            <div className={styles.linkBox}>
              {shareLink}
            </div>
            <button
              className={styles.copyLinkBtn}
              onClick={() => copy(shareLink, 'link')}
            >
              {copied === 'link' ? <FiCheck /> : <FiCopy />}
            </button>
          </div>

          {/* Social share */}
          <div className={styles.shareLabel}>Share via</div>
          <div className={styles.shareRow}>
            <button className={`${styles.shareBtn} ${styles.whatsapp}`} onClick={shareWhatsApp}>
              💬 WhatsApp
            </button>
            <button className={`${styles.shareBtn} ${styles.facebook}`} onClick={shareFacebook}>
              📘 Facebook
            </button>
            <button className={`${styles.shareBtn} ${styles.twitter}`} onClick={shareTwitter}>
              🐦 Twitter
            </button>
            <button className={`${styles.shareBtn} ${styles.emailBtn}`} onClick={shareEmail}>
              <FiMail size={14} /> Email
            </button>
          </div>
        </motion.div>

        {/* Regenerate */}
        <motion.div
          className={styles.regenCard}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
        >
          <div className={styles.regenInfo}>
            <FiRefreshCw size={16} />
            <div>
              <strong>Need a new code?</strong>
              <p>Regenerating will invalidate the current code and link.</p>
            </div>
          </div>
          <button
            className={styles.regenBtn}
            onClick={handleRegenerate}
            disabled={regen}
          >
            {regen ? 'Generating...' : 'Regenerate Code'}
          </button>
        </motion.div>

        {/* How it works */}
        <div className={styles.howCard}>
          <h3 className={styles.howTitle}>How it works</h3>
          <div className={styles.steps}>
            {[
              { num: '1', text: 'Share your code or link with students' },
              { num: '2', text: 'Students open the link and send a join request' },
              { num: '3', text: 'You approve or reject from the Students page' },
              { num: '4', text: 'Approved students receive your assignments' },
            ].map((s) => (
              <div key={s.num} className={styles.step}>
                <div className={styles.stepNum}>{s.num}</div>
                <p className={styles.stepText}>{s.text}</p>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}