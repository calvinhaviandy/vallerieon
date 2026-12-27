// The artwork lives in public/logo.svg: two photos stitched together by one
// heart, with the thread running on under the name.
// logo-dark.svg is the same drawing with light lettering, for dark backgrounds.
export function Logo({ onDark = false }) {
  return <img className="brand-logo" src={onDark ? "/logo-dark.svg" : "/logo.svg"} width="694" height="172" alt="Gallery of Us" />;
}
