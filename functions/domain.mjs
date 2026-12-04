export const statuses = ['할 일', '진행 중', '완료'];
export const modes = { free: '자유 선택', manual: '교수 직접 배정', random: '랜덤 배정' };
const clean = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
const check = (ok, message) => { if (!ok) throw new Error(message); };
const number = (value, min, max) => Math.min(max, Math.max(min, Number(value) || min));
const group = id => ({ id, name: id === 't1' ? '1팀' : id.slice(1) + '팀', tasks: [], draft: null });
const roomCode = (length=10) => Array.from(crypto.getRandomValues(new Uint8Array(length)), n => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32]).join('');
export const newClassInvite = () => roomCode(14);
export const validClassInvite = code => /^[A-Z2-9]{14}$/.test(code);
export const validCode = code => /^[A-Z2-9]{10}$/.test(code);
export const normalizeCode = code => clean(code, 32).toUpperCase().replace(/[\s-]/g, '');
export const maxSharedFileBytes = 600 * 1024;
export const maxSharedFiles = 12;
export const maxSubmissionFiles = 3;

export function matchingTaskCopies(room, task) {
  if (task.groupId) return room.teams.flatMap(team=>team.tasks.filter(entry=>entry.groupId===task.groupId));
  if (!task.createdBy || task.assignee || room.teams.length<2) return [];
  const candidates = room.teams.map(team=>team.tasks.filter(entry=>!entry.groupId && !entry.assignee &&
    ['title','details','hours','due','createdBy'].every(key=>entry[key]===task[key])));
  return candidates.every(entries=>entries.length===1) ? candidates.flat() : [];
}

export function taskFileIds(room) {
  return new Set(room.teams.flatMap(team=>team.tasks.flatMap(task=>(task.files ?? []).map(file=>file.id))));
}

function addTaskFiles(task, files, uid) {
  const previous = task.files ?? [];
  check(previous.length+files.length<=maxSubmissionFiles,'업무에 파일을 최대 3개까지 첨부할 수 있어요.');
  if (files.length) task.files = [...previous,...files.map(file=>{
    const name = clean(file.name,160);
    check(name,'업무 첨부 파일의 이름을 확인해 주세요.');
    return {id:file.file,name,size:file.size,uploader:uid,createdAt:file.createdAt};
  })];
}

export function prepareSharedFiles(inputs) {
  check(Array.isArray(inputs) && inputs.length <= maxSubmissionFiles, '파일은 한 번에 최대 3개까지 첨부할 수 있어요.');
  return inputs.map(({name,size,content,inline,key})=>{
    check(typeof content==='string' && content.length<=Math.ceil(maxSharedFileBytes/3)*4 &&
      /^[A-Za-z0-9+/]+={0,2}$/.test(content) && atob(content).length===size, '600KB 이하의 파일을 첨부해 주세요.');
    return {file:crypto.randomUUID(), createdAt:Date.now(), name, size, content, inline:inline===true,
      key:typeof key==='string' && /^[\da-f-]{36}$/.test(key) ? key : ''};
  });
}

export function makeRoom(user, data, code = roomCode()) {
  const title = clean(data.title, 100);
  const assignment = clean(data.assignment, 12000);
  check(title && assignment, '방 이름과 과제 안내문을 입력하세요.');
  const classroom = user.role === 'professor';
  const count = classroom ? Math.floor(number(data.count, 2, 12)) : 1;
  return {
    code, title, assignment, deadline: clean(data.deadline, 10), owner: user.id,
    type: classroom ? 'class' : 'independent', mode: classroom && Object.hasOwn(modes, data.mode) ? data.mode : 'free',
    members: classroom ? [] : [{id:user.id, name:user.name, team:'t1', hours:5, skills:''}],
    teams: Array.from({length:count}, (_, index) => group('t' + (index + 1))),
    revision: 0
  };
}

function teamLeader(room, teamId) {
  const teammates = room.members.filter(member => member.team === teamId);
  const appointed = room.type === 'independent' ? room.owner : room.teamLeaders?.[teamId];
  return teammates.find(member => member.id === appointed) ?? teammates[0];
}

export function roomView(room, uid) {
  const owner = room.owner === uid;
  const teacher = owner && room.type === 'class';
  const self = room.members.find(member => member.id === uid);
  if (!owner && !self) return null;
  const teams = room.teams.filter(team => teacher || team.id === self?.team);
  const members = room.members.filter(member => teacher || member.id === uid || (self?.team && member.team === self.team));
  return {
    code: room.code, title: room.title, assignment: room.assignment, deadline: room.deadline,
    type: room.type, mode: room.mode, owner, teacher, self: self || null, teams,
    ...(room.type==='class' && {instructorId:room.owner}),
    ...(teacher && room.invite ? {invite:room.invite} : {}),
    members: members.map(member => ({...member, leader: !!member.team && teamLeader(room, member.team)?.id === member.id})),
    options: room.teams.map(({id,name}) => ({id,name}))
  };
}

