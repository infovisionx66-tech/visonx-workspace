import { AuthUser, Role } from '@/types';

export interface HardcodedCollege {
  id: string;
  name: string;
  code: string;
}

export interface HardcodedDepartment {
  id: string;
  name: string;
  code: string;
  collegeId?: string;
}

export const HARDCODED_COLLEGES: HardcodedCollege[] = [
  { id: 'e0416373-4786-47bb-a4a5-215f1f6ce648', name: 'College of Engineering Trivandrum', code: 'CET' },
  { id: '866d35c4-4166-4b1e-9c81-3f7df99a07af', name: 'Government Engineering College Barton Hill', code: 'GECB' },
  { id: 'nce-demo-01', name: 'Nirmala College of Engineering', code: 'NCE' },
  { id: 'stce-demo-01', name: 'St. Thomas College of Engineering', code: 'STCE' },
  { id: 'mec-demo-01', name: 'Model Engineering College', code: 'MEC' },
];

export const HARDCODED_DEPARTMENTS: HardcodedDepartment[] = [
  { id: '3f5118ee-30eb-44b5-92e9-91c66e780c8e', name: 'Computer Science & Engineering', code: 'CSE' },
  { id: 'dept-aiml-01', name: 'Artificial Intelligence & Machine Learning', code: 'AIML' },
  { id: 'dept-ds-01', name: 'Data Science', code: 'DS' },
  { id: 'dept-mech-01', name: 'Mechanical Engineering', code: 'MECH' },
  { id: 'dept-ece-01', name: 'Electronics & Communication', code: 'ECE' },
  { id: 'dept-eee-01', name: 'Electrical & Electronics', code: 'EEE' },
  { id: 'dept-ce-01', name: 'Civil Engineering', code: 'CE' },
];

export interface HardcodedLoginAccount {
  role: Role;
  loginTypes: string[];
  identifiers: string[];
  passwords: string[];
  buildUser: (collegeId?: string, department?: string, collegeSubjectId?: string) => AuthUser;
  redirectUrl: string;
}

