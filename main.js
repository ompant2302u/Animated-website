(function () {
    const TOTAL_FRAMES = 123;
    const FRAME_PAD = 3;
    const BRAND_HIDE_AT = 0.3;
    const MAX_DPR = 2;
    const VIEW_INSET_ZOOM = 1.0;
    const VERTICAL_OFFSET = -0.07;

    let displayedProgress = 0;

    const scene = document.querySelector('.scroll-scene');
    const overlay = document.querySelector('.overlay-stack');
    const canvas = document.getElementById('frame-canvas');
    if (!scene || !overlay || !canvas) return;

    const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    if (!ctx) return;

    const framePath = (index) => `frames/ezgif-frame-${String(index).padStart(FRAME_PAD, '0')}.jpg`;
    const images = [];

    for (let i = 1; i <= TOTAL_FRAMES; i += 1) {
        const img = new Image();
        img.decoding = 'async';
        img.loading = 'eager';
        img.src = framePath(i);
        images.push(img);
    }

    function waitImageReady(img) {
        return new Promise((resolve) => {
            if (img.complete && img.naturalWidth > 0) {
                resolve();
                return;
            }
            const done = () => {
                img.removeEventListener('load', done);
                img.removeEventListener('error', done);
                resolve();
            };
            img.addEventListener('load', done, { once: true });
            img.addEventListener('error', done, { once: true });
        });
    }

    function clamp(value, min, max) {
        return Math.min(max, Math.max(min, value));
    }

    function nearestReadyFrameIndex(zeroBasedIdeal) {
        const clamped = clamp(zeroBasedIdeal, 0, TOTAL_FRAMES - 1);
        if (images[clamped]?.complete && images[clamped].naturalWidth > 0) {
            return clamped;
        }
        for (let i = clamped - 1; i >= 0; i -= 1) {
            if (images[i]?.complete && images[i].naturalWidth > 0) return i;
        }
        for (let i = clamped + 1; i < TOTAL_FRAMES; i += 1) {
            if (images[i]?.complete && images[i].naturalWidth > 0) return i;
        }
        return 0;
    }

    let lastDrawnIndex = -1;
    let rafId = 0;

    function drawFrame(index) {
        const img = images[index];
        if (!img || !img.complete || img.naturalWidth === 0) return;

        const shell = canvas.parentElement;
        if (!shell) return;

        const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
        const w = Math.max(1, Math.floor(shell.clientWidth));
        const h = Math.max(1, Math.floor(shell.clientHeight));
        const nextW = Math.floor(w * dpr);
        const nextH = Math.floor(h * dpr);

        if (canvas.width !== nextW || canvas.height !== nextH) {
            canvas.width = nextW;
            canvas.height = nextH;
            lastDrawnIndex = -1;
        }

        if (lastDrawnIndex === index) return;
        lastDrawnIndex = index;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = '#050505';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const iw = img.naturalWidth;
        const ih = img.naturalHeight;
        const cover = Math.max(w / iw, h / ih);
        const dw = iw * cover * VIEW_INSET_ZOOM;
        const dh = ih * cover * VIEW_INSET_ZOOM;
        const dx = (w - dw) / 2;
        const dy = (h - dh) / 2 + h * VERTICAL_OFFSET;

        ctx.drawImage(img, 0, 0, iw, ih, dx, dy, dw, dh);
    }

    function tick() {
        rafId = 0;
        const rect = scene.getBoundingClientRect();
        const viewHeight = window.innerHeight;
        const track = rect.height - viewHeight;
        const progress = track > 0 ? clamp(-rect.top / track, 0, 1) : 0;
        displayedProgress += (progress - displayedProgress) * 0.14;
        if (Math.abs(progress - displayedProgress) < 0.001) displayedProgress = progress;
        const idealIndex = Math.floor(displayedProgress * (TOTAL_FRAMES - 1));
        const actualIndex = nearestReadyFrameIndex(idealIndex);

        drawFrame(actualIndex);

        if (progress < BRAND_HIDE_AT) {
            overlay.classList.remove('is-hidden');
        } else {
            overlay.classList.add('is-hidden');
        }
    }

    function scheduleTick() {
        if (!rafId) rafId = requestAnimationFrame(tick);
    }

    window.addEventListener('scroll', scheduleTick, { passive: true });
    window.addEventListener('resize', () => { lastDrawnIndex = -1; scheduleTick(); }, { passive: true });

    if ('ResizeObserver' in window && canvas.parentElement) {
        const ro = new ResizeObserver(() => { lastDrawnIndex = -1; scheduleTick(); });
        ro.observe(canvas.parentElement);
    }

    Promise.all(images.map(waitImageReady)).then(() => {
        Promise.all(images.map((img) => img.decode ? img.decode().catch(() => {}) : Promise.resolve())).then(() => {
            lastDrawnIndex = -1;
            scheduleTick();
        });
    });

    scheduleTick();
})();

