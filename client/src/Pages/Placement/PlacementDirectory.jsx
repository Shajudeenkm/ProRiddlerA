// client/src/Pages/Placement/PlacementDirectory.jsx
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { FiSearch, FiBriefcase, FiUser, FiMail, FiMapPin } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { placementService } from '@/services/placementService';
import styles from './PlacementDirectory.module.scss';

export default function PlacementDirectory() {
  const [students, setStudents]     = useState([]);
  const [loading, setLoading]       = useState(true);
  const [search, setSearch]         = useState('');
  const [targetField, setTargetField] = useState('');
  const [experience, setExperience] = useState('');
  const [page, setPage]             = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchStudents = async () => {
    setLoading(true);
    try {
      const data = await placementService.listStudents({
        search,
        targetField,
        minExperience: experience || undefined,
        page,
        limit: 12,
      });
      setStudents(data.students);
      setTotalPages(data.pagination.pages);
    } catch (err) {
      // Professional handling: don't alert for expected errors
      if (err.response?.status !== 403) {
        toast.error('Failed to load candidate profiles');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(fetchStudents, 300);
    return () => clearTimeout(timer);
  }, [search, targetField, experience, page]);

  return (
    <div className={styles.wrapper}>
      <div className={styles.container}>
        <div className={styles.header}>
          <h1>Placement Directory</h1>
          <p>Discover verified candidates actively seeking professional opportunities</p>
        </div>

        {/* Filters */}
        <div className={styles.filterBar}>
          <div className={styles.searchBox}>
            <FiSearch className={styles.icon} />
            <input
              type="text"
              placeholder="Search by name, email, or bio…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className={styles.filterBox}>
            <input
              type="text"
              placeholder="Target field (e.g. Full Stack)"
              value={targetField}
              onChange={(e) => setTargetField(e.target.value)}
            />
          </div>

          <div className={styles.filterBox}>
            <select
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
            >
              <option value="">Any Experience</option>
              <option value="0">Freshers / Entry Level</option>
              <option value="1">1+ Year</option>
              <option value="2">2+ Years</option>
              <option value="3">3+ Years</option>
            </select>
          </div>
        </div>

        {/* Directory Grid */}
        {loading ? (
          <div className={styles.emptyState}>
            <p>Loading candidates…</p>
          </div>
        ) : students.length === 0 ? (
          <div className={styles.emptyState}>
            <p>No candidates found matching the criteria.</p>
          </div>
        ) : (
          <div className={styles.grid}>
            {students.map((student) => (
              <motion.div
                key={student._id}
                className={styles.card}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div className={styles.cardHeader}>
                  <div className={styles.avatar}>
                    {student.avatarUrl ? (
                      <img src={student.avatarUrl} alt={student.name} />
                    ) : (
                      <span>{student.name.charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                  <div className={styles.nameBlock}>
                    <h3>{student.name}</h3>
                    <span className={styles.targetField}>
                      <FiBriefcase size={12} /> {student.targetField || 'General Applicant'}
                    </span>
                  </div>
                </div>

                <p className={styles.bio}>
                  {student.bio || 'No personal bio added.'}
                </p>

                <div className={styles.meta}>
                  <div className={styles.metaRow}>
                    <FiMapPin size={12} />
                    <span>{student.college?.name || 'Independent Candidate'}</span>
                  </div>
                  <div className={styles.metaRow}>
                    <FiUser size={12} />
                    <span>Experience: {student.experience ? `${student.experience} yrs` : 'Fresher'}</span>
                  </div>
                  <div className={styles.metaRow}>
                    <FiMail size={12} />
                    <span>{student.email}</span>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className={styles.pagination}>
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </button>
            <span>Page {page} of {totalPages}</span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
