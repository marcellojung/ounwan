// 엑스레이 기본기: 모든 운동의 바탕이 되는 열 가지 움직임. 바른 자세 → 흔한 실수 → 연습 순서로 본다.
// 자세 적는 법은 js/body/motions.js와 같다. mark는 뼈 위에 그을 선(js/body/marks.js), look은 가까이 볼 곳.
import { MOTIONS } from '../body/motions.js';
import { solve, full } from '../body/rig.js';

const V = (o, x) => ({ ...o, ...x });
// 바른 동작에서 일부만 바꿔 틀린 동작을 만든다. a·b·l·r은 안쪽 값만 바꾼다.
const limb = (o, x) => (x ? V(o, x) : o);
const pose = (P, x = {}) => { const { a, b, l, r, ...rest } = x, o = V(P, rest); if (a) o.a = limb(P.a, a); if (b || P.b) o.b = limb(P.b || {}, b); if (l) o.l = limb(P.l, l); if (r || P.r) o.r = limb(P.r || {}, r); if (!o.b) delete o.b; if (!o.r) delete o.r; return o; };
const alter = (m, A, B = A) => ({ ...m, A: pose(m.A, A), B: pose(m.B, B) });
// 엎드린 자세: 어깨가 바른 자세와 같은 자리에 오도록 골반 위치를 맞춘다
const sh = (P) => solve(full(P), 'palm').J.a.S;
const settle = (m, A, B = A) => { const o = alter(m, A, B); for (const k of ['A', 'B']) { const g = sh(m[k]), s0 = sh({ ...o[k], p: [0, 0, 0] }); o[k].p = [0, g[1] - s0[1], g[2] - s0[2]]; } return o; };
const foot = (w, z = 0, yaw = 9) => ({ k: [w, 0.085, z], n: [0.12, 0, 1], yaw });

