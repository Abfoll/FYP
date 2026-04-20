const DEMO_USERS = [
  {
    id: 'demo-parent-default',
    fullName: 'Parent Demo',
    email: 'parent@gmail.com',
    password: 'parent1234',
    role: 'parent'
  },
  {
    id: 'demo-parent-1',
    fullName: 'Parent One',
    email: 'person1@gmail.com',
    password: '12341234',
    role: 'parent'
  },
  {
    id: 'demo-parent-2',
    fullName: 'Parent Two',
    email: 'person2@gmail.com',
    password: '23452345',
    role: 'parent'
  },
  {
    id: 'demo-parent-3',
    fullName: 'Parent Three',
    email: 'person3@gmail.com',
    // Password was not specified by the requester, so this follows the same numeric pattern.
    password: '34563456',
    role: 'parent'
  },
  {
    id: 'demo-driver-default',
    fullName: 'Driver Demo',
    email: 'driver@gmail.com',
    password: 'driver1234',
    role: 'driver'
  },
  {
    id: 'demo-driver-1',
    fullName: 'Driver One',
    email: 'driver1@gmail.com',
    password: 'driver1',
    role: 'driver'
  },
  {
    id: 'demo-driver-2',
    fullName: 'Driver Two',
    email: 'driver2@gmail.com',
    password: 'driver2',
    role: 'driver'
  },
  {
    id: 'demo-admin-1',
    fullName: 'Admin User',
    email: 'admin@gmail.com',
    password: 'admin1234',
    role: 'admin'
  }
];

const demoLoginEnabled = () => process.env.NODE_ENV !== 'production';

const findDemoUserByEmail = (email) => {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  return DEMO_USERS.find((user) => user.email === normalizedEmail) || null;
};

const sanitizeDemoUser = (user) => ({
  id: user.id,
  fullName: user.fullName,
  email: user.email,
  role: user.role,
  isActive: true,
  isVerified: true,
  language: 'en'
});

const validateDemoCredentials = (email, password) => {
  const user = findDemoUserByEmail(email);
  if (!user) {
    return null;
  }

  if (user.password !== password) {
    return null;
  }

  return user;
};

const createDemoToken = (email) => `demo:${String(email || '').trim().toLowerCase()}`;

const parseDemoToken = (token) => {
  if (!token || typeof token !== 'string' || !token.startsWith('demo:')) {
    return null;
  }

  return token.slice(5).trim().toLowerCase() || null;
};

module.exports = {
  demoLoginEnabled,
  findDemoUserByEmail,
  sanitizeDemoUser,
  validateDemoCredentials,
  createDemoToken,
  parseDemoToken
};
