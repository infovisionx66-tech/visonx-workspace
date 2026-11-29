import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';

export interface ReportStudentDetails {
  name: string;
  universityId: string;
  collegeName: string;
  collegeSubject: string;
  internshipSubject: string;
  startingDate: string | Date;
  completionDate?: string | Date | null;
  durationType: 'HOURS' | 'DAYS';
  durationValue: number;
}

export interface AttendanceReportData {
  reportNumber: string;
  generatedAt: string | Date;
  student: ReportStudentDetails;
  totalRecords: number;
  presentCount: number; // Validated present days
  unvalidatedCount?: number;
  absentCount: number; // Absent / unvalidated days
  leaveCount: number;
  attendancePercentage: number;
  records: Array<{
    date: string | Date;
    status: string;
    isValidated?: boolean;
    hoursWorked?: number | null;
    remarks?: string | null;
  }>;
}

export interface EvaluationReportData {
  reportNumber: string;
  generatedAt: string | Date;
  student: ReportStudentDetails;
  teacherName: string;
  templateName: string;
  totalScore: number;
  maxPossibleScore: number;
  percentage: number;
  grade: string;
  teacherComments?: string | null;
  finalRemarks?: string | null;
  categories: Array<{
    categoryName: string;
    score: number;
    maxScore: number;
    comments?: string | null;
  }>;
}

export interface CompletionReportData {
  reportNumber: string;
  generatedAt: string | Date;
  student: ReportStudentDetails;
  attendancePercentage: number;
  assignmentCompletionPercentage: number;
  evaluationScorePercentage: number;
  overallProgress: number;
  completionStatus: string;
  finalRemarks: string;
}

// Brand Colors
const PRIMARY_COLOR: [number, number, number] = [74, 101, 242]; // Swatch Electric Blue #4a65f2
const TEXT_DARK: [number, number, number] = [30, 41, 59]; // Slate 800
const TEXT_MUTED: [number, number, number] = [100, 116, 139]; // Slate 500

function addHeader(doc: jsPDF, title: string, reportNumber: string) {
  // Brand banner
  doc.setFillColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 18, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('VISIONX WORKSPACE  |  FOR THE FUTURE', 14, 12);

  // Subtitle & Report ID
  doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(title, 14, 30);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
  doc.text(`Report ID: ${reportNumber}  |  Generated: ${format(new Date(), 'dd/MM/yyyy HH:mm')}`, 14, 36);

  doc.setDrawColor(226, 232, 240);
  doc.line(14, 39, doc.internal.pageSize.getWidth() - 14, 39);
}

function addFooter(doc: jsPDF) {
  const pageCount = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text(
      `VisionX Technologies Pvt Ltd • Official System Generated Document • Page ${i} of ${pageCount}`,
      14,
      doc.internal.pageSize.getHeight() - 10
    );
  }
}

