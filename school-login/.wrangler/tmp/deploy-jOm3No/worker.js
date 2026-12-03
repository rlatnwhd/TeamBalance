var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// ../functions/domain.mjs
var statuses = ["\uD560 \uC77C", "\uC9C4\uD589 \uC911", "\uC644\uB8CC"];
var modes = { free: "\uC790\uC720 \uC120\uD0DD", manual: "\uAD50\uC218 \uC9C1\uC811 \uBC30\uC815", random: "\uB79C\uB364 \uBC30\uC815" };
var clean = /* @__PURE__ */ __name((value, limit) => typeof value === "string" ? value.trim().slice(0, limit) : "", "clean");
var check = /* @__PURE__ */ __name((ok, message) => {
  if (!ok) throw new Error(message);
}, "check");
var number = /* @__PURE__ */ __name((value, min, max) => Math.min(max, Math.max(min, Number(value) || min)), "number");
var group = /* @__PURE__ */ __name((id) => ({ id, name: id === "t1" ? "1\uD300" : id.slice(1) + "\uD300", tasks: [], draft: null }), "group");
var roomCode = /* @__PURE__ */ __name(() => Array.from(crypto.getRandomValues(new Uint8Array(10)), (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32]).join(""), "roomCode");
var validCode = /* @__PURE__ */ __name((code) => /^[A-Z2-9]{10}$/.test(code), "validCode");
var normalizeCode = /* @__PURE__ */ __name((code) => clean(code, 32).toUpperCase().replace(/[\s-]/g, ""), "normalizeCode");
var maxSharedFileBytes = 600 * 1024;
var maxSharedFiles = 12;
function makeRoom(user, data, code = roomCode()) {
  const title = clean(data.title, 100);
  const assignment = clean(data.assignment, 12e3);
  check(title && assignment, "\uBC29 \uC774\uB984\uACFC \uACFC\uC81C \uC548\uB0B4\uBB38\uC744 \uC785\uB825\uD558\uC138\uC694.");
  const classroom = user.role === "professor";
  const count = classroom ? Math.floor(number(data.count, 2, 12)) : 1;
  return {
    code,
    title,
    assignment,
    deadline: clean(data.deadline, 10),
    owner: user.id,
    type: classroom ? "class" : "independent",
    mode: classroom && Object.hasOwn(modes, data.mode) ? data.mode : "free",
    members: classroom ? [] : [{ id: user.id, name: user.name, team: "t1", hours: 5, skills: "" }],
    teams: Array.from({ length: count }, (_, index) => group("t" + (index + 1))),
    revision: 0
  };
}
__name(makeRoom, "makeRoom");
function teamLeader(room, teamId) {
  const teammates = room.members.filter((member) => member.team === teamId);
  const appointed = room.type === "independent" ? room.owner : room.teamLeaders?.[teamId];
  return teammates.find((member) => member.id === appointed) ?? teammates[0];
}
__name(teamLeader, "teamLeader");
function roomView(room, uid) {
  const owner = room.owner === uid;
  const teacher = owner && room.type === "class";
  const self = room.members.find((member) => member.id === uid);
  if (!owner && !self) return null;
  const teams = room.teams.filter((team) => teacher || team.id === self?.team);
  const members2 = room.members.filter((member) => teacher || member.id === uid || self?.team && member.team === self.team);
  return {
    code: room.code,
    title: room.title,
    assignment: room.assignment,
    deadline: room.deadline,
    type: room.type,
    mode: room.mode,
    owner,
    teacher,
    self: self || null,
    teams,
    members: members2.map((member) => ({ ...member, leader: !!member.team && teamLeader(room, member.team)?.id === member.id })),
    options: room.teams.map(({ id, name }) => ({ id, name }))
  };
}
__name(roomView, "roomView");
function canPlan(room, uid, teamId) {
  return room.owner === uid || room.type === "class" && teamLeader(room, teamId)?.id === uid;
}
__name(canPlan, "canPlan");
function removeRoomMember(room, uid) {
  room.members = room.members.filter((member) => member.id !== uid);
  for (const [team, leader] of Object.entries(room.teamLeaders ?? {})) {
    if (leader === uid) delete room.teamLeaders[team];
  }
  if (room.owner === uid) {
    if (room.type === "class" || !room.members.length) return null;
    room.owner = room.members[0].id;
  }
  for (const team of room.teams) {
    if (team.draft?.some((task) => task.assignee === uid)) team.draft = null;
    for (const task of team.tasks) if (task.assignee === uid) task.assignee = "";
  }
  return room;
}
__name(removeRoomMember, "removeRoomMember");
function updateRoom(room, user, action, data) {
  const owner = room.owner === user.id;
  const teacher = owner && room.type === "class";
  const self = room.members.find((m) => m.id === user.id);
  const team = room.teams.find((t) => t.id === data.team);
  if (action === "join") {
    check(user.role === "student" || owner, "\uD559\uC0DD \uACC4\uC815\uC73C\uB85C \uCC38\uC5EC\uD558\uC138\uC694.");
    if (owner || self) return;
    check(room.members.length < 60, "\uC774 \uBC29\uC758 \uCC38\uC5EC \uC778\uC6D0\uC774 \uAC00\uB4DD \uCC3C\uC5B4\uC694.");
    room.members.push({ id: user.id, name: user.name, team: room.type === "independent" ? "t1" : "", hours: 5, skills: "" });
    return;
  }
  check(owner || self, "\uBC29\uC5D0 \uCC38\uC5EC\uD574\uC57C \uD569\uB2C8\uB2E4.");
  if (action === "uploadFile" || action === "removeFile") {
    check(team && (teacher || self?.team === team.id), "\uC774 \uD300\uC758 \uC790\uB8CC\uC2E4\uC5D0 \uC811\uADFC\uD560 \uC218 \uC5C6\uC5B4\uC694.");
    const files = team.files ??= [];
    if (action === "uploadFile") {
      const name = clean(data.name, 160);
      check(name && Number.isInteger(data.size) && data.size > 0 && data.size <= maxSharedFileBytes, "600KB \uC774\uD558\uC758 \uD30C\uC77C\uC744 \uC120\uD0DD\uD574 \uC8FC\uC138\uC694.");
      check(files.length < maxSharedFiles, "\uD300\uB9C8\uB2E4 \uD30C\uC77C\uC744 \uCD5C\uB300 12\uAC1C\uAE4C\uC9C0 \uC62C\uB9B4 \uC218 \uC788\uC5B4\uC694.");
      files.unshift({ id: data.file, name, size: data.size, uploader: user.id, createdAt: data.createdAt });
    } else {
      const index = files.findIndex((file) => file.id === data.file);
      check(index >= 0, "\uC774\uBBF8 \uC0AD\uC81C\uB41C \uD30C\uC77C\uC774\uC5D0\uC694.");
      check(files[index].uploader === user.id, "\uC790\uB8CC\uB97C \uC62C\uB9B0 \uC0AC\uB78C\uB9CC \uC0AD\uC81C\uD560 \uC218 \uC788\uC5B4\uC694.");
      files.splice(index, 1);
    }
  } else if (action === "transferLeader") {
    check(self?.team && teamLeader(room, self.team)?.id === user.id, "\uD604\uC7AC \uD300\uC7A5\uB9CC \uD300\uC7A5 \uAD8C\uD55C\uC744 \uB118\uAE38 \uC218 \uC788\uC5B4\uC694.");
    const next = room.members.find((member) => member.id === data.member && member.team === self.team && member.id !== user.id);
    check(next, "\uAC19\uC740 \uD300\uC758 \uB2E4\uB978 \uD300\uC6D0\uC744 \uC120\uD0DD\uD574 \uC8FC\uC138\uC694.");
    if (room.type === "independent") room.owner = next.id;
    else (room.teamLeaders ??= {})[self.team] = next.id;
  } else if (action === "assignment") {
    check(owner, "\uAD50\uC218 \uB610\uB294 \uD300\uC7A5\uB9CC \uACFC\uC81C\uB97C \uC218\uC815\uD560 \uC218 \uC788\uC5B4\uC694.");
    const assignment = clean(data.assignment, 12e3);
    check(assignment, "\uACFC\uC81C \uC548\uB0B4\uBB38\uC744 \uC785\uB825\uD558\uC138\uC694.");
    room.assignment = assignment;
    room.deadline = clean(data.deadline, 10);
  } else if (action === "profile") {
    check(self, "\uD300\uC6D0 \uD504\uB85C\uD544\uC744 \uC218\uC815\uD560 \uC218 \uC5C6\uC5B4\uC694.");
    self.hours = number(data.hours, 0.5, 80);
    self.skills = clean(data.skills, 180);
  } else if (action === "policy") {
    check(teacher && Object.hasOwn(modes, data.mode), "\uAD50\uC218\uB9CC \uD300 \uBC30\uC815 \uBC29\uC2DD\uC744 \uBCC0\uACBD\uD560 \uC218 \uC788\uC5B4\uC694.");
    room.mode = data.mode;
  } else if (action === "assign" || action === "choose" || action === "shuffle") {
    const move = /* @__PURE__ */ __name((member, target) => {
      const previous = room.teams.find((t) => t.id === member.team);
      if (previous && previous.id !== target) {
        if (room.teamLeaders?.[previous.id] === member.id) delete room.teamLeaders[previous.id];
        for (const task of previous.tasks) if (task.assignee === member.id) task.assignee = "";
        previous.draft = null;
      }
      if (target !== member.team) {
        const next = room.teams.find((t) => t.id === target);
        if (next) next.draft = null;
      }
      member.team = target;
    }, "move");
    if (action === "choose") {
      check(self && team && room.type === "class" && room.mode === "free", "\uC790\uC720 \uC120\uD0DD \uBC29\uC2DD\uC5D0\uC11C\uB9CC \uD300\uC744 \uC120\uD0DD\uD560 \uC218 \uC788\uC5B4\uC694.");
      move(self, team.id);
    } else if (action === "assign") {
      check(teacher && (team || data.team === ""), "\uAD50\uC218\uB9CC \uD300\uC6D0\uC744 \uBC30\uC815\uD560 \uC218 \uC788\uC5B4\uC694.");
      const member = room.members.find((m) => m.id === data.member);
      check(member, "\uD300\uC6D0\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC5B4\uC694.");
      move(member, team?.id || "");
    } else {
      check(teacher && room.mode === "random" && room.members.length, "\uB79C\uB364 \uBC30\uC815 \uBC29\uC2DD\uACFC \uCC38\uC5EC \uD559\uC0DD\uC774 \uD544\uC694\uD574\uC694.");
      const shuffled = [...room.members];
      const random = crypto.getRandomValues(new Uint32Array(shuffled.length));
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = random[i] % (i + 1);
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      shuffled.forEach((member, index) => move(member, room.teams[index % room.teams.length].id));
    }
  } else {
    check(team && (teacher || self?.team === team.id), "\uC774 \uD300\uC5D0 \uC811\uADFC\uD560 \uC218 \uC5C6\uC5B4\uC694.");
    const task = team.tasks.find((t) => t.id === data.id);
    if (action === "submitTask") {
      check(task && task.assignee === user.id, "\uC5C5\uBB34\uB97C \uB9E1\uC740 \uC0AC\uB78C\uB9CC \uC81C\uCD9C\uD560 \uC218 \uC788\uC5B4\uC694.");
      check(!task.submission, "\uC774\uBBF8 \uC81C\uCD9C\uD55C \uC5C5\uBB34\uC608\uC694.");
      const text = typeof data.text === "string" ? data.text.trim() : "";
      check(text && text.length <= 1500, "\uC81C\uCD9C \uB0B4\uC6A9\uC744 1,500\uC790 \uC774\uB0B4\uB85C \uC791\uC131\uD574 \uC8FC\uC138\uC694.");
      task.submission = { text, submittedAt: Date.now() };
      task.status = statuses[2];
      return;
    }
    check(canPlan(room, user.id, team.id), "\uD300\uC7A5\uC774\uB098 \uAD50\uC218\uB9CC \uBD84\uB2F4\uC744 \uAD00\uB9AC\uD560 \uC218 \uC788\uC5B4\uC694.");
    if (action === "deleteTask") {
      check(task, "\uC774\uBBF8 \uC0AD\uC81C\uB418\uC5C8\uAC70\uB098 \uCC3E\uC744 \uC218 \uC5C6\uB294 \uC5C5\uBB34\uC608\uC694.");
      team.tasks = team.tasks.filter((entry) => entry.id !== task.id);
    } else if (action === "task") {
      const details = validateTasks([{ ...data }], room, team.id, true)[0];
      check(!data.id || task, "\uC774\uBBF8 \uC0AD\uC81C\uB418\uC5C8\uAC70\uB098 \uCC3E\uC744 \uC218 \uC5C6\uB294 \uC5C5\uBB34\uC608\uC694.");
      check(!task?.submission || task.assignee === details.assignee, "\uC774\uBBF8 \uC81C\uCD9C\uB41C \uC5C5\uBB34\uC758 \uB2F4\uB2F9\uC790\uB294 \uBCC0\uACBD\uD560 \uC218 \uC5C6\uC5B4\uC694.");
      if (task) Object.assign(task, { ...details, id: task.id, status: task.status });
      else {
        check(team.tasks.length < 40, "\uC5C5\uBB34\uB294 \uD300\uB2F9 40\uAC1C\uAE4C\uC9C0 \uB4F1\uB85D\uD560 \uC218 \uC788\uC5B4\uC694.");
        team.tasks.push({ ...details, createdBy: user.id, creatorName: user.name });
      }
    } else if (action === "confirm") {
      check(team.draft && Array.isArray(data.tasks) && data.tasks.length === team.draft.length && new Set(data.tasks.map((t) => t.id)).size === team.draft.length && data.tasks.every((t) => team.draft.some((draft) => draft.id === t.id)), "\uBA3C\uC800 \uD604\uC7AC \uBD84\uB2F4\uC548\uC744 \uC0DD\uC131\uD558\uC138\uC694.");
      check(team.tasks.length + data.tasks.length <= 40, "\uC5C5\uBB34\uB294 \uD300\uB2F9 40\uAC1C\uAE4C\uC9C0 \uB4F1\uB85D\uD560 \uC218 \uC788\uC5B4\uC694.");
      team.tasks.push(...validateTasks(data.tasks, room, team.id).map((entry) => ({ ...entry, createdBy: user.id, creatorName: user.name })));
      team.draft = null;
    } else if (action === "discard") {
      team.draft = null;
    } else {
      throw new Error("\uC9C0\uC6D0\uD558\uC9C0 \uC54A\uB294 \uC791\uC5C5\uC785\uB2C8\uB2E4.");
    }
  }
}
__name(updateRoom, "updateRoom");
function validateTasks(tasks, room, teamId, manual = false) {
  check(Array.isArray(tasks) && tasks.length > 0 && tasks.length <= 12, "\uBD84\uB2F4\uC548 \uC5C5\uBB34 \uC218\uB97C \uD655\uC778\uD558\uC138\uC694.");
  const names = /* @__PURE__ */ new Set();
  return tasks.map((task) => {
    const title = clean(task.title, 100);
    const assignee = clean(task.assignee, 160);
    const hours = Number(task.hours);
    check(title && !names.has(title) && Number.isFinite(hours) && hours >= 0.5 && hours <= 80, "\uC5C5\uBB34\uBA85\uACFC \uC608\uC0C1 \uC2DC\uAC04\uC744 \uD655\uC778\uD558\uC138\uC694.");
    check(manual && !assignee || room.members.some((m) => m.team === teamId && m.id === assignee), "\uD300\uC5D0 \uC18D\uD55C \uB2F4\uB2F9\uC790\uB97C \uC120\uD0DD\uD558\uC138\uC694.");
    names.add(title);
    return {
      id: crypto.randomUUID(),
      title,
      assignee,
      hours: Math.round(hours * 2) / 2,
      status: statuses[0],
      details: clean(task.details, 300),
      reason: clean(task.reason, 200),
      due: room.deadline
    };
  });
}
__name(validateTasks, "validateTasks");

