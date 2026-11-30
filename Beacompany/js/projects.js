// 처음 9개만 보여주고 MORE를 누르면 9개씩 더 보여준다.
document.addEventListener("DOMContentLoaded", () => {
  const cards = [...document.querySelectorAll(".project-card")];
  const more = document.querySelector(".projects-more");
  const step = 9;
  let shown = step;
  if (!more) return;

  const update = () => {
    cards.forEach((card, i) => card.classList.toggle("is-hidden", i >= shown));
    more.hidden = shown >= cards.length;
  };
  more.addEventListener("click", () => { shown += step; update(); });

  // 주소에 #카드아이디가 있으면 그 카드가 보이도록 펼치고, 스크롤한 뒤 잠깐 반짝인다
  const target = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  const index = target ? cards.indexOf(target) : -1;
  if (index >= 0) shown = Math.ceil((index + 1) / step) * step;
  update();
  if (index >= 0) {
    requestAnimationFrame(() => {
      target.scrollIntoView({ block: "center" });
      // 등장 모션이 끝난 뒤에 반짝인다
      setTimeout(() => {
        target.classList.add("is-flash");
        setTimeout(() => target.classList.remove("is-flash"), 1500);
      }, 900);
    });
  }
});

// 움직임 줄이기 설정이면 영상을 자동 재생하지 않는다
if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".project-video video").forEach((video) => { video.removeAttribute("autoplay"); video.pause(); });
  });
}
