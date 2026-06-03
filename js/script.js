/* ==========================================================================
   HAPPY BIRTHDAY, OPE - INTERACTIVE & AUDIO ENGINE
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {

    /* ==========================================================================
       1. AMBIENT AUDIO SYNTHESIZER (WEB AUDIO API)
       ========================================================================== */
    class AmbientSynth {
        constructor() {
            this.ctx = null;
            this.playing = false;
            this.timer = null;
            this.nextNoteTime = 0.0;
            this.seqIndex = 0;
            
            // Happy Birthday melody in C major, spaced out rhythmically
            // n: note pitch ID, d: duration beats
            this.melody = [
                {n: 0, d: 0.8}, {n: 0, d: 0.25}, {n: 2, d: 1.0}, {n: 0, d: 1.0}, {n: 5, d: 1.0}, {n: 4, d: 2.0}, // C C D C F E
                {n: -1, d: 0.5}, // rest
                {n: 0, d: 0.8}, {n: 0, d: 0.25}, {n: 2, d: 1.0}, {n: 0, d: 1.0}, {n: 7, d: 1.0}, {n: 5, d: 2.0}, // C C D C G F
                {n: -1, d: 0.5},
                {n: 0, d: 0.8}, {n: 0, d: 0.25}, {n: 12, d: 1.0}, {n: 9, d: 1.0}, {n: 5, d: 1.0}, {n: 4, d: 1.0}, {n: 2, d: 2.0}, // C C C6 A F E D
                {n: -1, d: 0.5},
                {n: 10, d: 0.8}, {n: 10, d: 0.25}, {n: 9, d: 1.0}, {n: 5, d: 1.0}, {n: 7, d: 1.0}, {n: 5, d: 3.5}, // Bb Bb A F G F
                {n: -1, d: 1.5}
            ];
            
            // Frequencies map
            this.notesFreq = {
                0: 523.25,  // C5 (Bell pitch)
                2: 587.33,  // D5
                4: 659.25,  // E5
                5: 698.46,  // F5
                7: 783.99,  // G5
                9: 880.00,  // A5
                10: 932.33, // Bb5
                12: 1046.50 // C6
            };
            
            // Warm pad chords (Cmaj7 - Fmaj7 - Am7 - G6)
            this.chords = [
                [130.81, 164.81, 196.00, 246.94], // Cmaj7 (C3, E3, G3, B3)
                [174.61, 220.00, 261.63, 329.63], // Fmaj7 (F3, A3, C3, E3)
                [110.00, 130.81, 164.81, 196.00], // Am7 (A2, C3, E3, G3)
                [146.83, 196.00, 220.00, 293.66]  // G6 (D3, G3, A3, D4)
            ];
            
            this.chordIndex = 0;
            this.chordTime = 0.0;
            
            this.masterVolume = null;
            this.delayNode = null;
            this.delayFeedback = null;
        }
        
        init() {
            if (this.ctx) return;
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            
            this.masterVolume = this.ctx.createGain();
            this.masterVolume.gain.setValueAtTime(0.06, this.ctx.currentTime); // Soft background volume
            
            // Reverb/Delay nodes for spacey, dreamlike room echo
            this.delayNode = this.ctx.createDelay(1.0);
            this.delayNode.delayTime.value = 0.6; // Echo time spacing
            
            this.delayFeedback = this.ctx.createGain();
            this.delayFeedback.gain.value = 0.35; // Feedback gain
            
            // Connect echo loop
            this.delayNode.connect(this.delayFeedback);
            this.delayFeedback.connect(this.delayNode);
            
            // Route sound to destination
            this.masterVolume.connect(this.ctx.destination);
            this.delayNode.connect(this.ctx.destination);
            
            // Direct master output into the delay node for wet mix
            this.masterVolume.connect(this.delayNode);
        }
        
        start() {
            this.init();
            if (this.ctx.state === 'suspended') {
                this.ctx.resume();
            }
            
            this.playing = true;
            this.nextNoteTime = this.ctx.currentTime + 0.5;
            this.chordTime = this.ctx.currentTime;
            this.seqIndex = 0;
            this.chordIndex = 0;
            
            this.playLoop();
        }
        
        stop() {
            this.playing = false;
            clearTimeout(this.timer);
        }
        
        playNote(freq, time, duration) {
            if (!this.ctx || freq === -1) return;
            
            // Sine Bell (Music box chime)
            let osc = this.ctx.createOscillator();
            let gainNode = this.ctx.createGain();
            
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, time);
            
            // Soft envelope - quick rise, long ring tail
            gainNode.gain.setValueAtTime(0, time);
            gainNode.gain.linearRampToValueAtTime(0.25, time + 0.015);
            gainNode.gain.exponentialRampToValueAtTime(0.001, time + duration - 0.05);
            
            osc.connect(gainNode);
            gainNode.connect(this.masterVolume);
            
            osc.start(time);
            osc.stop(time + duration);
        }
        
        playPadChord(frequencies, time, duration) {
            if (!this.ctx) return;
            
            frequencies.forEach(freq => {
                let osc = this.ctx.createOscillator();
                let filter = this.ctx.createBiquadFilter();
                let gainNode = this.ctx.createGain();
                
                osc.type = 'triangle'; // Warm, soft harmonized waves
                osc.frequency.setValueAtTime(freq, time);
                
                // Low-pass filter to remove harsh highs and make it sound deep/pillowy
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(380, time);
                filter.Q.setValueAtTime(1, time);
                
                // Slow attack and decay envelope
                gainNode.gain.setValueAtTime(0, time);
                gainNode.gain.linearRampToValueAtTime(0.1, time + 1.5); // Warm fade-in
                gainNode.gain.exponentialRampToValueAtTime(0.001, time + duration - 0.1);
                
                osc.connect(filter);
                filter.connect(gainNode);
                gainNode.connect(this.masterVolume);
                
                osc.start(time);
                osc.stop(time + duration);
            });
        }
        
        playLoop() {
            if (!this.playing) return;
            
            let currentTime = this.ctx.currentTime;
            
            // Melody step scheduler
            while (this.nextNoteTime < currentTime + 0.15) {
                let note = this.melody[this.seqIndex];
                let noteFreq = this.notesFreq[note.n] || -1;
                let stepDur = note.d * 0.75; // Pace factor
                
                if (noteFreq !== -1) {
                    this.playNote(noteFreq, this.nextNoteTime, stepDur * 1.5);
                }
                
                this.nextNoteTime += stepDur;
                this.seqIndex = (this.seqIndex + 1) % this.melody.length;
            }
            
            // Chord step scheduler
            if (this.chordTime < currentTime + 0.15) {
                let currentChord = this.chords[this.chordIndex];
                let chordDur = 6.2; // Overlapping pad chord
                
                this.playPadChord(currentChord, this.chordTime, chordDur);
                
                this.chordTime += 5.2; // Next chord trigger offset
                this.chordIndex = (this.chordIndex + 1) % this.chords.length;
            }
            
            // High frequency polling loop
            this.timer = setTimeout(() => this.playLoop(), 40);
        }
    }

    const synth = new AmbientSynth();
    const audioBtn = document.getElementById('audioBtn');
    
    audioBtn.addEventListener('click', () => {
        if (synth.playing) {
            synth.stop();
            audioBtn.classList.remove('active');
        } else {
            synth.start();
            audioBtn.classList.add('active');
        }
    });


    /* ==========================================================================
       2. CUSTOM MOUSE CURSOR TRAIL WITH LERP (LAG EFFECT)
       ========================================================================== */
    const dot = document.getElementById('cursor-dot');
    const ring = document.getElementById('cursor-ring');
    
    let mouse = { x: -100, y: -100 }; // Current mouse coordinates
    let dotPos = { x: -100, y: -100 };
    let ringPos = { x: -100, y: -100 };
    
    let isCursorActive = false;

    window.addEventListener('mousemove', (e) => {
        if (!isCursorActive) {
            dot.style.display = 'block';
            ring.style.display = 'block';
            isCursorActive = true;
        }
        mouse.x = e.clientX;
        mouse.y = e.clientY;
    });

    // Linear Interpolation loop for smooth inertia trail
    function updateCursor() {
        // Lerp factor
        const ringLerp = 0.15;
        const dotLerp = 0.35;
        
        dotPos.x += (mouse.x - dotPos.x) * dotLerp;
        dotPos.y += (mouse.y - dotPos.y) * dotLerp;
        
        ringPos.x += (mouse.x - ringPos.x) * ringLerp;
        ringPos.y += (mouse.y - ringPos.y) * ringLerp;
        
        dot.style.transform = `translate(-50%, -50%) translate3d(${dotPos.x}px, ${dotPos.y}px, 0)`;
        ring.style.transform = `translate(-50%, -50%) translate3d(${ringPos.x}px, ${ringPos.y}px, 0)`;
        
        requestAnimationFrame(updateCursor);
    }
    updateCursor();

    // Toggle body hover classes for cursor size scaling
    const interactives = document.querySelectorAll('a, button, .wax-seal-btn, .decision-btn');
    interactives.forEach(el => {
        el.addEventListener('mouseenter', () => document.body.classList.add('hover-interactive'));
        el.addEventListener('mouseleave', () => document.body.classList.remove('hover-interactive'));
    });


    /* ==========================================================================
       3. BACKGROUND CANVAS PARTICLE SYSTEM (GOLDEN DUST & ROSE PETALS)
       ========================================================================== */
    const pCanvas = document.getElementById('particle-canvas');
    const pCtx = pCanvas.getContext('2d');
    
    let width = pCanvas.width = window.innerWidth;
    let height = pCanvas.height = window.innerHeight;
    
    let particles = [];
    
    window.addEventListener('resize', () => {
        width = pCanvas.width = window.innerWidth;
        height = pCanvas.height = window.innerHeight;
    });

    class Particle {
        constructor(x, y, type) {
            this.x = x || Math.random() * width;
            this.y = y || Math.random() * height;
            this.type = type || (Math.random() > 0.85 ? 'petal' : 'dust');
            
            this.size = this.type === 'petal' ? Math.random() * 6 + 6 : Math.random() * 2 + 1;
            this.speedX = Math.random() * 0.6 - 0.3;
            this.speedY = this.type === 'petal' ? Math.random() * 0.8 + 0.4 : -(Math.random() * 0.4 + 0.2); // Petals fall, dust rises
            
            this.alpha = Math.random() * 0.5 + 0.3;
            this.color = this.type === 'petal' ? 'rgba(232, 160, 180, ' : 'rgba(240, 204, 122, '; // Rose / Gold
            
            // Petal rotation physics
            this.rot = Math.random() * Math.PI * 2;
            this.rotSpeed = Math.random() * 0.02 - 0.01;
            this.swingFreq = Math.random() * 0.02 + 0.005;
            this.swingDist = Math.random() * 1.5 + 0.5;
            this.ticks = 0;
        }

        update() {
            this.ticks++;
            
            // Apply wind swing forces
            if (this.type === 'petal') {
                this.x += Math.sin(this.ticks * this.swingFreq) * this.swingDist * 0.4;
                this.y += this.speedY;
                this.rot += this.rotSpeed;
                
                // Wrap screen bottom boundary
                if (this.y > height + 20) {
                    this.y = -20;
                    this.x = Math.random() * width;
                }
            } else {
                this.x += this.speedX;
                this.y += this.speedY;
                
                // Wrap screen top boundary
                if (this.y < -10) {
                    this.y = height + 10;
                    this.x = Math.random() * width;
                }
            }
        }

        draw() {
            pCtx.save();
            pCtx.globalAlpha = this.alpha;
            
            if (this.type === 'petal') {
                // Draw a beautiful soft rose petal leaf shape
                pCtx.translate(this.x, this.y);
                pCtx.rotate(this.rot);
                pCtx.beginPath();
                pCtx.fillStyle = this.color + this.alpha + ')';
                pCtx.ellipse(0, 0, this.size, this.size * 0.6, 0, 0, Math.PI * 2);
                pCtx.fill();
            } else {
                // Draw a sparkling stardust circle
                pCtx.beginPath();
                pCtx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
                pCtx.fillStyle = this.color + this.alpha + ')';
                pCtx.shadowBlur = 8;
                pCtx.shadowColor = 'rgba(212, 168, 83, 0.4)';
                pCtx.fill();
            }
            
            pCtx.restore();
        }
    }

    // Initialize dust background
    for (let i = 0; i < 75; i++) {
        particles.push(new Particle());
    }

    // Spawn sparkles on mouse click
    window.addEventListener('click', (e) => {
        // Skip spawning if clicking interactive letter seal, etc.
        if (e.target.closest('#sealBtn') || e.target.closest('.floating-btn')) return;
        
        for (let i = 0; i < 8; i++) {
            let p = new Particle(e.clientX, e.clientY, 'dust');
            p.speedX = Math.random() * 4 - 2;
            p.speedY = Math.random() * 4 - 2;
            p.alpha = 1.0;
            particles.push(p);
        }
        // Limit particle counts to prevent slowdowns
        if (particles.length > 250) {
            particles.splice(0, 20);
        }
    });

    function animateParticles() {
        pCtx.clearRect(0, 0, width, height);
        particles.forEach(p => {
            p.update();
            p.draw();
        });
        requestAnimationFrame(animateParticles);
    }
    animateParticles();


    /* ==========================================================================
       4. INTERACTIVE WAX-SEALED ENVELOPE (LOVE LETTER)
       ========================================================================== */
    const sealBtn = document.getElementById('sealBtn');
    const envelope = document.querySelector('.envelope-container');

    sealBtn.addEventListener('click', () => {
        envelope.classList.add('open');
        
        // Spawn gold/rose particles directly from the seal explosion
        const rect = sealBtn.getBoundingClientRect();
        const sealX = rect.left + rect.width / 2;
        const sealY = rect.top + rect.height / 2;
        
        for (let i = 0; i < 25; i++) {
            let p = new Particle(sealX, sealY, Math.random() > 0.6 ? 'petal' : 'dust');
            p.speedX = Math.random() * 6 - 3;
            p.speedY = Math.random() * 6 - 3;
            p.alpha = 1.0;
            particles.push(p);
        }
    });


    /* ==========================================================================
       5. INTERSECTION OBSERVER FOR SCROLL REVEALS
       ========================================================================== */
    const reveals = document.querySelectorAll('.reveal, .reveal-l, .reveal-r');
    
    const revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('on');
                
                // If scrolling into the birthday celebration section, trigger confetti
                if (entry.target.classList.contains('birthday-card')) {
                    triggerConfetti();
                }
                
                observer.unobserve(entry.target);
            }
        });
    }, {
        threshold: 0.15,
        rootMargin: '0px 0px -50px 0px'
    });

    reveals.forEach(el => revealObserver.observe(el));


    /* ==========================================================================
       6. 3D CARD TILT INTERACTION
       ========================================================================== */
    const tiltCards = document.querySelectorAll('.tilt-card');
    
    tiltCards.forEach(card => {
        card.addEventListener('mousemove', (e) => {
            const rect = card.getBoundingClientRect();
            const x = e.clientX - rect.left; // x coordinate inside element
            const y = e.clientY - rect.top;  // y coordinate inside element
            
            const centerX = rect.width / 2;
            const centerY = rect.height / 2;
            
            // Calculate tilt angle bounds (Max 15 degrees)
            const rotateX = ((centerY - y) / centerY) * 12;
            const rotateY = ((x - centerX) / centerX) * 12;
            
            card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.02, 1.02, 1.02)`;
        });
        
        card.addEventListener('mouseleave', () => {
            card.style.transform = `perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)`;
        });
    });


    /* ==========================================================================
       7. PLAYFUL ESCAPING "NO" BUTTON
       ========================================================================== */
    const noBtn = document.getElementById('btn-no');
    
    noBtn.addEventListener('mouseover', () => {
        // Calculate random margins within bounding container limits
        const container = noBtn.parentElement;
        const containerRect = container.getBoundingClientRect();
        
        // Window dimensions
        const winW = window.innerWidth;
        const winH = window.innerHeight;
        
        // Random placement coordinates
        // Constrain so button doesn't fly off screen bounds
        const padX = 120;
        const padY = 60;
        
        const randomX = Math.random() * (winW - padX * 2) + padX - containerRect.left;
        const randomY = Math.random() * (winH - padY * 2) + padY - containerRect.top;
        
        // Relocate via transform translate style
        noBtn.style.position = 'absolute';
        noBtn.style.transition = 'transform 0.4s cubic-bezier(0.19, 1, 0.22, 1)';
        noBtn.style.transform = `translate3d(${randomX}px, ${randomY}px, 0)`;
    });

    // Just in case a touch screen taps it quickly, snap it away
    noBtn.addEventListener('click', (e) => {
        e.preventDefault();
        noBtn.dispatchEvent(new Event('mouseover'));
    });


    /* ==========================================================================
       8. PROPOSAL SUCCESS ACTION ("YES" CLICKED)
       ========================================================================== */
    const yesBtn = document.getElementById('btn-yes');
    const moveContent = document.querySelector('.move-content');
    const successBox = document.getElementById('success-box');

    yesBtn.addEventListener('click', () => {
        // Hide proposal question block
        moveContent.classList.add('hide');
        
        // Transition success container into active display
        successBox.classList.remove('success-box-hidden');
        successBox.classList.add('success-box-active');
        
        // Launch a massive celebration!
        triggerConfetti(220);
        
        // Play romantic soundtrack automatically if not already running
        if (!synth.playing) {
            audioBtn.dispatchEvent(new Event('click'));
        }
        
        // Generate a localized heart explosion effect
        for (let i = 0; i < 40; i++) {
            setTimeout(() => {
                let rect = successBox.getBoundingClientRect();
                let x = rect.left + Math.random() * rect.width;
                let y = rect.top + Math.random() * rect.height;
                let p = new Particle(x, y, 'dust');
                p.speedX = Math.random() * 8 - 4;
                p.speedY = Math.random() * 8 - 4;
                particles.push(p);
            }, i * 20);
        }
    });


    /* ==========================================================================
       9. CONFETTI CELEBRATION ENGINE
       ========================================================================== */
    const cCanvas = document.getElementById('confetti-canvas');
    const cCtx = cCanvas.getContext('2d');
    
    let cWidth = cCanvas.width = window.innerWidth;
    let cHeight = cCanvas.height = window.innerHeight;
    
    let confettiList = [];
    
    window.addEventListener('resize', () => {
        cWidth = cCanvas.width = window.innerWidth;
        cHeight = cCanvas.height = window.innerHeight;
    });

    class Confetti {
        constructor(x, y) {
            this.x = x || Math.random() * cWidth;
            this.y = y || -(Math.random() * 100) - 20;
            
            this.type = Math.random() > 0.4 ? 'strip' : (Math.random() > 0.5 ? 'star' : 'heart');
            this.size = Math.random() * 6 + 6;
            
            this.speedX = Math.random() * 4 - 2;
            this.speedY = Math.random() * 5 + 4; // Downward gravity speed
            
            // Soft gold, rose, champagne, and glowing colors
            const colors = [
                '#D4A853', // Gold
                '#F0CC7A', // Gold Light
                '#C97B8C', // Rose
                '#E8A0B4', // Rose Light
                '#FFF5EE', // Cream
                '#FF6B8B'  // Heart Pink
            ];
            this.color = colors[Math.floor(Math.random() * colors.length)];
            
            this.rotation = Math.random() * 360;
            this.rotationSpeed = Math.random() * 4 - 2;
            this.alpha = 1.0;
        }

        update() {
            this.x += this.speedX;
            this.y += this.speedY;
            this.rotation += this.rotationSpeed;
            
            // Slowly decay alpha once hitting bottom half of page
            if (this.y > cHeight * 0.7) {
                this.alpha -= 0.015;
            }
        }

        draw() {
            cCtx.save();
            cCtx.globalAlpha = this.alpha;
            cCtx.fillStyle = this.color;
            
            cCtx.translate(this.x, this.y);
            cCtx.rotate(this.rotation * Math.PI / 180);
            
            if (this.type === 'strip') {
                // Draw a standard confetti ribbon strip
                cCtx.fillRect(-this.size / 2, -this.size * 0.4, this.size, this.size * 0.8);
            } else if (this.type === 'star') {
                // Draw a small sparkling star
                cCtx.beginPath();
                for (let i = 0; i < 5; i++) {
                    cCtx.lineTo(0, -this.size);
                    cCtx.rotate(Math.PI / 5);
                    cCtx.lineTo(0, -this.size * 0.4);
                    cCtx.rotate(Math.PI / 5);
                }
                cCtx.closePath();
                cCtx.fill();
            } else if (this.type === 'heart') {
                // Draw a small custom heart shape
                cCtx.beginPath();
                cCtx.moveTo(0, -this.size * 0.2);
                cCtx.bezierCurveTo(-this.size * 0.6, -this.size * 0.7, -this.size * 0.8, 0, 0, this.size * 0.8);
                cCtx.bezierCurveTo(this.size * 0.8, 0, this.size * 0.6, -this.size * 0.7, 0, -this.size * 0.2);
                cCtx.closePath();
                cCtx.fill();
            }
            
            cCtx.restore();
        }
    }

    function triggerConfetti(count = 120) {
        for (let i = 0; i < count; i++) {
            // Spawn confetti across full top margin with slightly staggered times
            setTimeout(() => {
                confettiList.push(new Confetti());
            }, Math.random() * 800);
        }
    }

    function animateConfetti() {
        cCtx.clearRect(0, 0, cWidth, cHeight);
        
        // Update and draw confetti, filtering out faded ones
        confettiList = confettiList.filter(item => {
            item.update();
            item.draw();
            return item.alpha > 0 && item.y < cHeight + 20;
        });
        
        requestAnimationFrame(animateConfetti);
    }
    animateConfetti();


    /* ==========================================================================
       10. LOADER FADE-OUT TERMINATION
       ========================================================================= */
    const loader = document.getElementById('loader');
    
    // Smooth transition from loading screen to hero section
    window.addEventListener('load', () => {
        setTimeout(() => {
            loader.classList.add('fade-out');
        }, 2200); // 2.2 seconds matches keyframes for svg/text drawing
    });
    
    // Backup loader timeout in case window.onload takes too long
    setTimeout(() => {
        if (!loader.classList.contains('fade-out')) {
            loader.classList.add('fade-out');
        }
    }, 4500);

});
