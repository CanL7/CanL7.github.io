import { GlassSlideToConfirm } from "@/components/liquid-glass";

export function NotesUnlockCard({ noteCount }: { noteCount: number }) {
  const handleEnterNotes = async () => {
    await new Promise((resolve) => setTimeout(resolve, 420));
    window.location.href = "/notes";
  };

  return (
    <div className="dark rounded-[28px] bg-white/[0.06] ring-1 ring-white/12 p-6 sm:p-8 backdrop-blur-2xl shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)] space-y-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-[#a1a1a6]">
          <span className="tracking-wide uppercase">Liquid Glass · WebGL2</span>
          <span className="font-mono text-[#2997ff]">{noteCount} NOTES</span>
        </div>
        <h3 className="font-display text-2xl font-semibold text-white">
          后台学习知识库
        </h3>
        <p className="text-sm text-[#a1a1a6] leading-relaxed">
          原有 {noteCount} 篇 Java / MySQL / Redis / SSM 课程整理已彻底迁出首页时间线，保留在这里随时检索。拖动下方液态玻璃滑块进入{" "}
          <span className="font-mono text-white">/notes</span>。
        </p>
      </div>

      <div className="pt-1">
        <GlassSlideToConfirm
          size="lg"
          hint
          shimmer
          mirror
          pendingLabel="正在打开 /notes…"
          successLabel="已进入知识库"
          fillClassName="bg-[#0071e3] text-white"
          onConfirm={handleEnterNotes}
          className="w-full"
        >
          向右滑动，进入 /notes
        </GlassSlideToConfirm>
      </div>
    </div>
  );
}

export default NotesUnlockCard;
