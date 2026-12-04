export type Role = 'student' | 'professor';
export type Mode = 'free' | 'manual' | 'random';
export type Status = '할 일' | '진행 중' | '완료';
export type Tab = 'overview' | 'rooms' | 'members' | 'board';

export interface User { id: string; name: string; role: Role; displayName?: string; avatar?: string }
export interface ProfileUpdate { displayName: string; avatar: string }
export interface Member { id: string; name: string; team: string; hours: number; skills: string; leader?: boolean; displayName?: string; avatar?: string }
export interface SharedFile { id: string; name: string; size: number; uploader: string; createdAt: number }
export interface ChatChannel { code: string; team: string; peer?: string; faculty?: boolean }
export interface ChatMessage { id: string; sender: string; text: string; createdAt: number; pending?: boolean }
export interface Task {
  id: string;
  title: string;
  details: string;
  reason: string;
  assignee: string;
  due: string;
  hours: number;
  status: Status;
  createdBy?: string;
  creatorName?: string;
  groupId?: string;
  allTeams?: boolean;
  files?: SharedFile[];
  submission?: { text: string; body?: string; submittedAt: number; submittedBy?: string; updatedAt?: number; attachments?: {id:string; inline:boolean; key?:string}[] };
}
export interface Team { id: string; name: string; tasks: Task[]; draft: Task[] | null; files?: SharedFile[] }
export interface Room {
  title: string;
  code: string;
  invite?: string;
  instructorId?: string;
  assignment: string;
  deadline: string;
  type: 'class' | 'independent';
  mode: Mode;
  teacher: boolean;
  owner: boolean;
  self: Member | null;
  members: Member[];
  teams: Team[];
  options: Pick<Team, 'id' | 'name'>[];
  profiles?: Record<string, Partial<ProfileUpdate>>;
}
export interface Store {
  demo: boolean;
  watch(listener: (user: User | null, rooms: Room[], error?: string) => void): () => void;
  login(data: AuthRequest): Promise<void>;
  logout(): Promise<void>;
  updateProfile(data: ProfileUpdate): Promise<void>;
  deleteAccount(password: string): Promise<void>;
  watchChat(channel: ChatChannel, listener: (messages: ChatMessage[], error?: string) => void): () => void;
  sendChat(channel: ChatChannel, text: string): Promise<void>;
  watchChatReads(channel: ChatChannel, listener: (reads: Record<string, number>) => void): () => void;
  markChatRead(channel: ChatChannel, through: number): Promise<void>;
  command(action: string, data: Record<string, unknown>): Promise<{ code: string; profiles?: Record<string, Partial<ProfileUpdate>>; content?: string; instructorId?: string }>;
}
export interface AuthRequest {
  role: Role;
  method: 'email' | 'school' | 'demo';
  signup: boolean;
  email?: string;
  password?: string;
  name?: string;
  school?: string;
  department?: string;
  schoolId?: string;
}
export const dateLabel = (date: string) => date ? date.replaceAll('-', '.') : '미정';
export const membersOf = (room: Room, team: Team) => room.members.filter(member => member.team === team.id);
export const isTeamLeader = (room: Room, member: Member) =>
  !!member.team && (member.leader ?? (room.members.find(entry => entry.team === member.team)?.id === member.id));
export const canManage = (room: Room, team: Team, user: User) =>
  room.owner || (room.type === 'class' && membersOf(room, team).some(member => member.id === user.id && isTeamLeader(room, member)));
export const displayName = (member?: Pick<Member, 'displayName' | 'name'>) => member?.displayName || member?.name || '미배정';
export const memberName = (room: Room, id: string) => displayName(room.members.find(member => member.id === id));
export const taskCreator = (room: Room, task: Task) =>
  room.members.find(member=>member.id===task.createdBy) ??
  {name:task.creatorName || '기록 없음', ...(task.createdBy ? room.profiles?.[task.createdBy] : undefined)};
const clock = new Intl.DateTimeFormat('ko-KR', {
  timeZone:'Asia/Seoul', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23'
});
export const dateTimeLabel = (value: number) => clock.format(value);
export const completed = (tasks: Task[]) => tasks.filter(task => task.status === '완료').length;
export const completion = (tasks: Task[]) => tasks.length ? Math.round(completed(tasks) / tasks.length * 100) : 0;
export const errorMessage = (error: unknown) => error instanceof Error ? error.message : '잠시 후 다시 시도하세요.';
