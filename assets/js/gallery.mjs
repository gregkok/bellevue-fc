export function setupGallery() {
    const track = document.querySelector('.photo-track');
    const original = track.querySelector('.photo-set');
    const photos = [...original.querySelectorAll('button')];
    const viewer = document.getElementById('gallery');
    const fullPhoto = document.getElementById('full-photo');
    const motion = document.getElementById('photo-motion');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const pixelsPerSecond = 24;
    let paused = reducedMotion.matches;
    let inView = true;
    let keyboardFocus = false;
    let drag = null;
    let suppressClick = false;
    let frame;
    let lastTime;
    let resumeAfter = 0;
    let offset = 0;
    let period = 0;

    // The adjacent copies fill the edges as the middle set crosses the viewport.
    // Only the original buttons participate in keyboard and screen reader navigation.
    photos.forEach((photo, index) => photo.dataset.index = index);
    function copySet() {
        const copy = original.cloneNode(true);
        copy.setAttribute('aria-hidden', 'true');
        for (const button of copy.querySelectorAll('button')) button.tabIndex = -1;
        return copy;
    }
    track.prepend(copySet());
    track.append(copySet());

    function render(position) {
        if (!period) return;
        // Rebase by whole sets, so crossing either seam doesn't change visible pixels.
        offset = position - period * Math.round(position / period);
        track.style.transform = 'translate3d(' + offset + 'px, 0, 0)';
    }

    function measure() {
        const fraction = period ? offset / period : 0;
        period = original.getBoundingClientRect().width;
        render(fraction * period);
    }
    measure();
    new ResizeObserver(measure).observe(original);

    function animate(now) {
        const elapsed = Math.min(64, now - lastTime);
        lastTime = now;
        if (now >= resumeAfter) render(offset - pixelsPerSecond * elapsed / 1000);
        frame = requestAnimationFrame(animate);
    }
    function syncMotion() {
        cancelAnimationFrame(frame);
        if (paused || drag || keyboardFocus || viewer.open || document.hidden || !inView) return;
        lastTime = performance.now();
        frame = requestAnimationFrame(animate);
    }
    function setPaused(value) {
        paused = value;
        motion.dataset.paused = String(paused);
        motion.title = paused ? 'Play photo movement' : 'Pause photo movement';
        motion.setAttribute('aria-label', motion.title);
        syncMotion();
    }
    motion.hidden = false;
    motion.addEventListener('click', () => setPaused(!paused));
    reducedMotion.addEventListener('change', () => setPaused(reducedMotion.matches));
    document.addEventListener('visibilitychange', syncMotion);
    new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        syncMotion();
    }).observe(track.parentElement);
    setPaused(paused);

    // Keep a keyboard-selected photo in view, even if it started offscreen.
    original.addEventListener('focusin', event => {
        if (drag || !event.target.matches(':focus-visible')) return;
        keyboardFocus = true;
        syncMotion();
        const rect = event.target.getBoundingClientRect();
        const album = track.parentElement.getBoundingClientRect();
        render(offset + album.left + album.width / 2 - rect.left - rect.width / 2);
    });
    original.addEventListener('focusout', () => {
        keyboardFocus = false;
        syncMotion();
    });

    track.addEventListener('pointerdown', event => {
        const photo = event.target.closest('button');
        if (!photo || drag || event.button !== 0 || !event.isPrimary) return;
        event.preventDefault();
        photo.setPointerCapture(event.pointerId);
        drag = { id: event.pointerId, startX: event.clientX, lastX: event.clientX };
        suppressClick = false;
        keyboardFocus = false;
        track.classList.add('dragging');
        syncMotion();
    });
    function move(event) {
        if (event.pointerId !== drag?.id) return;
        // Use the raw pointer delta, including the first few pixels of a drag.
        render(offset + event.clientX - drag.lastX);
        drag.lastX = event.clientX;
        if (Math.abs(event.clientX - drag.startX) > 4) suppressClick = true;
    }
    function release(event) {
        if (event.pointerId !== drag?.id) return;
        if (event.type === 'pointerup') move(event);
        else suppressClick = true;
        drag = null;
        track.classList.remove('dragging');
        resumeAfter = performance.now() + 1200;
        syncMotion();
    }
    track.addEventListener('pointermove', move);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        track.addEventListener(type, release);
    }

    let currentPhoto = 0;
    function showPhoto(position) {
        currentPhoto = (position + photos.length) % photos.length;
        const source = photos[currentPhoto];
        const image = source.querySelector('img');
        fullPhoto.src = image.src;
        fullPhoto.alt = image.alt;
        document.getElementById('caption').textContent = source.dataset.caption;
    }
    track.addEventListener('click', event => {
        const photo = event.target.closest('button');
        if (!photo || (suppressClick && event.detail !== 0)) return;
        showPhoto(Number(photo.dataset.index));
        viewer.showModal();
        syncMotion();
    });
    document.getElementById('previous-photo').addEventListener('click', () => showPhoto(currentPhoto - 1));
    document.getElementById('next-photo').addEventListener('click', () => showPhoto(currentPhoto + 1));
    document.getElementById('close-gallery').addEventListener('click', () => viewer.close());
    viewer.addEventListener('keydown', event => {
        if (event.key === 'ArrowLeft') showPhoto(currentPhoto - 1);
        if (event.key === 'ArrowRight') showPhoto(currentPhoto + 1);
    });
    viewer.addEventListener('click', event => {
        if (event.target === viewer) viewer.close();
    });
    viewer.addEventListener('close', () => {
        fullPhoto.removeAttribute('src');
        syncMotion();
    });
}
