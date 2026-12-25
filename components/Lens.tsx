import { levelSvg } from '@/lib/levels';

/** Small still picture of one zoom level, ringed in crayon. */
export function MiniLens({ level, blur = 0, dim }: { level: number; blur?: number; dim?: boolean }) {
  return (
    <div className={`lens r${level % 4}`} style={dim ? { opacity: 0.5 } : undefined}>
      <div dangerouslySetInnerHTML={{ __html: levelSvg(level).replace('<svg ', `<svg style="filter:blur(${blur}px)" `) }} />
    </div>
  );
}
