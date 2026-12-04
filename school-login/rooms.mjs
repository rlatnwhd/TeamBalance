import { makeRoom, newClassInvite, normalizeCode, prepareSharedFiles, removeRoomMember, roomView, taskFileIds, updateRoom, validClassInvite, validCode } from '../functions/domain.mjs';

export const roomWriterUid = '__teambalance_room_writer';
const actions = new Set(['create','join','issueInvite','assignment','profile','policy','assign','choose','shuffle','submitTask','task','deleteTask','removeTaskFile','confirm','discard','transferLeader','uploadFile','removeFile','downloadFile','memberProfiles']);

function encode(value) {
  if (value === null) return {nullValue:null};
  if (Array.isArray(value)) return {arrayValue:{values:value.map(encode)}};
  if (typeof value === 'object') return {mapValue:{fields:encodeFields(value)}};
  if (typeof value === 'string') return {stringValue:value};
  if (typeof value === 'boolean') return {booleanValue:value};
  return Number.isSafeInteger(value) ? {integerValue:String(value)} : {doubleValue:value};
}

const encodeFields = object => Object.fromEntries(Object.entries(object).map(([key,value])=>[key,encode(value)]));

function decode(value) {
  if ('nullValue' in value) return null;
  if (value.arrayValue) return (value.arrayValue.values ?? []).map(decode);
  if (value.mapValue) return decodeFields(value.mapValue.fields);
  if ('integerValue' in value) return Number(value.integerValue);
  return value.stringValue ?? value.booleanValue ?? value.doubleValue;
}

const decodeFields = fields => Object.fromEntries(Object.entries(fields ?? {}).map(([key,value])=>[key,decode(value)]));

const write = (database,path,value,previous) => ({
  update:{name:database.root+'/'+path,fields:encodeFields(value)},
  ...(previous===undefined ? {} : {currentDocument:previous ? {updateTime:previous.updateTime} : {exists:false}})
});
const remove = (database,path,previous) => ({
  delete:database.root+'/'+path,...(previous ? {currentDocument:{updateTime:previous.updateTime}} : {})
});
const members = room=>new Set([room.owner,...room.members.map(entry=>entry.id)]);
const progress = (database,room,uid)=>write(database,'accounts/'+uid+'/rooms/'+room.code,roomView(room,uid));
const filePath = (code,id)=>'rooms/'+code+'/files/'+id;

