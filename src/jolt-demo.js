// Stand-alone test of a motor-driven Jolt ragdoll swinging a sword (PLAN 3.1). Not used by the game.
import * as THREE from 'three';
import initJolt from 'jolt-physics';

const Jolt = await initJolt();
const STATIC = 0, MOVING = 1;
const settings = new Jolt.JoltSettings();
const pairs = new Jolt.ObjectLayerPairFilterTable(2);
pairs.EnableCollision(STATIC, MOVING);
pairs.EnableCollision(MOVING, MOVING);
const bpi = new Jolt.BroadPhaseLayerInterfaceTable(2, 2);
bpi.MapObjectToBroadPhaseLayer(STATIC, new Jolt.BroadPhaseLayer(0));
bpi.MapObjectToBroadPhaseLayer(MOVING, new Jolt.BroadPhaseLayer(1));
settings.mObjectLayerPairFilter = pairs;
settings.mBroadPhaseLayerInterface = bpi;
settings.mObjectVsBroadPhaseLayerFilter = new Jolt.ObjectVsBroadPhaseLayerFilterTable(bpi, 2, pairs, 2);
const jolt = new Jolt.JoltInterface(settings);
const bodies = jolt.GetPhysicsSystem().GetBodyInterface();

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fa6c4);
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 100);
camera.position.set(1.6, 1.6, 3.4);
camera.lookAt(0, 1, 0);
scene.add(new THREE.HemisphereLight(0xffffff, 0x554433, 1.6));
const sun = new THREE.DirectionalLight(0xffe0b0, 2);
sun.position.set(3, 6, 4);
sun.castShadow = true;
scene.add(sun);

// Parts of one group skip collision with each other.
const group = new Jolt.GroupFilterTable(16);
for (let i = 0; i < 16; i++) for (let j = 0; j < i; j++) group.DisableCollision(i, j);
const synced = [];
let nextId = 0;

function add(shape, mesh, pos, motion, mass, inBody = true) {
  const s = new Jolt.BodyCreationSettings(shape, new Jolt.RVec3(...pos), new Jolt.Quat(0, 0, 0, 1), motion, motion === Jolt.EMotionType_Static ? STATIC : MOVING);
  if (mass) {
    s.mOverrideMassProperties = Jolt.EOverrideMassProperties_CalculateInertia;
    s.mMassPropertiesOverride.mMass = mass;
  }
  if (inBody) s.mCollisionGroup = new Jolt.CollisionGroup(group, 1, nextId++);
  const body = bodies.CreateBody(s);
  bodies.AddBody(body.GetID(), Jolt.EActivation_Activate);
  mesh.position.set(...pos);
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  synced.push({ body, mesh });
  return body;
}

const skin = new THREE.MeshStandardMaterial({ color: 0xb8805c, roughness: 0.8 });
const steel = new THREE.MeshStandardMaterial({ color: 0xf0f4ff, metalness: 0.2, roughness: 0.3 });
const limb = (x, y, len, r, mass, motion = Jolt.EMotionType_Dynamic) =>
  add(new Jolt.CapsuleShape(len / 2, r), new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), skin), [x, y, 0], motion, mass);
const box = (half, color, pos, motion, mass, inBody) => add(new Jolt.BoxShape(new Jolt.Vec3(...half), 0.01),
  new THREE.Mesh(new THREE.BoxGeometry(half[0] * 2, half[1] * 2, half[2] * 2), color), pos, motion, mass, inBody);

box([8, 0.5, 8], new THREE.MeshStandardMaterial({ color: 0x6d5f4c }), [0, -0.5, 0], Jolt.EMotionType_Static, 0, false);

const motors = [];
let pelvis;
function joint(a, b, at) {
  const s = new Jolt.SwingTwistConstraintSettings();
  s.mPosition1 = s.mPosition2 = new Jolt.RVec3(...at);
  s.mTwistAxis1 = s.mTwistAxis2 = new Jolt.Vec3(0, -1, 0);
  s.mPlaneAxis1 = s.mPlaneAxis2 = new Jolt.Vec3(1, 0, 0);
  s.mNormalHalfConeAngle = s.mPlaneHalfConeAngle = 2.6;
  s.mTwistMinAngle = -1;
  s.mTwistMaxAngle = 1;
  for (const m of [s.mSwingMotorSettings, s.mTwistMotorSettings]) {
    m.mSpringSettings.mFrequency = 7;
    m.mSpringSettings.mDamping = 1;
  }
  const c = Jolt.castObject(s.Create(a, b), Jolt.SwingTwistConstraint);
  jolt.GetPhysicsSystem().AddConstraint(c);
  motors.push(c);
  return c;
}