export function generateAttendancePdf(data: AttendanceReportData): jsPDF {
  const doc = new jsPDF();
  addHeader(doc, 'OFFICIAL STUDENT ATTENDANCE REPORT', data.reportNumber);

  // Student Info Table
  autoTable(doc, {
    startY: 44,
    theme: 'plain',
    styles: { fontSize: 9, cellPadding: 2 },
    body: [
      [
        { content: 'Student Name:', styles: { fontStyle: 'bold' } },
        data.student.name,
        { content: 'University ID:', styles: { fontStyle: 'bold' } },
        data.student.universityId,
      ],
      [
        { content: 'College:', styles: { fontStyle: 'bold' } },
        data.student.collegeName,
        { content: 'College Subject:', styles: { fontStyle: 'bold' } },
        data.student.collegeSubject,
      ],
      [
        { content: 'Internship Subject:', styles: { fontStyle: 'bold' } },
        data.student.internshipSubject,
        { content: 'Duration:', styles: { fontStyle: 'bold' } },
        `${data.student.durationValue} ${data.student.durationType}`,
      ],
      [
        { content: 'Starting Date:', styles: { fontStyle: 'bold' } },
        format(new Date(data.student.startingDate), 'dd/MM/yyyy'),
        { content: 'Attendance Rate:', styles: { fontStyle: 'bold' } },
        `${data.attendancePercentage}%`,
      ],
    ],
  });

  // Summary Metrics Box
  const finalY = (doc as any).lastAutoTable.finalY + 4;
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, finalY, doc.internal.pageSize.getWidth() - 28, 18, 2, 2, 'F');
  doc.setFontSize(8.5);
  doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);
  doc.text(
    `Total Logs: ${data.totalRecords}   |   Present (Validated by Admin): ${data.presentCount}   |   Absent / Unvalidated: ${data.absentCount}   |   Leave: ${data.leaveCount}`,
    18,
    finalY + 7
  );
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(PRIMARY_COLOR[0], PRIMARY_COLOR[1], PRIMARY_COLOR[2]);
  doc.text(
    `Official Validated Compliance Rate: ${data.attendancePercentage}%`,
    18,
    finalY + 14
  );
  doc.setFont('helvetica', 'normal');

  // Records Table
  autoTable(doc, {
    startY: finalY + 24,
    head: [['#', 'Date (DD/MM/YYYY)', 'Logged Status', 'Admin Validation', 'Hours', 'Remarks']],
    body: data.records.map((r, idx) => {
      const isValidated = r.isValidated !== false && r.status !== 'ABSENT';
      const validationText = isValidated ? 'Validated by Admin' : 'Not Validated (Absent)';
      return [
        idx + 1,
        format(new Date(r.date), 'dd/MM/yyyy'),
        r.status,
        validationText,
        r.hoursWorked ? `${r.hoursWorked} hrs` : '-',
        r.remarks || '-',
      ];
    }),
    headStyles: {
      fillColor: PRIMARY_COLOR,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    styles: { fontSize: 8 },
    columnStyles: {
      3: { fontStyle: 'bold' },
    },
    didParseCell: (hookData) => {
      if (hookData.section === 'body' && hookData.column.index === 3) {
        if (hookData.cell.raw === 'Validated by Admin') {
          hookData.cell.styles.textColor = [22, 101, 52]; // Green
        } else {
          hookData.cell.styles.textColor = [190, 18, 60]; // Red
        }
      }
    },
  });

  addFooter(doc);
  return doc;
}

export function generateEvaluationPdf(data: EvaluationReportData): jsPDF {
  const doc = new jsPDF();
  addHeader(doc, 'INTERNSHIP EVALUATION PERFORMANCE REPORT', data.reportNumber);

  autoTable(doc, {
    startY: 44,
    theme: 'plain',
    styles: { fontSize: 9, cellPadding: 2 },
    body: [
      [
        { content: 'Student Name:', styles: { fontStyle: 'bold' } },
        data.student.name,
        { content: 'University ID:', styles: { fontStyle: 'bold' } },
        data.student.universityId,
      ],
      [
        { content: 'Internship Subject:', styles: { fontStyle: 'bold' } },
        data.student.internshipSubject,
        { content: 'College:', styles: { fontStyle: 'bold' } },
        data.student.collegeName,
      ],
      [
        { content: 'Evaluator / Mentor:', styles: { fontStyle: 'bold' } },
        data.teacherName,
        { content: 'Evaluation Date:', styles: { fontStyle: 'bold' } },
        format(new Date(data.generatedAt), 'dd/MM/yyyy'),
      ],
      [
        { content: 'Total Marks:', styles: { fontStyle: 'bold' } },
        `${data.totalScore} / ${data.maxPossibleScore} (${data.percentage}%)`,
        { content: 'Final Grade:', styles: { fontStyle: 'bold' } },
        data.grade,
      ],
    ],
  });

  const finalY = (doc as any).lastAutoTable.finalY + 6;

  autoTable(doc, {
    startY: finalY,
    head: [['#', 'Assessment Criteria', 'Marks Awarded', 'Max Marks', 'Mentor Comments']],
    body: data.categories.map((c, idx) => [
      idx + 1,
      c.categoryName,
      c.score,
      c.maxScore,
      c.comments || 'Satisfactory',
    ]),
    headStyles: {
      fillColor: PRIMARY_COLOR,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
    },
    styles: { fontSize: 8.5 },
  });

  const remarksY = (doc as any).lastAutoTable.finalY + 10;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Mentor Feedback & Final Remarks:', 14, remarksY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(data.teacherComments || 'Consistently fulfilled assigned expectations.', 14, remarksY + 6);
  if (data.finalRemarks) {
    doc.text(data.finalRemarks, 14, remarksY + 12);
  }

  addFooter(doc);
  return doc;
}

