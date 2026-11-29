export const Skeleton = ({ w = '100%', h = 16, r }: { w?: number | string; h?: number | string; r?: number }) => (
  <div className="fp-skel" aria-hidden style={{ width: w, height: h, ...(r !== undefined ? { borderRadius: r } : {}) }} />
);
