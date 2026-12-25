// \server\src\services\exportService.js

const PDFDocument = require('pdfkit');
const ExcelJS     = require('exceljs');

// ─── Brand colors ────────────────────────────────────
const BRAND = {
  primary:   '#E41A2B',
  secondary: '#08135C',
  accent:    '#F2B115',
  success:   '#28A745',
  error:     '#DC3545',
  light:     '#F4F6FB',
  white:     '#FFFFFF',
  dark:      '#0C0C0C',
  muted:     '#73879C',
};

// ─── Tier colors ─────────────────────────────────────
function tierColor(tier) {
  if (tier === 'perfect') return BRAND.success;
  if (tier === 'pass')    return BRAND.accent;
  return BRAND.error;
}

// ─── Format seconds → "1h 23m" / "45m 12s" / "45s" ──
function formatTime(sec) {
  if (!sec) return '—';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

// ─── Pad number ───────────────────────────────────────
function pad(n) { return String(n ?? '—'); }

// ════════════════════════════════════════════════════
//  GENERATE PDF
//  assignment: { title, status, totalPoints, passingScorePct,
//               allowReAttempt, closesAt, quiz, level }
//  results:    [{ student, bestPct, bestScore, bestMaxScore,
//                 correctCount, totalCount, tier, passed,
//                 hintsUsed, timeTakenSec, completedAt }]
//  summary:    { totalAssigned, totalCompleted, totalPassed, avgPct, passRate }
//  teacher:    { name }
// ════════════════════════════════════════════════════
function generatePDF({ assignment, results, summary, teacher }) {
  return new Promise((resolve, reject) => {
    try {
      const doc    = new PDFDocument({ margin: 40, size: 'A4' });
      const chunks = [];

      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end',  ()      => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const W = doc.page.width  - 80; // usable width
      const L = 40;                   // left margin

      // ─── Header bar ─────────────────────────────
      doc.rect(0, 0, doc.page.width, 70).fill(BRAND.secondary);

      doc
        .fillColor(BRAND.white)
        .fontSize(20)
        .font('Helvetica-Bold')
        .text('Pro Riddler', L, 18);

      doc
        .fillColor('rgba(255,255,255,0.7)')
        .fontSize(9)
        .font('Helvetica')
        .text('Assignment Results Export', L, 42);

      // Date top-right
      doc
        .fillColor(BRAND.white)
        .fontSize(8)
        .text(new Date().toLocaleDateString('en-IN', {
          day: '2-digit', month: 'short', year: 'numeric',
        }), L + W - 60, 28, { width: 60, align: 'right' });

      doc.moveDown(3.5);

      // ─── Assignment title ────────────────────────
      doc
        .fillColor(BRAND.secondary)
        .fontSize(15)
        .font('Helvetica-Bold')
        .text(assignment.title, L, doc.y);

      doc
        .fillColor(BRAND.muted)
        .fontSize(9)
        .font('Helvetica')
        .text(
          `Teacher: ${teacher.name}   |   Level ${assignment.level}   |   Passing: ${assignment.passingScorePct}%`,
          L, doc.y + 4
        );

      doc.moveDown(1.2);

      // ─── Stats strip ────────────────────────────
      const statsY  = doc.y;
      const boxW    = W / 4 - 6;
      const statsItems = [
        { label: 'Assigned',  value: pad(summary.totalAssigned)  },
        { label: 'Completed', value: pad(summary.totalCompleted) },
        { label: 'Passed',    value: pad(summary.totalPassed)    },
        { label: 'Avg Score', value: `${summary.avgPct ?? 0}%`   },
      ];

      statsItems.forEach((item, i) => {
        const x = L + i * (boxW + 8);
        doc.rect(x, statsY, boxW, 42).fill(BRAND.light);
        doc
          .fillColor(BRAND.secondary)
          .fontSize(16)
          .font('Helvetica-Bold')
          .text(item.value, x, statsY + 6, { width: boxW, align: 'center' });
        doc
          .fillColor(BRAND.muted)
          .fontSize(7.5)
          .font('Helvetica')
          .text(item.label, x, statsY + 26, { width: boxW, align: 'center' });
      });

      doc.moveDown(4);

      // ─── Table header ────────────────────────────
      const colWidths = [26, 120, 44, 50, 44, 38, 34, 44, 60];
      const colLabels = ['#', 'Student', 'Score', '%', 'Correct', 'Hints', 'Time', 'Tier', 'Date'];
      const colX      = [L];
      for (let i = 1; i < colWidths.length; i++) {
        colX.push(colX[i - 1] + colWidths[i - 1] + 4);
      }

      const headerY = doc.y;
      doc.rect(L, headerY, W, 18).fill(BRAND.secondary);

      colLabels.forEach((label, i) => {
        doc
          .fillColor(BRAND.white)
          .fontSize(7.5)
          .font('Helvetica-Bold')
          .text(label, colX[i], headerY + 5, { width: colWidths[i], align: 'left' });
      });

      doc.moveDown(0.1);

      // ─── Table rows ──────────────────────────────
      let rowNum = 0;
      for (const r of results) {
        rowNum++;
        const rowY  = doc.y + 2;
        const bgCol = rowNum % 2 === 0 ? BRAND.light : BRAND.white;

        // Page break check
        if (rowY > doc.page.height - 80) {
          doc.addPage();
          doc.y = 40;
        }

        doc.rect(L, doc.y, W, 16).fill(bgCol);

        const rowY2 = doc.y + 3;
        const cells = [
          pad(rowNum),
          r.student?.name || '—',
          r.bestScore != null ? `${r.bestScore}/${r.bestMaxScore}` : '—',
          r.bestPct   != null ? `${r.bestPct}%`                   : '—',
          r.correctCount != null ? `${r.correctCount}/${r.totalCount}` : '—',
          pad(r.hintsUsed),
          formatTime(r.timeTakenSec),
          (r.tier || '—').toUpperCase(),
          r.completedAt
            ? new Date(r.completedAt).toLocaleDateString('en-IN', {
                day: '2-digit', month: 'short',
              })
            : '—',
        ];

        cells.forEach((cell, i) => {
          // Tier gets color
          let color = BRAND.dark;
          if (i === 7 && r.tier) color = tierColor(r.tier);

          doc
            .fillColor(color)
            .fontSize(7.5)
            .font(i === 7 ? 'Helvetica-Bold' : 'Helvetica')
            .text(String(cell), colX[i], rowY2, { width: colWidths[i], align: 'left' });
        });

        doc.moveDown(0.15);
      }

      // ─── Footer ──────────────────────────────────
      doc.moveDown(1.5);
      doc
        .moveTo(L, doc.y)
        .lineTo(L + W, doc.y)
        .strokeColor(BRAND.light)
        .stroke();

      doc
        .fillColor(BRAND.muted)
        .fontSize(7.5)
        .font('Helvetica')
        .text(
          `Generated by Pro Riddler — ${new Date().toLocaleString('en-IN')}`,
          L, doc.y + 6, { align: 'center', width: W }
        );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

// ════════════════════════════════════════════════════
//  GENERATE EXCEL
// ════════════════════════════════════════════════════
async function generateExcel({ assignment, results, summary, teacher }) {
  const wb = new ExcelJS.Workbook();
  wb.creator  = 'Pro Riddler';
  wb.created  = new Date();

  // ─── Sheet 1: Summary ─────────────────────────────
  const s1 = wb.addWorksheet('Summary');
  s1.columns = [
    { key: 'label', width: 24 },
    { key: 'value', width: 30 },
  ];

  const headerStyle = {
    fill:   { type: 'pattern', pattern: 'solid', fgColor: { argb: '08135C' } },
    font:   { bold: true, color: { argb: 'FFFFFF' }, size: 12 },
    border: { bottom: { style: 'thin', color: { argb: 'DDDDDD' } } },
  };

  // Title row
  s1.mergeCells('A1:B1');
  const titleCell = s1.getCell('A1');
  titleCell.value = '📋 Assignment Results — Pro Riddler';
  Object.assign(titleCell, {
    font:      { bold: true, size: 14, color: { argb: '08135C' } },
    alignment: { horizontal: 'center' },
  });
  s1.getRow(1).height = 28;

  s1.addRow([]);

  const summaryRows = [
    ['Assignment',   assignment.title],
    ['Teacher',      teacher.name],
    ['Level',        assignment.level],
    ['Status',       assignment.status],
    ['Passing Score', `${assignment.passingScorePct}%`],
    ['Total Points', assignment.totalPoints],
    ['Closes At',    assignment.closesAt
      ? new Date(assignment.closesAt).toLocaleString('en-IN') : 'No deadline'],
    [''],
    ['Total Assigned',  summary.totalAssigned],
    ['Total Completed', summary.totalCompleted],
    ['Total Passed',    summary.totalPassed],
    ['Not Started',     summary.totalAssigned - summary.totalCompleted],
    ['Average Score',   `${summary.avgPct ?? 0}%`],
    ['Pass Rate',       `${summary.passRate ?? 0}%`],
    ['Export Date',     new Date().toLocaleString('en-IN')],
  ];

  for (const [label, value] of summaryRows) {
    const row = s1.addRow({ label, value });
    if (label) {
      row.getCell('label').font = { bold: true, color: { argb: '08135C' } };
    }
  }

  // ─── Sheet 2: Student Results ──────────────────────
  const s2 = wb.addWorksheet('Student Results');

  s2.columns = [
    { header: '#',          key: 'rank',         width: 6  },
    { header: 'Name',       key: 'name',         width: 22 },
    { header: 'Email',      key: 'email',        width: 28 },
    { header: 'Status',     key: 'status',       width: 14 },
    { header: 'Score',      key: 'score',        width: 12 },
    { header: '%',          key: 'pct',          width: 10 },
    { header: 'Correct',    key: 'correct',      width: 12 },
    { header: 'Hints Used', key: 'hints',        width: 12 },
    { header: 'Time',       key: 'time',         width: 12 },
    { header: 'Tier',       key: 'tier',         width: 10 },
    { header: 'Passed',     key: 'passed',       width: 10 },
    { header: 'Completed',  key: 'completedAt',  width: 20 },
  ];

  // Style header row
  const headerRow = s2.getRow(1);
  headerRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '08135C' } };
    cell.font = { bold: true, color: { argb: 'FFFFFF' }, size: 10 };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FFFFFF' } },
    };
  });
  headerRow.height = 22;
  s2.views = [{ state: 'frozen', ySplit: 1 }]; // freeze header

  // Data rows
  results.forEach((r, i) => {
    const row = s2.addRow({
      rank:        i + 1,
      name:        r.student?.name  || '—',
      email:       r.student?.email || '—',
      status:      r.status,
      score:       r.bestScore != null
        ? `${r.bestScore}/${r.bestMaxScore}` : '—',
      pct:         r.bestPct   != null ? `${r.bestPct}%`   : '—',
      correct:     r.correctCount != null
        ? `${r.correctCount}/${r.totalCount}` : '—',
      hints:       r.hintsUsed   ?? '—',
      time:        formatTime(r.timeTakenSec),
      tier:        (r.tier || '—').toUpperCase(),
      passed:      r.passed == null ? '—' : (r.passed ? 'Yes' : 'No'),
      completedAt: r.completedAt
        ? new Date(r.completedAt).toLocaleString('en-IN') : '—',
    });

    // Alternate row background
    const bg = i % 2 === 0 ? 'FFFFFF' : 'F4F6FB';
    row.eachCell((cell) => {
      cell.fill      = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.alignment = { vertical: 'middle' };
    });

    // Tier color
    const tierCell = row.getCell('tier');
    if (r.tier === 'perfect') tierCell.font = { bold: true, color: { argb: '28A745' } };
    else if (r.tier === 'pass') tierCell.font = { bold: true, color: { argb: 'F2B115' } };
    else if (r.tier === 'fail') tierCell.font = { bold: true, color: { argb: 'DC3545' } };

    // Passed color
    const passedCell = row.getCell('passed');
    if (r.passed === true)  passedCell.font = { color: { argb: '28A745' }, bold: true };
    if (r.passed === false) passedCell.font = { color: { argb: 'DC3545' }, bold: true };

    row.height = 18;
  });

  // ─── Sheet 3: Question Analysis ───────────────────
  // (which questions were answered most / least correctly)
  const s3 = wb.addWorksheet('Question Analysis');
  s3.columns = [
    { header: '#',            key: 'qnum',     width: 6  },
    { header: 'Question',     key: 'title',    width: 40 },
    { header: 'Difficulty',   key: 'diff',     width: 14 },
    { header: 'Points',       key: 'points',   width: 10 },
    { header: 'Times Right',  key: 'right',    width: 14 },
    { header: 'Times Wrong',  key: 'wrong',    width: 14 },
    { header: 'Accuracy %',   key: 'accuracy', width: 14 },
  ];

  const q3Header = s3.getRow(1);
  q3Header.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '08135C' } };
    cell.font = { bold: true, color: { argb: 'FFFFFF' }, size: 10 };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
  });
  q3Header.height = 22;
  s3.views = [{ state: 'frozen', ySplit: 1 }];

  // Build question stats from results
  // (each result has correctCount per attempt — we approximate per-Q analysis)
  const qMap = new Map();
  for (const r of results) {
    if (!r.questionBreakdown) continue; // future: per-Q breakdown
    for (const qb of r.questionBreakdown) {
      if (!qMap.has(qb.questionId)) {
        qMap.set(qb.questionId, { title: qb.title, diff: qb.difficulty,
          points: qb.points, right: 0, wrong: 0 });
      }
      const entry = qMap.get(qb.questionId);
      if (qb.isCorrect) entry.right++;
      else              entry.wrong++;
    }
  }

  if (qMap.size === 0) {
    // No per-question breakdown yet — show placeholder
    s3.addRow({
      qnum: '—', title: 'Per-question analytics available after attempt data collected',
      diff: '—', points: '—', right: '—', wrong: '—', accuracy: '—',
    });
  } else {
    let qNum = 0;
    for (const [, q] of qMap) {
      qNum++;
      const total    = q.right + q.wrong;
      const accuracy = total ? Math.round((q.right / total) * 100) : 0;
      const row = s3.addRow({
        qnum: qNum, title: q.title, diff: q.diff, points: q.points,
        right: q.right, wrong: q.wrong, accuracy: `${accuracy}%`,
      });

      const bg = qNum % 2 === 0 ? 'FFFFFF' : 'F4F6FB';
      row.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      });

      const accCell = row.getCell('accuracy');
      if (accuracy >= 75) accCell.font = { color: { argb: '28A745' }, bold: true };
      else if (accuracy >= 50) accCell.font = { color: { argb: 'F2B115' }, bold: true };
      else accCell.font = { color: { argb: 'DC3545' }, bold: true };

      row.height = 18;
    }
  }

  return wb;
}

module.exports = { generatePDF, generateExcel };