export function generateCompletionPdf(data: CompletionReportData): jsPDF {
  const doc = new jsPDF();
  addHeader(doc, 'INTERNSHIP COMPLETION CERTIFICATE REPORT', data.reportNumber);

  autoTable(doc, {
    startY: 44,
    theme: 'plain',
    styles: { fontSize: 9, cellPadding: 2.5 },
    body: [
      [
        { content: 'Candidate Name:', styles: { fontStyle: 'bold' } },
        data.student.name,
        { content: 'University Roll ID:', styles: { fontStyle: 'bold' } },
        data.student.universityId,
      ],
      [
        { content: 'College / University:', styles: { fontStyle: 'bold' } },
        data.student.collegeName,
        { content: 'Department / Branch:', styles: { fontStyle: 'bold' } },
        data.student.collegeSubject,
      ],
      [
        { content: 'Internship Domain:', styles: { fontStyle: 'bold' } },
        data.student.internshipSubject,
        { content: 'Program Duration:', styles: { fontStyle: 'bold' } },
        `${data.student.durationValue} ${data.student.durationType}`,
      ],
      [
        { content: 'Commencement Date:', styles: { fontStyle: 'bold' } },
        format(new Date(data.student.startingDate), 'dd/MM/yyyy'),
        { content: 'Status:', styles: { fontStyle: 'bold' } },
        data.completionStatus,
      ],
    ],
  });

  const finalY = (doc as any).lastAutoTable.finalY + 6;

  autoTable(doc, {
    startY: finalY,
    head: [['Performance Metric', 'Achieved Score / Rate', 'Requirement Status']],
    body: [
      ['Attendance Compliance', `${data.attendancePercentage}%`, data.attendancePercentage >= 80 ? 'MET (>= 80%)' : 'BELOW TARGET'],
      ['Assignment Completion', `${data.assignmentCompletionPercentage}%`, data.assignmentCompletionPercentage >= 80 ? 'MET (>= 80%)' : 'INCOMPLETE'],
      ['Evaluation Score', `${data.evaluationScorePercentage}%`, data.evaluationScorePercentage >= 50 ? 'PASSED (>= 50%)' : 'PENDING / RETAKE'],
      ['Cumulative Internship Progress', `${data.overallProgress}%`, data.overallProgress >= 75 ? 'DISTINCTION' : 'COMPLETED'],
    ],
    headStyles: {
      fillColor: PRIMARY_COLOR,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
    },
    styles: { fontSize: 9 },
  });

  const certY = (doc as any).lastAutoTable.finalY + 12;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Program Completion Assessment:', 14, certY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `This report verifies that ${data.student.name} has undergone structured practical training under VisionX's industry mentor-led education initiative in ${data.student.internshipSubject}. All required submissions, attendance logs, and mentor assessments have been validated by VisionX ERP.`,
    14,
    certY + 6,
    { maxWidth: doc.internal.pageSize.getWidth() - 28 }
  );

  addFooter(doc);
  return doc;
}