(function () {
    const navbar = document.querySelector('.navbar');
    const menuToggle = document.querySelector('.menu-toggle');
    const mobileMenu = document.querySelector('.mobile-menu');
    const mobileLinks = document.querySelectorAll('.mobile-nav-link');
    const ctaButtons = document.querySelectorAll('[data-target]');
    const themeToggleButtons = document.querySelectorAll('.theme-toggle');
    const contactForm = document.querySelector('.contact-form');

    if (!navbar || !menuToggle || !mobileMenu) return;

    const THEME_KEY = 'siteTheme';
    const applyTheme = (theme) => {
        const isLight = theme === 'light';
        document.body.classList.toggle('light-mode', isLight);
        themeToggleButtons.forEach((button) => {
            button.classList.toggle('light', isLight);
            button.setAttribute('aria-pressed', isLight);
            button.setAttribute('aria-label', isLight ? 'Switch to dark mode' : 'Switch to light mode');
        });
    };

    const setTheme = (theme) => {
        localStorage.setItem(THEME_KEY, theme);
        applyTheme(theme);
    };

    const savedTheme = localStorage.getItem(THEME_KEY);
    setTheme(savedTheme === 'light' ? 'light' : 'dark');

    themeToggleButtons.forEach((button) => {
        button.addEventListener('click', () => {
            const currentTheme = document.body.classList.contains('light-mode') ? 'light' : 'dark';
            setTheme(currentTheme === 'light' ? 'dark' : 'light');
        });
    });

    let ticking = false;
    window.addEventListener('scroll', () => {
        if (!ticking) {
            requestAnimationFrame(() => {
                if (window.scrollY > 50) {
                    navbar.classList.add('scrolled');
                } else {
                    navbar.classList.remove('scrolled');
                }
                ticking = false;
            });
            ticking = true;
        }
    }, { passive: true });

    menuToggle.addEventListener('click', () => {
        const open = menuToggle.getAttribute('aria-expanded') === 'true';
        menuToggle.setAttribute('aria-expanded', open ? 'false' : 'true');
        mobileMenu.classList.toggle('active');
        mobileMenu.setAttribute('aria-hidden', open ? 'true' : 'false');
        document.body.style.overflow = open ? '' : 'hidden';
    });

    mobileLinks.forEach((link) => {
        link.addEventListener('click', () => {
            menuToggle.setAttribute('aria-expanded', 'false');
            mobileMenu.classList.remove('active');
            mobileMenu.setAttribute('aria-hidden', 'true');
            document.body.style.overflow = '';
        });
    });

    ctaButtons.forEach((button) => {
        button.addEventListener('click', (event) => {
            const targetSelector = button.dataset.target;
            if (!targetSelector) return;
            const target = document.querySelector(targetSelector);
            if (!target) return;
            event.preventDefault();

            const offset = Math.max(window.innerWidth * 0.05, 0);
            const targetPosition = target.getBoundingClientRect().top + window.scrollY - offset - 72;
            window.scrollTo({ top: targetPosition, behavior: 'smooth' });

            gsap.fromTo(button, { scale: 1 }, { scale: 0.98, duration: 0.12, yoyo: true, repeat: 1, ease: 'power2.inOut' });
        });
    });

    if (contactForm) {
        contactForm.addEventListener('submit', (event) => {
            event.preventDefault();
            const submitButton = contactForm.querySelector('.form-button');
            const successMessage = document.createElement('div');
            successMessage.className = 'form-success';
            successMessage.textContent = 'Thanks! Your message has been received. We�ll be in touch soon.';

            if (submitButton) {
                gsap.fromTo(submitButton, { scale: 1 }, { scale: 0.96, duration: 0.1, yoyo: true, repeat: 1, ease: 'power2.inOut' });
            }

            contactForm.appendChild(successMessage);
            contactForm.reset();

            gsap.fromTo(successMessage, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' });

            setTimeout(() => {
                gsap.to(successMessage, {
                    opacity: 0,
                    y: -12,
                    duration: 0.5,
                    ease: 'power2.inOut',
                    onComplete: () => successMessage.remove(),
                });
            }, 3000);
        });
    }
})();

(function () {
    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;
    gsap.registerPlugin(ScrollTrigger);

    const heroTitle = document.querySelector('.hero-title');
    const heroDescription = document.querySelector('.hero-description');
    const heroButtons = document.querySelectorAll('.hero-btn');
    const heroCard = document.querySelector('.hero-visual-card');
    const cards = document.querySelectorAll('.product-card, .experience-card, .feature-box, .story-highlight');
    const overlay = document.querySelector('.overlay-stack');
    const heroHome = document.querySelector('.hero-home');

    if (heroTitle) {
        gsap.from(heroTitle, { y: 40, opacity: 0, duration: 1.1, ease: 'power3.out' });
    }
    if (heroDescription) {
        gsap.from(heroDescription, { y: 30, opacity: 0, duration: 0.9, delay: 0.2, ease: 'power3.out' });
    }
    if (heroButtons.length) {
        gsap.from(heroButtons, { y: 30, opacity: 0, duration: 0.8, delay: 0.35, stagger: 0.12, ease: 'power3.out' });
    }
    if (heroCard) {
        gsap.from(heroCard, { scale: 0.96, opacity: 0, duration: 1, delay: 0.25, ease: 'back.out(1.2)' });
    }

    gsap.utils.toArray(cards).forEach((card) => {
        gsap.from(card, {
            scrollTrigger: {
                trigger: card,
                start: 'top 90%',
                end: 'bottom 60%',
                toggleActions: 'play none none reverse',
            },
            y: 40,
            opacity: 0,
            duration: 0.9,
            ease: 'power3.out',
        });
    });

    gsap.from('.section h2', {
        scrollTrigger: {
            trigger: '.section h2',
            start: 'top 92%',
            toggleActions: 'play none none reverse',
        },
        y: 28,
        opacity: 0,
        duration: 0.85,
        ease: 'power3.out',
        stagger: 0.08,
    });

    gsap.from('.section-copy, .story-list li, .section-pillars div, .footer-links a', {
        scrollTrigger: {
            trigger: '.section-copy',
            start: 'top 92%',
            toggleActions: 'play none none reverse',
        },
        y: 24,
        opacity: 0,
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.06,
    });

    gsap.to('.hero-card-glow', { opacity: 1, duration: 2, repeat: -1, yoyo: true, ease: 'sine.inOut' });
    gsap.to('.cta-button', { boxShadow: '0 0 48px rgba(244,0,9,0.35)', duration: 2.4, repeat: -1, yoyo: true, ease: 'sine.inOut' });

    if (overlay) {
        gsap.from(overlay, { opacity: 0, y: 20, duration: 1, delay: 0.15, ease: 'power3.out' });
    }

    const navLinks = document.querySelectorAll('.nav-link');
    const navCTA = document.querySelector('.navbar .cta-button');
    const navBar = document.querySelector('.navbar');

    if (navBar) {
        gsap.from(navBar, { y: -24, opacity: 0, duration: 0.85, ease: 'power4.out' });
    }
    if (navLinks.length) {
        gsap.from(navLinks, { y: -16, opacity: 0, duration: 0.65, delay: 0.15, stagger: 0.06, ease: 'power3.out' });
    }
    if (navCTA) {
        gsap.from(navCTA, { scale: 0.92, opacity: 0, duration: 0.7, delay: 0.3, ease: 'back.out(1.4)' });
        gsap.to(navCTA, { boxShadow: '0 0 32px rgba(244,0,9,0.35)', duration: 2.5, repeat: -1, yoyo: true, ease: 'sine.inOut' });
    }
    if (navBar) {
        gsap.to('.navbar-logo', { textShadow: '0 0 28px rgba(244,0,9,0.45)', duration: 2.6, repeat: -1, yoyo: true, ease: 'sine.inOut', delay: 0.4 });
    }

    if (heroHome) {
        ScrollTrigger.create({
            trigger: heroHome,
            start: 'top center',
            end: 'bottom top',
            onUpdate: (self) => {
                const progress = self.progress;
                gsap.to(heroHome, { filter: `blur(${Math.max(0, 3 - progress * 3)}px)`, duration: 0.2, overwrite: true });
            }
        });
    }

    const animationOverlay = document.querySelector('.overlay-stack');
    if (animationOverlay) {
        ScrollTrigger.create({
            trigger: '.scroll-scene',
            start: 'top top',
            end: 'bottom top',
            onUpdate: (self) => {
                animationOverlay.classList.toggle('is-hidden', self.progress >= 0.3);
            }
        });
    }

    document.querySelectorAll('.action-button').forEach((button) => {
        button.addEventListener('mouseenter', () => {
            gsap.to(button, { scale: 1.03, duration: 0.25, ease: 'power3.out' });
        });
        button.addEventListener('mouseleave', () => {
            gsap.to(button, { scale: 1, duration: 0.25, ease: 'power3.out' });
        });
    });
})();
