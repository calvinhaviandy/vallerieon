import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

// Every component gets scoped cleanup and responds to live motion preferences.
export function useMotion(setup, config = {}) {
  return useGSAP(() => {
    const scope = config.scope && "current" in config.scope ? config.scope.current : config.scope;
    // Conditional components (empty archive/toast) can mount without a node.
    if (config.scope && !scope) return;
    const media = gsap.matchMedia(scope);
    media.add({
      motion: "(prefers-reduced-motion: no-preference)",
      reduced: "(prefers-reduced-motion: reduce)"
    }, (context) => setup(Boolean(context.conditions.reduced)));
    return () => media.revert();
  }, { ...config, revertOnUpdate: config.revertOnUpdate ?? true });
}

export function bindHover(trigger, target, hover, resting, reducedMotion) {
  if (!trigger || !target) return () => {};
  let pointed = window.matchMedia("(hover: hover)").matches && trigger.matches(":hover");
  let focused = trigger.matches(":focus-visible");
  const context = gsap.context(() => {}, target);
  const update = context.add("update", () => trigger.disabled ? undefined : gsap.to(target, {
    ...(pointed || focused ? hover : resting),
    duration: reducedMotion ? 0 : 0.18,
    ease: "power2.out",
    overwrite: "auto"
  }));
  const enter = (event) => { if (event.pointerType !== "touch") { pointed = true; update(); } };
  const leave = () => { pointed = false; update(); };
  const focus = () => { focused = trigger.matches(":focus-visible"); update(); };
  const blur = () => { focused = false; update(); };
  trigger.addEventListener("pointerenter", enter);
  trigger.addEventListener("pointerleave", leave);
  trigger.addEventListener("focus", focus);
  trigger.addEventListener("blur", blur);
  if (pointed || focused) update();
  return () => {
    trigger.removeEventListener("pointerenter", enter);
    trigger.removeEventListener("pointerleave", leave);
    trigger.removeEventListener("focus", focus);
    trigger.removeEventListener("blur", blur);
    context.revert();
  };
}

export function bindPress(trigger, target, reducedMotion) {
  if (!trigger || !target || reducedMotion) return () => {};
  const context = gsap.context(() => {}, target);
  let pressed = false;
  const press = context.add("press", () => {
    pressed = true;
    gsap.to(target, { scale: 0.985, filter: "saturate(0.92)", duration: 0.18, overwrite: "auto" });
  });
  const release = context.add("release", () => {
    if (!pressed) return;
    pressed = false;
    gsap.to(target, { scale: 1, filter: "saturate(1)", duration: 0.18, overwrite: "auto" });
  });
  trigger.addEventListener("pointerdown", press);
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  return () => {
    trigger.removeEventListener("pointerdown", press);
    window.removeEventListener("pointerup", release);
    window.removeEventListener("pointercancel", release);
    context.revert();
  };
}

export { gsap, useGSAP };