const squat = { cam: [40, 8], hands: 'palm', slow: true, A: { p: [0, 0.952, 0], pr: [0, 0, 0], a: { u: [0.1, -1, 0.1], f: [0, -1, 0.16] }, l: { k: [0.16, 0.085, 0], n: [0.3, 0, 1], yaw: 16 } }, B: { p: [0, 0.5, -0.25], pr: [36, 0, 0], nk: [-18, 0, 0], a: { u: [0.06, 0.02, 1], f: [-0.06, 0.05, 1] }, l: { k: [0.16, 0.085, 0], n: [0.4, 0, 1], yaw: 16 } } };
const brace = { cam: [64, 12], hold: true, props: [['mat', { w: 0.8, l: 2.1, z: -0.15 }]], A: MOTIONS.plank.A, B: MOTIONS.plank.B };
const hinge = { cam: [72, 8], hands: 'palm', slow: true, A: { p: [0, 0.95, 0], pr: [0, 0, 0], a: { u: [0.1, -1, 0.04], f: [0.02, -1, 0.12] }, l: foot(0.11) }, B: { p: [0, 0.885, -0.23], pr: [70, 0, 0], nk: [-22, 0, 0], a: { u: [0.06, -1, 0.04], f: [0, -1, 0.06] }, l: foot(0.11) } };
const push = { ...MOTIONS.pushup, slow: true };
const press = { cam: [30, 8], slow: true, props: [['db', { ax: 'x' }]], A: { p: [0, 0.955, 0], a: { H: [0.24, 0.08, 0.09], e: [0.45, -1, 0.25] }, l: foot(0.13) }, B: { p: [0, 0.955, 0], a: { H: [0.17, 0.62, 0.02], e: [1, -0.2, 0.3] }, l: foot(0.13) } };
const row = { ...MOTIONS.cableRow, slow: true };
const pull = { ...MOTIONS.latPulldown, slow: true };
const lunge = { cam: [66, 8], hands: 'palm', slow: true, A: V(MOTIONS.lunge.A, {}), B: V(MOTIONS.lunge.B, {}) };
const turn = (deg) => { const r = (deg * Math.PI) / 180; return [Math.sin(r), 0, Math.cos(r)]; };
const armsAt = (deg) => { const f = turn(deg), s = [Math.cos((deg * Math.PI) / 180), 0, -Math.sin((deg * Math.PI) / 180)], mk = (k) => ({ u: [f[0] + s[0] * k * 0.12, -0.32, f[2] + s[2] * k * 0.12], f: [f[0] - s[0] * k * 0.42, -0.08, f[2] - s[2] * k * 0.42] }); return { a: mk(1), b: mk(-1) }; };
const legs = (yaw, back) => ({ l: { k: [0.17, 0.085, 0], n: [0.2, 0, 1], yaw: 12 }, r: { k: [-0.17, back ? 0.13 : 0.085, 0], n: [back ? 0.35 : -0.2, 0, 1], yaw: back ? 30 : -12, ft: back ? 26 : 0 } });
const rotate = { cam: [24, 14], slow: true, props: [['cable', { from: [-1.05, 1.18, 0.35] }], ['tower', { at: [-1.2, 0, 0.35], h: 2 }]], A: { p: [0, 0.925, -0.02], pr: [5, -28, 0], sp: [0, -22, 0], nk: [0, 12, 0], ...armsAt(-50), ...legs() }, B: { p: [0.05, 0.925, -0.02], pr: [5, 38, 0], sp: [0, 24, 0], nk: [0, -14, 0], ...armsAt(62), ...legs(0, true) } };
// 짐 들고 걷기: 네 자세를 이어 제자리에서 걷는다
const walk = (x = {}) => { const leg = [{ k: [0.08, 0.1, 0.26], n: [0, 0, 1], ft: -14 }, { k: [0.08, 0.085, 0.02], n: [0, 0, 1], ft: 0 }, { k: [0.08, 0.13, -0.27], n: [0, 0, 1], ft: 30 }, { k: [0.08, 0.2, 0.0], n: [0, 0, 1], ft: 14 }], fl = (o) => ({ ...o, k: [-o.k[0], o.k[1], o.k[2]] }); return { cam: [34, 8], period: 1.5, props: x.props || [['db', { ax: 'z', r: 0.075 }]], loop: [0, 1, 2, 3].map((i) => ({ p: [0, i % 2 ? 0.945 : 0.925, 0], pr: [2, [4, 0, -4, 0][i], 0], a: { u: [0.17, -1, 0.02], f: [0.05, -1, 0.06] }, l: leg[i], r: fl(leg[(i + 2) % 4]), ...x.pose })) }; };

