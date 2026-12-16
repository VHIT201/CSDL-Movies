import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { SeatTier } from '@/utils/seatLayout';

const TIER_COLOR: Record<Exclude<SeatTier, 'empty'>, number> = {
    standard: 0x4a5060,
    vip: 0xc01230,
    couple: 0x7c3aed,
};

const ROW_LABELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

interface SeatMap3DProps {
    seats: SeatTier[][];
}

/** Sơ đồ rạp 3D thật bằng three.js — ghế là mesh (đệm + thành tựa), màn hình phát sáng, OrbitControls xoay/zoom */
const SeatMap3D: React.FC<SeatMap3DProps> = ({ seats }) => {
    const mountRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const mount = mountRef.current;
        if (!mount) return;

        const width = mount.clientWidth;
        const height = Math.max(380, Math.min(520, mount.clientWidth * 0.5));

        // ---------- Renderer / scene / camera ----------
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setSize(width, height);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        mount.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        scene.fog = new THREE.Fog(0x0b0b0e, 24, 60);

        const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 200);

        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.maxPolarAngle = Math.PI / 2.1; // không lật xuống dưới sàn
        controls.minDistance = 6;
        controls.maxDistance = 45;

        // ---------- Lights ----------
        scene.add(new THREE.AmbientLight(0x8899bb, 0.55));

        const keyLight = new THREE.DirectionalLight(0xffffff, 1.1);
        keyLight.position.set(6, 14, 8);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(2048, 2048);
        keyLight.shadow.camera.left = -20;
        keyLight.shadow.camera.right = 20;
        keyLight.shadow.camera.top = 20;
        keyLight.shadow.camera.bottom = -20;
        scene.add(keyLight);

        const screenGlow = new THREE.PointLight(0xe50914, 30, 40, 1.8);
        screenGlow.position.set(0, 5, -4);
        scene.add(screenGlow);

        // ---------- Floor ----------
        const floor = new THREE.Mesh(
            new THREE.PlaneGeometry(120, 120),
            new THREE.MeshStandardMaterial({ color: 0x101014, roughness: 0.95 }),
        );
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        scene.add(floor);

        // ---------- Screen: tấm trắng phát sáng + viền đỏ ----------
        const maxCols = Math.max(...seats.map((r) => r.length));
        const screenW = Math.max(12, maxCols * 1.05);
        const screenZ = -3.4;

        const screen = new THREE.Mesh(
            new THREE.PlaneGeometry(screenW, screenW * 0.42),
            new THREE.MeshStandardMaterial({
                color: 0xdfe4f0,
                emissive: 0xbfc8e8,
                emissiveIntensity: 0.55,
                roughness: 0.4,
            }),
        );
        screen.position.set(0, screenW * 0.21 + 0.6, screenZ);
        scene.add(screen);

        const screenBar = new THREE.Mesh(
            new THREE.BoxGeometry(screenW + 0.6, 0.22, 0.22),
            new THREE.MeshStandardMaterial({ color: 0xe50914, emissive: 0xe50914, emissiveIntensity: 1.6 }),
        );
        screenBar.position.set(0, 0.35, screenZ + 0.1);
        scene.add(screenBar);

        // ---------- Seat geometry: đệm ngồi + thành tựa ----------
        const cushion = new THREE.BoxGeometry(0.92, 0.28, 0.85);
        cushion.translate(0, 0.42, 0.05);
        const backrest = new THREE.BoxGeometry(0.92, 0.95, 0.22);
        backrest.translate(0, 0.8, 0.42);
        const seatGeo = mergeGeometries([cushion, backrest])!;

        const materials = (Object.keys(TIER_COLOR) as Exclude<SeatTier, 'empty'>[]).map(
            (tier) =>
                new THREE.MeshStandardMaterial({
                    color: TIER_COLOR[tier],
                    roughness: 0.65,
                    metalness: 0.05,
                }),
        );
        const tierKeys = Object.keys(TIER_COLOR) as Exclude<SeatTier, 'empty'>[];

        // Group ghế theo tier -> InstancedMesh cho nhẹ
        const rowGap = 1.7;
        const seatGap = 1.18;
        const totalDepth = seats.length * rowGap;

        const disposers: THREE.InstancedMesh[] = [];
        const dummy = new THREE.Object3D();

        tierKeys.forEach((tier, ti) => {
            const positions: { x: number; z: number; couple: boolean }[] = [];
            seats.forEach((row, r) => {
                row.forEach((cell, c) => {
                    if (cell !== tier) return;
                    // Căn giữa từng hàng — hàng ngắn/dài khác nhau vẫn đối xứng
                    positions.push({ x: (c - (row.length - 1) / 2) * seatGap, z: r * rowGap, couple: tier === 'couple' });
                });
            });
            if (positions.length === 0) return;

            const inst = new THREE.InstancedMesh(seatGeo, materials[ti], positions.length);
            positions.forEach((pos, i) => {
                dummy.position.set(pos.x, 0, pos.z);
                dummy.scale.set(pos.couple ? 1.65 : 1, 1, 1);
                dummy.updateMatrix();
                inst.setMatrixAt(i, dummy.matrix);
            });
            inst.castShadow = true;
            inst.receiveShadow = true;
            scene.add(inst);
            disposers.push(inst);
        });

        // ---------- Nhãn hàng A/B/C ở mép trái sàn ----------
        const makeLabel = (text: string) => {
            const cv = document.createElement('canvas');
            cv.width = cv.height = 64;
            const ctx = cv.getContext('2d')!;
            ctx.font = 'bold 44px system-ui';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#8a8f9e';
            ctx.fillText(text, 32, 34);
            const tex = new THREE.CanvasTexture(cv);
            const sprite = new THREE.Sprite(
                new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.85 }),
            );
            sprite.scale.set(0.9, 0.9, 1);
            return { sprite, tex };
        };
        const labelRes: { tex: THREE.Texture; mat: THREE.Material }[] = [];
        const maxRowLen = Math.max(...seats.map((r) => r.length));
        seats.forEach((_, r) => {
            const label = ROW_LABELS[r] ?? String(r + 1);
            const { sprite, tex } = makeLabel(label);
            labelRes.push({ tex, mat: sprite.material as THREE.Material });
            sprite.position.set(-(maxRowLen * seatGap) / 2 - 1.6, 0.55, r * rowGap);
            scene.add(sprite);
        });

        // ---------- Camera + target ----------
        const centerZ = (totalDepth - rowGap) / 2;
        camera.position.set(totalDepth * 0.38, Math.max(6, totalDepth * 0.5), totalDepth + 4.5);
        controls.target.set(0, 0.5, centerZ);
        controls.update();

        // ---------- Loop + resize ----------
        let raf = 0;
        const tick = () => {
            controls.update();
            renderer.render(scene, camera);
            raf = requestAnimationFrame(tick);
        };
        tick();

        const onResize = () => {
            const w = mount.clientWidth;
            camera.aspect = w / height;
            camera.updateProjectionMatrix();
            renderer.setSize(w, height);
        };
        const ro = new ResizeObserver(onResize);
        ro.observe(mount);

        return () => {
            cancelAnimationFrame(raf);
            ro.disconnect();
            controls.dispose();
            disposers.forEach((i) => i.dispose());
            seatGeo.dispose();
            cushion.dispose();
            backrest.dispose();
            materials.forEach((m) => m.dispose());
            labelRes.forEach((l) => {
                l.tex.dispose();
                l.mat.dispose();
            });
            renderer.dispose();
            mount.removeChild(renderer.domElement);
        };
    }, [seats]);

    return <div ref={mountRef} className="mx-auto w-full max-w-3xl overflow-hidden rounded-xl border border-white/10 bg-[#0b0b0e]" />;
};

export default SeatMap3D;
