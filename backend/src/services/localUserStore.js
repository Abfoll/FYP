const { randomUUID } = require('crypto');

const localUsers = [];

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const cloneUser = (user) => {
  if (!user) {
    return null;
  }

  return {
    ...user,
    id: user.id || user._id,
    _id: user._id || user.id
  };
};

const isFirestoreUnavailableError = (error) => {
  const message = String(error?.message || '');
  return (
    message.includes('Could not load the default credentials') ||
    message.includes('default credentials') ||
    message.includes('The project to use must be specified') ||
    message.includes('Unable to detect a Project Id') ||
    message.includes('credentials')
  );
};

const createLocalUser = (data) => {
  const now = new Date().toISOString();
  const id = data.id || data._id || randomUUID();
  const user = cloneUser({
    id,
    _id: id,
    fullName: data.fullName,
    email: normalizeEmail(data.email),
    phone: data.phone || '',
    role: data.role || 'parent',
    isVerified: data.isVerified !== undefined ? data.isVerified : true,
    isActive: data.isActive !== undefined ? data.isActive : true,
    firebaseUid: data.firebaseUid || null,
    createdAt: data.createdAt || now,
    updatedAt: data.updatedAt || now,
    loginHistory: Array.isArray(data.loginHistory) ? [...data.loginHistory] : [],
    lastLogin: data.lastLogin || null
  });

  localUsers.push(user);
  return cloneUser(user);
};

const findLocalUserByEmail = (email) => {
  const normalizedEmail = normalizeEmail(email);
  return cloneUser(localUsers.find((user) => normalizeEmail(user.email) === normalizedEmail) || null);
};

const findLocalUserByPhone = (phone) => {
  const normalizedPhone = String(phone || '').trim();
  return cloneUser(localUsers.find((user) => String(user.phone || '').trim() === normalizedPhone) || null);
};

const findLocalUserByFirebaseUid = (firebaseUid) => {
  const normalizedUid = String(firebaseUid || '').trim();
  return cloneUser(localUsers.find((user) => String(user.firebaseUid || '').trim() === normalizedUid) || null);
};

const findLocalUserById = (id) => {
  const normalizedId = String(id || '').trim();
  return cloneUser(
    localUsers.find((user) => String(user.id) === normalizedId || String(user._id) === normalizedId) || null
  );
};

const listLocalUsers = () =>
  localUsers
    .slice()
    .sort((left, right) => String(right.createdAt || '').localeCompare(String(left.createdAt || '')))
    .map(cloneUser);

const updateLocalUser = (id, updates) => {
  const normalizedId = String(id || '').trim();
  const index = localUsers.findIndex(
    (user) => String(user.id) === normalizedId || String(user._id) === normalizedId
  );

  if (index === -1) {
    return null;
  }

  localUsers[index] = cloneUser({
    ...localUsers[index],
    ...updates,
    id: localUsers[index].id,
    _id: localUsers[index]._id,
    email: updates.email !== undefined ? normalizeEmail(updates.email) : localUsers[index].email,
    updatedAt: new Date().toISOString()
  });

  return cloneUser(localUsers[index]);
};

const deleteLocalUser = (id) => {
  const normalizedId = String(id || '').trim();
  const index = localUsers.findIndex(
    (user) => String(user.id) === normalizedId || String(user._id) === normalizedId
  );

  if (index === -1) {
    return false;
  }

  localUsers.splice(index, 1);
  return true;
};

module.exports = {
  isFirestoreUnavailableError,
  createLocalUser,
  findLocalUserByEmail,
  findLocalUserByPhone,
  findLocalUserByFirebaseUid,
  findLocalUserById,
  listLocalUsers,
  updateLocalUser,
  deleteLocalUser
};