// 연습: reps는 화면 속 몸과 함께 세는 횟수, sec은 버티는 시간
const L = (id, name, main, sub, why, motion, steps, wrong, drill, ex) => ({ id, name, main: main.split(' '), sub: sub ? sub.split(' ') : [], why, motion, steps, wrong, drill, ex });
export const BASICS = [
  L('squat', '스쿼트', 'quads glutes', 'adductors lowerBack', '앉았다 일어나는 모든 동작의 바탕입니다.', squat, [
    { t: '발은 어깨너비로 벌리고 발끝을 살짝 바깥으로 돌립니다. 뒤꿈치, 엄지, 새끼발가락 세 점으로 바닥을 누릅니다.', at: 0, view: [20, 24], look: 'feet', mark: 'feet' },
    { t: '배에 힘을 준 채 엉덩이를 뒤로 빼면서 무릎을 함께 굽힙니다.', view: [80, 6], mark: 'hips' },
    { t: '무릎은 둘째 발가락 방향으로 따라갑니다. 안으로 모이지 않게 밖으로 밀어 줍니다.', at: 1, view: [8, 8], look: 'knees', mark: 'knees' },
    { t: '허벅지가 바닥과 나란해질 때까지 내려가고, 등뼈는 끝까지 곧게 둡니다.', at: 1, view: [88, 6], mark: 'spine' },
    { t: '발바닥 전체로 바닥을 밀며 일어섭니다. 엉덩이와 가슴이 같은 속도로 올라옵니다.', view: [50, 8], mark: 'spine hips' }],
  [{ n: '무릎이 안으로 모임', t: '무릎 안쪽 인대에 힘이 쏠립니다.', fix: '발로 바닥을 양옆으로 찢는다는 느낌으로 무릎을 밖으로 밉니다.', view: [6, 8], look: 'knees', mark: 'knees', m: alter(squat, {}, { l: { n: [-0.07, 0, 1] } }) },
    { n: '등이 둥글게 말림', t: '허리 디스크 앞쪽이 눌립니다.', fix: '가슴을 들고 배에 힘을 준 채, 등이 말리기 직전까지만 내려갑니다.', view: [88, 6], mark: 'spine', m: alter(squat, {}, { pr: [10, 0, 0], sp: [58, 0, 0], nk: [-26, 0, 0], p: [0, 0.48, -0.2] }) },
    { n: '뒤꿈치가 들림', t: '무게가 앞으로 쏠려 무릎에 부담이 갑니다.', fix: '엉덩이를 먼저 뒤로 보내고, 발목이 뻣뻣하면 뒤꿈치 밑에 얇은 판을 받칩니다.', view: [84, 6], look: 'feet', mark: 'feet knees', m: alter(squat, {}, { p: [0, 0.54, -0.1], pr: [20, 0, 0], l: { k: [0.16, 0.15, -0.05], ft: 32 } }) }],
  { reps: 10 }, ['squat', 'legPress', 'legExt', 'bwSquat', 'wallSit']),

  L('brace', '코어 브레이싱', 'abs obliques', 'glutes lowerBack', '배를 단단하게 만들어 허리를 지키는 힘입니다. 모든 운동 전에 먼저 합니다.', brace, [
    { t: '팔꿈치를 어깨 바로 아래에 두고 엎드립니다.', at: 0, view: [70, 8], look: 'elbows', mark: 'arms' },
    { t: '코로 숨을 들이마셔 배를 앞, 옆, 뒤로 고르게 부풀립니다.', at: 0, view: [40, 10], look: 'belly', mark: 'belly' },
    { t: '누가 배를 툭 친다고 생각하고 단단하게 조입니다. 갈비뼈와 골반이 서로 마주 봅니다.', at: 0, view: [84, 4], look: 'belly', mark: 'belly spine' },
    { t: '엉덩이에도 힘을 주어 머리부터 발끝까지 한 줄로 만들고, 얕게 숨을 쉬며 버팁니다.', at: 0, view: [80, 8], mark: 'line' }],
  [{ n: '허리가 꺼짐', t: '배 힘이 빠져 허리뼈가 눌립니다.', fix: '꼬리뼈를 살짝 말고 엉덩이를 조입니다. 자세가 무너지면 시간을 줄입니다.', view: [86, 5], mark: 'line', m: settle(brace, { pr: [103, 0, 0], sp: [-34, 0, 0], nk: [4, 0, 0], l: { n: [0, -0.3, 1] } }) },
    { n: '엉덩이가 솟음', t: '코어 대신 어깨로 버티게 됩니다.', fix: '엉덩이를 어깨와 발목을 잇는 선까지 내립니다.', view: [86, 5], mark: 'line', m: settle(brace, { pr: [112, 0, 0], sp: [6, 0, 0], nk: [-30, 0, 0], l: { k: [0.08, 0.14, -0.74], ft: 60 } }) },
    { n: '고개를 떨굼', t: '목뼈가 꺾여 목과 어깨가 뻐근해집니다.', fix: '턱을 살짝 당기고 두 손 사이 바닥을 봅니다.', view: [84, 6], look: 'head', mark: 'neck', m: alter(brace, { nk: [42, 0, 0] }) }],
  { sec: 20 }, ['plank', 'crunch', 'legRaise', 'cBug', 'sidePlank', 'climber', 'floorRaise']),

  L('hinge', '힙 힌지', 'hamstrings glutes', 'lowerBack', '허리가 아니라 엉덩이를 접어 숙이는 법입니다. 물건을 들 때마다 씁니다.', hinge, [
    { t: '발을 골반너비로 벌리고 무릎은 살짝만 풀어 둡니다.', at: 0, view: [60, 10], mark: 'knees' },
    { t: '엉덩이로 뒤쪽 벽을 민다고 생각하며 상체를 숙입니다. 접히는 곳은 엉덩관절 한 곳입니다.', view: [86, 6], look: 'hips', mark: 'hips' },
    { t: '머리, 등, 꼬리뼈가 막대 하나에 닿은 것처럼 곧게 둡니다.', at: 1, view: [88, 6], mark: 'spine' },
    { t: '허벅지 뒤가 당기면 멈추고, 엉덩이를 앞으로 밀며 일어섭니다.', view: [70, 8], mark: 'spine hips' }],
  [{ n: '허리로 숙임', t: '등이 말리면 허리뼈가 무게를 다 받습니다.', fix: '가슴을 펴고 엉덩이를 더 뒤로 보냅니다.', view: [88, 6], mark: 'spine', m: alter(hinge, {}, { p: [0, 0.93, -0.06], pr: [16, 0, 0], sp: [82, 0, 0], nk: [14, 0, 0] }) },
    { n: '무릎을 너무 굽힘', t: '스쿼트가 되어 허벅지 뒤쪽을 쓰지 못합니다.', fix: '정강이를 세워 두고 무릎 각도를 처음 그대로 지킵니다.', view: [86, 6], look: 'knees', mark: 'knees', m: alter(hinge, {}, { p: [0, 0.6, -0.27], pr: [44, 0, 0], l: { n: [0.15, 0, 1] } }) },
    { n: '고개를 젖힘', t: '목뼈가 꺾여 목이 아픕니다.', fix: '시선을 발 앞 1~2미터 바닥에 두어 목을 등과 한 줄로 만듭니다.', view: [84, 6], look: 'head', mark: 'neck', m: alter(hinge, {}, { nk: [-72, 0, 0] }) }],
  { reps: 10 }, ['rdl', 'deadlift', 'hipThrust', 'backExt', 'cBridge', 'floorBridge', 'barRow']),

  L('push', '앞으로 밀기', 'chest', 'triceps shoulders abs', '팔굽혀펴기와 벤치 프레스의 바탕입니다.', push, [
    { t: '손을 어깨보다 조금 넓게 짚고 손목 바로 위에 어깨를 둡니다.', at: 0, view: [20, 12], look: 'elbows', mark: 'arms' },
    { t: '몸을 한 줄로 만든 뒤 팔꿈치를 몸통에서 45도쯤만 벌리며 내려갑니다.', view: [150, 50], mark: 'arms' },
    { t: '가슴이 바닥 가까이 올 때 날개뼈가 서로 가까워집니다.', at: 1, view: [150, 55], look: 'shoulders', mark: 'shoulders' },
    { t: '바닥을 밀어내며 올라옵니다. 허리와 엉덩이는 가슴과 함께 움직입니다.', view: [80, 8], mark: 'line' }],
  [{ n: '팔꿈치를 옆으로 벌림', t: '어깨 앞쪽이 집혀 아플 수 있습니다.', fix: '팔과 몸통이 T자가 아니라 화살표 모양이 되게 합니다.', view: [172, 62], mark: 'arms', m: alter(push, { p: [0, MOTIONS.pushup.A.p[1] - 0.035, MOTIONS.pushup.A.p[2] + 0.005], pr: [MOTIONS.pushup.A.pr[0] + 2.4, 0, 0], a: { h: [0.35, 0.042, 0.38], e: [1, 0.2, 0.9] } }, { a: { h: [0.35, 0.042, 0.38], e: [1, 0.4, 0.9] } }) },
    { n: '허리가 처짐', t: '가슴보다 배가 먼저 닿고 허리가 눌립니다.', fix: '배와 엉덩이를 조입니다. 힘들면 무릎을 대고 합니다.', view: [84, 6], mark: 'line', m: settle(push, { pr: [96, 0, 0], sp: [-44, 0, 0], nk: [4, 0, 0] }, { pr: [99, 0, 0], sp: [-30, 0, 0] }) },
    { n: '고개만 내려감', t: '가슴은 그대로인데 머리만 숙여 목이 앞으로 빠집니다.', fix: '뒤통수, 등, 엉덩이를 한 줄로 두고 가슴부터 내립니다.', view: [84, 6], look: 'head', mark: 'neck', m: { ...push, A: pose(push.A, { nk: [30, 0, 0] }), B: pose(push.A, { nk: [48, 0, 0] }) } }],
  { reps: 8 }, ['pushup', 'benchBar', 'benchDb', 'inclineBar', 'inclineDb', 'machPress', 'machIncline', 'machDecline', 'dips', 'kneePush', 'widePush', 'diaPush']),

  L('press', '머리 위로 밀기', 'shoulders', 'triceps traps abs', '물건을 선반에 올리는 동작입니다. 어깨와 갈비뼈의 자리가 중요합니다.', press, [
    { t: '손목을 팔꿈치 바로 위에 세우고, 덤벨을 어깨 옆에 둡니다.', at: 0, view: [12, 6], look: 'shoulders', mark: 'arms' },
    { t: '배와 엉덩이를 조여 갈비뼈가 들리지 않게 합니다.', at: 0, view: [84, 4], look: 'belly', mark: 'spine' },
    { t: '덤벨을 귀 옆을 지나 똑바로 위로 밉니다. 날개뼈도 함께 위로 돌아갑니다.', view: [20, 6], mark: 'arms' },
    { t: '다 밀었을 때 손, 어깨, 엉덩이, 발목이 옆에서 한 줄입니다.', at: 1, view: [88, 4], mark: 'plumb' }],
  [{ n: '허리를 젖힘', t: '어깨 대신 가슴으로 밀게 되고 허리가 눌립니다.', fix: '갈비뼈를 내리고 엉덩이를 조입니다. 그래도 젖혀지면 무게를 줄입니다.', view: [88, 4], mark: 'spine', m: alter(press, { pr: [6, 0, 0], sp: [-24, 0, 0] }, { pr: [10, 0, 0], sp: [-44, 0, 0], nk: [12, 0, 0], a: { H: [0.17, 0.6, 0.12] } }) },
    { n: '앞으로 밀어 올림', t: '무게가 몸 앞에 있어 어깨와 허리가 버텨야 합니다.', fix: '얼굴을 지난 다음 머리 위로 모아, 팔이 귀 옆에 오게 합니다.', view: [88, 4], mark: 'plumb', m: alter(press, {}, { a: { H: [0.17, 0.44, 0.36] } }) },
    { n: '어깨를 으쓱함', t: '목 옆 근육만 써서 목이 뭉칩니다.', fix: '시작할 때 어깨를 귀에서 멀리 내린 뒤 밉니다.', view: [8, 6], look: 'shoulders', mark: 'shoulders', m: alter(press, { sh: [-0.01, 0.055, 0.01], nk: [8, 0, 0, 0.03] }) }],
  { reps: 10 }, ['ohpBar', 'dbPress', 'machShoulder']),

  L('row', '몸 쪽으로 당기기', 'back', 'traps biceps', '굽은 등을 펴는 데 꼭 필요한 동작입니다.', row, [
    { t: '가슴을 펴고 앉아 팔을 뻗습니다. 이때 날개뼈가 앞으로 벌어지게 둡니다.', at: 0, view: [150, 14], look: 'shoulders', mark: 'shoulders' },
    { t: '손이 아니라 팔꿈치를 뒤로 보낸다고 생각하며 당깁니다.', view: [86, 8], mark: 'arms' },
    { t: '손잡이가 배꼽 위에 닿으면 날개뼈를 등 가운데로 모읍니다.', at: 1, view: [160, 14], look: 'shoulders', mark: 'shoulders' },
    { t: '몸통은 거의 움직이지 않습니다. 천천히 팔을 펴며 돌아갑니다.', view: [80, 8], mark: 'spine' }],
  [{ n: '몸을 뒤로 젖힘', t: '반동으로 당겨 등에 힘이 남지 않습니다.', fix: '배에 힘을 주고 몸통을 세워 둡니다. 무게를 한 단계 낮춥니다.', view: [86, 8], mark: 'spine', m: alter(row, { pr: [30, 0, 0] }, { pr: [-34, 0, 0], a: { h: [0.07, 0.72, -0.2] } }) },
    { n: '어깨가 올라감', t: '등 대신 목 옆 근육이 일합니다.', fix: '어깨를 귀에서 멀리 내린 다음 당깁니다.', view: [150, 12], look: 'shoulders', mark: 'shoulders', m: alter(row, { sh: [0, 0.03, 0] }, { sh: [0.0, 0.065, 0], a: { h: [0.07, 0.8, 0.0], e: [1, 0, -0.6] } }) },
    { n: '등을 말고 당김', t: '날개뼈를 모을 수 없어 팔 운동이 됩니다.', fix: '가슴을 먼저 내밀고, 그 자세로 당깁니다.', view: [86, 8], mark: 'spine', m: alter(row, { pr: [4, 0, 0], sp: [44, 0, 0], nk: [6, 0, 0] }, { pr: [-14, 0, 0], sp: [44, 0, 0], nk: [6, 0, 0], a: { h: [0.07, 0.7, 0.08] } }) }],
  { reps: 10 }, ['cableRow', 'barRow', 'dbRow', 'facePull', 'rearFly', 'bApart']),

  L('pull', '아래로 당기기', 'back', 'biceps', '턱걸이와 랫풀다운의 바탕입니다.', pull, [
    { t: '바를 어깨보다 조금 넓게 잡고 팔을 끝까지 뻗습니다.', at: 0, view: [170, 10], mark: 'arms' },
    { t: '팔을 굽히기 전에 어깨부터 끌어내립니다. 귀와 어깨가 멀어집니다.', at: 0.25, view: [176, 10], look: 'shoulders', mark: 'shoulders' },
    { t: '팔꿈치를 옆구리 주머니에 넣듯이 내리며 바를 쇄골 앞으로 당깁니다.', view: [168, 10], mark: 'arms' },
    { t: '가슴을 살짝 들고 멈췄다가, 광배가 늘어나는 것을 느끼며 천천히 올립니다.', at: 1, view: [100, 8], mark: 'spine' }],
  [{ n: '뒤로 눕듯이 당김', t: '당기는 방향이 바뀌고 반동을 쓰게 됩니다.', fix: '상체는 10도쯤만 기울이고 고정합니다.', view: [92, 8], mark: 'spine', m: alter(pull, {}, { pr: [-46, 0, 0], a: { h: [0.42, 1.0, 0.0] } }) },
    { n: '너무 아래까지 당김', t: '어깨가 앞으로 말리고 팔꿈치가 뒤로 빠집니다.', fix: '바가 턱과 쇄골 사이에 오면 멈춥니다.', view: [110, 8], mark: 'arms', m: alter(pull, {}, { sp: [22, 0, 0], a: { h: [0.42, 0.93, 0.16], e: [0.4, -0.1, -1] }, sh: [-0.01, 0.0, 0.05] }) },
    { n: '어깨를 으쓱한 채 당김', t: '광배가 아니라 목과 팔로 당깁니다.', fix: '먼저 어깨를 내리고, 그 다음에 팔꿈치를 굽힙니다.', view: [176, 10], look: 'shoulders', mark: 'shoulders', m: alter(pull, { sh: [-0.01, 0.045, 0] }, { sh: [-0.01, 0.07, 0], a: { h: [0.42, 1.2, 0.1] } }) }],
  { reps: 10 }, ['latPulldown', 'pullup', 'armPulldown']),

  L('lunge', '런지', 'quads glutes', 'hamstrings adductors', '한 다리로 버티는 힘과 균형을 기릅니다.', lunge, [
    { t: '한 걸음 앞으로 딛습니다. 두 발은 외줄이 아니라 철길처럼 골반너비를 지킵니다.', at: 0, view: [6, 14], look: 'feet', mark: 'feet' },
    { t: '몸을 앞이 아니라 아래로 내립니다. 뒷무릎이 바닥에 닿기 직전까지 갑니다.', view: [86, 6], mark: 'hips' },
    { t: '앞무릎은 발끝과 같은 방향을 봅니다. 앞정강이는 거의 세웁니다.', at: 1, view: [30, 8], look: 'knees', mark: 'knees' },
    { t: '앞발 뒤꿈치로 바닥을 밀어 올라옵니다. 상체는 곧게 세웁니다.', view: [80, 6], mark: 'spine' }],
  [{ n: '앞무릎이 안으로 쏠림', t: '무릎 안쪽이 비틀립니다.', fix: '무릎을 새끼발가락 쪽으로 살짝 밀어 줍니다.', view: [4, 8], look: 'knees', mark: 'knees', m: alter(lunge, {}, { l: { n: [-0.15, 0, 1] } }) },
    { n: '상체가 앞으로 숙여짐', t: '무게가 앞무릎에 몰리고 균형을 잃습니다.', fix: '정수리를 천장으로 끌어올린다고 생각합니다.', view: [86, 6], mark: 'spine', m: alter(lunge, { pr: [14, 0, 0] }, { pr: [44, 0, 0], sp: [18, 0, 0], p: [0, 0.52, -0.05] }) },
    { n: '보폭이 너무 짧음', t: '앞뒤꿈치가 들리고 무릎이 발끝을 크게 넘습니다.', fix: '내려갔을 때 두 무릎이 모두 90도가 되게 한 걸음 더 벌립니다.', view: [86, 6], look: 'knees', mark: 'knees feet', m: alter(lunge, { p: [0, 0.9, 0], l: { k: [0.11, 0.085, 0.1] }, r: { k: [-0.11, 0.15, -0.22] } }, { p: [0, 0.56, 0.02], l: { k: [0.11, 0.13, 0.08], ft: 22 }, r: { k: [-0.11, 0.17, -0.28] } }) }],
  { reps: 8, sides: 2 }, ['lunge', 'bulgarian', 'sHip']),

  L('rotate', '회전', 'obliques', 'abs glutes', '던지고 휘두르는 힘은 허리가 아니라 엉덩이와 등에서 나옵니다.', rotate, [
    { t: '무릎을 살짝 굽히고 서서 두 손을 가슴 앞에 모읍니다.', at: 0, view: [20, 10], mark: 'hips shoulders' },
    { t: '뒷발을 돌려 엉덩이부터 돌립니다.', view: [16, 12], look: 'hips', mark: 'hips' },
    { t: '이어서 가슴이 따라 돕니다. 손은 늘 가슴 앞에 있습니다.', view: [10, 30], mark: 'hips shoulders' },
    { t: '허리뼈는 거의 돌지 않습니다. 배에 힘을 준 채 천천히 돌아옵니다.', at: 1, view: [40, 10], mark: 'spine' }],
  [{ n: '허리만 비틂', t: '골반이 멈춘 채 허리뼈만 돌면 디스크에 무리가 갑니다.', fix: '뒷발 뒤꿈치를 들어 골반이 함께 돌게 합니다.', view: [14, 24], mark: 'hips shoulders', m: alter(rotate, { pr: [5, 0, 0], sp: [0, -50, 0], p: [0, 0.925, -0.02] }, { pr: [5, 0, 0], sp: [0, 62, 0], p: [0, 0.925, -0.02], r: { k: [-0.17, 0.085, 0], n: [-0.2, 0, 1], yaw: -12, ft: 0 } }) },
    { n: '팔로만 당김', t: '몸통은 그대로인데 팔만 돌아가 어깨가 지칩니다.', fix: '두 손을 가슴 앞에 고정하고 몸통으로 밉니다.', view: [14, 24], mark: 'arms shoulders', m: alter(rotate, { pr: [5, -6, 0], sp: [0, -6, 0], nk: [0, 0, 0] }, { pr: [5, 6, 0], sp: [0, 8, 0], nk: [0, 0, 0], p: [0, 0.925, -0.02], r: { k: [-0.17, 0.085, 0], n: [-0.2, 0, 1], yaw: -12, ft: 0 } }) },
    { n: '몸을 뒤로 젖힘', t: '허리가 꺾인 채 돌아 가장 다치기 쉽습니다.', fix: '갈비뼈를 내리고 엉덩이를 살짝 뒤로 뺍니다.', view: [70, 8], mark: 'spine', m: alter(rotate, { pr: [2, -28, 0], sp: [-24, -22, 0] }, { pr: [-4, 38, 0], sp: [-34, 24, 0] }) }],
  { reps: 8, sides: 2 }, ['twist', 'bRotate', 'sTwist']),

  L('carry', '캐리', 'traps forearms', 'abs obliques glutes', '무거운 것을 들고 바르게 걷는 법입니다. 장바구니를 들 때도 똑같습니다.', walk(), [
    { t: '힙 힌지로 덤벨을 들고 일어섭니다. 손잡이 가운데를 꽉 쥡니다.', view: [30, 8], look: 'hands', mark: 'arms' },
    { t: '어깨를 귀에서 멀리 내리고 가슴을 폅니다.', view: [8, 6], look: 'shoulders', mark: 'shoulders' },
    { t: '귀, 어깨, 엉덩이, 발목이 한 줄이 되게 키를 늘입니다.', view: [88, 4], mark: 'spine' },
    { t: '짧고 고른 걸음으로 걷습니다. 몸통은 흔들리지 않습니다.', view: [16, 8], mark: 'hips shoulders' }],
  [{ n: '한쪽으로 기울어짐', t: '옆구리 힘이 빠져 허리뼈가 옆으로 꺾입니다.', fix: '두 어깨 높이를 맞춥니다. 한 손으로 들 때는 반대쪽 옆구리를 조입니다.', view: [6, 6], mark: 'spine shoulders', m: walk({ pose: { sp: [0, 0, -26], nk: [0, 0, 14] } }) },
    { n: '어깨가 말리고 처짐', t: '등이 굽어 목과 어깨가 아픕니다.', fix: '날개뼈를 뒷주머니에 넣는다고 생각합니다.', view: [86, 5], mark: 'spine', m: walk({ pose: { pr: [4, 0, 0], sp: [36, 0, 0], nk: [-10, 0, 0, 0.05], sh: [-0.02, -0.01, 0.05] } }) },
    { n: '어깨를 으쓱함', t: '목 옆 근육으로 버텨 금방 뻐근해집니다.', fix: '숨을 내쉬며 어깨를 툭 떨어뜨린 뒤 걷습니다.', view: [8, 6], look: 'shoulders', mark: 'shoulders', m: walk({ pose: { sh: [-0.01, 0.06, 0], nk: [6, 0, 0, 0.02] } }) }],
  { sec: 30 }, ['shrug', 'deadlift', 'frontRaise']),
];
export const basicOf = (exId) => BASICS.find((b) => b.ex[0] === exId) || BASICS.find((b) => b.ex.includes(exId));
// 3D에서 부르는 이름: b:squat(바른 자세), b:squat:0(첫 번째 실수)
export const BASIC_MOTIONS = Object.fromEntries(BASICS.flatMap((b) => [[`b:${b.id}`, b.motion], ...b.wrong.map((w, i) => [`b:${b.id}:${i}`, w.m])]));
