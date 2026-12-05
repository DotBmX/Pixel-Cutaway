/* The washer as a real 3D scene (three.js), drawn at 270x480 so each pixel is one
   4x4 block on screen. Toon shading, dark inverted-hull outlines, and cutaways made
   by hiding parts. Every frame is a pure function of t. */
(function (global) {
  'use strict';

  var W = 270, H = 480, CX = 135, PI = Math.PI;
  var WD = global.WORLD, C = WD.C, PX = global.PX;
  var BEAT = WD.BEAT;

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function ease(x) { x = clamp01(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function mix(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }

  /* ---- 2D backdrop, drawn under the 3D ------------------------------- */
  var bgCanvas = (function () {
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var c = cv.getContext('2d');
    c.fillStyle = C.navy; c.fillRect(0, 0, W, H);
    PX.ring(c, CX, 230, 128, 124, 'rgba(86,136,179,0.10)');
    PX.ring(c, CX, 230, 96, 93, 'rgba(86,136,179,0.12)');
    PX.ring(c, CX, 230, 64, 62, 'rgba(86,136,179,0.14)');
    for (var y = 6; y < H; y += 12) {
      for (var x = 6; x < W; x += 12) {
        if ((x * 73 + y * 151) % 97 < 3) PX.px(c, x, y, 1, 1, 'rgba(254,245,221,0.7)');
      }
    }
    return cv;
  })();

  /* ---- three.js: one WebGL canvas at pixel size ---------------------- */
  var glCanvas = document.createElement('canvas');
  glCanvas.width = W; glCanvas.height = H;
  var renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: false, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.setClearColor(0x000000, 0);

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 50);
  scene.add(new THREE.AmbientLight(0xffffff, 0.5));
  var sun = new THREE.DirectionalLight(0xffffff, 0.9);
  sun.position.set(-3, 4, 5);
  scene.add(sun);

  /* four toon bands */
  var ramp = new THREE.DataTexture(new Uint8Array([70, 130, 200, 255]), 4, 1, THREE.LuminanceFormat);
  ramp.minFilter = THREE.NearestFilter;
  ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;

  /* dark outline: back faces pushed out along their normals */
  var outlineMat = new THREE.MeshBasicMaterial({ color: 0x0c0b22, side: THREE.BackSide });
  outlineMat.onBeforeCompile = function (sh) {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>',
      'vec3 transformed = position + normal * 0.022;');
  };

  function toon(hex, opt) {
    var o = { color: hex, gradientMap: ramp };
    for (var k in opt) o[k] = opt[k];
    return new THREE.MeshToonMaterial(o);
  }

  /* a solid part: toon body with an outline */
  function part(geo, hex) {
    var m = new THREE.Mesh(geo, toon(hex));
    m.add(new THREE.Mesh(geo, outlineMat));
    return m;
  }

  /* ---- scene graph --------------------------------------------------- */
  var DOOR = [-0.2, 0.2];
  var PUL = [0.75, -0.75, 0.2];

  /* cabinet: a front panel with a round door hole, and a glass body */
  var cabinet = new THREE.Group();
  scene.add(cabinet);
  var panel = new THREE.Shape();
  panel.moveTo(-1, -1.5); panel.lineTo(1, -1.5); panel.lineTo(1, 1.5); panel.lineTo(-1, 1.5); panel.closePath();
  var doorHole = new THREE.Path();
  doorHole.absarc(DOOR[0], DOOR[1], 0.95, 0, PI * 2, false);
  panel.holes.push(doorHole);
  var front = part(new THREE.ExtrudeGeometry(panel, { depth: 0.2, bevelEnabled: false, curveSegments: 40 }), 0xe6ebf9);
  front.position.z = 0.55;
  cabinet.add(front);
  var doorRing = part(new THREE.TorusGeometry(0.95, 0.07, 8, 48), 0xb8c1dc);
  doorRing.position.set(DOOR[0], DOOR[1], 0.77);
  cabinet.add(doorRing);
  var glass = new THREE.Mesh(new THREE.BoxGeometry(2, 3, 1.3),
    toon(0xaec3ee, { transparent: true, opacity: 0.16, depthWrite: false }));
  glass.position.z = -0.1;
  cabinet.add(glass);

  /* drum: open cylinder on the z axis, with clothes that turn with it */
  var drumG = new THREE.Group();
  scene.add(drumG);
  var drumSpin = new THREE.Group();
  drumG.add(drumSpin);
  var shell = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.7, 40, 1, true),
    toon(0x8a93b5, { side: THREE.DoubleSide }));
  shell.rotation.x = PI / 2;
  drumSpin.add(shell);
  var drumBack = new THREE.Mesh(new THREE.CircleGeometry(0.9, 40), toon(0x0c1030));
  drumBack.position.z = -0.35;
  drumG.add(drumBack);
  var drumLip = part(new THREE.TorusGeometry(0.9, 0.04, 6, 40), 0xc8cfe6);
  drumLip.position.z = 0.35;
  drumG.add(drumLip);
  var CLOTHES = [
    [0.5, 0.5, '#e6553f'], [2.3, 0.45, '#3f8fe6'], [4.0, 0.55, '#fcc121'],
    [5.5, 0.35, '#e8f0ff'], [1.3, 0.6, '#7a2a1e'], [3.3, 0.6, '#5fc98a']
  ];
  CLOTHES.forEach(function (c) {
    var cl = part(new THREE.BoxGeometry(0.26, 0.26, 0.26), parseInt(c[2].slice(1), 16));
    cl.position.set(Math.cos(c[0]) * c[1], Math.sin(c[0]) * c[1], 0);
    drumSpin.add(cl);
  });

  /* pulley: a wheel on the z axis with three spokes on its front face */
  var pulleyG = new THREE.Group();
  pulleyG.position.set(PUL[0], PUL[1], PUL[2]);
  scene.add(pulleyG);
  var pulleySpin = new THREE.Group();
  pulleyG.add(pulleySpin);
  var wheel = part(new THREE.CylinderGeometry(0.2, 0.2, 0.22, 28), 0x3a4370);
  wheel.rotation.x = PI / 2;
  pulleySpin.add(wheel);
  for (var k = 0; k < 3; k++) {
    var spoke = part(new THREE.BoxGeometry(0.36, 0.05, 0.05), 0xc8cfe6);
    spoke.position.z = 0.14;
    spoke.rotation.z = k * PI / 3;
    pulleySpin.add(spoke);
  }

  /* belt: a tube along the outline of the drum and pulley, rebuilt every frame */
  var beltMesh = new THREE.Mesh(new THREE.BufferGeometry(), toon(0x6f7bb0));
  scene.add(beltMesh);

  /* motor: a body that cuts away to reveal coils and a spinning rotor */
  var motorG = new THREE.Group();
  scene.add(motorG);
  var motorBody = part(new THREE.BoxGeometry(0.8, 0.8, 0.7), 0x3d4a7a);
  motorG.add(motorBody);
  var motorIn = new THREE.Group();
  motorG.add(motorIn);
  var coilMat = toon(0xd68a4a, { emissive: 0xf5b57a, emissiveIntensity: 0.3 });
  [[0, 0.3, 0.22, 0.16], [0, -0.3, 0.22, 0.16], [0.3, 0, 0.16, 0.22], [-0.3, 0, 0.16, 0.22]].forEach(function (c) {
    var coil = new THREE.Mesh(new THREE.BoxGeometry(c[2], c[3], 0.3), coilMat);
    coil.position.set(c[0], c[1], 0);
    motorIn.add(coil);
  });
  var rotorG = new THREE.Group();
  motorIn.add(rotorG);
  var nPole = part(new THREE.BoxGeometry(0.3, 0.14, 0.3), 0xc45244);
  nPole.position.y = 0.13;
  rotorG.add(nPole);
  var sPole = part(new THREE.BoxGeometry(0.3, 0.14, 0.3), 0x5688b3);
  sPole.position.y = -0.13;
  rotorG.add(sPole);
  var shaft = part(new THREE.CylinderGeometry(0.07, 0.07, 0.36, 16), 0xc8cfe6);
  shaft.rotation.x = PI / 2;
  rotorG.add(shaft);

  /* ---- camera: one move per chapter, cut between chapters ------------ */
  var SEG = [
    { b0: 0,  b1: 4,  p0: [0, 0.4, 6.2],     p1: [0, 0.4, 6.2],     l0: [0, 0, 0],       l1: [0, 0, 0] },
    { b0: 4,  b1: 12, p0: [0, 0.4, 6.2],     p1: [-0.2, 0.2, 2.6],  l0: [0, 0, 0],       l1: [-0.2, 0.2, 0] },
    { b0: 12, b1: 20, p0: [0.2, 0.6, 4.6],   p1: [0.1, 0.5, 4.3],   l0: [0, 0, 0],       l1: [0, 0, 0] },
    { b0: 20, b1: 28, p0: [0.75, -0.4, 2.4], p1: [0.75, -0.75, 1.6], l0: [0.75, -0.75, -0.5], l1: [0.75, -0.75, -0.5] },
    { b0: 28, b1: 36, p0: [0, 0.6, 6.6],     p1: [0.9, 1.0, 6.0],   l0: [0, 0, 0],       l1: [0, 0, 0] },
    { b0: 36, b1: 64, p0: [0, 0.4, 6.2],     p1: [0, 0.4, 6.2],     l0: [0, 0, 0],       l1: [0, 0, 0] }
  ];

  function setCamera(b) {
    var g = SEG[SEG.length - 1];
    for (var i = 0; i < SEG.length; i++) {
      if (b < SEG[i].b1) { g = SEG[i]; break; }
    }
    var k = ease((b - g.b0) / (g.b1 - g.b0));
    var p = mix(g.p0, g.p1, k), l = mix(g.l0, g.l1, k);
    camera.position.set(p[0], p[1], p[2]);
    camera.lookAt(l[0], l[1], l[2]);
    camera.updateMatrixWorld();
  }

  /* the cabinet pushes the drum and motor apart between beats 28 and 36 */
  function spreadAt(b) {
    if (b < 28) return 0;
    if (b < 29) return ease(b - 28);
    if (b < 35) return 1;
    if (b < 36) return 1 - ease(b - 35);
    return 0;
  }

  /* belt around a drum (c1, r1) and a pulley (c2, r2): the convex outline of both circles */
  function updateBelt(c1, r1, c2, r2, z) {
    var pts = [];
    for (var i = 0; i < 96; i++) {
      var th = i / 96 * PI * 2, ux = Math.cos(th), uy = Math.sin(th);
      var h1 = c1[0] * ux + c1[1] * uy + r1, h2 = c2[0] * ux + c2[1] * uy + r2;
      var px = h1 >= h2 ? c1[0] + r1 * ux : c2[0] + r2 * ux;
      var py = h1 >= h2 ? c1[1] + r1 * uy : c2[1] + r2 * uy;
      pts.push(new THREE.Vector3(px, py, z));
    }
    var geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 240, 0.03, 6, true);
    beltMesh.geometry.dispose();
    beltMesh.geometry = geo;
  }

  /* ---- positions, in the same frame as the last draw ----------------- */
  var drumP = [DOOR[0], DOOR[1], 0];
  var motorP = [0.75, -0.75, -0.5];

  function anchorOf(key) {
    switch (key) {
      case 'drum': return [drumP[0] + 0.64, drumP[1] + 0.64, 0.35];
      case 'belt': return [drumP[0] + 0.64, drumP[1] - 0.64, 0.2];
      case 'pulley': return [PUL[0], PUL[1], 0.3];
      case 'coil': return [motorP[0] + 0.3, motorP[1], motorP[2] + 0.2];
      case 'magnet': return [motorP[0], motorP[1] + 0.13, motorP[2] + 0.2];
      default: return [motorP[0], motorP[1] - 0.45, motorP[2] + 0.4];
    }
  }

  /* screen position, in the 270x480 pixel space, of a named part */
  function screen(key) {
    var p = anchorOf(key);
    var v = new THREE.Vector3(p[0], p[1], p[2]).project(camera);
    return [(v.x + 1) * W / 2, (1 - v.y) * H / 2];
  }

  /* sparks off the drum while it shakes; e is seconds into the beat */
  function sparks(ctx, e) {
    for (var i = 0; i < 8; i++) {
      var p = (e * 2 + i / 8) % 1;
      PX.px(ctx, 95 + i * 11, 440 - p * 50, 1, 1, C.yellow);
    }
  }

  function draw(ctx, t) {
    var b = t / BEAT;
    var s = spreadAt(b);
    var M = WD.angleAt(t);
    var jig = (b >= 40 && b < 44) ? Math.sin((b - 40) * PI * 2) * 0.05 * Math.exp(-(b - 40) * 0.75) : 0;
    var chap2 = b >= 20 && b < 28;

    drumP = [DOOR[0] - 0.45 * s + jig, DOOR[1] + 0.25 * s, 0];
    motorP = [PUL[0] + 0.45 * s, PUL[1] - 0.35 * s, -0.5];
    drumG.position.set(drumP[0], drumP[1], drumP[2]);
    motorG.position.set(motorP[0], motorP[1], motorP[2]);
    drumSpin.rotation.z = M * 2 / 9;
    pulleySpin.rotation.z = M;
    rotorG.rotation.z = M;
    coilMat.emissiveIntensity = 0.3 + 0.55 * Math.abs(Math.cos(M * 0.09));

    cabinet.visible = b < 12 || b >= 36;
    cabinet.rotation.z = jig;
    drumG.visible = pulleyG.visible = beltMesh.visible = !chap2;
    motorBody.visible = !chap2;
    motorIn.visible = chap2;

    updateBelt(drumP, 0.9, PUL, 0.2, 0.2);
    setCamera(b);

    ctx.drawImage(bgCanvas, 0, 0);
    renderer.render(scene, camera);
    ctx.drawImage(glCanvas, 0, 0);
    if (b >= 40 && b < 44) sparks(ctx, (b - 40) * BEAT);
  }

  global.SCENE = { draw: draw, screen: screen };
})(window);
