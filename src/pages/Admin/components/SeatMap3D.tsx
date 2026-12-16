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
    /** Click lên ghế trong 3D — gọi với (row, col) */
    onPaint?: (row: number, col: number) => void;
    /** Dòng to trên màn hình chiếu (vd: "Phòng 1 · IMAX") */
    title?: string;
    /** Dòng nhỏ dưới title (vd: tên rạp) */
    subtitle?: string;
}

/** Sơ đồ rạp 3D bằng three.js — ghế là mesh (đệm + thành tựa), màn hình phát sáng, click/hover raycast */
const SeatMap3D: React.FC<SeatMap3DProps> = ({ seats, onPaint, title, subtitle }) => {
    const mountRef = useRef<HTMLDivElement>(null);
    // Giữ instanced mesh + map instanceId -> ô ghế để đổi màu không cần rebuild scene
    const instRef = useRef<THREE.InstancedMesh | null>(null);
    const cellsRef = useRef<{ r: number; c: number }[]>([]);
    const paintRef = useRef(onPaint);
    paintRef.current = onPaint;
    const seatsRef = useRef(seats);
    seatsRef.current = seats;
    // Giữ góc camera khi scene phải rebuild (tô 'Lối đi' đổi cấu trúc)
    const camRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

    // Key cấu trúc: chỉ rebuild scene khi ghế được thêm/xóa — tô đổi hạng không rebuild
    const structureKey = seats.map((r) => r.map((t) => (t === 'empty' ? '-' : '#')).join('')).join('|');

    // ---------- Build scene (chỉ khi cấu trúc thay đổi) ----------
    useEffect(() => {
        const mount = mountRef.current;
        if (!mount) return;

        const width = mount.clientWidth;
        const height = Math.max(380, Math.min(520, mount.clientWidth * 0.5));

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
        controls.rotateSpeed = 0.4;
        controls.zoomSpeed = 0.75;
        controls.panSpeed = 0.6;
        controls.maxPolarAngle = Math.PI / 2.1;
        controls.minDistance = 6;
        controls.maxDistance = 45;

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

        const floor = new THREE.Mesh(
            new THREE.PlaneGeometry(120, 120),
            new THREE.MeshStandardMaterial({ color: 0x101014, roughness: 0.95 }),
        );
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        scene.add(floor);

        const maxCols = Math.max(...seats.map((r) => r.length));
        const screenW = Math.max(12, maxCols * 1.05);
        const screenZ = -3.4;

        // ---------- Màn hình: canvas texture có nội dung ----------
        const screenCv = document.createElement('canvas');
        screenCv.width = 1024;
        screenCv.height = 440;
        const sctx = screenCv.getContext('2d')!;
        const bg = sctx.createLinearGradient(0, 0, 0, 440);
        bg.addColorStop(0, '#1c2438');
        bg.addColorStop(0.55, '#111623');
        bg.addColorStop(1, '#0a0d14');
        sctx.fillStyle = bg;
        sctx.fillRect(0, 0, 1024, 440);
        const halo = sctx.createRadialGradient(512, 200, 40, 512, 200, 440);
        halo.addColorStop(0, 'rgba(170,190,240,0.25)');
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        sctx.fillStyle = halo;
        sctx.fillRect(0, 0, 1024, 440);
        sctx.textAlign = 'center';
        sctx.textBaseline = 'middle';
        sctx.font = '700 112px system-ui, sans-serif';
        sctx.fillStyle = '#f2f5fc';
        sctx.fillText('theMovies', 512, 160);
        sctx.font = '600 40px system-ui, sans-serif';
        sctx.fillStyle = '#aeb6cc';
        sctx.fillText(title ?? '', 512, 268);
        sctx.font = '400 30px system-ui, sans-serif';
        sctx.fillStyle = '#6d7590';
        sctx.fillText(subtitle ?? '', 512, 330);
        sctx.fillStyle = '#e50914';
        sctx.fillRect(512 - 130, 376, 260, 5);
        const screenTex = new THREE.CanvasTexture(screenCv);
        screenTex.colorSpace = THREE.SRGBColorSpace;

        const screen = new THREE.Mesh(
            new THREE.PlaneGeometry(screenW, screenW * 0.42),
            new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }),
        );
        screen.position.set(0, screenW * 0.21 + 0.6, screenZ);
        scene.add(screen);

        const screenBar = new THREE.Mesh(
            new THREE.BoxGeometry(screenW + 0.6, 0.22, 0.22),
            new THREE.MeshStandardMaterial({ color: 0xe50914, emissive: 0xe50914, emissiveIntensity: 1.6 }),
        );
        screenBar.position.set(0, 0.35, screenZ + 0.1);
        scene.add(screenBar);

        // ---------- Ghế: 1 InstancedMesh, màu per-instance ----------
        const cushion = new THREE.BoxGeometry(0.92, 0.28, 0.85);
        cushion.translate(0, 0.42, 0.05);
        const backrest = new THREE.BoxGeometry(0.92, 0.95, 0.22);
        backrest.translate(0, 0.8, 0.42);
        const seatGeo = mergeGeometries([cushion, backrest])!;
        const seatMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, metalness: 0.05 });

        const rowGap = 1.7;
        const seatGap = 1.18;
        const totalDepth = seats.length * rowGap;

        const cells: { r: number; c: number; couple: boolean }[] = [];
        seats.forEach((row, r) =>
            row.forEach((cell, c) => {
                if (cell !== 'empty') cells.push({ r, c, couple: cell === 'couple' });
            }),
        );

        const inst = new THREE.InstancedMesh(seatGeo, seatMat, cells.length);
        const dummy = new THREE.Object3D();
        const initColor = new THREE.Color();
        cells.forEach((cell, i) => {
            const row = seats[cell.r];
            dummy.position.set((cell.c - (row.length - 1) / 2) * seatGap, 0, cell.r * rowGap);
            dummy.scale.set(cell.couple ? 1.65 : 1, 1, 1);
            dummy.updateMatrix();
            inst.setMatrixAt(i, dummy.matrix);
            const tier = seats[cell.r][cell.c];
            inst.setColorAt(i, initColor.set(TIER_COLOR[tier as Exclude<SeatTier, 'empty'>] ?? TIER_COLOR.standard));
        });
        inst.castShadow = true;
        inst.receiveShadow = true;
        scene.add(inst);
        instRef.current = inst;
        cellsRef.current = cells;

        // ---------- Nhãn hàng A/B/C ----------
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
            const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.85 }));
            sprite.scale.set(0.9, 0.9, 1);
            return { sprite, tex };
        };
        const labelRes: { tex: THREE.Texture; mat: THREE.Material }[] = [];
        seats.forEach((_, r) => {
            const { sprite, tex } = makeLabel(ROW_LABELS[r] ?? String(r + 1));
            labelRes.push({ tex, mat: sprite.material as THREE.Material });
            sprite.position.set(-(maxCols * seatGap) / 2 - 1.6, 0.55, r * rowGap);
            scene.add(sprite);
        });

        // ---------- Camera ----------
        const centerZ = (totalDepth - rowGap) / 2;
        if (camRef.current) {
            camera.position.copy(camRef.current.pos);
            controls.target.copy(camRef.current.target);
        } else {
            camera.position.set(totalDepth * 0.38, Math.max(6, totalDepth * 0.5), totalDepth + 4.5);
            controls.target.set(0, 0.5, centerZ);
        }
        controls.update();

        // ---------- Raycast: hover sáng ghế + click tô ----------
        const raycaster = new THREE.Raycaster();
        const ptr = new THREE.Vector2();
        let hovered = -1;
        const tmpColor = new THREE.Color();

        const tierColorOf = (i: number) => {
            const cell = cells[i];
            const tier = seatsRef.current[cell.r][cell.c];
            return tmpColor.set(TIER_COLOR[tier as Exclude<SeatTier, 'empty'>] ?? TIER_COLOR.standard);
        };

        const pick = (e: PointerEvent) => {
            const rect = renderer.domElement.getBoundingClientRect();
            ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            ptr.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
            raycaster.setFromCamera(ptr, camera);
            const hit = raycaster.intersectObject(inst)[0];
            return hit?.instanceId ?? -1;
        };

        const onMove = (e: PointerEvent) => {
            const id = pick(e);
            if (id === hovered) return;
            if (hovered >= 0) inst.setColorAt(hovered, tierColorOf(hovered));
            hovered = id;
            if (hovered >= 0) {
                inst.setColorAt(hovered, tierColorOf(hovered).multiplyScalar(1.8));
                renderer.domElement.style.cursor = 'pointer';
            } else {
                renderer.domElement.style.cursor = 'grab';
            }
            if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        };

        let downX = 0;
        let downY = 0;
        const onDown = (e: PointerEvent) => {
            downX = e.clientX;
            downY = e.clientY;
        };
        const onUp = (e: PointerEvent) => {
            // Chỉ tô khi gần như không kéo — phân biệt click vs xoay view
            if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
            const id = pick(e);
            if (id >= 0) {
                const cell = cells[id];
                paintRef.current?.(cell.r, cell.c);
            }
        };

        renderer.domElement.addEventListener('pointermove', onMove);
        renderer.domElement.addEventListener('pointerdown', onDown);
        renderer.domElement.addEventListener('pointerup', onUp);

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
            camRef.current = { pos: camera.position.clone(), target: controls.target.clone() };
            cancelAnimationFrame(raf);
            ro.disconnect();
            controls.dispose();
            inst.dispose();
            seatGeo.dispose();
            screenTex.dispose();
            cushion.dispose();
            backrest.dispose();
            seatMat.dispose();
            labelRes.forEach((l) => {
                l.tex.dispose();
                l.mat.dispose();
            });
            renderer.domElement.removeEventListener('pointermove', onMove);
            renderer.domElement.removeEventListener('pointerdown', onDown);
            renderer.domElement.removeEventListener('pointerup', onUp);
            renderer.dispose();
            mount.removeChild(renderer.domElement);
            instRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [structureKey]);

    // ---------- Đồng bộ màu khi tô hạng (không rebuild scene) ----------
    useEffect(() => {
        const inst = instRef.current;
        if (!inst) return;
        const c = new THREE.Color();
        cellsRef.current.forEach((cell, i) => {
            const tier = seats[cell.r][cell.c];
            inst.setColorAt(i, c.set(TIER_COLOR[tier as Exclude<SeatTier, 'empty'>] ?? TIER_COLOR.standard));
        });
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    }, [seats]);

    return (
        <div
            ref={mountRef}
            className="mx-auto w-full max-w-3xl overflow-hidden rounded-xl border border-white/10 bg-[#0b0b0e]"
        />
    );
};

export default SeatMap3D;