export function canPlan(room, uid, teamId) {
  return room.owner === uid || (room.type === 'class' && teamLeader(room, teamId)?.id === uid);
}

export function removeRoomMember(room, uid) {
  room.members = room.members.filter(member=>member.id!==uid);
  for (const [team, leader] of Object.entries(room.teamLeaders ?? {})) {
    if (leader === uid) delete room.teamLeaders[team];
  }
  if (room.owner===uid) {
    if (room.type==='class' || !room.members.length) return null;
    room.owner = room.members[0].id;
  }
  for (const team of room.teams) {
    if (team.draft?.some(task=>task.assignee===uid)) team.draft = null;
    for (const task of team.tasks) if (task.assignee===uid) task.assignee = '';
  }
  return room;
}

export function updateRoom(room, user, action, data) {
  const owner = room.owner === user.id;
  const teacher = owner && room.type === 'class';
  const self = room.members.find(m => m.id === user.id);
  const team = room.teams.find(t => t.id === data.team);
  if (action === 'join') {
    check(user.role === 'student' || owner, '학생 계정으로 참여하세요.');
    if (owner || self) return;
    check(room.members.length < 60, '이 방의 참여 인원이 가득 찼어요.');
    room.members.push({id:user.id, name:user.name, team:room.type === 'independent' ? 't1' : '', hours:5, skills:''});
    return;
  }
  check(owner || self, '방에 참여해야 합니다.');
  if (action === 'uploadFile' || action === 'removeFile') {
    check(team && (teacher || self?.team === team.id), '이 팀의 자료실에 접근할 수 없어요.');
    const files = team.files ??= [];
    if (action === 'uploadFile') {
      const name = clean(data.name, 160);
      check(name && Number.isInteger(data.size) && data.size > 0 && data.size <= maxSharedFileBytes, '600KB 이하의 파일을 선택해 주세요.');
      check(files.length < maxSharedFiles, '팀마다 파일을 최대 12개까지 올릴 수 있어요.');
      files.unshift({id:data.file, name, size:data.size, uploader:user.id, createdAt:data.createdAt});
    } else {
      const index = files.findIndex(file => file.id === data.file);
      check(index >= 0, '이미 삭제된 파일이에요.');
      check(files[index].uploader === user.id, '자료를 올린 사람만 삭제할 수 있어요.');
      files.splice(index, 1);
      for (const task of team.tasks) {
        if (task.submission?.attachments) task.submission.attachments = task.submission.attachments.filter(entry=>entry.id!==data.file);
      }
    }
  } else if (action === 'transferLeader') {
    check(self?.team && teamLeader(room, self.team)?.id === user.id, '현재 팀장만 팀장 권한을 넘길 수 있어요.');
    const next = room.members.find(member => member.id === data.member && member.team === self.team && member.id !== user.id);
    check(next, '같은 팀의 다른 팀원을 선택해 주세요.');
    if (room.type === 'independent') room.owner = next.id;
    else (room.teamLeaders ??= {})[self.team] = next.id;
  } else if (action === 'assignment') {
    check(owner, '교수 또는 팀장만 과제를 수정할 수 있어요.');
    const assignment = clean(data.assignment, 12000);
    check(assignment, '과제 안내문을 입력하세요.');
    room.assignment = assignment;
    room.deadline = clean(data.deadline, 10);
  } else if (action === 'profile') {
    check(self, '팀원 프로필을 수정할 수 없어요.');
    self.hours = number(data.hours, 0.5, 80);
    self.skills = clean(data.skills, 180);
  } else if (action === 'policy') {
    check(teacher && Object.hasOwn(modes, data.mode), '교수만 팀 배정 방식을 변경할 수 있어요.');
    const count = data.count===undefined ? room.teams.length : Number(data.count);
    check(Number.isInteger(count) && count>=2 && count<=12, '팀 수는 2~12개로 설정해 주세요.');
    const removed = room.teams.slice(count);
    check(removed.every(team=>!team.tasks.length && !team.draft && !team.files?.length &&
      !room.members.some(member=>member.team===team.id)), '줄이려는 팀에 학생, 업무 또는 자료가 있어요. 먼저 해당 팀을 비워 주세요.');
    let serial = room.teamSerial ?? Math.max(...room.teams.map(team=>Number(team.id.slice(1))));
    room.teams = room.teams.slice(0,count);
    while (room.teams.length<count) {
      room.teams.push({...group('t'+ ++serial),name:(room.teams.length+1)+'팀'});
    }
    room.teamSerial = serial;
    for (const team of removed) if (room.teamLeaders) delete room.teamLeaders[team.id];
    room.mode = data.mode;
  } else if (action === 'task' && (data.scope === 'all' || data.scope === 'selected')) {
    check(teacher && !data.id, '담당 교수만 여러 팀에 새 업무를 등록할 수 있어요.');
    let targets = room.teams;
    if (data.scope==='selected') {
      check(Array.isArray(data.targetTeams) && data.targetTeams.length>0,'업무를 전달할 팀을 선택해 주세요.');
      const ids = new Set(data.targetTeams);
      targets = room.teams.filter(team=>ids.has(team.id));
      check(ids.size===targets.length,'이미 삭제된 팀이 있어요. 팀을 다시 선택해 주세요.');
    }
    check(targets.every(team=>team.tasks.length<40), '업무가 40개인 팀이 있어요. 해당 팀의 업무를 정리한 뒤 다시 시도해 주세요.');
    check(taskFileIds(room).size+(data.attachments?.length ?? 0)<=100,'수업방의 업무 첨부 파일은 최대 100개까지 보관할 수 있어요.');
    const group = targets.length>1 ? {groupId:crypto.randomUUID(), allTeams:data.scope==='all' || targets.length===room.teams.length} : {};
    for (const team of targets) {
      const [entry] = validateTasks([{...data,assignee:targets.length===1 ? data.assignee : ''}],room,team.id,true);
      const task = {...entry,...group,createdBy:user.id,creatorName:user.name};
      addTaskFiles(task,data.attachments ?? [],user.id);
      team.tasks.push(task);
    }
  } else if (action === 'assign' || action === 'choose' || action === 'shuffle') {
    const move = (member, target) => {
      const previous = room.teams.find(t => t.id === member.team);
      if (previous && previous.id !== target) {
        if (room.teamLeaders?.[previous.id] === member.id) delete room.teamLeaders[previous.id];
        for (const task of previous.tasks) {
          if (task.assignee!==member.id) continue;
          if (task.submission) task.submission.submittedBy ??= member.id;
          task.assignee = '';
        }
        previous.draft = null;
      }
      if (target !== member.team) {
        const next = room.teams.find(t => t.id === target);
        if (next) next.draft = null;
      }
      member.team = target;
    };
    if (action === 'choose') {
      check(self && team && room.type === 'class' && room.mode === 'free', '자유 선택 방식에서만 팀을 선택할 수 있어요.');
      move(self, team.id);
    } else if (action === 'assign') {
      check(teacher && room.mode==='manual' && (team || data.team === ''), '교수 직접 배정 방식에서 팀원을 배정할 수 있어요.');
      const member = room.members.find(m => m.id === data.member);
      check(member, '팀원을 찾을 수 없어요.');
      move(member, team?.id || '');
    } else {
      check(teacher && room.mode === 'random' && room.members.length, '랜덤 배정 방식과 참여 학생이 필요해요.');
      const shuffled = [...room.members];
      const random = crypto.getRandomValues(new Uint32Array(shuffled.length));
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = random[i] % (i + 1);
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      shuffled.forEach((member, index) => move(member, room.teams[index % room.teams.length].id));
    }
  } else {
    check(team && (teacher || self?.team === team.id), '이 팀에 접근할 수 없어요.');
    const task = team.tasks.find(t => t.id === data.id);
    if (action === 'submitTask') {
      const previous = task?.submission;
      const submitter = previous?.submittedBy || task?.assignee;
      check(task && (previous ? submitter===user.id : self?.team===team.id && (!task.assignee || task.assignee===user.id)), '업무를 맡은 사람만 제출하거나 수정할 수 있어요.');
      check(Boolean(previous) === (data.edit === 'true'), previous ? '제출 내용 수정으로 다시 열어 주세요.' : '아직 제출한 내용이 없어요.');
      const text = typeof data.text === 'string' ? data.text.trim() : '';
      const body = typeof data.body === 'string' ? data.body : '';
      check(body.length<=8000, '서식을 줄인 뒤 다시 제출해 주세요.');
      const files = data.attachments ?? [];
      const attachments = previous?.attachments ?? [];
      check(attachments.length+files.length <= maxSubmissionFiles, '제출 파일은 최대 3개까지 첨부할 수 있어요.');
      check((text || files.length || attachments.length) && text.length <= 1500, '제출 내용을 1,500자 이내로 작성하거나 파일을 첨부해 주세요.');
      for (const file of files) updateRoom(room,user,'uploadFile',{...file,team:team.id});
      task.submission = {text, body, submittedBy:user.id, submittedAt:previous?.submittedAt ?? Date.now(),
        ...(previous && {updatedAt:Date.now()}), attachments:[...attachments,...files.map(file=>({id:file.file,inline:file.inline,key:file.key}))]};
      task.status = statuses[2];
      return;
    }
    check(canPlan(room, user.id, team.id), '팀장이나 교수만 분담을 관리할 수 있어요.');
    const bulk = (action==='task' || action==='deleteTask' || action==='removeTaskFile') && task &&
      (task.groupId || data.scope==='matching');
    let copies = task ? [task] : [];
    if (bulk) {
      check(teacher && (task.groupId || task.createdBy===user.id),'전체 팀 업무는 담당 교수만 변경할 수 있어요.');
      copies = matchingTaskCopies(room,task);
      check(copies.length>0,'내용이 일치하는 팀별 업무를 찾지 못했어요.');
    }
    if (action === 'deleteTask') {
      check(task, '이미 삭제되었거나 찾을 수 없는 업무예요.');
      for (const target of bulk ? room.teams : [team]) target.tasks = target.tasks.filter(entry=>!copies.includes(entry));
    } else if (action === 'removeTaskFile') {
      check(task?.files?.some(file=>file.id===data.file),'이미 삭제되었거나 찾을 수 없는 첨부 파일이에요.');
      for (const entry of copies) entry.files = (entry.files ?? []).filter(file=>file.id!==data.file);
    } else if (action === 'task') {
      check(taskFileIds(room).size+(data.attachments?.length ?? 0)<=100,'방의 업무 첨부 파일은 최대 100개까지 보관할 수 있어요.');
      check(!data.id || task, '이미 삭제되었거나 찾을 수 없는 업무예요.');
      const details = validateTasks([{...data,...(bulk && {assignee:''})}], room, team.id, true)[0];
      if (task) {
        const groupId = bulk ? task.groupId ?? crypto.randomUUID() : undefined;
        if (!bulk) check(!task.submission || task.assignee === details.assignee,'이미 제출된 업무의 담당자는 변경할 수 없어요.');
        for (const entry of copies) {
          if (groupId) Object.assign(entry,{groupId,title:details.title,details:details.details,hours:details.hours});
          else Object.assign(entry,{...details,id:entry.id,status:entry.status});
          addTaskFiles(entry,data.attachments ?? [],user.id);
        }
      }
      else {
        check(team.tasks.length < 40, '업무는 팀당 40개까지 등록할 수 있어요.');
        const entry = {...details,createdBy:user.id,creatorName:user.name};
        addTaskFiles(entry,data.attachments ?? [],user.id);
        team.tasks.push(entry);
      }
    } else if (action === 'confirm') {
      check(team.draft && Array.isArray(data.tasks) && data.tasks.length === team.draft.length &&
        new Set(data.tasks.map(t => t.id)).size === team.draft.length &&
        data.tasks.every(t => team.draft.some(draft => draft.id === t.id)), '먼저 현재 분담안을 생성하세요.');
      check(team.tasks.length + data.tasks.length <= 40, '업무는 팀당 40개까지 등록할 수 있어요.');
      team.tasks.push(...validateTasks(data.tasks, room, team.id).map(entry=>({...entry, createdBy:user.id, creatorName:user.name})));
      team.draft = null;
    } else if (action === 'discard') {
      team.draft = null;
    } else {
      throw new Error('지원하지 않는 작업입니다.');
    }
  }
}

export function validateTasks(tasks, room, teamId, manual = false) {
  check(Array.isArray(tasks) && tasks.length > 0 && tasks.length <= 12, '분담안 업무 수를 확인하세요.');
  const names = new Set();
  return tasks.map(task => {
    const title = clean(task.title, 100);
    const assignee = clean(task.assignee, 160);
    const hours = Number(task.hours);
    check(title && !names.has(title) && Number.isFinite(hours) && hours >= 0.5 && hours <= 80, '업무명과 예상 시간을 확인하세요.');
    check((manual && !assignee) || room.members.some(m => m.team === teamId && m.id === assignee), '팀에 속한 담당자를 선택하세요.');
    names.add(title);
    return { id:crypto.randomUUID(), title, assignee, hours:Math.round(hours*2)/2, status:statuses[0],
      details:clean(task.details, 300), reason:clean(task.reason, 200), due:room.deadline };
  });
}
