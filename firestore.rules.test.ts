// Payload-first security test specification for Firestore rules verification.
// Run against the Firebase Emulator Suite when validating rules locally.
export const DIRTY_DOZEN_CASES = [
  { name: 'Self-role escalation on user create', path: 'users/u1', payload: { role: 'admin' }, expected: 'PERMISSION_DENIED' },
  { name: 'Shadow ghost field on user create', path: 'users/u1', payload: { isVerified: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user profile update', path: 'users/u2', payload: { city: 'Pune' }, expected: 'PERMISSION_DENIED' },
  { name: 'PII private doc read by non-owner', path: 'users/u2/private/info', payload: null, expected: 'PERMISSION_DENIED' },
  { name: 'Unscoped user list scrape', path: 'users', payload: null, expected: 'PERMISSION_DENIED' },
  { name: 'Spoofed practice session uid', path: 'users/u1/practiceSessions/s1', payload: { uid: 'u2' }, expected: 'PERMISSION_DENIED' },
  { name: 'Pre-approved circle request', path: 'circleRequests/r1', payload: { status: 'approved' }, expected: 'PERMISSION_DENIED' },
  { name: 'Client-forged createdAt timestamp', path: 'startupIdeas/i1', payload: { createdAt: '2020-01-01' }, expected: 'PERMISSION_DENIED' },
  { name: 'Student issuing verified certificate', path: 'certificates/c1', payload: { uniqueCode: 'CERT-1' }, expected: 'PERMISSION_DENIED' },
  { name: 'Oversized path ID poisoning', path: `startupIdeas/${'a'.repeat(140)}`, payload: {}, expected: 'PERMISSION_DENIED' },
  { name: 'Unverified admin email claim', path: 'announcements/a1', payload: { title: 'Spoof' }, expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user volunteer application list', path: 'volunteerApplications', payload: null, expected: 'PERMISSION_DENIED' },
] as const;