// rooms.mjs
var roomWriterUid = "__teambalance_room_writer";
var actions = /* @__PURE__ */ new Set(["create", "join", "assignment", "profile", "policy", "assign", "choose", "shuffle", "submitTask", "task", "deleteTask", "confirm", "discard", "transferLeader", "uploadFile", "removeFile", "downloadFile", "memberProfiles"]);
function encode(value) {
  if (value === null) return { nullValue: null };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  if (typeof value === "object") return { mapValue: { fields: encodeFields(value) } };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  return Number.isSafeInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
}
__name(encode, "encode");
var encodeFields = /* @__PURE__ */ __name((object) => Object.fromEntries(Object.entries(object).map(([key, value]) => [key, encode(value)])), "encodeFields");
function decode(value) {
  if ("nullValue" in value) return null;
  if (value.arrayValue) return (value.arrayValue.values ?? []).map(decode);
  if (value.mapValue) return decodeFields(value.mapValue.fields);
  if ("integerValue" in value) return Number(value.integerValue);
  return value.stringValue ?? value.booleanValue ?? value.doubleValue;
}
__name(decode, "decode");
var decodeFields = /* @__PURE__ */ __name((fields) => Object.fromEntries(Object.entries(fields ?? {}).map(([key, value]) => [key, decode(value)])), "decodeFields");
var write = /* @__PURE__ */ __name((database, path, value, previous) => ({
  update: { name: database.root + "/" + path, fields: encodeFields(value) },
  ...previous === void 0 ? {} : { currentDocument: previous ? { updateTime: previous.updateTime } : { exists: false } }
}), "write");
var remove = /* @__PURE__ */ __name((database, path, previous) => ({
  delete: database.root + "/" + path,
  ...previous ? { currentDocument: { updateTime: previous.updateTime } } : {}
}), "remove");
var members = /* @__PURE__ */ __name((room) => /* @__PURE__ */ new Set([room.owner, ...room.members.map((entry) => entry.id)]), "members");
var progress = /* @__PURE__ */ __name((database, room, uid) => write(database, "accounts/" + uid + "/rooms/" + room.code, roomView(room, uid)), "progress");
var filePath = /* @__PURE__ */ __name((code, id) => "rooms/" + code + "/files/" + id, "filePath");
async function roomCommand(input, uid, verified, database) {
  if (!actions.has(input?.action)) return { status: 400, error: "\uC9C0\uC6D0\uD558\uC9C0 \uC54A\uB294 \uC791\uC5C5\uC774\uC5D0\uC694." };
  const account = await database.read("accounts/" + uid);
  const user = account && decodeFields(account.fields);
  if (!user || user.id !== uid || !["student", "professor"].includes(user.role)) {
    return { status: 403, error: "\uD68C\uC6D0\uAC00\uC785\uC744 \uBA3C\uC800 \uC644\uB8CC\uD574 \uC8FC\uC138\uC694." };
  }
  if (user.role === "professor" && !verified) return { status: 403, error: "\uC774\uBA54\uC77C \uC778\uC99D\uC744 \uB9C8\uCE5C \uB4A4 \uB2E4\uC2DC \uB85C\uADF8\uC778\uD558\uC138\uC694." };
  const { action, ...data } = input;
  const code = normalizeCode(data.code);
  if (action !== "create" && !validCode(code)) return { status: 400, error: "10\uC790\uB9AC \uCD08\uB300 \uCF54\uB4DC\uB97C \uD655\uC778\uD574 \uC8FC\uC138\uC694." };
  if (action === "memberProfiles" || action === "downloadFile") {
    const document = await database.read("rooms/" + code);
    const room = document && decodeFields(document.fields);
    const view = room && roomView(room, uid);
    if (!view) return { status: 403, error: "\uC774 \uBC29\uC5D0 \uC811\uADFC\uD560 \uC218 \uC5C6\uC5B4\uC694." };
    if (action === "memberProfiles") {
      const creatorVisible = view.teams.some((team) => team.tasks.some((task) => task.createdBy === room.owner));
      const ids = new Set(view.members.map((member) => member.id));
      if (creatorVisible) ids.add(room.owner);
      ids.delete(uid);
      const records = await database.profiles([...ids]);
      return { status: 200, profiles: Object.fromEntries(records.map((record) => [record.name.split("/").at(-1), decodeFields(record.fields)])) };
    }
    const file = view.teams.find((team) => team.id === data.team)?.files?.find((entry) => entry.id === data.file);
    const blob = file && await database.read(filePath(code, file.id));
    return blob ? { status: 200, content: decodeFields(blob.fields).content } : { status: 404, error: "\uD30C\uC77C\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC5B4\uC694." };
  }
  if (action === "uploadFile") {
    try {
      if (typeof data.content !== "string" || data.content.length > Math.ceil(maxSharedFileBytes / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data.content) || atob(data.content).length !== data.size) throw new Error();
    } catch {
      return { status: 400, error: "600KB \uC774\uD558\uC758 \uD30C\uC77C\uC744 \uC120\uD0DD\uD574 \uC8FC\uC138\uC694." };
    }
    data.file = crypto.randomUUID();
    data.createdAt = Date.now();
  }
  for (let attempt = 0; attempt < 4; attempt++) {
    const access = await database.read("roomAccess/" + uid);
    if (access?.fields?.blocked?.booleanValue) return { status: 409, error: "\uD68C\uC6D0\uD0C8\uD1F4 \uCC98\uB9AC\uAC00 \uC9C4\uD589 \uC911\uC778 \uACC4\uC815\uC774\uC5D0\uC694." };
    const previous = action === "create" ? null : await database.read("rooms/" + code);
    if (action !== "create" && !previous) return { status: 404, error: "\uC774 \uCD08\uB300 \uCF54\uB4DC\uB85C \uCC38\uC5EC\uD560 \uC218 \uC788\uB294 \uBC29\uC744 \uCC3E\uC9C0 \uBABB\uD588\uC5B4\uC694." };
    let room;
    try {
      if (previous) {
        room = decodeFields(previous.fields);
        updateRoom(room, user, action, data);
      } else {
        room = makeRoom(user, data);
      }
    } catch (error) {
      return { status: 400, error: error?.constructor === Error ? error.message : "\uC785\uB825\uD55C \uB0B4\uC6A9\uC744 \uB2E4\uC2DC \uD655\uC778\uD574 \uC8FC\uC138\uC694." };
    }
    room.revision++;
    if (new TextEncoder().encode(JSON.stringify(room)).length > 65e4) {
      return { status: 400, error: "\uC774 \uBC29\uC5D0 \uC800\uC7A5\uD560 \uC218 \uC788\uB294 \uC790\uB8CC \uC6A9\uB7C9\uC744 \uCD08\uACFC\uD588\uC5B4\uC694." };
    }
    const writes = [write(database, "rooms/" + room.code, room, previous), ...Array.from(members(room), (member) => progress(database, room, member))];
    if (action === "uploadFile") writes.push(write(database, filePath(code, data.file), { content: data.content }, null));
    if (action === "removeFile") writes.push(remove(database, filePath(code, data.file)));
    if (action === "create" || action === "join") writes.push(write(database, "roomAccess/" + uid, { blocked: false }, access));
    if (await database.commit(writes)) return { status: 200, code: room.code };
  }
  return { status: 409, error: "\uB2E4\uB978 \uBCC0\uACBD\uACFC \uACB9\uCCE4\uC5B4\uC694. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." };
}
__name(roomCommand, "roomCommand");
async function prepareAccountDeletion(uid, database) {
  const accessPath = "roomAccess/" + uid;
  for (let attempt = 0; attempt < 4; attempt++) {
    const access = await database.read(accessPath);
    if (access?.fields?.blocked?.booleanValue || await database.commit([write(database, accessPath, { blocked: true }, access)])) {
      const links = await database.list("accounts/" + uid + "/rooms", 3);
      for (const link of links) {
        const code = link.name.split("/").at(-1);
        const roomPath = "rooms/" + code;
        const linkPath = "accounts/" + uid + "/rooms/" + code;
        const previous = await database.read(roomPath);
        const room = previous && decodeFields(previous.fields);
        let writes = [remove(database, linkPath)];
        if (room && members(room).has(uid)) {
          const participants = members(room);
          if (removeRoomMember(room, uid)) {
            room.revision++;
            writes.push(write(database, roomPath, room, previous), ...Array.from(members(room), (member) => progress(database, room, member)));
          } else {
            writes = [remove(database, roomPath, previous), ...Array.from(participants, (member) => remove(database, "accounts/" + member + "/rooms/" + code))];
            for (const team of room.teams) {
              for (const file of team.files ?? []) writes.push(remove(database, filePath(code, file.id)));
            }
          }
        }
        if (!await database.commit(writes)) return false;
      }
      return links.length === 0;
    }
  }
  return false;
}
__name(prepareAccountDeletion, "prepareAccountDeletion");
async function finishAccountDeletion(uid, database) {
  return database.commit([remove(database, "accounts/" + uid), remove(database, "roomAccess/" + uid)]);
}
__name(finishAccountDeletion, "finishAccountDeletion");