pelvis = limb(0, 1.0, 0.08, 0.13, 10, Jolt.EMotionType_Kinematic);
const torso = limb(0, 1.33, 0.2, 0.15, 18);
joint(pelvis, torso, [0, 1.12, 0]);
joint(torso, limb(0, 1.73, 0.06, 0.11, 5), [0, 1.6, 0]);
let shoulder, hand;
for (const s of [-1, 1]) {
  const up = limb(s * 0.25, 1.35, 0.2, 0.055, 2.6), fore = limb(s * 0.25, 1.05, 0.2, 0.048, 1.6);
  const c = joint(torso, up, [s * 0.22, 1.5, 0]);
  joint(up, fore, [s * 0.25, 1.2, 0]);
  if (s === 1) { shoulder = c; hand = fore; }
  const thigh = limb(s * 0.11, 0.72, 0.28, 0.085, 7), shin = limb(s * 0.11, 0.28, 0.32, 0.06, 3.4);
  joint(pelvis, thigh, [s * 0.11, 0.95, 0]);
  joint(thigh, shin, [s * 0.11, 0.5, 0]);
}
const sword = box([0.035, 0.5, 0.02], steel, [0.25, 0.45, 0], Jolt.EMotionType_Dynamic, 1.4);
const grip = new Jolt.FixedConstraintSettings();
grip.mAutoDetectPoint = true;
jolt.GetPhysicsSystem().AddConstraint(grip.Create(hand, sword));

let strong = true;
function setMotors(on) {
  for (const c of motors) {
    const state = on ? Jolt.EMotorState_Position : Jolt.EMotorState_Off;
    c.SetSwingMotorState(state);
    c.SetTwistMotorState(state);
    c.SetTargetOrientationCS(new Jolt.Quat(0, 0, 0, 1));
  }
  bodies.SetMotionType(pelvis.GetID(), on ? Jolt.EMotionType_Kinematic : Jolt.EMotionType_Dynamic, Jolt.EActivation_Activate);
}
setMotors(true);
document.getElementById('limp').onclick = () => { strong = !strong; setMotors(strong); };
const stoneGeo = new THREE.SphereGeometry(0.14, 16, 12);
document.getElementById('hit').onclick = () => {
  const stone = add(new Jolt.SphereShape(0.14), new THREE.Mesh(stoneGeo, new THREE.MeshStandardMaterial({ color: 0x777777 })), [0, 1.4, 2.5], Jolt.EMotionType_Dynamic, 6, false);
  bodies.SetLinearVelocity(stone.GetID(), new Jolt.Vec3((Math.random() - 0.5) * 0.6, 0.8, -9));
};

const e = new THREE.Euler(), q = new THREE.Quaternion(), fps = document.getElementById('fps');
let t = 0, last = performance.now(), frames = 0, since = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.min((now - last) / 1000, 1 / 30);
  last = now;
  t += dt;
  frames++;
  since += dt;
  if (since >= 1) { fps.textContent = `${Math.round(frames / since)} fps`; frames = 0; since = 0; }
  if (strong) {
    // Looping cut: drive the sword shoulder's motor target.
    q.setFromEuler(e.set(-1.4 - Math.sin(t * 3) * 1.1, 0, Math.cos(t * 3) * 0.5));
    shoulder.SetTargetOrientationCS(new Jolt.Quat(q.x, q.y, q.z, q.w));
    bodies.ActivateBody(torso.GetID());
  }
  jolt.Step(dt, 2);
  for (const { body, mesh } of synced) {
    const p = body.GetPosition(), r = body.GetRotation();
    mesh.position.set(p.GetX(), p.GetY(), p.GetZ());
    mesh.quaternion.set(r.GetX(), r.GetY(), r.GetZ(), r.GetW());
  }
  renderer.render(scene, camera);
});
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
