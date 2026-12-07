import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AnnouncementItem,
  CertificateItem,
  CircleItem,
  CircleRequestItem,
  InquiryItem,
  LiveEventItem,
  PracticeSessionRecord,
  StartupIdeaItem,
  UserProfile,
  VolunteerApplicationItem,
} from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied on nonexistent test/connection still confirms live connectivity.
    return true;
  }
}

export function observeAuth(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function checkIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === 'kulkarniritika52@gmail.com') return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

function isoFromTimestamp(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function ensureUserProfile(
  user: User,
  defaults?: { city?: string; college?: string }
): Promise<UserProfile> {
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      // Sync private email securely
      if (user.email && user.emailVerified) {
        await setDoc(
          doc(db, 'users', user.uid, 'private', 'info'),
          {
            uid: user.uid,
            email: user.email.slice(0, 160),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
      return {
        uid: data.uid,
        displayName: data.displayName || user.displayName || 'Student Spark',
        city: data.city || 'Bengaluru',
        college: data.college || 'Indian Campus Chapter',
        role: data.role || 'student',
        sparkLevel: Number(data.sparkLevel || 1),
        sparkXp: Number(data.sparkXp || 40),
        streakWeeks: Number(data.streakWeeks || 1),
        comebackShieldsLeft: Number(data.comebackShieldsLeft ?? 1),
        growthWord: data.growthWord || 'Courageous',
        badges: Array.isArray(data.badges) ? data.badges : [],
        createdAt: isoFromTimestamp(data.createdAt),
        updatedAt: isoFromTimestamp(data.updatedAt),
      };
    }

    const displayName = (user.displayName || 'Student Spark').slice(0, 80);
    const city = (defaults?.city || 'Bengaluru').slice(0, 60);
    const college = (defaults?.college || 'Indian Campus Chapter').slice(0, 120);

    const payload = {
      uid: user.uid,
      displayName,
      city,
      college,
      role: 'student' as const,
      sparkLevel: 1,
      sparkXp: 50,
      streakWeeks: 1,
      comebackShieldsLeft: 1,
      growthWord: 'Fearless',
      badges: ['first-spark'],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userRef, payload);
    if (user.email) {
      await setDoc(doc(db, 'users', user.uid, 'private', 'info'), {
        uid: user.uid,
        email: user.email.slice(0, 160),
        updatedAt: serverTimestamp(),
      });
    }

    return {
      uid: user.uid,
      displayName,
      city,
      college,
      role: 'student',
      sparkLevel: 1,
      sparkXp: 50,
      streakWeeks: 1,
      comebackShieldsLeft: 1,
      growthWord: 'Fearless',
      badges: ['first-spark'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function updateUserProgress(
  uid: string,
  patch: Partial<
    Pick<
      UserProfile,
      | 'displayName'
      | 'city'
      | 'college'
      | 'sparkLevel'
      | 'sparkXp'
      | 'streakWeeks'
      | 'comebackShieldsLeft'
      | 'growthWord'
      | 'badges'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.displayName !== undefined) cleanPatch.displayName = patch.displayName.slice(0, 80);
    if (patch.city !== undefined) cleanPatch.city = patch.city.slice(0, 60);
    if (patch.college !== undefined) cleanPatch.college = patch.college.slice(0, 120);
    if (patch.sparkLevel !== undefined)
      cleanPatch.sparkLevel = Math.max(1, Math.min(100, Math.round(patch.sparkLevel)));
    if (patch.sparkXp !== undefined)
      cleanPatch.sparkXp = Math.max(0, Math.min(1000000, Math.round(patch.sparkXp)));
    if (patch.streakWeeks !== undefined)
      cleanPatch.streakWeeks = Math.max(0, Math.min(520, Math.round(patch.streakWeeks)));
    if (patch.comebackShieldsLeft !== undefined)
      cleanPatch.comebackShieldsLeft = Math.max(0, Math.min(5, Math.round(patch.comebackShieldsLeft)));
    if (patch.growthWord !== undefined) cleanPatch.growthWord = patch.growthWord.slice(0, 40);
    if (patch.badges !== undefined) cleanPatch.badges = patch.badges.slice(0, 30);

    await updateDoc(doc(db, 'users', uid), cleanPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function savePracticeSession(
  uid: string,
  session: Omit<PracticeSessionRecord, 'id' | 'uid' | 'createdAtIso'>
): Promise<string> {
  const path = `users/${uid}/practiceSessions`;
  try {
    const docRef = await addDoc(collection(db, path), {
      uid,
      mission: session.mission.slice(0, 60),
      prompt: session.prompt.slice(0, 300),
      durationSec: Math.max(10, Math.min(600, Math.round(session.durationSec))),
      mode: session.mode,
      wpm: Math.max(0, Math.min(400, Math.round(session.wpm))),
      fillerCount: Math.max(0, Math.min(500, Math.round(session.fillerCount))),
      pauseCount: Math.max(0, Math.min(500, Math.round(session.pauseCount))),
      confidenceScore: Math.max(0, Math.min(100, Math.round(session.confidenceScore))),
      clarityScore: Math.max(0, Math.min(100, Math.round(session.clarityScore))),
      transcript: session.transcript.slice(0, 5000),
      bestQuote: (session.bestQuote || '').slice(0, 300),
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserPracticeSessions(uid: string): Promise<PracticeSessionRecord[]> {
  const path = `users/${uid}/practiceSessions`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid: data.uid,
        mission: data.mission,
        prompt: data.prompt,
        durationSec: Number(data.durationSec || 30),
        mode: data.mode === 'text' ? 'text' : 'voice',
        wpm: Number(data.wpm || 0),
        fillerCount: Number(data.fillerCount || 0),
        pauseCount: Number(data.pauseCount || 0),
        confidenceScore: Number(data.confidenceScore || 75),
        clarityScore: Number(data.clarityScore || 75),
        transcript: data.transcript || '',
        bestQuote: data.bestQuote || '',
        createdAtIso: isoFromTimestamp(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchActiveCircles(): Promise<CircleItem[]> {
  const path = 'circles';
  try {
    const q = query(collection(db, path), where('status', '==', 'active'), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: data.name,
        focus: data.focus,
        city: data.city,
        college: data.college,
        format: data.format,
        commitment: data.commitment,
        level: data.level,
        schedule: data.schedule,
        memberCount: Number(data.memberCount || 1),
        tags: Array.isArray(data.tags) ? data.tags : [],
        status: data.status,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitCircleRequest(
  uid: string,
  req: Omit<CircleRequestItem, 'id' | 'userId' | 'status' | 'createdAtIso'>
): Promise<string> {
  const path = 'circleRequests';
  try {
    const ref = await addDoc(collection(db, path), {
      userId: uid,
      requestType: req.requestType,
      targetName: req.targetName.slice(0, 120),
      city: req.city.slice(0, 60),
      college: (req.college || '').slice(0, 120),
      interest: (req.interest || '').slice(0, 60),
      note: (req.note || '').slice(0, 500),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchEvents(): Promise<LiveEventItem[]> {
  const path = 'events';
  try {
    const q = query(collection(db, path), where('seatsTotal', '>=', 1), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: data.title,
        eventType: data.eventType,
        city: data.city,
        format: data.format,
        skill: data.skill || 'Public Speaking',
        dateIso: data.dateIso,
        seatsTotal: Number(data.seatsTotal || 50),
        seatsRemaining: Number(data.seatsRemaining || 0),
        speakerName: data.speakerName || 'InteractUp Mentor',
        speakerRole: 'Community Speaker',
        description: data.description || '',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function registerForEvent(
  eventId: string,
  uid: string,
  userName: string,
  city: string
): Promise<void> {
  const regPath = 'eventRegistrations';
  const eventRef = doc(db, 'events', eventId);
  try {
    await runTransaction(db, async (tx) => {
      const evSnap = await tx.get(eventRef);
      if (evSnap.exists()) {
        const remaining = Number(evSnap.data().seatsRemaining || 0);
        if (remaining > 0) {
          tx.update(eventRef, { seatsRemaining: increment(-1) });
        }
        const regRef = doc(collection(db, regPath));
        tx.set(regRef, {
          eventId,
          userId: uid,
          userName: userName.slice(0, 80),
          city: city.slice(0, 60),
          createdAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, regPath);
  }
}

export async function fetchStartupIdeas(): Promise<StartupIdeaItem[]> {
  const path = 'startupIdeas';
  try {
    const q = query(
      collection(db, path),
      where('stage', 'in', ['spark', 'mvp', 'pitching', 'launched']),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: data.userId,
        founderName: data.founderName,
        college: data.college,
        city: data.city,
        oneLiner: data.oneLiner,
        skillsHave: Array.isArray(data.skillsHave) ? data.skillsHave : [],
        skillsNeed: Array.isArray(data.skillsNeed) ? data.skillsNeed : [],
        availability: data.availability,
        workStyle: data.workStyle,
        stage: data.stage,
        createdAtIso: isoFromTimestamp(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitStartupIdea(
  uid: string,
  idea: Omit<StartupIdeaItem, 'id' | 'userId' | 'createdAtIso'>
): Promise<string> {
  const path = 'startupIdeas';
  try {
    const ref = await addDoc(collection(db, path), {
      userId: uid,
      founderName: idea.founderName.slice(0, 80),
      college: (idea.college || '').slice(0, 120),
      city: idea.city.slice(0, 60),
      oneLiner: idea.oneLiner.slice(0, 240),
      skillsHave: idea.skillsHave.slice(0, 10),
      skillsNeed: idea.skillsNeed.slice(0, 10),
      availability: (idea.availability || '').slice(0, 60),
      workStyle: (idea.workStyle || '').slice(0, 60),
      stage: idea.stage,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitVolunteerApplication(
  uid: string,
  appData: Omit<VolunteerApplicationItem, 'id' | 'userId' | 'status' | 'createdAtIso'>
): Promise<string> {
  const path = 'volunteerApplications';
  try {
    const ref = await addDoc(collection(db, path), {
      userId: uid,
      applicantName: appData.applicantName.slice(0, 80),
      role: appData.role.slice(0, 80),
      city: appData.city.slice(0, 60),
      college: (appData.college || '').slice(0, 120),
      motivation: appData.motivation.slice(0, 600),
      availability: (appData.availability || '').slice(0, 60),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitInquiry(
  uid: string,
  inq: Omit<InquiryItem, 'id' | 'userId' | 'status' | 'createdAtIso'>
): Promise<string> {
  const path = 'inquiries';
  try {
    const ref = await addDoc(collection(db, path), {
      userId: uid,
      inquiryType: inq.inquiryType,
      organization: (inq.organization || '').slice(0, 120),
      contactName: inq.contactName.slice(0, 80),
      city: (inq.city || '').slice(0, 60),
      message: inq.message.slice(0, 800),
      status: 'new',
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserCertificates(uid: string): Promise<CertificateItem[]> {
  const path = 'certificates';
  try {
    const q = query(collection(db, path), where('userId', '==', uid), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uniqueCode: data.uniqueCode,
        userId: data.userId,
        recipientName: data.recipientName,
        title: data.title,
        district: data.district,
        role: data.role,
        issuedBy: data.issuedBy,
        issuedAtIso: isoFromTimestamp(data.issuedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function verifyCertificateByCode(code: string): Promise<CertificateItem | null> {
  const cleanId = code.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleanId) return null;
  const path = `certificates/${cleanId}`;
  try {
    const snap = await getDoc(doc(db, 'certificates', cleanId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: snap.id,
      uniqueCode: data.uniqueCode,
      userId: data.userId,
      recipientName: data.recipientName,
      title: data.title,
      district: data.district,
      role: data.role,
      issuedBy: data.issuedBy,
      issuedAtIso: isoFromTimestamp(data.issuedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAnnouncements(): Promise<AnnouncementItem[]> {
  const path = 'announcements';
  try {
    const q = query(
      collection(db, path),
      where('district', 'in', ['all', 'speak', 'connect', 'build', 'lead']),
      limit(15)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: data.title,
        body: data.body,
        district: data.district,
        authorId: data.authorId,
        createdAtIso: isoFromTimestamp(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// --- Admin Queries & Mutations ---

export async function fetchAdminDashboardData() {
  try {
    const [usersSnap, reqSnap, volSnap, inqSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(50))),
      getDocs(query(collection(db, 'circleRequests'), limit(50))),
      getDocs(query(collection(db, 'volunteerApplications'), limit(50))),
      getDocs(query(collection(db, 'inquiries'), limit(50))),
    ]);

    return {
      users: usersSnap.docs.map((d) => ({ id: d.id, ...d.data() })) as Record<string, unknown>[],
      circleRequests: reqSnap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        createdAtIso: isoFromTimestamp(d.data().createdAt),
      })) as CircleRequestItem[],
      volunteerApplications: volSnap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        createdAtIso: isoFromTimestamp(d.data().createdAt),
      })) as VolunteerApplicationItem[],
      inquiries: inqSnap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        createdAtIso: isoFromTimestamp(d.data().createdAt),
      })) as InquiryItem[],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin-dashboard');
  }
}

export async function adminUpdateDocStatus(
  collectionName: 'circleRequests' | 'volunteerApplications' | 'inquiries',
  docId: string,
  status: string
): Promise<void> {
  const path = `${collectionName}/${docId}`;
  try {
    await updateDoc(doc(db, collectionName, docId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminPublishAnnouncement(
  authorId: string,
  title: string,
  body: string,
  district: 'all' | 'speak' | 'connect' | 'build' | 'lead'
): Promise<void> {
  const path = 'announcements';
  try {
    await addDoc(collection(db, path), {
      title: title.slice(0, 120),
      body: body.slice(0, 500),
      district,
      authorId,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminCreateEvent(
  authorId: string,
  event: Omit<LiveEventItem, 'id' | 'speakerRole'>
): Promise<void> {
  const path = 'events';
  try {
    await addDoc(collection(db, path), {
      title: event.title.slice(0, 120),
      eventType: event.eventType.slice(0, 60),
      city: event.city.slice(0, 60),
      format: event.format,
      skill: event.skill.slice(0, 60),
      dateIso: event.dateIso.slice(0, 40),
      seatsTotal: Math.max(1, Math.min(10000, Math.round(event.seatsTotal))),
      seatsRemaining: Math.max(0, Math.min(event.seatsTotal, Math.round(event.seatsRemaining))),
      speakerName: event.speakerName.slice(0, 80),
      description: event.description.slice(0, 600),
      createdBy: authorId,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminIssueCertificate(
  cert: Omit<CertificateItem, 'id' | 'issuedAtIso'>
): Promise<string> {
  const safeId = cert.uniqueCode.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  const path = `certificates/${safeId}`;
  try {
    await setDoc(doc(db, 'certificates', safeId), {
      uniqueCode: safeId.slice(0, 64),
      userId: cert.userId.slice(0, 128),
      recipientName: cert.recipientName.slice(0, 80),
      title: cert.title.slice(0, 120),
      district: cert.district,
      role: (cert.role || 'Student Builder').slice(0, 80),
      issuedBy: cert.issuedBy.slice(0, 80),
      issuedAt: serverTimestamp(),
    });
    return safeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
