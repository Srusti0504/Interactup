export type ViewId =
  | 'city'
  | 'dashboard'
  | 'lab'
  | 'community'
  | 'builder'
  | 'wrapped'
  | 'admin';

export type DistrictId = 'speak' | 'connect' | 'build' | 'lead';

export type UserRole = 'student' | 'volunteer' | 'chapter_lead' | 'admin';

export interface DistrictInfo {
  id: DistrictId;
  name: string;
  shortName: string;
  accentHex: string;
  badgeText: string;
  promise: string;
  description: string;
  experiences: [string, string, string];
  ctaLabel: string;
  targetView: ViewId;
  unlockRequirement: string;
  unlockXp: number;
  iconName: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  city: string;
  college: string;
  role: UserRole;
  sparkLevel: number;
  sparkXp: number;
  streakWeeks: number;
  comebackShieldsLeft: number;
  growthWord?: string;
  badges: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface PracticeMission {
  id: string;
  title: string;
  district: DistrictId;
  prompts: string[];
  tip: string;
}

export interface ConfidenceReport {
  headline: string;
  openingStrength: string;
  structureNote: string;
  bestQuote: string;
  actionTips: string[];
  growthWord: string;
  clarityScore: number;
  confidenceScore: number;
  aiEnhanced?: boolean;
}

export interface PracticeSessionRecord {
  id: string;
  uid: string;
  mission: string;
  prompt: string;
  durationSec: number;
  mode: 'voice' | 'text';
  wpm: number;
  fillerCount: number;
  pauseCount: number;
  confidenceScore: number;
  clarityScore: number;
  transcript: string;
  bestQuote?: string;
  report?: ConfidenceReport;
  createdAtIso: string;
}

export interface CircleItem {
  id: string;
  name: string;
  focus: string;
  city: string;
  college?: string;
  format: 'online' | 'offline' | 'hybrid';
  commitment: 'weekly' | 'bi-weekly' | 'weekend';
  level: 'beginner' | 'intermediate' | 'advanced';
  schedule: string;
  memberCount: number;
  tags: string[];
  status: 'active' | 'pending';
  isSample?: boolean;
}

export interface CircleRequestItem {
  id: string;
  userId: string;
  requestType: 'join_circle' | 'new_chapter';
  targetName: string;
  city: string;
  college?: string;
  interest?: string;
  note?: string;
  status: 'pending' | 'approved' | 'reviewed';
  createdAtIso: string;
}

export interface LiveEventItem {
  id: string;
  title: string;
  eventType: string;
  city: string;
  format: 'online' | 'offline' | 'hybrid';
  skill: string;
  dateIso: string;
  seatsTotal: number;
  seatsRemaining: number;
  speakerName: string;
  speakerRole: string;
  description: string;
  isSample?: boolean;
}

export interface StartupIdeaItem {
  id: string;
  userId: string;
  founderName: string;
  college?: string;
  city: string;
  oneLiner: string;
  skillsHave: string[];
  skillsNeed: string[];
  availability?: string;
  workStyle?: string;
  stage: 'spark' | 'mvp' | 'pitching' | 'launched';
  createdAtIso: string;
  isSample?: boolean;
}

export interface VolunteerRoleInfo {
  id: string;
  title: string;
  district: DistrictId;
  commitment: string;
  impact: string;
  skillsBuilt: string[];
}

export interface VolunteerApplicationItem {
  id: string;
  userId: string;
  applicantName: string;
  role: string;
  city: string;
  college?: string;
  motivation: string;
  availability?: string;
  status: 'pending' | 'approved' | 'reviewed';
  createdAtIso: string;
}

export interface CertificateItem {
  id: string;
  uniqueCode: string;
  userId: string;
  recipientName: string;
  title: string;
  district: DistrictId;
  role?: string;
  issuedBy: string;
  issuedAtIso: string;
  isSample?: boolean;
}

export interface InquiryItem {
  id: string;
  userId: string;
  inquiryType: 'college_partner' | 'company_partner' | 'contact';
  organization?: string;
  contactName: string;
  city?: string;
  message: string;
  status: 'new' | 'reviewed';
  createdAtIso: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  district: 'all' | DistrictId;
  authorId: string;
  createdAtIso: string;
}

export interface WeeklyMissionItem {
  id: string;
  title: string;
  district: DistrictId;
  xpReward: number;
  completed: boolean;
}

export interface BadgeInfo {
  id: string;
  name: string;
  district: DistrictId;
  description: string;
  requirement: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  detail?: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}
