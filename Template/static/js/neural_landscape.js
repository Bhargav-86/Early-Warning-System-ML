document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('neural-canvas');
    if (!canvas || typeof THREE === 'undefined') return;

    // --- SCENE SETUP ---
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0a0a1a, 0.02); // Deep cinematic fog

    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 5, 20);

    const renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: false }); // antialias false for postprocessing
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); // Limit pixel ratio for performance

    // --- POSTPROCESSING (BLOOM) ---
    const composer = new THREE.EffectComposer(renderer);
    const renderPass = new THREE.RenderPass(scene, camera);
    composer.addPass(renderPass);

    const bloomPass = new THREE.UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        1.5, // strength
        0.4, // radius
        0.85 // threshold
    );
    bloomPass.strength = 2.0; // High bloom for cinematic glow
    composer.addPass(bloomPass);

    // --- LIGHTING ---
    const ambientLight = new THREE.AmbientLight(0x044F75, 1.5);
    scene.add(ambientLight);

    const neonGreenLight = new THREE.PointLight(0x39FF14, 2, 50);
    neonGreenLight.position.set(0, 10, 0);
    scene.add(neonGreenLight);

    const cyanLight = new THREE.PointLight(0x00ffff, 1.5, 100);
    cyanLight.position.set(-15, 5, -10);
    scene.add(cyanLight);

    // --- SHADERS FOR TERRAIN ---
    // Simplex noise function for GLSL
    const noiseShader = `
        // GLSL Simplex Noise 3D
        vec4 permute(vec4 x){return mod(((x*34.0)+1.0)*x, 289.0);}
        vec4 taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314 * r;}
        float snoise(vec3 v){ 
            const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
            const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);
            vec3 i  = floor(v + dot(v, C.yyy) );
            vec3 x0 = v - i + dot(i, C.xxx) ;
            vec3 g = step(x0.yzx, x0.xyz);
            vec3 l = 1.0 - g;
            vec3 i1 = min( g.xyz, l.zxy );
            vec3 i2 = max( g.xyz, l.zxy );
            vec3 x1 = x0 - i1 + 1.0 * C.xxx;
            vec3 x2 = x0 - i2 + 2.0 * C.xxx;
            vec3 x3 = x0 - 1.0 + 3.0 * C.xxx;
            i = mod(i, 289.0 ); 
            vec4 p = permute( permute( permute( 
                        i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
                    + i.y + vec4(0.0, i1.y, i2.y, 1.0 )) 
                    + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));
            float n_ = 1.0/7.0;
            vec3  ns = n_ * D.wyz - D.xzx;
            vec4 j = p - 49.0 * floor(p * ns.z *ns.z);
            vec4 x_ = floor(j * ns.z);
            vec4 y_ = floor(j - 7.0 * x_ );
            vec4 x = x_ *ns.x + ns.yyyy;
            vec4 y = y_ *ns.x + ns.yyyy;
            vec4 h = 1.0 - abs(x) - abs(y);
            vec4 b0 = vec4( x.xy, y.xy );
            vec4 b1 = vec4( x.zw, y.zw );
            vec4 s0 = floor(b0)*2.0 + 1.0;
            vec4 s1 = floor(b1)*2.0 + 1.0;
            vec4 sh = -step(h, vec4(0.0));
            vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
            vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;
            vec3 p0 = vec3(a0.xy,h.x);
            vec3 p1 = vec3(a0.zw,h.y);
            vec3 p2 = vec3(a1.xy,h.z);
            vec3 p3 = vec3(a1.zw,h.w);
            vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
            p0 *= norm.x;
            p1 *= norm.y;
            p2 *= norm.z;
            p3 *= norm.w;
            vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
            m = m * m;
            return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3) ) );
        }
    `;

    const terrainVertexShader = `
        ${noiseShader}
        uniform float uTime;
        varying float vElevation;
        
        void main() {
            vec3 pos = position;
            // Generate waves using noise
            float elevation = snoise(vec3(pos.x * 0.05, pos.y * 0.05 + uTime * 0.2, uTime * 0.1)) * 4.0;
            // Add secondary high-frequency noise
            elevation += snoise(vec3(pos.x * 0.15, pos.y * 0.15, uTime * 0.15)) * 1.0;
            
            pos.z += elevation;
            vElevation = elevation;
            
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
    `;

    const terrainFragmentShader = `
        uniform vec3 uColor;
        varying float vElevation;
        
        void main() {
            // Create a glowing grid/wireframe effect based on elevation
            float intensity = smoothstep(-1.0, 4.0, vElevation) * 0.8 + 0.2;
            vec3 glowColor = uColor * intensity;
            gl_FragColor = vec4(glowColor, 0.4); // Semi-transparent for overlapping waves
        }
    `;

    // --- TERRAIN ---
    const terrainGeometry = new THREE.PlaneGeometry(100, 100, 120, 120);
    const terrainMaterial = new THREE.ShaderMaterial({
        vertexShader: terrainVertexShader,
        fragmentShader: terrainFragmentShader,
        uniforms: {
            uTime: { value: 0 },
            uColor: { value: new THREE.Color('#39FF14') } // Neon green
        },
        wireframe: true,
        transparent: true,
        side: THREE.DoubleSide
    });

    const terrain = new THREE.Mesh(terrainGeometry, terrainMaterial);
    terrain.rotation.x = -Math.PI / 2;
    terrain.position.y = -8;
    scene.add(terrain);

    // --- NEURAL DATA NODES (PARTICLES) ---
    const particlesGeometry = new THREE.BufferGeometry();
    const particleCount = 2500;
    const posArray = new Float32Array(particleCount * 3);
    const scaleArray = new Float32Array(particleCount);

    for(let i = 0; i < particleCount; i++) {
        posArray[i*3] = (Math.random() - 0.5) * 80;
        posArray[i*3 + 1] = Math.random() * 25 - 5;
        posArray[i*3 + 2] = (Math.random() - 0.5) * 80;
        scaleArray[i] = Math.random();
    }

    particlesGeometry.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
    particlesGeometry.setAttribute('aScale', new THREE.BufferAttribute(scaleArray, 1));

    const particlesMaterial = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uColor: { value: new THREE.Color('#00ffff') }
        },
        vertexShader: `
            uniform float uTime;
            attribute float aScale;
            varying float vScale;
            void main() {
                vScale = aScale;
                vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                gl_PointSize = (15.0 * aScale) * (1.0 / -mvPosition.z) * (sin(uTime * 2.0 + aScale * 10.0) * 0.5 + 0.5 + 0.5);
                gl_Position = projectionMatrix * mvPosition;
            }
        `,
        fragmentShader: `
            uniform vec3 uColor;
            void main() {
                // Circular soft particle
                float strength = distance(gl_PointCoord, vec2(0.5));
                strength = 1.0 - strength;
                strength = pow(strength, 3.0);
                if(strength < 0.01) discard;
                gl_FragColor = vec4(uColor, strength);
            }
        `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    const particleMesh = new THREE.Points(particlesGeometry, particlesMaterial);
    scene.add(particleMesh);

    // --- FLOATING STATISTICAL OBJECTS (NEURAL CORE) ---
    const statGroup = new THREE.Group();
    scene.add(statGroup);

    // Central Neural Core (Geodesic Sphere)
    const coreGeo = new THREE.IcosahedronGeometry(4, 2);
    const coreMat = new THREE.MeshBasicMaterial({ 
        color: 0x39FF14, // Neon green
        wireframe: true,
        transparent: true,
        opacity: 0.15
    });
    const neuralCore = new THREE.Mesh(coreGeo, coreMat);
    statGroup.add(neuralCore);

    // Inner Solid Core
    const innerCoreGeo = new THREE.IcosahedronGeometry(2, 1);
    const innerCoreMat = new THREE.MeshBasicMaterial({ 
        color: 0x00ffff, // Cyan
        wireframe: true,
        transparent: true,
        opacity: 0.3
    });
    const innerCore = new THREE.Mesh(innerCoreGeo, innerCoreMat);
    statGroup.add(innerCore);

    // Orbiting Data Cubes
    for (let i = 0; i < 8; i++) {
        const cubeGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
        const cubeMat = new THREE.MeshBasicMaterial({ 
            color: i % 2 === 0 ? 0x39FF14 : 0x00ffff,
            wireframe: true,
            transparent: true,
            opacity: 0.6
        });
        const cube = new THREE.Mesh(cubeGeo, cubeMat);
        
        // Random starting angles
        cube.userData = { 
            angle: Math.random() * Math.PI * 2, 
            radius: 6 + Math.random() * 3, 
            speed: (Math.random() - 0.5) * 0.02,
            rotSpeed: (Math.random() - 0.5) * 0.05
        };
        statGroup.add(cube);
    }

    statGroup.position.set(12, 6, -20);

    // --- INTERACTION ---
    let mouseX = 0;
    let mouseY = 0;
    let targetX = 0;
    let targetY = 0;

    const windowHalfX = window.innerWidth / 2;
    const windowHalfY = window.innerHeight / 2;

    document.addEventListener('mousemove', (event) => {
        mouseX = (event.clientX - windowHalfX);
        mouseY = (event.clientY - windowHalfY);
    });

    // --- ANIMATION LOOP ---
    const clock = new THREE.Clock();

    function animate() {
        requestAnimationFrame(animate);
        const elapsedTime = clock.getElapsedTime();

        // Update Uniforms
        terrainMaterial.uniforms.uTime.value = elapsedTime;
        particlesMaterial.uniforms.uTime.value = elapsedTime;

        // Cinematic Parallax (Inertia)
        targetX = mouseX * 0.002;
        targetY = mouseY * 0.002;

        camera.position.x += (targetX - camera.position.x) * 0.02;
        camera.position.y += (-targetY - camera.position.y) * 0.02;
        camera.lookAt(scene.position);

        // Rotate particles slowly
        particleMesh.rotation.y = elapsedTime * 0.05;

        // Animate Stat Group (Neural Core)
        statGroup.position.y = 6 + Math.sin(elapsedTime * 0.5) * 1.5;
        neuralCore.rotation.y = elapsedTime * 0.1;
        neuralCore.rotation.x = elapsedTime * 0.05;
        innerCore.rotation.y = -elapsedTime * 0.15;
        innerCore.rotation.z = elapsedTime * 0.1;

        // Animate Orbiting Data Cubes
        statGroup.children.forEach(child => {
            if (child.geometry.type === 'BoxGeometry') {
                child.userData.angle += child.userData.speed;
                child.position.x = Math.cos(child.userData.angle) * child.userData.radius;
                child.position.z = Math.sin(child.userData.angle) * child.userData.radius;
                child.position.y = Math.sin(elapsedTime + child.userData.angle) * 2;
                
                child.rotation.x += child.userData.rotSpeed;
                child.rotation.y += child.userData.rotSpeed;
            }
        });

        // Move Neon Light
        neonGreenLight.position.x = Math.sin(elapsedTime) * 20;
        neonGreenLight.position.z = Math.cos(elapsedTime) * 20;

        // Render via Composer
        composer.render();
    }

    animate();

    // --- RESIZE HANDLER ---
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
        composer.setSize(window.innerWidth, window.innerHeight);
    });
});