export const HARDCODED_ACCOUNTS: HardcodedLoginAccount[] = [
  // 1. Admin
  {
    role: 'SUPER_ADMIN',
    loginTypes: ['ADMIN'],
    identifiers: [
      'superadmin@visionx.com',
      'admin@visionx.com',
      'superadmin@edqoo.com',
      'admin@edqoo.com',
      'admin',
      'superadmin',
    ],
    passwords: ['Password@123', 'admin', 'admin123', 'VisionX@123', 'password'],
    buildUser: () => ({
      id: '8697ba48-bc7e-4372-834a-8fc1bac8ddc9',
      email: 'superadmin@visionx.com',
      username: 'superadmin',
      role: 'SUPER_ADMIN',
      name: 'System Administrator',
      status: 'ACTIVE',
      mustChangePassword: false,
    }),
    redirectUrl: '/dashboard',
  },
  // 2. Project Manager (Mentor)
  {
    role: 'TEACHER',
    loginTypes: ['MENTOR', 'PROJECT_MANAGER'],
    identifiers: [
      'teacher@visionx.com',
      'mentor@visionx.com',
      'pm@visionx.com',
      'projectmanager@visionx.com',
      'teacher@edqoo.com',
      'teacher',
      'mentor',
      'pm',
      'projectmanager',
    ],
    passwords: ['Password@123', 'mentor', 'mentor123', 'teacher123', 'pm', 'pm123', 'projectmanager', 'VisionX@123', 'password'],
    buildUser: () => ({
      id: '2d05f3ba-7482-412f-92f5-410cdfe1fa4f',
      email: 'teacher@visionx.com',
      username: 'teacher',
      role: 'TEACHER',
      name: 'Dr. Alan Turing (Project Manager)',
      teacherProfileId: '40dad185-4633-4bb0-bc52-2bfd5f558218',
      status: 'ACTIVE',
      mustChangePassword: false,
    }),
    redirectUrl: '/dashboard',
  },
  // 3. Employee
  {
    role: 'TEACHER',
    loginTypes: ['EMPLOYEE'],
    identifiers: [
      'employee@visionx.com',
      'staff@visionx.com',
      'employee',
      'staff',
      'teacher@visionx.com',
    ],
    passwords: ['Password@123', 'employee', 'staff', 'employee123', 'VisionX@123', 'password'],
    buildUser: () => ({
      id: '2d05f3ba-7482-412f-92f5-410cdfe1fa4f',
      email: 'employee@visionx.com',
      username: 'employee',
      role: 'TEACHER',
      name: 'VisionX Staff Member / Employee',
      teacherProfileId: '40dad185-4633-4bb0-bc52-2bfd5f558218',
      status: 'ACTIVE',
      mustChangePassword: false,
    }),
    redirectUrl: '/dashboard',
  },
  // 4. Intern (Student)
  {
    role: 'STUDENT',
    loginTypes: ['STUDENT', 'INTERN'],
    identifiers: [
      'KTU123456',
      'aarav.sharma@ktu.edu',
      'student@visionx.com',
      'intern@visionx.com',
      'student',
      'intern',
      'KTU654321',
      'diya.menon@ktu.edu',
    ],
    passwords: ['Password@123', 'student', 'student123', 'intern', 'intern123', 'VisionX@123', 'password'],
    buildUser: () => ({
      id: 'efd04a1f-387c-40db-819d-20e960536af3',
      email: 'aarav.sharma@ktu.edu',
      username: 'aarav_sharma',
      role: 'STUDENT',
      name: 'Aarav Sharma (Intern)',
      universityId: 'KTU123456',
      studentProfileId: '3d9a57ef-49b7-46f0-b605-3443814918f7',
      status: 'ACTIVE',
      mustChangePassword: false,
    }),
    redirectUrl: '/dashboard',
  },
  // 4. College (View-Only)
  {
    role: 'COLLEGE',
    loginTypes: ['COLLEGE'],
    identifiers: [
      'college_admin',
      'cet_admin',
      'gecb_admin',
      'college',
      'collegeadmin',
    ],
    passwords: ['College@123', 'Password@123', 'college', 'college123', 'password'],
    buildUser: (collegeId) => {
      const matchedCollege = HARDCODED_COLLEGES.find((c) => c.id === collegeId) || HARDCODED_COLLEGES[0];
      return {
        id: 'd74f2a58-2e57-478c-984f-4f16f2570186',
        email: 'cet_admin@college.visionx.internal',
        username: 'college_admin',
        role: 'COLLEGE',
        name: `${matchedCollege.name} (Admin)`,
        collegeId: matchedCollege.id,
        collegeName: matchedCollege.name,
        status: 'ACTIVE',
        mustChangePassword: false,
      };
    },
    redirectUrl: '/college/dashboard',
  },
  // 5. College Teacher (View-Only)
  {
    role: 'COLLEGE_TEACHER',
    loginTypes: ['COLLEGE_TEACHER'],
    identifiers: [
      'college_teacher',
      'sharma@cet.edu',
      'prof_sharma',
      'prof_anita',
      'anita@cet.edu',
      'teacher',
      'collegeteacher',
    ],
    passwords: ['Teacher@123', 'Password@123', 'teacher', 'teacher123', 'College@123', 'password'],
    buildUser: (collegeId, department, collegeSubjectId) => {
      const matchedCollege = HARDCODED_COLLEGES.find((c) => c.id === collegeId) || HARDCODED_COLLEGES[0];
      const deptName = department || 'Computer Science & Engineering';
      const deptId = collegeSubjectId || '3f5118ee-30eb-44b5-92e9-91c66e780c8e';
      return {
        id: '801ac2c9-acf4-4913-9c37-6a1b00792f68',
        email: 'sharma@cet.edu',
        username: 'college_teacher',
        role: 'COLLEGE_TEACHER',
        name: 'Prof. Rajesh Sharma',
        collegeId: matchedCollege.id,
        collegeName: matchedCollege.name,
        teacherProfileId: '051183d5-9ed2-4b86-8ad9-225d80e663e3',
        department: deptName,
        collegeSubjectId: deptId,
        status: 'ACTIVE',
        mustChangePassword: false,
      };
    },
    redirectUrl: '/college-teacher/dashboard',
  },
];

export function findHardcodedUser(
  loginType: string,
  identifier: string,
  password: string,
  collegeId?: string,
  department?: string,
  collegeSubjectId?: string
): { user: AuthUser; redirectUrl: string } | null {
  const cleanId = (identifier || '').trim().toLowerCase();
  const cleanPass = (password || '').trim();

  for (const acc of HARDCODED_ACCOUNTS) {
    if (!acc.loginTypes.includes(loginType)) continue;

    const idMatches = acc.identifiers.some(
      (id) => id.toLowerCase() === cleanId
    );
    const passMatches = acc.passwords.includes(cleanPass);

    if (idMatches && passMatches) {
      return {
        user: acc.buildUser(collegeId, department, collegeSubjectId),
        redirectUrl: acc.redirectUrl,
      };
    }
  }

  return null;
}
