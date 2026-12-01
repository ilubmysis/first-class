/*
 * 풀페이지 스크롤
 * - 휠을 굴리면 바로 넘어가지 않고 살짝 끌려오며 버티다가(저항),
 *   충분히 굴리면 천천히 출발해서 점점 빨라졌다가 부드럽게 멈춘다.
 * - 끝 페이지에서 더 굴리면 고무줄처럼 버티다 제자리로 돌아온다.
 * - 넓고 높은 화면에서만 켜지고, 동작 줄이기 설정이면 꺼진다.
 */
(function () {
    const track = document.querySelector(".fullpage-track");
    if (!track) return;
    const pages = [...track.querySelectorAll(".page")];
    const mq = window.matchMedia("(min-width: 1101px) and (min-height: 760px)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    const THRESHOLD = 240;   // 이만큼 굴려야 넘어감
    const PULL_MAX = 70;     // 버틸 때 최대로 끌려오는 거리(px)
    const PULL_SOFT = 260;   // 클수록 더 묵직하게 끌려옴
    const DURATION = 1300;   // 넘어가는 시간(ms)
    const SPRING = 480;      // 제자리로 돌아오는 시간(ms)
    const IDLE = 180;        // 이 시간 동안 휠이 멈추면 저항 풀림
    const QUIET = 260;       // 넘어간 뒤 관성 휠을 무시하는 조용한 시간

    let enabled = false;
    let index = 0;
    let offsets = [];
    let pos = 0;          // 현재 화면 위치(px)
    let acc = 0;          // 쌓인 휠 양
    let anim = null;      // 진행 중인 애니메이션
    let idleTimer = 0;
    let locked = false;   // 넘어간 직후 관성 무시
    let quietTimer = 0;

    // 천천히 출발 → 점점 빨라짐 → 부드럽게 멈춤
    const easeTravel = (t) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2);
    const easeBack = (t) => 1 - Math.pow(1 - t, 3);

    function measure() {
        const max = track.scrollHeight - window.innerHeight;
        offsets = pages.map((p) => Math.min(p.offsetTop, Math.max(0, max)));
    }

    function render(y) {
        pos = y;
        track.style.transform = `translate3d(0, ${-y}px, 0)`;
    }

    function animateTo(target, duration, ease, done) {
        cancelAnimationFrame(anim);
        const from = pos;
        const start = performance.now();
        const step = (now) => {
            const t = Math.min(1, (now - start) / duration);
            render(from + (target - from) * ease(t));
            if (t < 1) anim = requestAnimationFrame(step);
            else { anim = null; done && done(); }
        };
        anim = requestAnimationFrame(step);
    }

    function pull(amount) {
        const sign = Math.sign(amount);
        return sign * PULL_MAX * (1 - Math.exp(-Math.abs(amount) / PULL_SOFT));
    }

    function springBack() {
        acc = 0;
        animateTo(offsets[index], SPRING, easeBack);
    }

    function goTo(next) {
        next = Math.max(0, Math.min(pages.length - 1, next));
        acc = 0;
        clearTimeout(idleTimer);
        if (next === index) { springBack(); return; }
        index = next;
        locked = true;
        animateTo(offsets[index], DURATION, easeTravel, waitQuiet);
    }

    // 트랙패드 관성으로 한 번에 두 장 넘어가지 않게, 휠이 잠잠해질 때까지 대기
    function waitQuiet() {
        clearTimeout(quietTimer);
        quietTimer = setTimeout(() => { locked = false; }, QUIET);
    }

    function onWheel(e) {
        if (!enabled || e.ctrlKey) return;
        e.preventDefault();
        if (locked) { waitQuiet(); return; }
        if (anim && Math.abs(pos - offsets[index]) > PULL_MAX) return;

        let dy = e.deltaY;
        if (e.deltaMode === 1) dy *= 32;
        if (e.deltaMode === 2) dy *= window.innerHeight;

        // 방향이 바뀌면 다시 처음부터 버팀
        if (acc && Math.sign(dy) !== Math.sign(acc)) acc = 0;
        acc += dy;

        const dir = Math.sign(acc);
        const hasNext = dir > 0 ? index < pages.length - 1 : index > 0;

        if (hasNext && Math.abs(acc) >= THRESHOLD) {
            goTo(index + dir);
            return;
        }

        cancelAnimationFrame(anim); anim = null;
        // 끝 페이지에서는 더 묵직하게(고무줄)
        render(offsets[index] + pull(hasNext ? acc : acc * 0.5));
        clearTimeout(idleTimer);
        idleTimer = setTimeout(springBack, IDLE);
    }

    function onKey(e) {
        if (!enabled || locked) return;
        const tag = (e.target.tagName || "").toLowerCase();
        if (tag === "input" || tag === "textarea") return;
        const map = { ArrowDown: 1, PageDown: 1, " ": 1, ArrowUp: -1, PageUp: -1 };
        if (e.key in map) {
            e.preventDefault();
            goTo(index + (e.shiftKey && e.key === " " ? -1 : map[e.key]));
        } else if (e.key === "Home") { e.preventDefault(); goTo(0); }
        else if (e.key === "End") { e.preventDefault(); goTo(pages.length - 1); }
    }

    // Tab으로 화면 밖 링크에 포커스가 가면 그 페이지로 이동
    function onFocus(e) {
        if (!enabled) return;
        const i = pages.findIndex((p) => p.contains(e.target));
        if (i > -1 && i !== index) {
            document.scrollingElement.scrollTop = 0;
            goTo(i);
        }
    }

    function enable() {
        if (enabled) return;
        enabled = true;
        index = pages.findIndex((p) => p.offsetTop + p.offsetHeight / 2 > window.scrollY);
        if (index < 0) index = 0;
        window.scrollTo(0, 0);
        document.documentElement.classList.add("is-fullpage");
        measure();
        render(offsets[index]);
    }

    function disable() {
        if (!enabled) return;
        enabled = false;
        cancelAnimationFrame(anim); anim = null;
        document.documentElement.classList.remove("is-fullpage");
        track.style.transform = "";
        window.scrollTo(0, pages[index].offsetTop);
    }

    function update() {
        if (mq.matches && !reduce.matches) enable(); else disable();
    }

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocus);
    window.addEventListener("resize", () => {
        update();
        if (enabled) { measure(); render(offsets[index]); }
    });
    mq.addEventListener("change", update);
    reduce.addEventListener("change", update);
    update();
})();
