// The public hero and the narrower AI headers use different Yumi dot fields.
const hero = { link: 140, line: .18, reach: 180, pointer: .55, dot: .55 };
const band = { link: 58, line: .24, reach: 112, pointer: .5, dot: .46 };
const still = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');

function scatter(width, height, compact) {
    let seed = 7;
    function random() {
        seed = (seed * 9301 + 49297) % 233280;
        return seed / 233280;
    }

    const count = compact ? Math.round(width / 13) : Math.min(180, Math.round(width * height / 5450));
    return Array.from({ length: count }, (_, index) => {
        if (compact) {
            return {
                radius: .8 + random() * .9,
                homeX: (index + .15 + random() * .7) * width / count,
                homeY: -8 + ((.3 + index * .618034) % 1) * (height + 16),
                wide: 7 + random() * 9,
                high: 4 + random() * 5,
                angle: random() * Math.PI * 2,
                speed: (.3 + random() * .35) * (random() < .5 ? -1 : 1),
            };
        }
        return {
            x: random() * width,
            y: random() * height,
            vx: (random() * 2 - 1) * 10.8,
            vy: (random() * 2 - 1) * 10.8,
            radius: .7 + random() * 1.1,
        };
    });
}

function startField(canvas) {
    const context = canvas.getContext('2d');
    if (!context) return;

    const host = canvas.parentElement;
    const compact = canvas.classList.contains('header-dots');
    const label = compact && host.querySelector('.example-title');
    const look = compact ? band : hero;
    const pointer = { x: 0, y: 0, over: false, strength: 0 };
    let width, height, color, dots = [];
    let visible = false;
    let frame, timer, last;

    function connect(from, to, range, opacity) {
        const dx = from.x - to.x;
        const dy = from.y - to.y;
        const squared = dx * dx + dy * dy;
        if (squared >= range * range) return;
        context.globalAlpha = opacity * (1 - Math.sqrt(squared) / range);
        context.beginPath();
        context.moveTo(from.x, from.y);
        context.lineTo(to.x, to.y);
        context.stroke();
    }

    function paint(seconds) {
        context.clearRect(0, 0, width, height);
        context.strokeStyle = context.fillStyle = color;
        pointer.strength += (Number(pointer.over) - pointer.strength) * (1 - Math.exp(-seconds / .25));
        for (const dot of dots) {
            if (compact) {
                dot.angle += seconds * dot.speed;
                dot.x = dot.homeX + Math.cos(dot.angle) * dot.wide;
                dot.y = dot.homeY + Math.sin(dot.angle * .8 + dot.homeX) * dot.high;
            } else {
                dot.x += dot.vx * seconds;
                dot.y += dot.vy * seconds;
                if (dot.x < 0 || dot.x > width) dot.vx *= -1;
                if (dot.y < 0 || dot.y > height) dot.vy *= -1;
            }
        }
        context.lineWidth = .6;
        for (let i = 0; i < dots.length; i++) {
            for (let j = i + 1; j < dots.length; j++) {
                connect(dots[i], dots[j], look.link, look.line);
            }
        }
        if (pointer.strength > .01) {
            context.lineWidth = .7;
            for (const dot of dots) connect(dot, pointer, look.reach, look.pointer * pointer.strength);
        }
        context.globalAlpha = look.dot;
        for (const dot of dots) {
            context.beginPath();
            context.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
            context.fill();
        }
    }

    function next() {
        frame = requestAnimationFrame(step);
    }

    function step(time) {
        paint(Math.min(time - last, 50) / 1000);
        last = time;
        if (pointer.over || pointer.strength > .01) next();
        else timer = setTimeout(next, 25);
    }

    function update() {
        clearTimeout(timer);
        cancelAnimationFrame(frame);
        if (!visible || document.hidden || still.matches) {
            pointer.over = false;
            pointer.strength = 0;
            paint(0);
            return;
        }
        last = performance.now();
        next();
    }

    function fit() {
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        if (!width || !height) return;
        const ratio = Math.min(devicePixelRatio, 2);
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        color = getComputedStyle(canvas).color;
        dots = scatter(width, height, compact);
        // Leave space around the measured icon and title, including wrapped text.
        if (label) {
            const end = label.getBoundingClientRect().right - canvas.getBoundingClientRect().left + 10;
            canvas.style.maskImage = 'linear-gradient(to right, rgb(0 0 0 / 10%) ' + end + 'px, #000 ' + (end + 38) + 'px)';
        }
        paint(0);
    }

    host.addEventListener('pointermove', event => {
        if (event.pointerType === 'touch' || still.matches) return;
        const rect = canvas.getBoundingClientRect();
        pointer.x = event.clientX - rect.left;
        pointer.y = event.clientY - rect.top;
        pointer.over = true;
    });
    function leave() { pointer.over = false; }
    host.addEventListener('pointerleave', leave);
    host.addEventListener('pointercancel', leave);
    document.addEventListener('visibilitychange', update);
    still.addEventListener('change', update);
    const observer = new ResizeObserver(fit);
    observer.observe(canvas);
    if (label) observer.observe(label);
    new IntersectionObserver(entries => {
        visible = entries[entries.length - 1].isIntersecting;
        update();
    }).observe(canvas);
}

document.querySelectorAll('.dot-field').forEach(startField);
