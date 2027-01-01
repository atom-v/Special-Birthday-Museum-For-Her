/**
 * Sculpted Vintage Louis-XV Velvet Armchair for the Favorite Gallery Music Lounge.
 * Features a diamond-tufted curved barrel backrest with dimpled fabric buttons,
 * thick beveled plush seat cushion, outward-curving rolled armrests, embroidered
 * angled accent pillow with gold welt piping, carved scalloped gold apron, and
 * four S-curved cabriole legs resting flush on y = 0.
 */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { BlobShadow } from "./props.tsx";

const DIAMOND_TUFT_ROWS = [0.47, 0.63, 0.79] as const;

/** Grayscale diamond-quilted channel & button-dimple bump texture for plush velvet tufting. */
function makeDiamondTuftBumpTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;

  g.fillStyle = "#ebebeb";
  g.fillRect(0, 0, 256, 256);

  // Soft diamond pillow domes via radial gradients inside each cell
  const stepX = 128;
  const stepY = 128;
  for (let gx = -1; gx <= 2; gx++) {
    for (let gy = -1; gy <= 2; gy++) {
      const cx = (gx + (gy % 2 === 0 ? 0.5 : 0)) * stepX;
      const cy = gy * stepY * 0.5 + 64;
      const puff = g.createRadialGradient(cx, cy, 4, cx, cy, 62);
      puff.addColorStop(0, "#ffffff");
      puff.addColorStop(0.65, "#dcdcdc");
      puff.addColorStop(1, "#9a9a9a");
      g.fillStyle = puff;
      g.beginPath();
      g.arc(cx, cy, 62, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Soft diagonal tufting crease channels & button dimples at vertices
  g.strokeStyle = "rgba(85, 85, 85, 0.55)";
  g.lineWidth = 4;
  for (let i = -256; i <= 512; i += 128) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + 256, 256);
    g.moveTo(i, 256);
    g.lineTo(i + 256, 0);
    g.stroke();
  }
  for (let y = 0; y <= 256; y += 128) {
    for (let x = 0; x <= 256; x += 128) {
      for (const [dx, dy] of [[0, 0], [64, 64]] as const) {
        const px = (x + dx) % 256;
        const py = (y + dy) % 256;
        const dimp = g.createRadialGradient(px, py, 1, px, py, 15);
        dimp.addColorStop(0, "#242424");
        dimp.addColorStop(0.55, "#6b6b6b");
        dimp.addColorStop(1, "rgba(180,180,180,0)");
        g.fillStyle = dimp;
        g.beginPath();
        g.arc(px, py, 15, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.2, 2.0);
  tex.needsUpdate = true;
  return tex;
}

/** Fine soft velvet upholstery texture blending highlights & shadowed seam creases cleanly. */
function makeVelvetFabricTexture(baseHex: string, deepHex: string, lightHex: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;

  const grad = g.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, lightHex);
  grad.addColorStop(0.5, baseHex);
  grad.addColorStop(1, deepHex);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);

  // Subtle woven velvet nap stipple
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.06)" : "rgba(90,45,65,0.05)";
    g.fillRect((i * 73) % 256, (i * 41) % 256, 2, 1);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function makeRoundedRectShape(w: number, d: number, r: number): THREE.Shape {
  const hw = w / 2;
  const hd = d / 2;
  const rad = Math.min(r, hw * 0.9, hd * 0.9);
  const s = new THREE.Shape();
  s.moveTo(-hw + rad, -hd);
  s.lineTo(hw - rad, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + rad);
  s.lineTo(hw, hd - rad);
  s.quadraticCurveTo(hw, hd, hw - rad, hd);
  s.lineTo(-hw + rad, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - rad);
  s.lineTo(-hw, -hd + rad);
  s.quadraticCurveTo(-hw, -hd, -hw + rad, -hd);
  return s;
}

/** Plush beveled rounded cushion sitting at local y = 0. */
export function buildBeveledCushionGeometry(w: number, d: number, bodyH: number, bevel: number, cornerR: number): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(makeRoundedRectShape(w, d, cornerR), {
    depth: bodyH,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 16,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    const cx = (geo.boundingBox.min.x + geo.boundingBox.max.x) / 2;
    const cz = (geo.boundingBox.min.z + geo.boundingBox.max.z) / 2;
    geo.translate(-cx, -geo.boundingBox.min.y, -cz);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Smooth continuous curved barrel/wing tufted backrest manifold with outward normals. */
export function buildBarrelBackrestGeometry(): { geo: THREE.BufferGeometry; tuftButtons: [number, number, number][] } {
  const uSteps = 44; // sweep left wing -> center rear -> right wing
  const vSteps = 22; // closed rounded cross-section loop at each slice
  const maxTheta = 0.54 * Math.PI;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const tuftButtons: [number, number, number][] = [];

  for (let i = 0; i <= uSteps; i++) {
    const u = i / uSteps;
    const th = (u - 0.5) * 2 * maxTheta; // th=0 -> straight rear (-Z)
    const dirX = Math.sin(th);
    const dirZ = -Math.cos(th);
    const crownDrop = Math.pow(Math.abs(u - 0.5) * 2, 1.75);
    const baseY = 0.25;
    const topY = 0.99 - 0.36 * crownDrop;
    const midY = (baseY + topY) / 2;
    const halfH = (topY - baseY) / 2;
    const halfT = 0.068 * (1 - 0.16 * crownDrop);

    for (let j = 0; j <= vSteps; j++) {
      const v = j / vSteps;
      const phi = v * Math.PI * 2; // 0 = inner face mid, PI/2 = top crest, PI = outer back, 3PI/2 = bottom
      const cosPhi = Math.cos(phi);
      const sinPhi = Math.sin(phi);

      // Soft barrel flare toward top + plush diamond-lozenge relief on inner face (cosPhi > 0)
      const hRel = clampUnit((sinPhi + 1) * 0.5);
      const centerR = 0.365 + 0.045 * hRel;
      let radialOffset = cosPhi * halfT;
      if (cosPhi > 0.15) {
        const innerWeight = Math.min(1, (cosPhi - 0.15) / 0.65);
        const tuftWave = Math.sin((u * 3 + hRel * 1.5) * Math.PI) * Math.sin((u * 3 - hRel * 1.5) * Math.PI);
        radialOffset += 0.014 * Math.abs(tuftWave) * innerWeight;
      }

      const r = centerR - radialOffset; // inward toward center on inner face (+cosPhi)
      const vy = midY + sinPhi * halfH + 0.012 * Math.sin(phi * 2);
      const vx = dirX * r;
      const vz = 0.02 + dirZ * r;

      positions.push(vx, vy, vz);
      uvs.push(u, hRel);
    }
  }

  for (let i = 0; i < uSteps; i++) {
    for (let j = 0; j < vSteps; j++) {
      const a = i * (vSteps + 1) + j;
      const b = (i + 1) * (vSteps + 1) + j;
      const c = (i + 1) * (vSteps + 1) + j + 1;
      const d = i * (vSteps + 1) + j + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  // Place covered upholstery buttons neatly at inner tufted dimple intersections
  for (let row = 0; row < DIAMOND_TUFT_ROWS.length; row++) {
    const y = DIAMOND_TUFT_ROWS[row];
    const cols = row === 1 ? [-0.26, -0.09, 0.09, 0.26] : [-0.18, 0.0, 0.18];
    for (const frac of cols) {
      const th = frac * Math.PI;
      const hRel = (y - 0.25) / 0.74;
      const rInner = 0.365 + 0.045 * hRel - 0.064;
      tuftButtons.push([Math.sin(th) * rInner, y, 0.02 - Math.cos(th) * rInner]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geo, tuftButtons };
}

function clampUnit(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/** Graceful French rolled armchair arm sweeping outward and curling downward at front scroll. */
export function buildRolledArmGeometry(side: -1 | 1): THREE.BufferGeometry {
  const spine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.32, 0.56, -0.17),
    new THREE.Vector3(side * 0.39, 0.55, -0.02),
    new THREE.Vector3(side * 0.43, 0.555, 0.14),
    new THREE.Vector3(side * 0.435, 0.525, 0.27),
    new THREE.Vector3(side * 0.425, 0.44, 0.31),
  ]);
  const geo = buildVariedRadiusTube(spine, 28, 16, (u) => {
    // Broad plush scroll front bolster tapering into rear wing junction
    if (u > 0.7) return 0.088 - (u - 0.7) * 0.05;
    return 0.058 + 0.03 * Math.sin(u * Math.PI * 0.72);
  });
  return geo;
}

/** Closed lofted tube with smoothly rounded start/end hemisphere caps & custom radius function. */
function buildVariedRadiusTube(
  spine: THREE.Curve<THREE.Vector3>,
  uSteps: number,
  vSteps: number,
  radiusAt: (u: number) => number,
  scaleX = 1,
  scaleZ = 1
): THREE.BufferGeometry {
  const frames = spine.computeFrenetFrames(uSteps, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= uSteps; i++) {
    const u = i / uSteps;
    const c = spine.getPointAt(u);
    const n = frames.normals[i];
    const b = frames.binormals[i];
    const capTaper = i === 0 || i === uSteps ? 0.08 : i === 1 || i === uSteps - 1 ? 0.68 : 1.0;
    const r = Math.max(0.002, radiusAt(u) * capTaper);

    for (let j = 0; j <= vSteps; j++) {
      const v = j / vSteps;
      const th = v * Math.PI * 2;
      const nx = Math.cos(th) * r * scaleX;
      const nb = Math.sin(th) * r * scaleZ;
      const pt = c.clone().addScaledVector(n, nx).addScaledVector(b, nb);
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < uSteps; i++) {
    for (let j = 0; j < vSteps; j++) {
      const a = i * (vSteps + 1) + j;
      const b = (i + 1) * (vSteps + 1) + j;
      const c = (i + 1) * (vSteps + 1) + j + 1;
      const d = i * (vSteps + 1) + j + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Louis-XV carved cabriole S-curve metallic-gold chair leg strictly resting flush at y = 0.000. */
export function buildCabrioleLegGeometry(): THREE.BufferGeometry {
  const spine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.24, 0.0),
    new THREE.Vector3(0.0, 0.185, 0.036), // Proud outward upper knee
    new THREE.Vector3(0.0, 0.105, 0.004), // Elegant inward S-waist
    new THREE.Vector3(0.0, 0.035, 0.022), // Subtle ankle curve
    new THREE.Vector3(0.0, 0.012, 0.034), // Scroll foot heel
    new THREE.Vector3(0.0, 0.0, 0.026),   // Flat resting foot pad at exact y = 0
  ]);
  const geo = buildVariedRadiusTube(spine, 26, 14, (u) => {
    if (u < 0.25) return 0.032 + 0.006 * Math.sin((u / 0.25) * Math.PI * 0.5);
    if (u < 0.75) return 0.038 - ((u - 0.25) / 0.5) * 0.021;
    if (u < 0.92) return 0.017 + ((u - 0.75) / 0.17) * 0.011;
    return 0.028 - ((u - 0.92) / 0.08) * 0.01;
  });
  geo.computeBoundingBox();
  if (geo.boundingBox && Math.abs(geo.boundingBox.min.y) > 1e-4) {
    geo.translate(0, -geo.boundingBox.min.y, 0);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Continuous carved champagne-gold lower apron hugging the oval/rounded upholstery deck with scrolled front dip. */
function buildGoldApronGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const segs = 32;
  for (let i = 0; i < segs; i++) {
    const th = (i / segs) * Math.PI * 2;
    const rx = 0.405;
    const rz = 0.372;
    const frontFactor = Math.max(0, Math.cos(th)); // front edge (+Z side)
    const dip = -0.024 * Math.pow(frontFactor, 2) + 0.008 * Math.cos(th * 4);
    pts.push(new THREE.Vector3(Math.sin(th) * rx, 0.232 + dip, Math.cos(th) * rz + 0.01));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  return new THREE.TubeGeometry(curve, 64, 0.019, 10, true);
}

/** Plump pinched-edge throw pillow with soft crowned volume & welt cord border. */
function buildThrowPillowGeometry(): { pillowGeo: THREE.BufferGeometry; pipingGeo: THREE.BufferGeometry } {
  const pillowGeo = new THREE.SphereGeometry(0.185, 28, 22);
  const pos = pillowGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const nx = x / 0.185;
    const ny = y / 0.185;
    // Gently square off corners like a plump tailored cushion and puff the middle
    const r2 = Math.min(1, nx * nx + ny * ny);
    const puff = 1 - 0.55 * r2;
    x *= 1.05;
    y *= 0.92;
    z *= 0.34 * (0.45 + puff);
    pos.setXYZ(i, x, y, z);
  }
  pillowGeo.computeVertexNormals();

  const pipPts: THREE.Vector3[] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const sx = Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.78) * 0.194;
    const sy = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.78) * 0.17;
    pipPts.push(new THREE.Vector3(sx, sy, 0));
  }
  const pipingGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pipPts, true), 48, 0.006, 8, true);
  return { pillowGeo, pipingGeo };
}

export function VintageLoungeChair({
  position,
  rotY,
  variant,
  scale = 1,
}: {
  position: [number, number];
  rotY: number;
  variant: "blush" | "lavender";
  scale?: number;
}) {
  const isBlush = variant === "blush";

  const sharedAssets = useMemo(() => {
    const tuftBump = makeDiamondTuftBumpTexture();
    const creamVelvetTex = makeVelvetFabricTexture("#fff6eb", "#f0dec9", "#fffdf9");
    const blushVelvetTex = makeVelvetFabricTexture("#f5bed4", "#df96b5", "#fbd8e6");
    const lavVelvetTex = makeVelvetFabricTexture("#dbd0f8", "#b9a7ea", "#ece4fd");

    const seatGeo = buildBeveledCushionGeometry(0.64, 0.56, 0.055, 0.042, 0.12);
    const deckGeo = buildBeveledCushionGeometry(0.75, 0.69, 0.042, 0.025, 0.15);
    const { geo: barrelGeo, tuftButtons } = buildBarrelBackrestGeometry();
    const armLeftGeo = buildRolledArmGeometry(-1);
    const armRightGeo = buildRolledArmGeometry(1);
    const cabrioleLegGeo = buildCabrioleLegGeometry();
    const apronGeo = buildGoldApronGeometry();
    const { pillowGeo, pipingGeo } = buildThrowPillowGeometry();
    const scrollCapGeo = new THREE.TorusGeometry(0.056, 0.008, 10, 22);
    const buttonGeo = new THREE.SphereGeometry(0.011, 10, 8);
    buttonGeo.scale(1, 1, 0.45);
    const goldBeadGeo = new THREE.SphereGeometry(0.02, 12, 10);

    const goldCarvedMat = new THREE.MeshStandardMaterial({
      color: "#d9b35c",
      metalness: 0.68,
      roughness: 0.28,
      emissive: "#5e4312",
      emissiveIntensity: 0.18,
    });
    const creamVelvetMat = new THREE.MeshStandardMaterial({
      map: creamVelvetTex,
      roughness: 0.84,
      metalness: 0.03,
      emissive: "#f3dfd0",
      emissiveIntensity: 0.04,
    });
    const blushBodyMat = new THREE.MeshStandardMaterial({
      map: blushVelvetTex,
      bumpMap: tuftBump,
      bumpScale: 0.018,
      roughness: 0.82,
      metalness: 0.04,
      emissive: "#d992b0",
      emissiveIntensity: 0.04,
    });
    const blushSmoothMat = new THREE.MeshStandardMaterial({
      map: blushVelvetTex,
      roughness: 0.82,
      metalness: 0.04,
      emissive: "#d992b0",
      emissiveIntensity: 0.04,
    });
    const lavBodyMat = new THREE.MeshStandardMaterial({
      map: lavVelvetTex,
      bumpMap: tuftBump,
      bumpScale: 0.018,
      roughness: 0.83,
      metalness: 0.04,
      emissive: "#b8a3e6",
      emissiveIntensity: 0.04,
    });
    const lavSmoothMat = new THREE.MeshStandardMaterial({
      map: lavVelvetTex,
      roughness: 0.83,
      metalness: 0.04,
      emissive: "#b8a3e6",
      emissiveIntensity: 0.04,
    });

    return {
      tuftBump,
      creamVelvetTex,
      blushVelvetTex,
      lavVelvetTex,
      seatGeo,
      deckGeo,
      barrelGeo,
      tuftButtons,
      armLeftGeo,
      armRightGeo,
      cabrioleLegGeo,
      apronGeo,
      pillowGeo,
      pipingGeo,
      scrollCapGeo,
      buttonGeo,
      goldBeadGeo,
      goldCarvedMat,
      creamVelvetMat,
      blushBodyMat,
      blushSmoothMat,
      lavBodyMat,
      lavSmoothMat,
    };
  }, []);

  useEffect(
    () => () => {
      sharedAssets.tuftBump.dispose();
      sharedAssets.creamVelvetTex.dispose();
      sharedAssets.blushVelvetTex.dispose();
      sharedAssets.lavVelvetTex.dispose();
      sharedAssets.seatGeo.dispose();
      sharedAssets.deckGeo.dispose();
      sharedAssets.barrelGeo.dispose();
      sharedAssets.armLeftGeo.dispose();
      sharedAssets.armRightGeo.dispose();
      sharedAssets.cabrioleLegGeo.dispose();
      sharedAssets.apronGeo.dispose();
      sharedAssets.pillowGeo.dispose();
      sharedAssets.pipingGeo.dispose();
      sharedAssets.scrollCapGeo.dispose();
      sharedAssets.buttonGeo.dispose();
      sharedAssets.goldBeadGeo.dispose();
      sharedAssets.goldCarvedMat.dispose();
      sharedAssets.creamVelvetMat.dispose();
      sharedAssets.blushBodyMat.dispose();
      sharedAssets.blushSmoothMat.dispose();
      sharedAssets.lavBodyMat.dispose();
      sharedAssets.lavSmoothMat.dispose();
    },
    [sharedAssets]
  );

  const tuftedMat = isBlush ? sharedAssets.blushBodyMat : sharedAssets.lavBodyMat;
  const smoothMat = isBlush ? sharedAssets.blushSmoothMat : sharedAssets.lavSmoothMat;
  const pillowMat = isBlush ? sharedAssets.lavSmoothMat : sharedAssets.blushSmoothMat;

  const legCorners: [number, number, number][] = [
    [-0.33, 0.30, Math.atan2(-0.33, 0.3)],
    [0.33, 0.30, Math.atan2(0.33, 0.3)],
    [-0.33, -0.28, Math.atan2(-0.33, -0.28)],
    [0.33, -0.28, Math.atan2(0.33, -0.28)],
  ];

  return (
    <group position={[position[0], 0, position[1]]} rotation={[0, rotY, 0]} scale={[scale, scale, scale]}>
      <BlobShadow position={[0, 0]} radius={0.82} />

      {/* Four sculpted S-curve metallic-gold cabriole legs resting flush at y = 0 */}
      {legCorners.map(([lx, lz, rot], idx) => (
        <mesh
          key={`cab-leg-${idx}`}
          geometry={sharedAssets.cabrioleLegGeo}
          material={sharedAssets.goldCarvedMat}
          position={[lx, 0, lz]}
          rotation={[0, rot, 0]}
        />
      ))}

      {/* Ornate curved champagne-gold scalloped apron & central front cabochon shell */}
      <mesh geometry={sharedAssets.apronGeo} material={sharedAssets.goldCarvedMat} />
      <mesh geometry={sharedAssets.goldBeadGeo} material={sharedAssets.goldCarvedMat} position={[0, 0.212, 0.388]} scale={[1.3, 0.85, 0.65]} />

      {/* Beveled upholstered seat deck & plump velvet cream seat cushion */}
      <mesh geometry={sharedAssets.deckGeo} material={smoothMat} position={[0, 0.236, 0.01]} />
      <mesh geometry={sharedAssets.seatGeo} material={sharedAssets.creamVelvetMat} position={[0, 0.312, 0.035]} />

      {/* Graceful continuous curved diamond-tufted barrel backrest + tucked buttons */}
      <mesh geometry={sharedAssets.barrelGeo} material={tuftedMat} />
      {sharedAssets.tuftButtons.map((bp, idx) => (
        <mesh
          key={`btn-${idx}`}
          geometry={sharedAssets.buttonGeo}
          material={smoothMat}
          position={bp}
          rotation={[0, Math.atan2(bp[0], -bp[2]), 0]}
        />
      ))}

      {/* Smooth outward-curving rolled padded armrests with champagne-gold scroll trim */}
      <mesh geometry={sharedAssets.armLeftGeo} material={smoothMat} />
      <mesh geometry={sharedAssets.armRightGeo} material={smoothMat} />
      {([-0.425, 0.425] as const).map((ax) => (
        <group key={`scroll-${ax}`} position={[ax, 0.445, 0.318]} rotation={[0.18, 0, 0]}>
          <mesh geometry={sharedAssets.scrollCapGeo} material={sharedAssets.goldCarvedMat} />
          <mesh geometry={sharedAssets.buttonGeo} material={sharedAssets.goldCarvedMat} position={[0, 0, 0.008]} scale={1.4} />
        </group>
      ))}

      {/* Plump tailored pastel throw pillow with champagne-gold welt piping */}
      <group position={[isBlush ? -0.11 : 0.11, 0.56, -0.13]} rotation={[-0.32, isBlush ? 0.24 : -0.24, isBlush ? 0.1 : -0.1]}>
        <mesh geometry={sharedAssets.pillowGeo} material={pillowMat} />
        <mesh geometry={sharedAssets.pipingGeo} material={sharedAssets.goldCarvedMat} />
        <mesh geometry={sharedAssets.buttonGeo} material={sharedAssets.goldCarvedMat} position={[0, 0, 0.095]} scale={1.15} />
      </group>
    </group>
  );
}
