// client/src/Pages/teacher/classes/ClassCreate.jsx

import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiArrowLeft, FiLayers, FiInfo, FiCheck, FiX,
  FiSearch, FiPlus, FiHome, FiAlertCircle,
  FiCheckCircle, FiSettings, FiZap,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { classGroupService } from '@/services/classGroupService';
import { collegeService }    from '@/services/collegeService';
import { useAuth }           from '@/store/AuthContext';
import styles from './ClassCreate.module.scss';

const COLLEGE_CATEGORIES = [
  { value: 'C', label: 'General' },
  { value: 'E', label: 'Engineering' },
  { value: 'P', label: 'Polytechnic' },
  { value: 'A', label: 'Arts & Science' },
  { value: 'G', label: 'Government' },
  { value: 'M', label: 'Medical' },
  { value: 'L', label: 'Law' },
  { value: 'B', label: 'Business' },
];

export default function ClassCreate() {
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();

  /* ── Class fields ───────────────────────────────────── */
  const [name,         setName]         = useState('');
  const [description,  setDescription]  = useState('');
  const [semester,     setSemester]     = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [saving,       setSaving]       = useState(false);

  /* ── College selection ──────────────────────────────── */
  // collegeMode: 'auto' | 'pick' | 'new' | 'none'
  //   auto → user already has a college, use it
  //   pick → search & select an existing college
  //   new  → inline create a new college
  //   none → independent class (no college)
  const userHasCollege = Boolean(user?.college);
  const [collegeMode, setCollegeMode] = useState(
    userHasCollege ? 'auto' : 'pick'
  );

  // pick mode state
  const [collegeSearch,   setCollegeSearch]   = useState('');
  const [searchResults,   setSearchResults]   = useState([]);
  const [searching,       setSearching]       = useState(false);
  const [pickedCollege,   setPickedCollege]   = useState(null);
  const searchTimerRef                        = useRef(null);

  // new mode state
  const [newCollegeName,     setNewCollegeName]     = useState('');
  const [newCollegeCategory, setNewCollegeCategory] = useState('C');
  const [newCollegeCity,     setNewCollegeCity]     = useState('');
  const [newCollegeState,    setNewCollegeState]    = useState('');
  const [newCollegeEmail,    setNewCollegeEmail]    = useState('');
  const [newCollegeWebsite,  setNewCollegeWebsite]  = useState('');

  // ── Debounced college search ──────────────────────────
  useEffect(() => {
    if (collegeMode !== 'pick' || collegeSearch.trim().length < 2) {
      setSearchResults([]);
      return;
    }

    clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const data = await collegeService.search(collegeSearch.trim());
        setSearchResults(data?.colleges || data || []);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 350);

    return () => clearTimeout(searchTimerRef.current);
  }, [collegeSearch, collegeMode]);

  // ── Mode validation ──────────────────────────────────
  const isFormValid = () => {
    if (name.trim().length < 2) return false;

    if (collegeMode === 'pick' && !pickedCollege) return false;
    if (collegeMode === 'new'  && newCollegeName.trim().length < 2) return false;

    if (collegeMode === 'none' && !user?.independentTeacher && user?.role !== 'admin') {
      return false;
    }

    return true;
  };

  // ── Build college payload based on mode ───────────────
  const buildCollegePayload = () => {
    if (collegeMode === 'auto') return undefined;   // server uses user.college
    if (collegeMode === 'pick') return pickedCollege._id;
    if (collegeMode === 'new')  return {
      _new:         true,
      name:         newCollegeName.trim(),
      category:     newCollegeCategory,
      city:         newCollegeCity.trim(),
      state:        newCollegeState.trim(),
      contactEmail: newCollegeEmail.trim(),
      websiteUrl:   newCollegeWebsite.trim(),
    };
    return null;   // 'none' mode → independent
  };

  // ── Submit ────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isFormValid()) {
      toast.error('Please complete all required fields');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name:         name.trim(),
        description:  description.trim(),
        semester:     semester.trim(),
        academicYear: academicYear.trim(),
      };

      const collegePayload = buildCollegePayload();
      if (collegePayload !== undefined) {
        payload.college = collegePayload;
      }

      const data = await classGroupService.create(payload);

      if (data.collegeCreated) {
        toast.success(`✅ Class + College "${data.collegeCreated.name}" created`);
        // Refresh user so new college is reflected (creator auto-linked)
        refreshUser?.();
      } else {
        toast.success(`✅ Class "${name.trim()}" created`);
      }

      const newClassId = data.classGroup?._id;
      navigate(newClassId ? `/teacher/classes/${newClassId}` : '/teacher/classes');
    } catch (err) {
      const msg = err.response?.data?.message
        || err.response?.data?.errors?.[0]?.message
        || 'Could not create class';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.container}>

        {/* ── Back ──────────────────────────────────── */}
        <Link to="/teacher/classes" className={styles.back}>
          <FiArrowLeft /> Back to Classes
        </Link>

        {/* ── Header ────────────────────────────────── */}
        <div className={styles.pageHeader}>
          <div className={styles.headerIcon}><FiLayers /></div>
          <div>
            <h1 className={styles.title}>
              Create <span>New Class</span>
            </h1>
            <p className={styles.subtitle}>
              Set up a class group to organize your students and assignments
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className={styles.formPanel}>

          {/* ════════════════════════════════════════════
              SECTION 1: BASIC INFO
          ════════════════════════════════════════════ */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              <FiInfo /> Class Information
            </h2>

            <div className={styles.field}>
              <label>
                Class Name <span className={styles.req}>*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. S1 Computer Science 2025-27"
                maxLength={100}
                disabled={saving}
                autoFocus
              />
              <span className={styles.hint}>
                {name.length}/100 characters · Pick a memorable, unique name
              </span>
            </div>

            <div className={styles.field}>
              <label>Description (optional)</label>
              <textarea
                rows={2}
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Brief description of the class or its goals…"
                maxLength={300}
                disabled={saving}
              />
              <span className={styles.hint}>{description.length}/300 characters</span>
            </div>

            <div className={styles.row}>
              <div className={styles.field}>
                <label>Semester</label>
                <input
                  type="text"
                  value={semester}
                  onChange={e => setSemester(e.target.value)}
                  placeholder="e.g. Semester 1"
                  maxLength={30}
                  disabled={saving}
                />
              </div>
              <div className={styles.field}>
                <label>Academic Year</label>
                <input
                  type="text"
                  value={academicYear}
                  onChange={e => setAcademicYear(e.target.value)}
                  placeholder="e.g. 2025-2026"
                  maxLength={20}
                  disabled={saving}
                />
              </div>
            </div>
          </section>

          {/* ════════════════════════════════════════════
              SECTION 2: COLLEGE
          ════════════════════════════════════════════ */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              <FiHome /> College
            </h2>

            {/* Mode selector tabs */}
            <div className={styles.modeTabs}>
              {userHasCollege && (
                <button
                  type="button"
                  className={`${styles.modeTab} ${collegeMode === 'auto' ? styles.modeTabActive : ''}`}
                  onClick={() => setCollegeMode('auto')}
                  disabled={saving}
                >
                  <FiCheckCircle size={14} /> My College
                </button>
              )}
              <button
                type="button"
                className={`${styles.modeTab} ${collegeMode === 'pick' ? styles.modeTabActive : ''}`}
                onClick={() => setCollegeMode('pick')}
                disabled={saving}
              >
                <FiSearch size={14} /> Find Existing
              </button>
              <button
                type="button"
                className={`${styles.modeTab} ${collegeMode === 'new' ? styles.modeTabActive : ''}`}
                onClick={() => setCollegeMode('new')}
                disabled={saving}
              >
                <FiPlus size={14} /> Create New
              </button>
              <button
                type="button"
                className={`${styles.modeTab} ${collegeMode === 'none' ? styles.modeTabActive : ''}`}
                onClick={() => setCollegeMode('none')}
                disabled={saving}
              >
                <FiZap size={14} /> Independent
              </button>
            </div>

            {/* ── Mode: AUTO (user's college) ── */}
            {collegeMode === 'auto' && (
              <div className={styles.modePanel}>
                {user?.college ? (
                  <div className={styles.collegeChip}>
                    <FiCheckCircle size={16} />
                    <div>
                      <strong>Using your linked college</strong>
                      <span>
                        This class will be part of your existing college.
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className={styles.warningBox}>
                    <FiAlertCircle size={16} />
                    <span>You don't have a college linked. Pick another option above.</span>
                  </div>
                )}
              </div>
            )}

            {/* ── Mode: PICK (search & select) ── */}
            {collegeMode === 'pick' && (
              <div className={styles.modePanel}>
                {pickedCollege ? (
                  <div className={styles.selectedCollege}>
                    <FiCheckCircle size={18} />
                    <div className={styles.selectedInfo}>
                      <strong>{pickedCollege.name}</strong>
                      <span>
                        Code: <code>{pickedCollege.code}</code>
                        {pickedCollege.address?.city && ` · ${pickedCollege.address.city}`}
                        {pickedCollege.isVerified && (
                          <em className={styles.verifiedChip}>
                            <FiCheck size={10} /> Verified
                          </em>
                        )}
                      </span>
                    </div>
                    <button
                      type="button"
                      className={styles.clearPickBtn}
                      onClick={() => {
                        setPickedCollege(null);
                        setCollegeSearch('');
                        setSearchResults([]);
                      }}
                      disabled={saving}
                    >
                      <FiX size={14} /> Clear
                    </button>
                  </div>
                ) : (
                  <>
                    <div className={styles.searchWrap}>
                      <FiSearch size={14} />
                      <input
                        type="text"
                        value={collegeSearch}
                        onChange={e => setCollegeSearch(e.target.value)}
                        placeholder="Search by college name (min 2 chars)…"
                        disabled={saving}
                      />
                      {searching && <span className={styles.searchSpinner} />}
                    </div>

                    {collegeSearch.trim().length < 2 ? (
                      <p className={styles.helperText}>
                        Type at least 2 characters to search for a college.
                      </p>
                    ) : searchResults.length === 0 && !searching ? (
                      <div className={styles.noResults}>
                        <FiAlertCircle size={16} />
                        <div>
                          <strong>No colleges found</strong>
                          <span>
                            Try a different search term, or{' '}
                            <button
                              type="button"
                              className={styles.linkBtn}
                              onClick={() => {
                                setCollegeMode('new');
                                setNewCollegeName(collegeSearch);
                              }}
                            >
                              create a new college
                            </button>{' '}
                            with this name.
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className={styles.resultsList}>
                        {searchResults.slice(0, 8).map(c => (
                          <button
                            key={c._id}
                            type="button"
                            className={styles.resultItem}
                            onClick={() => {
                              setPickedCollege(c);
                              setSearchResults([]);
                            }}
                            disabled={saving}
                          >
                            <div className={styles.resultIcon}>
                              {c.logoUrl
                                ? <img src={c.logoUrl} alt={c.name} />
                                : <FiHome size={16} />
                              }
                            </div>
                            <div className={styles.resultInfo}>
                              <strong>{c.name}</strong>
                              <span>
                                <code>{c.code}</code>
                                {c.address?.city && ` · ${c.address.city}`}
                                {c.address?.state && `, ${c.address.state}`}
                              </span>
                            </div>
                            {c.isVerified && (
                              <span className={styles.verifiedDot} title="Verified college">
                                <FiCheck size={11} />
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* ── Mode: NEW (inline create) ── */}
            {collegeMode === 'new' && (
              <div className={styles.modePanel}>
                <div className={styles.infoBox}>
                  <FiInfo size={14} />
                  <span>
                    Create a new college on the fly. You'll be auto-linked to it as the creator.
                    A unique college code will be auto-generated.
                  </span>
                </div>

                <div className={styles.field}>
                  <label>
                    College Name <span className={styles.req}>*</span>
                  </label>
                  <input
                    type="text"
                    value={newCollegeName}
                    onChange={e => setNewCollegeName(e.target.value)}
                    placeholder="e.g. ABC Engineering College"
                    maxLength={120}
                    disabled={saving}
                  />
                </div>

                <div className={styles.row}>
                  <div className={styles.field}>
                    <label>Category</label>
                    <select
                      value={newCollegeCategory}
                      onChange={e => setNewCollegeCategory(e.target.value)}
                      disabled={saving}
                    >
                      {COLLEGE_CATEGORIES.map(c => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className={styles.field}>
                    <label>City</label>
                    <input
                      type="text"
                      value={newCollegeCity}
                      onChange={e => setNewCollegeCity(e.target.value)}
                      placeholder="e.g. Kochi"
                      maxLength={60}
                      disabled={saving}
                    />
                  </div>
                </div>

                <div className={styles.row}>
                  <div className={styles.field}>
                    <label>State</label>
                    <input
                      type="text"
                      value={newCollegeState}
                      onChange={e => setNewCollegeState(e.target.value)}
                      placeholder="e.g. Kerala"
                      maxLength={60}
                      disabled={saving}
                    />
                  </div>
                  <div className={styles.field}>
                    <label>Contact Email</label>
                    <input
                      type="email"
                      value={newCollegeEmail}
                      onChange={e => setNewCollegeEmail(e.target.value)}
                      placeholder="info@college.edu"
                      disabled={saving}
                    />
                  </div>
                </div>

                <div className={styles.field}>
                  <label>Website (optional)</label>
                  <input
                    type="url"
                    value={newCollegeWebsite}
                    onChange={e => setNewCollegeWebsite(e.target.value)}
                    placeholder="https://college.edu"
                    disabled={saving}
                  />
                </div>
              </div>
            )}

            {/* ── Mode: NONE (independent) ── */}
            {collegeMode === 'none' && (
              <div className={styles.modePanel}>
                {user?.independentTeacher || user?.role === 'admin' ? (
                  <div className={styles.infoBox}>
                    <FiZap size={14} />
                    <span>
                      <strong>Independent class.</strong> This class won't be tied
                      to any college. Great for personal coaching or external tutoring.
                    </span>
                  </div>
                ) : (
                  <div className={styles.warningBox}>
                    <FiAlertCircle size={16} />
                    <div>
                      <strong>Independent Teacher mode required</strong>
                      <span>
                        To create classes without a college, enable
                        <strong> Independent Teacher</strong> mode in your{' '}
                        <Link to="/profile">profile</Link> first.
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* ════════════════════════════════════════════
              ACTIONS
          ════════════════════════════════════════════ */}
          <div className={styles.actions}>
            <Link to="/teacher/classes" className={styles.cancelBtn}>
              Cancel
            </Link>
            <button
              type="submit"
              className={styles.submitBtn}
              disabled={!isFormValid() || saving}
            >
              {saving ? (
                <><span className={styles.spinner} /> Creating…</>
              ) : (
                <><FiCheck size={14} /> Create Class</>
              )}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}