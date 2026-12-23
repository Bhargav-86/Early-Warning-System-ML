document.addEventListener('DOMContentLoaded', () => {
    // 1. Initialize GSAP Animations
    gsap.registerPlugin(ScrollTrigger);

    // Reveal animations on scroll
    const revealElements = document.querySelectorAll('.reveal-up');
    revealElements.forEach((el) => {
        gsap.to(el, {
            scrollTrigger: {
                trigger: el,
                start: "top 85%",
            },
            opacity: 1,
            y: 0,
            duration: 0.8,
            ease: "power3.out"
        });
    });

    // Staggered cards
    const cardContainers = document.querySelectorAll('.stagger-container');
    cardContainers.forEach((container) => {
        gsap.from(container.children, {
            scrollTrigger: {
                trigger: container,
                start: "top 80%"
            },
            y: 50,
            opacity: 0,
            duration: 0.6,
            stagger: 0.15,
            ease: "power2.out"
        });
    });

    // Navbar scroll effect
    const navbar = document.querySelector('.navbar');
    if (navbar) {
        window.addEventListener('scroll', () => {
            if (window.scrollY > 50) {
                navbar.classList.add('navbar-glass');
                navbar.classList.remove('bg-transparent');
            } else {
                navbar.classList.remove('navbar-glass');
                navbar.classList.add('bg-transparent');
            }
        });
    }

    // Counter animations for Analytics Section
    const counters = document.querySelectorAll('.counter-value');
    counters.forEach(counter => {
        ScrollTrigger.create({
            trigger: counter,
            start: "top 85%",
            onEnter: () => {
                const target = +counter.getAttribute('data-target');
                gsap.to(counter, {
                    innerHTML: target,
                    duration: 2,
                    ease: "power2.out",
                    snap: { innerHTML: 1 },
                    onUpdate: function() {
                        counter.innerHTML = Math.ceil(this.targets()[0].innerHTML);
                    }
                });
            },
            once: true
        });
    });

    // Workflow line animations
    gsap.utils.toArray('.workflow-arrow').forEach(arrow => {
        gsap.fromTo(arrow, 
            { opacity: 0, scaleX: 0, transformOrigin: "left center" },
            { 
                opacity: 0.5, 
                scaleX: 1, 
                duration: 1, 
                scrollTrigger: {
                    trigger: arrow,
                    start: "top 85%"
                }
            }
        );
    });

    // 1.5 Premium Micro-Interactions (Ripple Effect)
    const buttons = document.querySelectorAll('.btn-premium');
    buttons.forEach(btn => {
        btn.addEventListener('click', function(e) {
            let x = e.clientX - e.target.getBoundingClientRect().left;
            let y = e.clientY - e.target.getBoundingClientRect().top;
            let ripples = document.createElement('span');
            ripples.style.left = x + 'px';
            ripples.style.top = y + 'px';
            ripples.classList.add('ripple');
            this.appendChild(ripples);
            setTimeout(() => { ripples.remove() }, 1000);
        });
    });

    // 2. Initialize Three.js Background (if canvas exists)
    const canvas = document.getElementById('bg-canvas');
    if (canvas && typeof THREE !== 'undefined') {
        initThreeJS(canvas);
    }
});

function initThreeJS(canvas) {
    const scene = new THREE.Scene();
    
    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 5;

    const renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);

    // Neon Green Fluid Wireframe Wave (Inspired by Image)
    const waveGeometry = new THREE.PlaneGeometry(30, 20, 60, 40);
    const waveMaterial = new THREE.MeshBasicMaterial({
        color: 0x52ff00, // Neon green from the image
        wireframe: true,
        transparent: true,
        opacity: 0.15
    });
    const waveMesh = new THREE.Mesh(waveGeometry, waveMaterial);
    
    // Rotate to lie flat and push back a bit
    waveMesh.rotation.x = -Math.PI / 2 + 0.2;
    waveMesh.position.y = -3;
    waveMesh.position.z = -5;
    scene.add(waveMesh);
    
    // Store original vertices for wave animation
    const positionAttribute = waveGeometry.attributes.position;
    const vertexData = [];
    for (let i = 0; i < positionAttribute.count; i++) {
        vertexData.push({
            x: positionAttribute.getX(i),
            y: positionAttribute.getY(i),
            z: positionAttribute.getZ(i),
            ang: Math.random() * Math.PI * 2,
            amp: 0.5 + Math.random() * 1.5,
            speed: 0.01 + Math.random() * 0.02
        });
    }

    // Ambient Particles (Gold/Orange sparks from the top left of image)
    const particlesGeometry = new THREE.BufferGeometry();
    const particlesCount = 200;
    const posArray = new Float32Array(particlesCount * 3);
    for(let i = 0; i < particlesCount * 3; i++) {
        posArray[i] = (Math.random() - 0.5) * 20;
    }
    particlesGeometry.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
    const particlesMaterial = new THREE.PointsMaterial({
        size: 0.05,
        color: 0xf9d423, // Gold color
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending
    });
    const particlesMesh = new THREE.Points(particlesGeometry, particlesMaterial);
    scene.add(particlesMesh);

    // Rotating analytical rings (Removed as per user request)
    // const ringGeometry = new THREE.TorusGeometry(3, 0.02, 16, 100);
    // const ringMaterial = new THREE.MeshBasicMaterial({ color: 0x86A8E7, transparent: true, opacity: 0.2 });
    // const ring1 = new THREE.Mesh(ringGeometry, ringMaterial);
    // const ring2 = new THREE.Mesh(ringGeometry, ringMaterial);
    // ring1.rotation.x = Math.PI / 2;
    // ring2.rotation.y = Math.PI / 2;
    // scene.add(ring1);
    // scene.add(ring2);

    // Rotating globe/sphere if specific ID exists
    const globeContainer = document.getElementById('globe-container');
    let globeMesh;
    if(globeContainer) {
        // We will create the globe in the globe container, not the background canvas
        // This function handles the background ambient particles
    }

    // Mouse interactivity
    let mouseX = 0;
    let mouseY = 0;
    
    document.addEventListener('mousemove', (event) => {
        mouseX = event.clientX / window.innerWidth - 0.5;
        mouseY = event.clientY / window.innerHeight - 0.5;
    });

    const clock = new THREE.Clock();

    function animate() {
        requestAnimationFrame(animate);
        const elapsedTime = clock.getElapsedTime();

        // Animate Fluid Wave
        const posAttribute = waveGeometry.attributes.position;
        for (let i = 0; i < posAttribute.count; i++) {
            const data = vertexData[i];
            const newZ = Math.sin(elapsedTime * 2 + data.x * 0.5 + data.y * 0.5) * 1.5;
            posAttribute.setZ(i, newZ);
        }
        posAttribute.needsUpdate = true;
        
        waveMesh.rotation.z = elapsedTime * 0.05;

        // Animate particles
        particlesMesh.rotation.y = elapsedTime * 0.05;
        particlesMesh.rotation.x = elapsedTime * 0.02;

        // Animate rings (Removed)
        // ring1.rotation.z = elapsedTime * 0.2;
        // ring2.rotation.z = -elapsedTime * 0.15;
        // ring1.rotation.x = Math.PI/2 + Math.sin(elapsedTime * 0.5) * 0.2;

        // Slight parallax based on mouse
        camera.position.x += (mouseX * 2 - camera.position.x) * 0.05;
        camera.position.y += (-mouseY * 2 - camera.position.y) * 0.05;
        camera.lookAt(scene.position);

        renderer.render(scene, camera);
    }
    
    animate();

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
}