export async function roomCommand(input, uid, verified, database) {
  if (!actions.has(input?.action)) return {status:400,error:'지원하지 않는 작업이에요.'};
  const account = await database.read('accounts/'+uid);
  const user = account && decodeFields(account.fields);
  if (!user || user.id!==uid || !['student','professor'].includes(user.role)) {
    return {status:403,error:'회원가입을 먼저 완료해 주세요.'};
  }
  if (user.role==='professor' && !verified) return {status:403,error:'이메일 인증을 마친 뒤 다시 로그인하세요.'};
  const {action,...data} = input;
  const enteredCode = normalizeCode(data.code);
  const invite = action==='join' && validClassInvite(enteredCode);
  const linked = invite ? await database.read('classInvites/'+enteredCode) : null;
  const code = invite ? linked?.fields?.code?.stringValue ?? '' : enteredCode;
  if (action!=='create' && !validCode(code)) return {status:400,error:'초대 코드를 다시 확인해 주세요.'};

  if (action==='memberProfiles' || action==='downloadFile') {
    const document = await database.read('rooms/'+code);
    const room = document && decodeFields(document.fields);
    const view = room && roomView(room,uid);
    if (!view) return {status:403,error:'이 방에 접근할 수 없어요.'};
    if (action==='memberProfiles') {
      const creatorVisible = view.teams.some(team=>team.tasks.some(task=>task.createdBy===room.owner));
      const ids = new Set(view.members.map(member=>member.id));
      if (creatorVisible) ids.add(room.owner);
      ids.delete(uid);
      const records = await database.profiles([...ids]);
      return {status:200,profiles:Object.fromEntries(records.map(record=>[record.name.split('/').at(-1),decodeFields(record.fields)]))};
    }
    const team = view.teams.find(team=>team.id===data.team);
    const file = team?.files?.find(entry=>entry.id===data.file) ??
      team?.tasks.flatMap(task=>task.files ?? []).find(entry=>entry.id===data.file);
    const blob = file && await database.read(filePath(code,file.id));
    return blob ? {status:200,content:decodeFields(blob.fields).content} : {status:404,error:'파일을 찾을 수 없어요.'};
  }
  let uploads = [];
  if (['uploadFile','submitTask','task'].includes(action)) {
    try {
      uploads = prepareSharedFiles(action==='uploadFile' ? [data] : data.attachments ?? []);
    } catch {
      return {status:400,error:'파일은 최대 3개, 각각 600KB 이하로 첨부할 수 있어요.'};
    }
    if (action==='uploadFile') Object.assign(data,uploads[0]);
    else data.attachments = uploads;
  }
  for (let attempt=0;attempt<4;attempt++) {
    const access = await database.read('roomAccess/'+uid);
    if (access?.fields?.blocked?.booleanValue) return {status:409,error:'회원탈퇴 처리가 진행 중인 계정이에요.'};
    const previous = action==='create' ? null : await database.read('rooms/'+code);
    if (action!=='create' && !previous) return {status:404,error:'이 초대 코드로 참여할 수 있는 방을 찾지 못했어요.'};
    let room;
    let issued;
    let previousFiles;
    try {
      if (previous) {
        room = decodeFields(previous.fields);
        if (action==='deleteTask' || action==='removeTaskFile') previousFiles = taskFileIds(room);
        if (action==='join' && room.type==='class' && (!invite || room.invite!==enteredCode)) {
          return {status:404,error:'교수에게 받은 새 수업방 초대 코드를 입력해 주세요.'};
        }
        if (action==='issueInvite') {
          if (room.type!=='class' || room.owner!==uid) return {status:403,error:'수업을 만든 교수만 초대 코드를 발급할 수 있어요.'};
          if (room.invite) return {status:200,code:room.code};
          room.invite = issued = newClassInvite();
        } else updateRoom(room,user,action,data);
      } else {
        room = makeRoom(user,data);
        if (room.type==='class') room.invite = issued = newClassInvite();
      }
    } catch (error) {
      return {status:400,error:error?.constructor===Error ? error.message : '입력한 내용을 다시 확인해 주세요.'};
    }
    room.revision++;
    if (new TextEncoder().encode(JSON.stringify(room)).length>650000) {
      return {status:400,error:'이 방에 저장할 수 있는 자료 용량을 초과했어요.'};
    }
    const writes = [write(database,'rooms/'+room.code,room,previous),...Array.from(members(room),member=>progress(database,room,member))];
    if (issued) writes.push(write(database,'classInvites/'+issued,{code:room.code},null));
    for (const file of uploads) writes.push(write(database,filePath(code,file.file),{content:file.content},null));
    if (action==='removeFile') writes.push(remove(database,filePath(code,data.file)));
    if (previousFiles) {
      for (const file of taskFileIds(room)) previousFiles.delete(file);
      for (const file of previousFiles) writes.push(remove(database,filePath(code,file)));
    }
    if (action==='create' || action==='join') writes.push(write(database,'roomAccess/'+uid,{blocked:false},access));
    if (await database.commit(writes)) return {status:200,code:room.code};
  }
  return {status:409,error:'다른 변경과 겹쳤어요. 잠시 후 다시 시도해 주세요.'};
}

export async function prepareAccountDeletion(uid,database) {
  const accessPath = 'roomAccess/'+uid;
  for (let attempt=0;attempt<4;attempt++) {
    const access = await database.read(accessPath);
    if (access?.fields?.blocked?.booleanValue || await database.commit([write(database,accessPath,{blocked:true},access)])) {
      const links = await database.list('accounts/'+uid+'/rooms',3);
      for (const link of links) {
        const code = link.name.split('/').at(-1);
        const roomPath = 'rooms/'+code;
        const linkPath = 'accounts/'+uid+'/rooms/'+code;
        const previous = await database.read(roomPath);
        const room = previous && decodeFields(previous.fields);
        let writes = [remove(database,linkPath)];
        if (room && members(room).has(uid)) {
          const participants = members(room);
          if (removeRoomMember(room,uid)) {
            room.revision++;
            writes.push(write(database,roomPath,room,previous),...Array.from(members(room),member=>progress(database,room,member)));
          } else {
            writes = [remove(database,roomPath,previous),...Array.from(participants,member=>remove(database,'accounts/'+member+'/rooms/'+code))];
            if (room.invite) writes.push(remove(database,'classInvites/'+room.invite));
            for (const file of taskFileIds(room)) writes.push(remove(database,filePath(code,file)));
            for (const team of room.teams) {
              for (const file of team.files ?? []) writes.push(remove(database,filePath(code,file.id)));
            }
          }
        }
        if (!await database.commit(writes)) return false;
      }
      return links.length===0;
    }
  }
  return false;
}

export async function finishAccountDeletion(uid,database) {
  return database.commit([remove(database,'accounts/'+uid),remove(database,'roomAccess/'+uid)]);
}
