import { PrismaClient, Role, UserStatus, GeneralStatus, DurationType, StudentStatus, AssignmentType, AssignmentStatus, StudentAssignmentStatus, SubmissionStatus, ReviewAction, AttendanceStatus, EvaluationStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding VisionX ERP Database...');

  // 1. Password hashing
  const defaultPasswordHash = await bcrypt.hash('Password@123', 10);

  // 2. System Settings
  const settings = [
    { key: 'ORG_NAME', value: 'VisionX Technologies Pvt Ltd', description: 'Organization Name' },
    { key: 'CONTACT_EMAIL', value: 'support@visionx.com', description: 'Official Support Email' },
    { key: 'MIN_ATTENDANCE_PERCENT', value: '80', description: 'Minimum Attendance Percentage for Completion' },
    { key: 'MIN_ASSIGNMENT_PERCENT', value: '80', description: 'Minimum Assignment Completion Percentage' },
    { key: 'MAX_PDF_SIZE_MB', value: '15', description: 'Maximum Allowed PDF Upload Size in MB' },
    { key: 'PASSING_EVAL_SCORE', value: '50', description: 'Minimum Passing Evaluation Score' },
  ];

  for (const s of settings) {
    await prisma.systemSetting.upsert({
      where: { key: s.key },
      update: { value: s.value, description: s.description },
      create: s,
    });
  }

  // 3. Duration Options
  const durationOptionsData = [
    { type: DurationType.HOURS, value: 24, label: '24 Hours' },
    { type: DurationType.HOURS, value: 36, label: '36 Hours' },
    { type: DurationType.HOURS, value: 48, label: '48 Hours' },
    { type: DurationType.HOURS, value: 72, label: '72 Hours' },
    { type: DurationType.HOURS, value: 120, label: '120 Hours' },
    { type: DurationType.DAYS, value: 5, label: '5 Days' },
    { type: DurationType.DAYS, value: 10, label: '10 Days' },
    { type: DurationType.DAYS, value: 15, label: '15 Days' },
    { type: DurationType.DAYS, value: 20, label: '20 Days' },
    { type: DurationType.DAYS, value: 30, label: '30 Days' },
  ];

  const durationOptions = [];
  for (const opt of durationOptionsData) {
    const existing = await prisma.durationOption.findFirst({
      where: { type: opt.type, value: opt.value },
    });
    if (existing) {
      durationOptions.push(existing);
    } else {
      const created = await prisma.durationOption.create({ data: opt });
      durationOptions.push(created);
    }
  }

  // 4. Colleges
  const collegesData = [
    { name: 'College of Engineering Trivandrum', code: 'CET', location: 'Trivandrum, Kerala' },
    { name: 'Government Engineering College Barton Hill', code: 'GECB', location: 'Trivandrum, Kerala' },
    { name: 'Nirmala College of Engineering', code: 'NCE', location: 'Thrissur, Kerala' },
    { name: 'St. Thomas College of Engineering', code: 'STCE', location: 'Chengannur, Kerala' },
    { name: 'Model Engineering College', code: 'MEC', location: 'Ernakulam, Kerala' },
  ];

  const colleges: Record<string, string> = {};
  for (const c of collegesData) {
    const college = await prisma.college.upsert({
      where: { name: c.name },
      update: { code: c.code, location: c.location },
      create: c,
    });
    colleges[c.code] = college.id;
  }

  // 5. College Subjects
  const collegeSubjectsData = [
    { name: 'Computer Science & Engineering', code: 'CSE', collegeId: colleges['CET'] },
    { name: 'Artificial Intelligence & Machine Learning', code: 'AIML', collegeId: colleges['CET'] },
    { name: 'Data Science', code: 'DS', collegeId: colleges['GECB'] },
    { name: 'Electronics & Communication', code: 'ECE', collegeId: colleges['STCE'] },
    { name: 'Information Technology', code: 'IT', collegeId: colleges['NCE'] },
    { name: 'Mechanical Engineering', code: 'MECH', collegeId: colleges['MEC'] },
  ];

  const collegeSubjects: Record<string, string> = {};
  for (const cs of collegeSubjectsData) {
    let existing = await prisma.collegeSubject.findFirst({
      where: { name: cs.name, collegeId: cs.collegeId },
    });
    if (!existing) {
      existing = await prisma.collegeSubject.create({ data: cs });
    }
    collegeSubjects[cs.code] = existing.id;
  }

  // 6. Internship Subjects
  const internshipSubjectsData = [
    { name: 'Python & AI Development', description: 'Advanced Python programming, data processing, and AI integrations' },
    { name: 'Data Science & Machine Learning', description: 'Data analytics, predictive modeling, pandas, scikit-learn' },
    { name: 'Full Stack Web Development', description: 'Modern React, Next.js, Node.js serverless architectures' },
    { name: 'Cybersecurity & Ethical Hacking', description: 'Network security, penetration testing, ethical hacking fundamentals' },
  ];

  const internshipSubjects: Record<string, string> = {};
  for (const is of internshipSubjectsData) {
    const subject = await prisma.internshipSubject.upsert({
      where: { name: is.name },
      update: { description: is.description },
      create: is,
    });
    internshipSubjects[is.name] = subject.id;

    // Link duration options to internship subjects
    for (const opt of durationOptions) {
      await prisma.internshipSubjectDurationOption.upsert({
        where: {
          internshipSubjectId_durationOptionId: {
            internshipSubjectId: subject.id,
            durationOptionId: opt.id,
          },
        },
        update: {},
        create: {
          internshipSubjectId: subject.id,
          durationOptionId: opt.id,
        },
      });
    }
  }

  // 7. Evaluation Templates
  const template = await prisma.evaluationTemplate.upsert({
    where: { id: 'edqoo-std-template-01' },
    update: {},
    create: {
      id: 'edqoo-std-template-01',
      name: 'VisionX Standard Internship Evaluation',
      description: 'Comprehensive 100-mark assessment covering technical competence, practical delivery, and professional ethics.',
      totalMarks: 100,
      passingMarks: 50,
      isDefault: true,
      categories: {
        create: [
          { name: 'Technical Knowledge', maxScore: 20, orderIndex: 1 },
          { name: 'Problem Solving & Logic', maxScore: 15, orderIndex: 2 },
          { name: 'Practical Implementation', maxScore: 20, orderIndex: 3 },
          { name: 'Code Quality & Best Practices', maxScore: 15, orderIndex: 4 },
          { name: 'Project Understanding', maxScore: 10, orderIndex: 5 },
          { name: 'Communication & Documentation', maxScore: 10, orderIndex: 6 },
          { name: 'Professionalism & Timeliness', maxScore: 10, orderIndex: 7 },
        ],
      },
    },
  });

  // 8. Users: Super Admin, Admin, Teacher
  const adminEmails = [
    { email: 'superadmin@visionx.com', role: Role.SUPER_ADMIN },
    { email: 'superadmin@edqoo.com', role: Role.SUPER_ADMIN },
    { email: 'admin@visionx.com', role: Role.ADMIN },
    { email: 'admin@edqoo.com', role: Role.ADMIN },
  ];

  for (const acc of adminEmails) {
    await prisma.user.upsert({
      where: { email: acc.email },
      update: { passwordHash: defaultPasswordHash },
      create: {
        email: acc.email,
        passwordHash: defaultPasswordHash,
        role: acc.role,
        status: UserStatus.ACTIVE,
      },
    });
  }

  const teacherUser = await prisma.user.upsert({
    where: { email: 'teacher@visionx.com' },
    update: { passwordHash: defaultPasswordHash },
    create: {
      email: 'teacher@visionx.com',
      passwordHash: defaultPasswordHash,
      role: Role.TEACHER,
      status: UserStatus.ACTIVE,
      teacherProfile: {
        create: {
          name: 'Dr. Alan Turing',
          phone: '+91 9876543210',
          department: 'Computer Science & AI',
          status: GeneralStatus.ACTIVE,
        },
      },
    },
    include: { teacherProfile: true },
  });

  // Also support legacy teacher login
  await prisma.user.upsert({
    where: { email: 'teacher@edqoo.com' },
    update: { passwordHash: defaultPasswordHash },
    create: {
      email: 'teacher@edqoo.com',
      passwordHash: defaultPasswordHash,
      role: Role.TEACHER,
      status: UserStatus.ACTIVE,
    },
  });

  const teacherProfile = await prisma.teacherProfile.findUnique({
    where: { userId: teacherUser.id },
  });

  if (teacherProfile) {
    // Assign teacher to Python and Data Science subjects
    for (const name of ['Python & AI Development', 'Data Science & Machine Learning']) {
      await prisma.teacherInternshipSubject.upsert({
        where: {
          teacherId_internshipSubjectId: {
            teacherId: teacherProfile.id,
            internshipSubjectId: internshipSubjects[name],
          },
        },
        update: {},
        create: {
          teacherId: teacherProfile.id,
          internshipSubjectId: internshipSubjects[name],
        },
      });
    }
  }

  // 9. Students
  // Student 1: Aarav Sharma (KTU123456)
  const student1User = await prisma.user.upsert({
    where: { email: 'aarav.sharma@ktu.edu' },
    update: { passwordHash: defaultPasswordHash },
    create: {
      email: 'aarav.sharma@ktu.edu',
      passwordHash: defaultPasswordHash,
      role: Role.STUDENT,
      status: UserStatus.ACTIVE,
      studentProfile: {
        create: {
          name: 'Aarav Sharma',
          universityId: 'KTU123456',
          collegeId: colleges['CET'],
          collegeSubjectId: collegeSubjects['CSE'],
          internshipSubjectId: internshipSubjects['Python & AI Development'],
          startingDate: new Date('2026-09-01'),
          durationType: DurationType.HOURS,
          durationValue: 120,
          status: StudentStatus.ACTIVE,
          overallProgress: 75,
          attendancePercentage: 92.5,
          assignmentCompletionPercentage: 100,
          evaluationScore: 88,
        },
      },
    },
    include: { studentProfile: true },
  });

  // Student 2: Diya Menon (KTU654321)
  const student2User = await prisma.user.upsert({
    where: { email: 'diya.menon@ktu.edu' },
    update: { passwordHash: defaultPasswordHash },
    create: {
      email: 'diya.menon@ktu.edu',
      passwordHash: defaultPasswordHash,
      role: Role.STUDENT,
      status: UserStatus.ACTIVE,
      studentProfile: {
        create: {
          name: 'Diya Menon',
          universityId: 'KTU654321',
          collegeId: colleges['GECB'],
          collegeSubjectId: collegeSubjects['DS'],
          internshipSubjectId: internshipSubjects['Data Science & Machine Learning'],
          startingDate: new Date('2026-09-15'),
          durationType: DurationType.DAYS,
          durationValue: 30,
          status: StudentStatus.ACTIVE,
          overallProgress: 60,
          attendancePercentage: 85.0,
          assignmentCompletionPercentage: 50,
          evaluationScore: null,
        },
      },
    },
    include: { studentProfile: true },
  });

  const student1Profile = await prisma.studentProfile.findUnique({
    where: { userId: student1User.id },
  });
  const student2Profile = await prisma.studentProfile.findUnique({
    where: { userId: student2User.id },
  });

  // Assign students to Teacher Dr. Alan Turing
  if (teacherProfile && student1Profile && student2Profile) {
    await prisma.teacherStudent.upsert({
      where: {
        teacherId_studentId: {
          teacherId: teacherProfile.id,
          studentId: student1Profile.id,
        },
      },
      update: {},
      create: {
        teacherId: teacherProfile.id,
        studentId: student1Profile.id,
      },
    });

    await prisma.teacherStudent.upsert({
      where: {
        teacherId_studentId: {
          teacherId: teacherProfile.id,
          studentId: student2Profile.id,
        },
      },
      update: {},
      create: {
        teacherId: teacherProfile.id,
        studentId: student2Profile.id,
      },
    });

    // 10. Sample Assignments
    const assignment1 = await prisma.assignment.upsert({
      where: { id: 'asgn-python-01' },
      update: {},
      create: {
        id: 'asgn-python-01',
        title: 'Python OOP & Data Structures Implementation',
        description: 'Design and implement an object-oriented inventory system with error handling and unit tests.',
        question: 'Write Python classes implementing an InventoryManager with persistence to JSON, searching, and filtering.',
        instructions: 'Submit a consolidated PDF with your code snippets, design explanation, and execution screenshots.',
        type: AssignmentType.PRACTICAL,
        internshipSubjectId: internshipSubjects['Python & AI Development'],
        teacherId: teacherProfile.id,
        maxMarks: 100,
        startDate: new Date('2026-09-05'),
        deadline: new Date('2026-10-30'),
        status: AssignmentStatus.PUBLISHED,
        studentAssignments: {
          create: [{ studentId: student1Profile.id, status: StudentAssignmentStatus.APPROVED }],
        },
      },
    });

    const assignment2 = await prisma.assignment.upsert({
      where: { id: 'asgn-ai-02' },
      update: {},
      create: {
        id: 'asgn-ai-02',
        title: 'Machine Learning Classification with Scikit-Learn',
        description: 'Preprocess dataset, train RandomForest & SVM models, and evaluate precision, recall, and ROC-AUC curve.',
        question: 'Perform end-to-end data cleansing, train two baseline models, and compare their confusion matrices.',
        instructions: 'Include exploratory data analysis graphs and metric tables in your PDF report.',
        type: AssignmentType.PROJECT,
        internshipSubjectId: internshipSubjects['Data Science & Machine Learning'],
        teacherId: teacherProfile.id,
        maxMarks: 100,
        startDate: new Date('2026-09-20'),
        deadline: new Date('2026-11-25'),
        status: AssignmentStatus.PUBLISHED,
        studentAssignments: {
          create: [{ studentId: student2Profile.id, status: StudentAssignmentStatus.SUBMITTED }],
        },
      },
    });

    // 11. Sample Submission with Versioning for Student 1
    const sub1 = await prisma.submission.upsert({
      where: {
        assignmentId_studentId: {
          assignmentId: assignment1.id,
          studentId: student1Profile.id,
        },
      },
      update: {},
      create: {
        assignmentId: assignment1.id,
        studentId: student1Profile.id,
        currentVersion: 2,
        status: SubmissionStatus.APPROVED,
        marks: 92,
        feedback: 'Excellent class hierarchy and clean unit testing. Documentation is well structured.',
        reviewedAt: new Date('2026-10-15'),
        reviewedById: teacherUser.id,
        versions: {
          create: [
            {
              versionNumber: 1,
              fileKey: 'sample_v1_demo.pdf',
              fileName: 'Aarav_Python_OOP_v1.pdf',
              fileSize: 420000,
              mimeType: 'application/pdf',
              fileUrl: '/api/storage/file/sample_v1_demo.pdf',
              status: SubmissionStatus.REVISION_REQUIRED,
              teacherComment: 'Good initial code, but add unit test outputs.',
              uploadedById: student1User.id,
            },
            {
              versionNumber: 2,
              fileKey: 'sample_v2_demo.pdf',
              fileName: 'Aarav_Python_OOP_Final_v2.pdf',
              fileSize: 560000,
              mimeType: 'application/pdf',
              fileUrl: '/api/storage/file/sample_v2_demo.pdf',
              status: SubmissionStatus.APPROVED,
              teacherComment: 'Approved with high distinction.',
              uploadedById: student1User.id,
            },
          ],
        },
        reviews: {
          create: [
            {
              teacherId: teacherProfile.id,
              versionNumber: 2,
              marks: 92,
              feedback: 'Approved with high distinction.',
              action: ReviewAction.APPROVED,
            },
          ],
        },
      },
    });

    // 12. Attendance records for past days
    const attendanceDates = [
      '2026-11-01',
      '2026-11-02',
      '2026-11-03',
      '2026-11-04',
      '2026-11-05',
      '2026-11-08',
      '2026-11-09',
      '2026-11-10',
      '2026-11-11',
      '2026-11-12',
    ];

    for (let i = 0; i < attendanceDates.length; i++) {
      const d = new Date(attendanceDates[i]);
      const status = i === 4 ? AttendanceStatus.LEAVE : AttendanceStatus.PRESENT;
      await prisma.attendance.upsert({
        where: {
          studentId_date: {
            studentId: student1Profile.id,
            date: d,
          },
        },
        update: {},
        create: {
          studentId: student1Profile.id,
          date: d,
          status,
          checkInTime: '09:00 AM',
          checkOutTime: '05:00 PM',
          hoursWorked: status === AttendanceStatus.PRESENT ? 8 : 0,
          remarks: status === AttendanceStatus.LEAVE ? 'Medical leave requested' : 'Regular attendance',
          markedById: teacherUser.id,
        },
      });

      await prisma.attendance.upsert({
        where: {
          studentId_date: {
            studentId: student2Profile.id,
            date: d,
          },
        },
        update: {},
        create: {
          studentId: student2Profile.id,
          date: d,
          status: i === 3 ? AttendanceStatus.ABSENT : AttendanceStatus.PRESENT,
          checkInTime: '09:15 AM',
          checkOutTime: '05:00 PM',
          hoursWorked: i === 3 ? 0 : 7.5,
          remarks: i === 3 ? 'Unannounced absence' : 'Present in lab',
          markedById: teacherUser.id,
        },
      });
    }

    // 13. Evaluation for Student 1
    await prisma.evaluation.upsert({
      where: {
        studentId_templateId: {
          studentId: student1Profile.id,
          templateId: template.id,
        },
      },
      update: {},
      create: {
        studentId: student1Profile.id,
        templateId: template.id,
        teacherId: teacherProfile.id,
        status: EvaluationStatus.PUBLISHED,
        totalScore: 88,
        maxPossibleScore: 100,
        percentage: 88,
        grade: 'A',
        teacherComments: 'Aarav has shown outstanding commitment, fast learning rate and great problem-solving aptitude.',
        finalRemarks: 'Successfully fulfilled all internship requirements with high performance.',
        evaluatedAt: new Date('2026-11-14'),
        scores: {
          create: [
            { categoryName: 'Technical Knowledge', score: 18, maxScore: 20, comments: 'Solid Python knowledge' },
            { categoryName: 'Problem Solving & Logic', score: 13, maxScore: 15, comments: 'Good algorithmic thinking' },
            { categoryName: 'Practical Implementation', score: 18, maxScore: 20, comments: 'Clean architecture' },
            { categoryName: 'Code Quality & Best Practices', score: 13, maxScore: 15, comments: 'PEP8 compliant' },
            { categoryName: 'Project Understanding', score: 9, maxScore: 10, comments: 'Clear conceptual grasp' },
            { categoryName: 'Communication & Documentation', score: 9, maxScore: 10, comments: 'Well-written PDF reports' },
            { categoryName: 'Professionalism & Timeliness', score: 8, maxScore: 10, comments: 'Punctual with tasks' },
          ],
        },
      },
    });
  }

  // 12. College and College Teacher Accounts
  const collegePassHash = await bcrypt.hash('College@123', 10);
  const teacherPassHash = await bcrypt.hash('Teacher@123', 10);

  // College 1: CET
  await prisma.user.upsert({
    where: { email: 'cet_admin@college.visionx.internal' },
    update: {
      username: 'college_admin',
      passwordHash: collegePassHash,
      collegeId: colleges['CET'],
      role: Role.COLLEGE,
      status: UserStatus.ACTIVE,
    },
    create: {
      email: 'cet_admin@college.visionx.internal',
      username: 'college_admin',
      passwordHash: collegePassHash,
      role: Role.COLLEGE,
      collegeId: colleges['CET'],
      status: UserStatus.ACTIVE,
      mustChangePassword: false,
    },
  });

  // College 2: GECB
  await prisma.user.upsert({
    where: { email: 'gecb_admin@college.visionx.internal' },
    update: {
      username: 'gecb_admin',
      passwordHash: collegePassHash,
      collegeId: colleges['GECB'],
      role: Role.COLLEGE,
      status: UserStatus.ACTIVE,
    },
    create: {
      email: 'gecb_admin@college.visionx.internal',
      username: 'gecb_admin',
      passwordHash: collegePassHash,
      role: Role.COLLEGE,
      collegeId: colleges['GECB'],
      status: UserStatus.ACTIVE,
      mustChangePassword: false,
    },
  });

  // College Teacher 1: Prof. Sharma at CET
  const ctUser1 = await prisma.user.upsert({
    where: { email: 'sharma@cet.edu' },
    update: {
      username: 'college_teacher',
      passwordHash: teacherPassHash,
      role: Role.COLLEGE_TEACHER,
      collegeId: colleges['CET'],
      status: UserStatus.ACTIVE,
    },
    create: {
      email: 'sharma@cet.edu',
      username: 'college_teacher',
      passwordHash: teacherPassHash,
      role: Role.COLLEGE_TEACHER,
      collegeId: colleges['CET'],
      status: UserStatus.ACTIVE,
      mustChangePassword: false,
    },
  });

  await prisma.teacherProfile.upsert({
    where: { userId: ctUser1.id },
    update: {
      name: 'Prof. Rajesh Sharma',
      phone: '+91 94471 23456',
      department: 'Computer Science & Engineering',
      collegeId: colleges['CET'],
      status: GeneralStatus.ACTIVE,
    },
    create: {
      userId: ctUser1.id,
      name: 'Prof. Rajesh Sharma',
      phone: '+91 94471 23456',
      department: 'Computer Science & Engineering',
      collegeId: colleges['CET'],
      status: GeneralStatus.ACTIVE,
    },
  });

  // College Teacher 2: Dr. Anita Menon at CET
  const ctUser2 = await prisma.user.upsert({
    where: { email: 'anita@cet.edu' },
    update: {
      username: 'prof_anita',
      passwordHash: teacherPassHash,
      role: Role.COLLEGE_TEACHER,
      collegeId: colleges['CET'],
      status: UserStatus.ACTIVE,
    },
    create: {
      email: 'anita@cet.edu',
      username: 'prof_anita',
      passwordHash: teacherPassHash,
      role: Role.COLLEGE_TEACHER,
      collegeId: colleges['CET'],
      status: UserStatus.ACTIVE,
      mustChangePassword: false,
    },
  });

  await prisma.teacherProfile.upsert({
    where: { userId: ctUser2.id },
    update: {
      name: 'Dr. Anita Menon',
      phone: '+91 94472 34567',
      department: 'Artificial Intelligence & Data Science',
      collegeId: colleges['CET'],
      status: GeneralStatus.ACTIVE,
    },
    create: {
      userId: ctUser2.id,
      name: 'Dr. Anita Menon',
      phone: '+91 94472 34567',
      department: 'Artificial Intelligence & Data Science',
      collegeId: colleges['CET'],
      status: GeneralStatus.ACTIVE,
    },
  });

  console.log('VisionX ERP Database seeded successfully!');
  console.log('Login credentials:');
  console.log('Super Admin: superadmin@visionx.com (or @edqoo.com) / Password@123');
  console.log('Admin:       admin@visionx.com (or @edqoo.com) / Password@123');
  console.log('College:     college_admin (CET) / College@123');
  console.log('Teacher:     college_teacher (Prof. Sharma at CET) / Teacher@123');
  console.log('Student 1:   KTU123456 or aarav.sharma@ktu.edu / Password@123');
  console.log('Student 2:   KTU654321 or diya.menon@ktu.edu / Password@123');
}

main()
  .catch((e) => {
    console.error('Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