// worker.mjs
var tokenEndpoint = "https://oauth2.googleapis.com/token";
var firebaseAudience = "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit";
var encoder = new TextEncoder();
var credentialsCache = /* @__PURE__ */ new WeakMap();
function base64Url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}
__name(base64Url, "base64Url");
function keyFromPem(pem) {
  const bytes = Uint8Array.from(atob(pem.replace(/-----[^-]+-----|\s/g, "")), (character) => character.charCodeAt(0));
  return crypto.subtle.importKey("pkcs8", bytes, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
}
__name(keyFromPem, "keyFromPem");
async function sign(key, claims) {
  const header = base64Url(encoder.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const body = base64Url(encoder.encode(JSON.stringify(claims)));
  const input = header + "." + body;
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, encoder.encode(input));
  return input + "." + base64Url(new Uint8Array(signature));
}
__name(sign, "sign");
function credentials(env) {
  let cached = credentialsCache.get(env);
  if (!cached) {
    const service = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
    if (service.project_id !== env.FIREBASE_PROJECT_ID || !service.client_email || !service.private_key) {
      throw new Error("Firebase service account project mismatch");
    }
    cached = { email: service.client_email, key: keyFromPem(service.private_key) };
    credentialsCache.set(env, cached);
  }
  return cached;
}
__name(credentials, "credentials");
async function accessToken(service) {
  const iat = Math.floor(Date.now() / 1e3);
  if (service.access && service.expires > iat + 60) return service.access;
  const assertion = await sign(await service.key, {
    iss: service.email,
    scope: "https://www.googleapis.com/auth/datastore",
    aud: tokenEndpoint,
    iat,
    exp: iat + 3600
  });
  const response = await fetch(tokenEndpoint, { method: "POST", body: new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion
  }) });
  if (!response.ok) throw new Error("Google service authentication failed");
  const result = await response.json();
  service.access = result.access_token;
  service.expires = iat + Number(result.expires_in);
  return service.access;
}
__name(accessToken, "accessToken");
var authUrl = /* @__PURE__ */ __name((method, env) => "https://identitytoolkit.googleapis.com/v1/accounts:" + method + "?key=" + encodeURIComponent(env.FIREBASE_WEB_API_KEY), "authUrl");
var jsonRequest = /* @__PURE__ */ __name((method, body, token) => ({
  method,
  headers: { "Content-Type": "application/json", ...token ? { Authorization: "Bearer " + token } : {} },
  body: JSON.stringify(body)
}), "jsonRequest");
async function customToken(service, uid, claims) {
  const iat = Math.floor(Date.now() / 1e3);
  return sign(await service.key, { iss: service.email, sub: service.email, aud: firebaseAudience, iat, exp: iat + 300, uid, ...claims ? { claims } : {} });
}
__name(customToken, "customToken");
async function roomWriteToken(env, service) {
  const now = Date.now();
  if (service.roomToken && service.roomTokenExpires > now + 6e4) return service.roomToken;
  const token = await customToken(service, roomWriterUid, { teamBalanceRoomWriter: true });
  const response = await fetch(authUrl("signInWithCustomToken", env), jsonRequest("POST", { token, returnSecureToken: true }));
  if (!response.ok) throw new Error("Room writer authentication failed");
  const result = await response.json();
  if (!result.idToken) throw new Error("Missing room writer token");
  service.roomToken = result.idToken;
  service.roomTokenExpires = now + Number(result.expiresIn) * 1e3;
  return service.roomToken;
}
__name(roomWriteToken, "roomWriteToken");
async function handleRoom(request, input, env, respond) {
  const idToken = request.headers.get("Authorization")?.match(/^Bearer ([A-Za-z0-9._-]+)$/)?.[1];
  if (!idToken || idToken.length > 12e3) return respond(401, { error: "\uB85C\uADF8\uC778\uD55C \uB4A4 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." });
  const lookup = await fetch(authUrl("lookup", env), jsonRequest("POST", { idToken }));
  if (!lookup.ok) return respond(lookup.status >= 500 ? 503 : 401, { error: "\uB85C\uADF8\uC778 \uC0C1\uD0DC\uB97C \uD655\uC778\uD560 \uC218 \uC5C6\uC5B4\uC694. \uB2E4\uC2DC \uB85C\uADF8\uC778\uD574 \uC8FC\uC138\uC694." });
  const user = (await lookup.json()).users?.[0];
  if (!user || user.disabled || !/^[A-Za-z0-9_-]{1,128}$/.test(user.localId ?? "") || user.localId === roomWriterUid) {
    return respond(401, { error: "\uB85C\uADF8\uC778\uD55C \uB4A4 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." });
  }
  if (!(await env.ROOM_LIMIT.limit({ key: user.localId })).success) return respond(429, { error: "\uBCC0\uACBD \uC694\uCCAD\uC774 \uB9CE\uC544\uC694. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." });
  const service = credentials(env);
  const root = "projects/" + encodeURIComponent(env.FIREBASE_PROJECT_ID) + "/databases/(default)/documents";
  const endpoint = "https://firestore.googleapis.com/v1/" + root;
  const database = {
    root,
    async read(path) {
      const response = await fetch(endpoint + "/" + path, { headers: { Authorization: "Bearer " + await accessToken(service) } });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error("Room or profile read failed");
      return response.json();
    },
    async profiles(ids) {
      if (!ids.length) return [];
      const response = await fetch(endpoint + ":batchGet", jsonRequest("POST", {
        documents: ids.map((id) => root + "/accounts/" + id),
        mask: { fieldPaths: ["displayName", "avatar"] }
      }, await accessToken(service)));
      if (!response.ok) throw new Error("Member profiles could not be read");
      return (await response.json()).flatMap((row) => row.found ? [row.found] : []);
    },
    async list(path, limit) {
      const response = await fetch(endpoint + "/" + path + "?pageSize=" + limit, { headers: { Authorization: "Bearer " + await accessToken(service) } });
      if (!response.ok) throw new Error("Room links could not be listed");
      return (await response.json()).documents ?? [];
    },
    async commit(writes) {
      const response = await fetch(endpoint + ":commit", jsonRequest("POST", { writes }, await roomWriteToken(env, service)));
      if (response.ok) return true;
      const result = await response.json().catch(() => ({}));
      if (["ABORTED", "FAILED_PRECONDITION", "ALREADY_EXISTS"].includes(result.error?.status)) return false;
      throw new Error("Room write failed");
    }
  };
  if (input?.action === "deleteAccount") {
    const body2 = idToken.split(".")[1]?.replaceAll("-", "+").replaceAll("_", "/");
    const issued = JSON.parse(atob(body2)).auth_time;
    if (!Number.isFinite(issued) || Math.abs(Math.floor(Date.now() / 1e3) - issued) > 300) {
      return respond(401, { error: "\uBE44\uBC00\uBC88\uD638\uB97C \uB2E4\uC2DC \uD655\uC778\uD55C \uB4A4 \uD0C8\uD1F4\uD574 \uC8FC\uC138\uC694." });
    }
    if (!await prepareAccountDeletion(user.localId, database)) return respond(200, { done: false });
    const deleted = await fetch(authUrl("delete", env), jsonRequest("POST", { idToken }));
    if (!deleted.ok) return respond(503, { error: "\uACC4\uC815 \uD0C8\uD1F4\uB97C \uC644\uB8CC\uD558\uC9C0 \uBABB\uD588\uC5B4\uC694. \uC7A0\uC2DC \uD6C4 \uAC19\uC740 \uD654\uBA74\uC5D0\uC11C \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." });
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        if (await finishAccountDeletion(user.localId, database)) return respond(200, { done: true });
      } catch {
        if (attempt === 2) console.error("Account profile cleanup failed after Firebase Auth deletion", user.localId);
      }
    }
    return respond(503, { error: "\uB85C\uADF8\uC778 \uACC4\uC815\uC740 \uC0AD\uC81C\uB410\uC9C0\uB9CC \uD504\uB85C\uD544 \uC815\uB9AC\uAC00 \uB0A8\uC558\uC5B4\uC694." });
  }
  const { status, ...body } = await roomCommand(input, user.localId, user.emailVerified === true, database);
  return respond(status, body);
}
__name(handleRoom, "handleRoom");
function equality(fieldPath, stringValue) {
  return { fieldFilter: { field: { fieldPath }, op: "EQUAL", value: { stringValue } } };
}
__name(equality, "equality");
async function accountFor(input, env, service) {
  const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const response = await fetch(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents:runQuery`, {
    method: "POST",
    headers: { Authorization: "Bearer " + await accessToken(service), "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery: {
      select: { fields: [{ fieldPath: "id" }, { fieldPath: "email" }] },
      from: [{ collectionId: "accounts" }],
      where: { compositeFilter: { op: "AND", filters: [equality("school", input.school), equality("schoolId", input.schoolId), equality("role", input.role)] } },
      limit: 2
    } })
  });
  if (!response.ok) throw new Error("Account query failed");
  const documents = (await response.json()).filter((row) => row.document).map((row) => row.document.fields);
  if (documents.length !== 1) return null;
  const { id, email } = documents[0];
  return id?.stringValue && email?.stringValue ? { uid: id.stringValue, email: email.stringValue } : null;
}
__name(accountFor, "accountFor");
var worker_default = {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const headers = { "Cache-Control": "no-store", Vary: "Origin" };
    const respond = /* @__PURE__ */ __name((status, body) => Response.json(body, { status, headers }), "respond");
    if (!origin || !env.ALLOWED_ORIGINS?.split(",").map((value) => value.trim()).includes(origin)) {
      return respond(403, { error: "request_denied" });
    }
    Object.assign(headers, { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization" });
    const path = new URL(request.url).pathname;
    if (path !== "/school-login" && path !== "/workspace") return respond(404, { error: "not_found" });
    const workspace = path === "/workspace";
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method !== "POST") return respond(405, { error: "method_not_allowed" });
    try {
      const address = request.headers.get("CF-Connecting-IP") || "unknown";
      if (!workspace && !(await env.LOGIN_LIMIT.limit({ key: address })).success) return respond(429, { error: "too_many_requests" });
      const limit = workspace ? 824e3 : 12e3;
      if (Number(request.headers.get("Content-Length")) > limit) return respond(400, { error: "invalid_request" });
      const raw = await request.text();
      if (raw.length > limit) return respond(400, { error: "invalid_request" });
      let input;
      try {
        input = JSON.parse(raw);
      } catch {
        return respond(400, { error: "invalid_request" });
      }
      if (workspace) {
        if (input?.action !== "uploadFile" && raw.length > 96e3) return respond(400, { error: "invalid_request" });
        return await handleRoom(request, input, env, respond);
      }
      const school = typeof input?.school === "string" ? input.school.trim() : "";
      const schoolId = typeof input?.schoolId === "string" ? input.schoolId.trim() : "";
      const { role, password } = input ?? {};
      if (!school || school.length > 80 || !/^[A-Za-z0-9-]{3,32}$/.test(schoolId) || !["student", "professor"].includes(role) || typeof password !== "string" || password.length < 6 || password.length > 4096) {
        return respond(400, { error: "invalid_request" });
      }
      const service = credentials(env);
      const account = await accountFor({ school, schoolId, role }, env, service);
      if (!account) return respond(401, { error: "invalid_credentials" });
      const identity = await fetch(authUrl("signInWithPassword", env), jsonRequest("POST", { email: account.email, password, returnSecureToken: true }));
      if (!identity.ok) {
        const code = (await identity.json()).error?.message;
        if (identity.status === 429 || code === "TOO_MANY_ATTEMPTS_TRY_LATER") return respond(429, { error: "too_many_requests" });
        return respond(401, { error: "invalid_credentials" });
      }
      if ((await identity.json()).localId !== account.uid) return respond(401, { error: "invalid_credentials" });
      const token = await customToken(service, account.uid);
      return respond(200, { token });
    } catch {
      return respond(503, { error: workspace ? "\uC791\uC5C5\uC2E4\uC5D0 \uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC5B4\uC694. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." : "service_unavailable" });
    }
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
