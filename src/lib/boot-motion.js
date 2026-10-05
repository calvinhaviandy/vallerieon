import { gsap } from "./motion";

export function startBootMotion(container) {
  const boot = container?.querySelector(".app-boot");
  if (!boot) return () => {};

  const heart = boot.querySelector("img");
  const progress = boot.querySelector(".app-boot-progress-bar");
  const media = gsap.matchMedia();
  let stopped = false;

  function cleanup() {
    if (stopped) return;
    stopped = true;
    observer.disconnect();
    media.revert();
  }

  // React removes the fallback on its first commit. Stop both loops immediately,
  // including if the root itself is removed before the app has rendered.
  const observer = new MutationObserver(() => {
    if (!boot.isConnected || !container.contains(boot)) cleanup();
  });
  observer.observe(container, { childList: true });
  if (container.parentNode) observer.observe(container.parentNode, { childList: true });

  media.add({
    animated: "(prefers-reduced-motion: no-preference)",
    reduced: "(prefers-reduced-motion: reduce)"
  }, (context) => {
    if (context.conditions.reduced) return;

    if (heart) {
      gsap.fromTo(heart, { rotation: -3, scale: 1 }, {
        rotation: 3,
        scale: 1.06,
        duration: 0.7,
        ease: "sine.inOut",
        repeat: -1,
        yoyo: true
      });
    }
    if (progress) {
      gsap.set(progress, { left: 0 });
      gsap.fromTo(progress, { xPercent: -110 }, {
        xPercent: 245,
        duration: 1.1,
        ease: "power1.inOut",
        repeat: -1
      });
    }
  }, boot);

  return cleanup;
}
